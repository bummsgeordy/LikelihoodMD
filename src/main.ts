import "./styles.css";
import "./practice.css";
import { Database, createElement as createIcon } from "lucide";
import {
  applicableQuestion,
  applicableTests,
  chainContextNote,
  dDimerWarning,
  modifierApplies,
  practiceIndex,
} from "./app/practice";
import { renderPractice, renderProfileCategories } from "./ui/renderPractice";
import { mountTestFinder } from "./ui/testFinder";
import { mountCaseFinder } from "./ui/caseFinder";
import { diagnosticExamples, heartSoundPriorPercent } from "./app/practiceExamples";
import { testContext, type Hit } from "./app/testFinder";
import { element, sourceLink } from "./ui/dom";
import { purposeLabel, qualityLabel, renderResultEvidence } from "./ui/resultEvidence";
import { mountTestComparison } from "./ui/lrComparison";
import { priorScope } from "./app/lrComparison";
import type { PracticeQuestion } from "./types";
import clinicalSettingsRaw from "./data/clinical-settings.json";
import conditionsRaw from "./data/conditions.json";

import { formatPhysicalLr, formatPhysicalPretestRange, groupFindings, physicalSourceCitation, thirdHeartSoundId } from "./app/physicalExam";

import {
  calculateResult,
  calculateProfileOutcome,
  clamp,
  clampProbabilityPercent,
  describeResult,
  decimalInput,
  formatPercent,
  formatRatio,
  likelihoodRatiosFromSensitivitySpecificity,
  tryResolveLikelihoodRatios,
  parseProbabilityPercent,
  parseRangePercent,
} from "./lib/calculations";
import { cohortExplanationParts } from "./lib/cohortExplanation";
import { renderFrequencyTree } from "./ui/frequencyTree";
import {
  estimateOriginLabel,
  isEligiblePretest,
  pretestRangeLabel,
  posttestRanges,
  startingPretestInput,
  resolveAssumption,
  modifierPreviewProbability,
  illustrativePretestInput,
  pretestInputLabel,
} from "./app/pretest";

import {
  buildExport,
  defaultState,
  downloadJson,
  downloadText,
  loadState,
  mergeUserData,
  parseUserDataExport,
  resetCalculation,
  saveState,
} from "./lib/storage";
import { drawNomogramCanvases, prepareNomogramPrint } from "./ui/renderNomogram";
import type { CatalogRow, CatalogRowKind, CatalogSortKey } from "./app/catalog";
import {
  clinicalIdFromLabel,
  conditionIdForTest,
  conditionLabel,
  mergeConditions,
} from "./app/conditions";
import {
  calculateDiagnosticChain,
  chainsForContext,
} from "./app/diagnosticChains";
import { DEFAULT_TEST_BY_CONDITION } from "./app/defaultTests";
import { renderDiagnosticChains } from "./ui/renderDiagnosticChains";
import {
  validateClinicalModifier,
  validateDiagnosticTest,
  validateEvidenceProfile,
  validatePretestAssumption,
} from "./lib/validation";
import type {
  CalculationResult,
  CalculatorState,
  ClinicalCondition,
  ConditionGuidance,
  ClinicalModifier,
  ClinicalModifierDirection,
  ClinicalSetting,
  DataCompleteness,
  DiagnosticChain,
  DiagnosticTest,
  EvidenceProfile,
  EvidenceQuality,
  EvidenceSource,
  PhysicalCondition,
  PhysicalFinding,
  PhysicalSystem,
  PretestAssumption,
  PretestEvidenceGap,
  ReviewMetadata,
  ReviewStatus,
  SourceKind,
} from "./types";

let curatedTests: DiagnosticTest[] = [];
let curatedAssumptions: PretestAssumption[] = [];
let pretestEvidenceGaps: PretestEvidenceGap[] = [];
let curatedModifiers: ClinicalModifier[] = [];
const clinicalSettings = clinicalSettingsRaw as ClinicalSetting[];
const clinicalConditions = conditionsRaw as ClinicalCondition[];
let conditionGuidance: ConditionGuidance[] = [];
let practiceQuestions: PracticeQuestion[] = [];
let practiceRenderKey = "";
let categoryRenderKey = "";
let guidanceRenderKey = "";
let diagnosticChains: DiagnosticChain[] = [];
let contextDataPromise: Promise<void> | null = null;
let startupAssumptionApplied = false;

async function ensureContextData(): Promise<void> {
  if (curatedTests.length) return;
  contextDataPromise ??= Promise.all([
    import("./data/condition-guidance.json"),
    import("./data/diagnostic-chains.json"),
    import("./data/practice-questions.json"),
    import("./data/tests.json"),
    import("./data/pretest-assumptions.json"),
    import("./data/clinical-modifiers.json"),
  ]).then(
    ([
      guidanceModule,
      chainsModule,
      practiceModule,
      testsModule,
      assumptionsModule,
      modifiersModule,
    ]) => {
      curatedAssumptions = assumptionsModule.default as PretestAssumption[];
      curatedModifiers = modifiersModule.default as ClinicalModifier[];
      conditionGuidance = guidanceModule.default as ConditionGuidance[];
      practiceQuestions = practiceModule.default as PracticeQuestion[];
      curatedTests = testsModule.default as DiagnosticTest[];
      diagnosticChains = chainsModule.default as DiagnosticChain[];
    },
  );
  try {
    await contextDataPromise;
  } finally {
    contextDataPromise = null;
  }
}
let physicalSystems: PhysicalSystem[] = [];
let physicalConditions: PhysicalCondition[] = [];
let physicalFindings: PhysicalFinding[] = [];
let examModule: typeof import("./ui/physicalExam") | undefined;
let exam: ReturnType<typeof import("./ui/physicalExam").mountPhysicalExam> | undefined;

async function ensurePhysicalFindings(): Promise<void> {
  examModule ??= await import("./ui/physicalExam");
  physicalSystems = examModule.systems;
  physicalConditions = examModule.conditions;
  physicalFindings = examModule.findings;
}
let unreadableSession: string | null | undefined;
let state: CalculatorState = loadState(raw => { unreadableSession = raw; });
let pendingTest: DiagnosticTest | undefined;
let modifierDraft = false;
// Examples select a view of /rechner/, not a separate document. Keep old shared URLs working.
function exampleFragment() {
  const params = new URLSearchParams(location.hash.slice(1));
  return params.size === 1 ? params.get("beispiel") : null;
}
const directPractice = new URLSearchParams(location.hash.slice(1)).has("praxis");
const topic = directPractice ? undefined : topicLink();
const hashExamples = new URLSearchParams(location.hash.slice(1));
const oldExamples = new URLSearchParams(location.search).getAll("beispiel");
const requestedExample = directPractice || topic ? null :
  hashExamples.has("beispiel") ? exampleFragment() ?? "" :
  oldExamples.length > 1 ? "" : oldExamples[0] ?? null;
const example = diagnosticExamples.find(item => item.slug === requestedExample);
const heartSoundExample = requestedExample === "herzton";
const invalidExample = requestedExample !== null && !example && !heartSoundExample;
if (example) state.appMode = "diagnostic-tests";
if (heartSoundExample) state.appMode = "physical-exam";
let selectedCatalogRowKey = "";
let visibleCatalogRows: CatalogRow[] = [];
let catalogFiltersLoaded = false;
let renderFrame: number | null = null;
let fullRenderQueued = false;
let resizeFrame: number | null = null;
let catalogPage = 0;
let catalogTools: typeof import("./app/catalog") | null = null;
let catalogPromise: Promise<void> | null = null;
const CATALOG_PAGE_SIZE = 50;
const CATALOG_FILTER_KEY = "likelihood-ratio-rechner-catalog-filters-v1";

const app = document.querySelector<HTMLDivElement>("#app");
if (!app) throw new Error("App root not found.");

app.innerHTML = `
  <main class="app tool-page" id="inhalt" tabindex="-1">
    <header class="hero">
      <div class="tool-heading">
        <h1>Likelihood-Ratio-Rechner</h1>
        <div class="hero-actions">
          <button id="drawerOpenButton" class="menu-button" type="button" title="Administration" aria-label="Administration" aria-controls="adminDrawer" aria-expanded="false"><span>Administration</span></button>
        </div>
      </div>
      <section class="disclaimer-box" aria-labelledby="disclaimerTitle">
        <div class="disclaimer-summary">
          <p id="disclaimerTitle">Lehrwerkzeug für Fachpersonal. Keine Diagnose- oder Therapieentscheidung.</p>
          <button id="disclaimerToggleButton" class="secondary-button compact-button" type="button" title="Hinweise zur Nutzung" aria-expanded="false" aria-controls="disclaimerContent">
            <span aria-hidden="true" id="disclaimerToggleIcon">+</span>
            <span id="disclaimerToggleLabel">Details anzeigen</span>
          </button>
        </div>
        <div id="disclaimerContent" class="disclaimer-content hidden">
          <p class="lead">Entscheidend ist die Wahrscheinlichkeit vor dem Test. Sie hängt von Beschwerden, Risikofaktoren und der untersuchten Gruppe ab. Studienwerte und unvalidierte Annahmen sind gekennzeichnet. Die fachliche Prüfung der Daten ist noch nicht abgeschlossen. Korrekturen an likelihood@engert.me.</p>
          <div class="notice" role="note">Dieses Tool ist ein Lehr- und Referenzangebot und ersetzt keine klinische Beurteilung. Insbesondere präanalytische Faktoren wie interferierende Medikamente, Begleiterkrankungen und Testbedingungen können die Aussagekraft der Tests signifikant beeinflussen.</div>
        </div>
      </section>
    </header>

    <div id="caseFinder"></div>
    <div class="clinical-path">
      <span class="clinical-origin"><a href="https://piav.engert.me/symptome/" referrerpolicy="no-referrer" title="Symptome und Befunde in TANTE PIAV erkunden">Symptom</a> <span>→ Verdachts<wbr>diagnose</span></span>
      <nav class="mode-tabs" role="tablist" aria-label="Verdachtsdiagnose prüfen">
        <button id="physicalModeTab" type="button" role="tab" aria-controls="physicalExamGrid" data-mode-tab="physical-exam">Körperliche Untersuchung</button>
        <span aria-hidden="true">→</span>
        <button id="diagnosticModeTab" type="button" role="tab" aria-controls="calculatorGrid" data-mode-tab="diagnostic-tests"><span id="ifNeeded">Bei Bedarf:</span> Diagnostische Tests</button>
      </nav>
    </div>

    <aside id="storageWarning" class="message error hidden" role="alert">
      <span id="storageWarningText"></span>
      <button type="button" id="backupSession" hidden>Original sichern</button>
    </aside>
    <p id="loadingStatus" class="muted" role="status">Daten werden geladen …</p>
    <section class="calculator-grid hidden" id="calculatorGrid" role="tabpanel" aria-labelledby="diagnosticModeTab">
      <div class="calculator-column calculator-column-primary">
      <section class="card settings-card" aria-labelledby="settingsTitle">
        <div class="section-heading-row finder-title">
          <h2 id="settingsTitle" tabindex="-1">Testauswahl</h2>
          <a class="finder-jump" href="#nomogramCard" id="jumpResult">Nomogramm ↓</a>
          <button type="button" class="secondary-button compact-button" id="toTestCompare">LR-Vergleich ↓</button>
        </div>
        <div id="practicePanel" class="practice-panel">
          <div class="finder-modes" role="group" aria-label="Zugang zur Testauswahl">
            <button type="button" data-finder="areas" aria-pressed="true">A · Gebiete</button>
            <button type="button" data-finder="search" aria-pressed="false">B · Suche</button>
            <button type="button" data-finder="questions" aria-pressed="false">C · Fragen</button>
          </div>
          <div id="finderAreas" role="group" aria-label="Fachgebiete"></div>
          <details id="finderCases">
            <summary>Ambulante Pneumologie · 4 Praxisfragen</summary>
          </details>
          <div id="finderSearch" hidden>
            <label class="finder-query"><input type="search" id="testQuery" autocomplete="off" placeholder="z. B. Atemnot, D-Dimer, ARR" aria-label="Beschwerde, Erkrankung oder Test"></label>
            <p class="finder-info" id="matchCount" role="status"></p>
            <div class="finder-list" id="testHits"></div>
          </div>
          <div class="field" id="questionField" hidden>
            <label for="questionSelect">Klinische Frage</label>
            <select id="questionSelect"></select>
            <p id="questionIndication" class="finder-info"></p>
          </div>
          <div class="field" id="conditionField">
            <label for="conditionSelect">Erkrankung</label>
            <select id="conditionSelect"></select>
          </div>
          <div class="finder-context">
            <label>Setting<select id="settingSelect" aria-label="Setting"></select></label>
            <label id="contextField">Anlass<select id="contextSelect" aria-label="Anlass"></select></label>
          </div>
          <div class="finder-tests-heading">
            <label for="testSelect" id="testCount">Diagnostische Tests</label>
            <button id="finderDensity" type="button" class="compact-button"></button>
          </div>
          <select id="testSelect" hidden></select>
          <div class="finder-list" id="testRows" role="group" aria-labelledby="testCount"></div>
          <a id="thyroidSymptoms" href="./hypothyreose/" hidden>Verdacht auf Hypothyreose: Symptome im Nomogramm vergleichen</a>
          <div id="practiceSteps"></div>
        </div>
      </section>
      <section class="card context-card" aria-label="Prätest und Einflussfaktoren">
        <div class="scenario-banner hidden" id="scenarioBanner"></div>
        <div class="mismatch-warning hidden" id="mismatchWarning"></div>
        <div class="pretest-status" id="pretestStatus"></div>
        <div class="pretest-estimate-panel" id="pretestEstimatePanel"></div>
        <div class="field modifier-field">
          <div class="section-heading-row compact-heading">
            <label>Klinische Modifikatoren</label>
            <button id="toggleModifierListButton" class="secondary-button compact-button" type="button">Mehr anzeigen</button>
          </div>
          <div id="modifierOptions" class="modifier-options"></div>
          <div id="modifierSummary" class="modifier-summary muted"></div>
          <button id="applyModifiedPretestButton" class="secondary-button hidden" type="button">Modifizierte Prätestwahrscheinlichkeit übernehmen</button>
        </div>
        <div class="metric-grid" aria-label="Likelihood-Ratios">
          <div class="metric"><span class="label">LR+</span><span class="value" id="lrPositive">–</span></div>
          <div class="metric"><span class="label">LR−</span><span class="value" id="lrNegative">–</span></div>
        </div>
        <div class="button-row">
          <button id="copySummaryButton" class="primary-button" type="button">Kurzbericht kopieren</button>
          <button id="resetButton" type="button">Rechnung zurücksetzen</button>
        </div>
        <p class="message hidden" id="actionMessage" role="status"></p>
      </section>

      <section class="card" id="testCompare" tabindex="-1" aria-label="LR-Vergleich diagnostischer Tests"></section>
      <section class="card" id="resultsCard" aria-labelledby="resultsTitle" tabindex="-1">
        <div class="section-heading-row compact-heading">
          <h2 id="resultsTitle">Ergebnisse</h2>
          <span class="calculation-mode-badge" id="calculationModeBadge">Bayes-Berechnung</span>
        </div>
        <div class="bars">
          <div>
            <div class="bar-heading"><span>Prätest</span><span id="pretestValue">–</span></div>
            <div class="bar-track" aria-hidden="true"><div class="bar pretest" id="pretestBar"></div></div>
          </div>
          <div>
            <div class="bar-heading"><span>Nach positivem Ergebnis</span><span id="postPositiveValue">–</span></div>
            <div class="bar-track" aria-hidden="true"><div class="bar positive" id="postPositiveBar"></div></div>
          </div>
          <div>
            <div class="bar-heading"><span>Nach negativem Ergebnis</span><span id="postNegativeValue">–</span></div>
            <div class="bar-track" aria-hidden="true"><div class="bar negative" id="postNegativeBar"></div></div>
          </div>
        </div>
        <div class="calculation-unavailable hidden" id="calculationUnavailable"></div>
        <div class="interpretation" id="interpretation">–</div>
        <div class="cohort-explanation" id="cohortExplanation"></div>
        <div class="modifier-impact hidden" id="resultModifierImpact"></div>
      </section>

      </div>
      <div class="calculator-column calculator-column-secondary">
      <section class="card nomogram-card" id="nomogramCard" aria-labelledby="nomogramTitle" tabindex="-1">
        <input id="nomogramSizeToggle" class="nomogram-size-toggle" type="checkbox">
        <div class="section-heading-row">
          <h2 id="nomogramTitle">Nomogramm</h2>
          <label for="nomogramSizeToggle" class="secondary-button compact-button nomogram-toggle">
            <span class="toggle-small">Nomogramm auf ganzer Breite</span>
            <span class="toggle-large">Normal anzeigen</span>
          </label>
        </div>
        <div class="lr-current">
          <strong id="nomogramProfile"></strong>
          <a class="finder-back" href="#settingsTitle">Test ändern ↑</a>
        </div>
        <div class="field" id="profileField">
          <label for="profileSelect">Evidenzprofil / Quelle</label>
          <select id="profileSelect"></select>
        </div>
        <div class="field chart-prior">
          <label for="pretestRange">Prätestwahrscheinlichkeit (%)</label>
          <div class="pretest-control">
            <div class="range-with-marker" id="pretestRangeWrap">
              <input id="pretestRange" type="range" min="0" max="100" step="any">
              <button id="pretestSuggestionMarker" class="pretest-suggestion-marker" type="button" aria-label="Vorgeschlagene Prätestwahrscheinlichkeit übernehmen"></button>
            </div>
            <input id="pretestNumber" class="pretest-number-input" type="text" inputmode="decimal" autocomplete="off" aria-label="Prätestwahrscheinlichkeit in Prozent" aria-describedby="pretestSuggestionHint pretestInputError">
          </div>
          <p id="pretestInputError" class="warning" role="status"></p><p class="pretest-suggestion-hint" id="pretestSuggestionHint"></p>
          <button id="useExamplePretestButton" class="secondary-button compact-button hidden" type="button">Lehrbeispiel mit 5 % verwenden</button>
        </div>
        <p id="applicabilityNote" class="notice hidden"></p>
        <section id="probabilitySummary" class="probability-summary hidden" aria-label="Wahrscheinlichkeiten im Vergleich">
          <span id="summaryTest"></span>
          <div><span>Prätest</span><strong id="summaryPre"></strong></div>
          <button type="button" aria-controls="nomogramPositive" aria-pressed="true"><span>Positiv</span><strong id="summaryPositive"></strong></button>
          <button type="button" aria-controls="nomogramNegative" aria-pressed="false"><span>Negativ</span><strong id="summaryNegative"></strong></button>
        </section>
        <p id="nomogramExampleNote" class="nomogram-example-note hidden"></p>
        <div class="calculation-unavailable hidden" id="nomogramUnavailable" role="status"></div>
        <div id="profileCategories"></div>
        <div class="nomogram-panels">
          <section class="nomogram-panel" aria-labelledby="nomogramPositiveTitle">
            <h3 id="nomogramPositiveTitle">Positives Testergebnis (LR+)</h3>
            <canvas id="nomogramPositive" width="720" height="405" aria-label="Fagan-Nomogramm für positives Testergebnis">Prätestwahrscheinlichkeit, LR+ und Posttestwahrscheinlichkeit werden zusätzlich in der Ergebniskarte als Text angezeigt.</canvas>
          </section>
          <section class="nomogram-panel" aria-labelledby="nomogramNegativeTitle">
            <h3 id="nomogramNegativeTitle">Negatives Testergebnis (LR−)</h3>
            <canvas id="nomogramNegative" width="720" height="405" aria-label="Fagan-Nomogramm für negatives Testergebnis">Prätestwahrscheinlichkeit, LR− und Posttestwahrscheinlichkeit werden zusätzlich in der Ergebniskarte als Text angezeigt.</canvas>
          </section>
        </div>
        <div class="uncertainty-summary hidden" id="uncertaintySummary">
          <strong>Nachtestwerte im Szenario</strong>
          <div class="result-ranges">
            <span>Positiv <b id="positiveRange"></b></span>
            <span>Negativ <b id="negativeRange"></b></span>
          </div>
          <p id="rangeBasis"></p>
        </div>
        <details class="evidence-disclosure result-evidence">
          <summary id="resultEvidenceLabel">Quelle und Grenzen</summary>
          <div id="resultEvidence"></div>
        </details>
        <p id="printEvidence" class="muted"></p>
        <div class="result-jumps">
          <button type="button" class="secondary-button compact-button" id="toResults">Ergebnis einordnen</button>
          <button type="button" class="secondary-button compact-button" id="backToTestCompare">Zum LR-Vergleich</button>
        </div>
        <div class="modifier-impact hidden" id="nomogramModifierImpact"></div>
        <details class="nomogram-guide evidence-disclosure">
          <summary>Wie lese ich das Nomogramm?</summary>
          <p>Links steht die Wahrscheinlichkeit vor dem Test. Die Linie führt über die Likelihood Ratio (LR) in der Mitte zur Wahrscheinlichkeit nach dem Test. Beide äußeren Skalen steigen nach oben. Die mittlere Skala passt sich dem Ausgangswert an.</p>
          <p><a href="../wissen/fagan-nomogramm/">Fagan-Nomogramm am Beispiel lesen</a> · <a href="../wissen/nachtestwahrscheinlichkeit/">Rechenweg nachvollziehen</a></p>
        </details>
      </section>

      <section class="card decision-card" id="decisionModifierCard" aria-labelledby="decisionModifierTitle">
        <h2 id="decisionModifierTitle">Welche Information verändert die Entscheidung am stärksten?</h2>
        <div id="decisionModifierContent"></div>
      </section>

      <section class="card diagnostic-chain-card" id="diagnosticChainCard" aria-labelledby="diagnosticChainTitle">
        <div class="section-heading-row chain-title-row">
          <h2 id="diagnosticChainTitle">Diagnostikketten</h2>
          <label class="chain-select-label" for="diagnosticChainSelect">
            <span>Beispiel wählen</span>
            <select id="diagnosticChainSelect"></select>
          </label>
        </div>
        <p id="diagnosticChainContext" class="muted hidden"></p>
        <div id="diagnosticChainsPanel"></div>
      </section>

      <aside class="side-column">
        <section class="card" id="detailsCard" aria-labelledby="detailsTitle">
          <h2 id="detailsTitle">Zahlen, Herkunft und Begründung</h2>
          <details class="evidence-disclosure" id="calculationDetails">
            <summary>Rechenwerte und Befundinterpretation</summary>
            <div class="details" id="details"></div>
          </details>
          <div id="evidencePanel"></div>
        </section>
        <section class="card condition-guidance-card" id="conditionGuidanceCard" aria-labelledby="conditionGuidanceTitle">
          <h2 id="conditionGuidanceTitle">Weiterführende Informationen</h2>
          <div id="conditionGuidanceContent"></div>
        </section>
      </aside>
      </div>
    </section>

    <section class="hidden" id="physicalExamGrid" role="tabpanel" aria-labelledby="physicalModeTab"></section>
    <dialog id="adminDrawer" class="admin-drawer" aria-labelledby="drawerTitle">
      <div class="drawer-header">
        <div>
          <h2 id="drawerTitle">Daten verwalten</h2>
          <p class="muted">Eigene Inhalte bleiben lokal im Browser, bis du sie exportierst.</p>
        </div>
        <button id="drawerCloseButton" type="button" autofocus aria-label="Datenverwaltung schließen">×</button>
      </div>

      <nav class="admin-tabs" aria-label="Verwaltungsbereiche">
        <button type="button" data-admin-mode="data">Übersicht</button>
        <button type="button" data-admin-mode="catalog">Datenkatalog</button>
        <button type="button" data-admin-mode="test">Test</button>
        <button type="button" data-admin-mode="profile">Evidenzprofil</button>
        <button type="button" data-admin-mode="assumption">Prätest</button>
        <button type="button" data-admin-mode="modifier">Modifikator</button>
        <button type="button" data-admin-mode="scenario">Szenario</button>
      </nav>

      <section class="admin-panel" data-panel="data">
        <h3>Datenübersicht</h3>
        <p class="muted">Hier kannst du kuratierte und eigene Werte ansehen. Änderungen werden als lokale eigene Daten gespeichert, nicht als stilles Überschreiben kuratierter Quellen.</p>
        <div class="admin-filter-grid">
          <div class="field"><label for="adminSettingSelect">Setting</label><select id="adminSettingSelect"></select></div>
          <div class="field"><label for="adminConditionSelect">Erkrankung</label><select id="adminConditionSelect"></select></div>
          <div class="field"><label for="adminTestSelect">Diagnostischer Test</label><select id="adminTestSelect"></select></div>
          <div class="field"><label for="adminProfileSelect">Evidenzprofil</label><select id="adminProfileSelect"></select></div>
        </div>
        <div id="adminOverview" class="admin-overview"></div>
        <div class="button-row">
          <button id="useOverviewSelectionButton" class="secondary-button" type="button">Auswahl im Rechner nutzen</button>
          <button id="copyPretestToFormButton" type="button">Prätest-Annahme korrigieren</button>
          <button id="copyTestToFormButton" type="button">Test kopieren</button>
          <button id="copyProfileToFormButton" type="button">Evidenzprofil korrigieren</button>
        </div>
        <div class="evidence-divider" aria-hidden="true"></div>
        <h3>Import, Export und lokale Daten</h3>
        <p id="customDataSummary" class="muted"></p>
        <div class="button-row">
          <button id="exportButton" class="secondary-button" type="button">JSON exportieren</button>
          <button id="importButton" type="button">JSON importieren</button>
          <input id="importFile" class="hidden" type="file" accept="application/json,.json">
          <button id="clearCustomButton" class="danger-button" type="button">Eigene Daten löschen</button>
        </div>
      </section>

      <section class="admin-panel" data-panel="catalog">
        <div class="section-heading-row">
          <h3>Datenkatalog</h3>
          <button id="catalogFullscreenButton" class="secondary-button compact-button" type="button">Vollbildmodus</button>
        </div>
        <p class="muted">Korrekturen bleiben lokale Vorschläge. Eine Quellenangabe ersetzt keine fachliche Freigabe.</p>
        <div class="admin-filter-grid">
          <div class="field full"><label for="catalogSearchInput">Textsuche</label><input id="catalogSearchInput" type="search" autocomplete="off" spellcheck="false" placeholder="Erkrankung, Test, Quelle, Setting, Begründung ..."></div>
          <div class="field"><label for="catalogDomainFilter">Datenbereich</label><select id="catalogDomainFilter"><option value="all">Alle</option><option value="diagnostic-tests">Diagnostische Tests</option><option value="physical-exam">Körperliche Untersuchung</option></select></div>
          <div class="field"><label for="catalogConditionFilter">Erkrankung</label><select id="catalogConditionFilter"></select></div>
          <div class="field"><label for="catalogSettingFilter">Setting</label><select id="catalogSettingFilter"></select></div>
          <div class="field"><label for="catalogTestFilter">Test</label><select id="catalogTestFilter"></select></div>
          <div class="field"><label for="catalogStatusFilter">Datenstatus</label><select id="catalogStatusFilter"><option value="all">Alle</option><option value="curated">Kuratierte Daten</option><option value="custom">Eigene Daten</option><option value="scenario">Szenarien</option></select></div>
          <div class="field"><label for="catalogReviewFilter">Prüfstatus</label><select id="catalogReviewFilter"><option value="all">Alle</option><option value="needs-review">Prüfung ausstehend</option><option value="reviewed">Geprüft</option><option value="draft">Entwurf</option></select></div>
          <div class="field"><label for="catalogQualityFilter">Evidenzqualität</label><select id="catalogQualityFilter"><option value="all">Alle</option><option value="high">Hoch</option><option value="moderate">Moderat</option><option value="low">Niedrig</option><option value="expert-opinion">Expertenschätzung</option><option value="unclear">Unklar</option></select></div>
          <div class="field"><label for="catalogCompletenessFilter">Vollständigkeit</label><select id="catalogCompletenessFilter"><option value="all">Alle</option><option value="complete">Vollständig</option><option value="partial">Teilweise</option><option value="minimal">Minimal</option></select></div>
          <div class="field"><label for="catalogSortSelect">Sortierung</label><select id="catalogSortSelect"><option value="condition">Erkrankung</option><option value="setting">Setting</option><option value="test">Test</option><option value="lrPositive">LR+</option><option value="lrNegative">LR−</option><option value="reviewStatus">Reviewstatus</option></select></div>
        </div>
        <div class="catalog-options">
          <label><input id="catalogAllColumns" type="checkbox">Alle Spalten</label>
          <button type="button" class="secondary-button compact-button" id="catalogClear">Filter zurücksetzen</button>
        </div>
        <div class="catalog-table-wrap" role="region" aria-label="Katalogtreffer" tabindex="0">
          <table class="catalog-table" aria-label="Dateneinträge">
            <thead>
              <tr>
                <th>Eintrag</th>
                <th>Erkrankung</th>
                <th>Setting</th>
                <th>Prätest</th>
                <th>Modifikator</th>
                <th>Test</th>
                <th>Evidenzprofil</th>
                <th>Cut-off</th>
                <th>Sens.</th>
                <th>Spez.</th>
                <th>LR+</th>
                <th>LR−</th>
                <th>PPV/NPV</th>
                <th>Review</th>
                <th>Qualität</th>
                <th>Vollst.</th>
                <th>Quelle</th>
                <th>Begründung / Grenzen</th>
                <th>Aktionen</th>
              </tr>
            </thead>
            <tbody id="catalogTableBody"></tbody>
          </table>
        </div>
        <div class="catalog-pagination" aria-label="Seitennavigation des Datenkatalogs">
          <button id="catalogPreviousPageButton" type="button">Vorherige Seite</button>
          <span id="catalogPageStatus"></span>
          <button id="catalogNextPageButton" type="button">Weiter</button>
        </div>
        <aside id="catalogDetailPanel" class="catalog-detail-panel" tabindex="-1" aria-label="Eintrag im Detail"></aside>
        <div class="button-row">
          <button id="markCatalogNeedsReviewButton" type="button">Zur Prüfung vormerken</button>
          <button id="markCatalogReviewedButton" class="secondary-button" type="button">Lokal als geprüft markieren</button>
        </div>
      </section>

      <section class="admin-panel" data-panel="test">
        <h3>Neuen Test anlegen</h3>
        <p class="muted">Ein Test beschreibt das diagnostische Verfahren. Testgüte wird separat als Evidenzprofil gespeichert.</p>
        <div class="editor-grid">
          <div class="field full"><label for="customTestName">Name</label><input id="customTestName" value="Eigener Test"></div>
          <div class="field"><label for="customTestCategory">Kategorie</label><input id="customTestCategory" value="Eigene Tests"></div>
          <div class="field"><label for="customTestCondition">Krankheitsbild</label><input id="customTestCondition" value="Eigene Fragestellung"></div>
          <div class="field full"><label for="customTestDescription">Beschreibung</label><textarea id="customTestDescription" placeholder="Bitte beschreiben, wofür dieser Test genutzt wird."></textarea></div>
        </div>
        <button id="saveCustomTestButton" class="primary-button" type="button">Weiter zum Evidenzprofil</button>
        <p class="message hidden" id="customTestMessage" role="status"></p>
      </section>

      <section class="admin-panel" data-panel="profile">
        <h3>Evidenzprofil hinzufügen</h3>
        <p class="muted">Nutze diese Option, wenn eine Quelle, Population, Methode oder ein Cut-off eigene Testgütewerte liefert.</p>
        <div class="editor-grid">
          <div class="field full"><label for="profileTestSelect">Zu welchem Test?</label><select id="profileTestSelect"></select></div>
          <div class="field full"><label for="profileLabel">Profilname</label><input id="profileLabel" value="Eigenes Evidenzprofil"></div>
          <div class="field"><label for="profileMethod">Methode</label><input id="profileMethod" value="Lokale Methode"></div>
          <div class="field"><label for="profileCutoff">Cut-off</label><input id="profileCutoff" value="Lokal definiert"></div>
          <div class="field full"><label for="profileProcedure">Kurz-Durchführung</label><input id="profileProcedure" value="Nach lokalem Laborprotokoll durchführen."></div>
          <div class="field"><label for="profileSensitivity">Sensitivität (%)</label><input id="profileSensitivity" type="number" min="0" max="100" step="any" placeholder="0 bis 100"></div>
          <div class="field"><label for="profileSpecificity">Spezifität (%)</label><input id="profileSpecificity" type="number" min="0" max="100" step="any" placeholder="0 bis 100"></div>
          <div class="field full"><label for="profilePopulation">Population</label><textarea id="profilePopulation" placeholder="Bitte Population beschreiben."></textarea></div>
          <div class="field full"><label for="profileRationale">Begründung</label><textarea id="profileRationale" placeholder="Bitte begründen, warum dieses Evidenzprofil verwendet wird."></textarea></div>
          <div class="field full"><label for="profileLimitations">Grenzen</label><textarea id="profileLimitations" placeholder="Bitte Grenzen, Präanalytik und Cut-off-Abhängigkeit beschreiben."></textarea></div>
          <div class="field"><label for="profileSourceTitle">Quellentitel</label><input id="profileSourceTitle" placeholder="Eigene Quelle"></div>
          <div class="field"><label for="profileSourceYear">Jahr</label><input id="profileSourceYear" type="number" min="1900" placeholder="JJJJ"></div>
          <div class="field full"><label for="profileSourceUrl">Quellen-URL</label><input id="profileSourceUrl" type="url" placeholder="https://doi.org/…"></div>
          <div class="field full"><label for="profileSourceNote">Quellennotiz</label><textarea id="profileSourceNote" placeholder="Bitte Quelle und Übertragbarkeit kurz erklären."></textarea></div>
        </div>
        <p class="preview-box" id="profilePreview"></p>
        <button id="saveProfileButton" class="primary-button" type="button">Evidenzprofil speichern</button>
        <p class="message hidden" id="profileMessage" role="status"></p>
      </section>

      <section class="admin-panel" data-panel="assumption">
        <h3>Prätest-Annahme hinzufügen</h3>
        <div class="editor-grid">
          <div class="field"><label for="customAssumptionCondition">Krankheitsbild</label><input id="customAssumptionCondition" value="Eigene Fragestellung"></div>
          <div class="field"><label for="customAssumptionSetting">Setting</label><input id="customAssumptionSetting" value="Eigene Praxis"></div>
          <div class="field"><label for="customAssumptionSettingId">Setting-ID</label><input id="customAssumptionSettingId" value="eigene-praxis"></div>
          <div class="field"><label for="customAssumptionEvidenceLevel">Evidenzlevel</label><select id="customAssumptionEvidenceLevel"><option value="direct">Direkte Setting-Daten</option><option value="fallback">Allgemeine Erkrankungsannahme</option></select></div>
          <div class="field"><label for="customAssumptionProbability">Wahrscheinlichkeit (%)</label><input id="customAssumptionProbability" type="number" min="0" max="100" step="any" placeholder="0 bis 100"></div>
          <div class="field"><label for="customAssumptionRange">Spanne (%)</label><input id="customAssumptionRange" placeholder="z. B. 5–20"></div>
          <div class="field full"><label for="customAssumptionPopulation">Population</label><textarea id="customAssumptionPopulation" placeholder="Bitte Patientengruppe beschreiben."></textarea></div>
          <div class="field full"><label for="customAssumptionRationale">Begründung</label><textarea id="customAssumptionRationale" placeholder="Bitte erklären, warum diese Ausgangswahrscheinlichkeit plausibel ist."></textarea></div>
          <div class="field full"><label for="customAssumptionLimitations">Grenzen</label><textarea id="customAssumptionLimitations" placeholder="Bitte Grenzen und Übertragbarkeit beschreiben."></textarea></div>
          <div class="field"><label for="customAssumptionSourceTitle">Quellentitel</label><input id="customAssumptionSourceTitle" placeholder="Lokale Annahme"></div>
          <div class="field"><label for="customAssumptionSourceYear">Jahr</label><input id="customAssumptionSourceYear" type="number" min="1900" placeholder="JJJJ"></div>
          <div class="field full"><label for="customAssumptionSourceUrl">Quellen-URL</label><input id="customAssumptionSourceUrl" type="url" placeholder="https://doi.org/…"></div>
          <div class="field full"><label for="customAssumptionSourceNote">Quellennotiz</label><textarea id="customAssumptionSourceNote" placeholder="Bitte Quelle, lokale Daten oder Expertenschätzung kurz erklären."></textarea></div>
        </div>
        <button id="saveCustomAssumptionButton" class="primary-button" type="button">Prätest-Annahme speichern</button>
        <p class="message hidden" id="customAssumptionMessage" role="status"></p>
      </section>

      <section class="admin-panel" data-panel="modifier">
        <h3>Klinischen Modifikator hinzufügen</h3>
        <p class="muted">Eigene Angaben sind klinische Hinweise. Auch eine dokumentierte LR oder ein Faktor verändert die Rechnung nicht automatisch.</p>
        <div class="editor-grid">
          <div class="field full"><label for="modifierConditionSelect">Erkrankung</label><select id="modifierConditionSelect"></select></div>
          <div class="field full"><label for="modifierLabel">Bezeichnung</label><input id="modifierLabel" placeholder="Eigener klinischer Modifikator"></div>
          <div class="field"><label for="modifierCategory">Kategorie</label><select id="modifierCategory"><option>Symptom</option><option>Klinisches Zeichen</option><option>Anamnese</option><option>Kontext</option><option>Labor/Vorbefund</option></select></div>
          <div class="field"><label for="modifierDirection">Richtung</label><select id="modifierDirection"><option value="increases">Erhöht Wahrscheinlichkeit</option><option value="decreases">Senkt Wahrscheinlichkeit</option><option value="uncertain">Unklar</option></select></div>
          <div class="field"><label for="modifierLikelihoodRatio">LR (optional)</label><input id="modifierLikelihoodRatio" type="number" min="0" step="any" placeholder="leer lassen"></div>
          <div class="field"><label for="modifierProbabilityFactor">Faktor (alternativ)</label><input id="modifierProbabilityFactor" type="number" min="0" step="any" placeholder="leer lassen"></div>
          <div class="field full"><label for="modifierRationale">Begründung</label><textarea id="modifierRationale" placeholder="Bitte erklären, warum dieser Modifikator die Prätestwahrscheinlichkeit verändert."></textarea></div>
          <div class="field full"><label for="modifierLimitations">Grenzen</label><textarea id="modifierLimitations" placeholder="Bitte Grenzen und Übertragbarkeit beschreiben."></textarea></div>
          <div class="field"><label for="modifierSourceTitle">Quellentitel</label><input id="modifierSourceTitle" placeholder="Lokale Annahme"></div>
          <div class="field"><label for="modifierSourceYear">Jahr</label><input id="modifierSourceYear" type="number" min="1900" placeholder="JJJJ"></div>
          <div class="field full"><label for="modifierSourceUrl">Quellen-URL</label><input id="modifierSourceUrl" type="url" placeholder="https://doi.org/…"></div>
          <div class="field full"><label for="modifierSourceNote">Quellennotiz</label><textarea id="modifierSourceNote" placeholder="Bitte Quelle oder klinische Begründung kurz erklären."></textarea></div>
        </div>
        <button id="saveModifierButton" class="primary-button" type="button">Modifikator speichern</button>
        <p class="message hidden" id="modifierMessage" role="status"></p>
      </section>

      <section class="admin-panel" data-panel="scenario">
        <h3>Abweichendes Szenario speichern</h3>
        <p class="muted">Ein Szenario überschreibt keine Quelle. Es markiert bewusst, warum du andere Werte als das aktive Evidenzprofil nutzt.</p>
        <div class="editor-grid">
          <div class="field full"><label for="scenarioLabel">Szenarioname</label><input id="scenarioLabel" value="Eigenes Szenario"></div>
          <div class="field"><label for="scenarioSensitivity">Sensitivität (%)</label><input id="scenarioSensitivity" type="number" min="0" max="100" step="any" value="90"></div>
          <div class="field"><label for="scenarioSpecificity">Spezifität (%)</label><input id="scenarioSpecificity" type="number" min="0" max="100" step="any" value="80"></div>
          <div class="field full"><label for="scenarioProcedure">Kurz-Durchführung</label><input id="scenarioProcedure" value="Wie aktives Evidenzprofil, lokal angepasst."></div>
          <div class="field full"><label for="scenarioReason">Grund der Abweichung</label><textarea id="scenarioReason" placeholder="Bitte beschreiben, warum dieses Szenario vom gewählten Evidenzprofil abweicht."></textarea></div>
        </div>
        <p class="preview-box" id="scenarioPreview"></p>
        <button id="saveScenarioButton" class="primary-button" type="button">Szenario speichern</button>
        <p class="message hidden" id="scenarioMessage" role="status"></p>
      </section>
    </dialog>
  </main>
`;


const $ = <T extends HTMLElement>(id: string): T => {
  const element = document.getElementById(id);
  if (!element) throw new Error(`Element #${id} not found.`);
  return element as T;
};

const controls = {
  diagnosticModeTab: $<HTMLButtonElement>("diagnosticModeTab"),
  physicalModeTab: $<HTMLButtonElement>("physicalModeTab"),
  physicalExamGrid: $("physicalExamGrid"),
  settingSelect: $<HTMLSelectElement>("settingSelect"),
  disclaimerToggleButton: $<HTMLButtonElement>("disclaimerToggleButton"),
  disclaimerToggleIcon: $("disclaimerToggleIcon"),
  disclaimerToggleLabel: $("disclaimerToggleLabel"),
  disclaimerContent: $("disclaimerContent"),
  conditionSelect: $<HTMLSelectElement>("conditionSelect"),
  testSelect: $<HTMLSelectElement>("testSelect"),
  profileSelect: $<HTMLSelectElement>("profileSelect"),
  scenarioBanner: $("scenarioBanner"),
  mismatchWarning: $("mismatchWarning"),
  pretestStatus: $("pretestStatus"),
  pretestEstimatePanel: $("pretestEstimatePanel"),
  pretestRange: $<HTMLInputElement>("pretestRange"),
  pretestRangeWrap: $("pretestRangeWrap"),
  pretestNumber: $<HTMLInputElement>("pretestNumber"),
  pretestSuggestionMarker: $<HTMLButtonElement>("pretestSuggestionMarker"),
  pretestSuggestionHint: $("pretestSuggestionHint"),
  modifierOptions: $("modifierOptions"),
  modifierSummary: $("modifierSummary"),
  toggleModifierListButton: $<HTMLButtonElement>("toggleModifierListButton"),
  applyModifiedPretestButton: $<HTMLButtonElement>(
    "applyModifiedPretestButton",
  ),
  lrPositive: $("lrPositive"),
  lrNegative: $("lrNegative"),
  pretestValue: $("pretestValue"),
  postPositiveValue: $("postPositiveValue"),
  postNegativeValue: $("postNegativeValue"),
  pretestBar: $("pretestBar"),
  postPositiveBar: $("postPositiveBar"),
  postNegativeBar: $("postNegativeBar"),
  interpretation: $("interpretation"),
  uncertaintySummary: $("uncertaintySummary"),
  calculationUnavailable: $("calculationUnavailable"),
  calculationModeBadge: $("calculationModeBadge"),
  cohortExplanation: $("cohortExplanation"),
  decisionModifierCard: $("decisionModifierCard"),
  decisionModifierContent: $("decisionModifierContent"),
  resultModifierImpact: $("resultModifierImpact"),
  nomogramModifierImpact: $("nomogramModifierImpact"),
  nomogramUnavailable: $("nomogramUnavailable"),
  calculatorGrid: $("calculatorGrid"),
  resultsCard: $("resultsCard"),
  nomogramCard: $("nomogramCard"),
  details: $("details"),
  evidencePanel: $("evidencePanel"),
  conditionGuidanceTitle: $("conditionGuidanceTitle"),
  conditionGuidanceContent: $("conditionGuidanceContent"),
  actionMessage: $("actionMessage"),
  nomogramPositive: $<HTMLCanvasElement>("nomogramPositive"),
  nomogramNegative: $<HTMLCanvasElement>("nomogramNegative"),
  nomogramSizeToggle: $<HTMLInputElement>("nomogramSizeToggle"),
  diagnosticChainSelect: $<HTMLSelectElement>("diagnosticChainSelect"),
  diagnosticChainsPanel: $("diagnosticChainsPanel"),
  drawer: $<HTMLDialogElement>("adminDrawer"),
  drawerOpenButton: $<HTMLButtonElement>("drawerOpenButton"),
  drawerCloseButton: $("drawerCloseButton"),
  customDataSummary: $("customDataSummary"),
  adminSettingSelect: $<HTMLSelectElement>("adminSettingSelect"),
  adminConditionSelect: $<HTMLSelectElement>("adminConditionSelect"),
  adminTestSelect: $<HTMLSelectElement>("adminTestSelect"),
  adminProfileSelect: $<HTMLSelectElement>("adminProfileSelect"),
  catalogSearchInput: $<HTMLInputElement>("catalogSearchInput"),
  catalogDomainFilter: $<HTMLSelectElement>("catalogDomainFilter"),
  catalogConditionFilter: $<HTMLSelectElement>("catalogConditionFilter"),
  catalogSettingFilter: $<HTMLSelectElement>("catalogSettingFilter"),
  catalogTestFilter: $<HTMLSelectElement>("catalogTestFilter"),
  catalogStatusFilter: $<HTMLSelectElement>("catalogStatusFilter"),
  catalogReviewFilter: $<HTMLSelectElement>("catalogReviewFilter"),
  catalogQualityFilter: $<HTMLSelectElement>("catalogQualityFilter"),
  catalogCompletenessFilter: $<HTMLSelectElement>("catalogCompletenessFilter"),
  catalogSortSelect: $<HTMLSelectElement>("catalogSortSelect"),
  catalogFullscreenButton: $<HTMLButtonElement>("catalogFullscreenButton"),
  markCatalogNeedsReviewButton: $<HTMLButtonElement>(
    "markCatalogNeedsReviewButton",
  ),
  markCatalogReviewedButton: $<HTMLButtonElement>("markCatalogReviewedButton"),
  catalogTableBody: $("catalogTableBody"),
  catalogPreviousPageButton: $<HTMLButtonElement>("catalogPreviousPageButton"),
  catalogNextPageButton: $<HTMLButtonElement>("catalogNextPageButton"),
  catalogPageStatus: $("catalogPageStatus"),
  catalogDetailPanel: $("catalogDetailPanel"),
  adminOverview: $("adminOverview"),
  profileTestSelect: $<HTMLSelectElement>("profileTestSelect"),
  modifierConditionSelect: $<HTMLSelectElement>("modifierConditionSelect"),
};

const storageWarning = $("storageWarning");
const temporaryOnly = "Nur in dieser Sitzung verfügbar. Eigene Daten vor dem Schließen als JSON exportieren.";
function showStorageWarning(problem: string) {
  if (!storageWarning.classList.contains("hidden")) return;
  $("storageWarningText").textContent = problem + " " + temporaryOnly;
  storageWarning.classList.remove("hidden");
}
if (unreadableSession !== undefined) {
  showStorageWarning(unreadableSession === null
    ? "Kein Zugriff auf den Browserspeicher."
    : "Gespeicherte Daten nicht lesbar. Das Original bleibt unverändert.");
  if (typeof unreadableSession === "string") {
    const raw = unreadableSession;
    $("backupSession").hidden = false;
    $("backupSession").onclick = () => downloadText("likelihoodmd-original.txt", raw);
  }
}

function persistState(): boolean {
  // Never overwrite unreadable data with startup defaults or an example.
  if (unreadableSession !== undefined) return false;
  const saved = saveState(state);
  if (saved) storageWarning.classList.add("hidden");
  else showStorageWarning("Speichern nicht möglich. Der Browserspeicher ist voll oder gesperrt.");
  return saved;
}

function allTests(): DiagnosticTest[] {
  // An older session can contain a test that was saved before its first profile.
  if (!state.customTests.length) return curatedTests;
  const available = new Set(state.customEvidenceProfiles.map(p => p.testId));
  return [...curatedTests, ...state.customTests.filter(t => t.evidenceProfiles.length || available.has(t.id))];
}

function allProfiles(): EvidenceProfile[] {
  return [
    ...allTests().flatMap((test) => test.evidenceProfiles),
    ...state.customEvidenceProfiles,
  ];
}

function profilesForTest(testId: string): EvidenceProfile[] {
  return allProfiles().filter((profile) => profile.testId === testId);
}

function testMatchesCondition(
  test: DiagnosticTest,
  conditionId: string,
): boolean {
  return conditionIdForTest(test) === conditionId;
}

function preferredTestForCondition(
  conditionId: string,
): DiagnosticTest | undefined {
  const tests = applicableTests(
    allTests(),
    conditionId,
    currentPracticeQuestion(),
    state.selectedSettingId,
  );
  const preferredId = DEFAULT_TEST_BY_CONDITION[conditionId];
  return (
    tests.find(
      (test) =>
        test.id === preferredId && testMatchesCondition(test, conditionId),
    ) ?? tests.find((test) => testMatchesCondition(test, conditionId))
  );
}

function selectDefaultTestForCondition(conditionId: string): void {
  const preferredTest = preferredTestForCondition(conditionId);
  if (!preferredTest) return;
  state.selectedTestId = preferredTest.id;
  const profiles = profilesForTest(preferredTest.id);
  state.selectedEvidenceProfileId =
    profiles.find((profile) => profile.isDefault)?.id ??
    profiles[0]?.id ??
    state.selectedEvidenceProfileId;
}

function allAssumptions(): PretestAssumption[] {
  return [...curatedAssumptions, ...state.customAssumptions];
}

function allModifiers(): ClinicalModifier[] {
  return [...curatedModifiers, ...state.customModifiers];
}

function modifiersForCondition(conditionId: string): ClinicalModifier[] {
  return allModifiers().filter(
    (modifier) =>
      modifier.conditionId === conditionId &&
      modifierApplies(modifier.id, state.selectedTestId),
  );
}

function selectedModifiers(): ClinicalModifier[] {
  const availableIds = new Set(
    modifiersForCondition(state.selectedConditionId).map(
      (modifier) => modifier.id,
    ),
  );
  state.selectedModifierIds = state.selectedModifierIds.filter((id) =>
    availableIds.has(id),
  );
  return modifiersForCondition(state.selectedConditionId).filter((modifier) =>
    state.selectedModifierIds.includes(modifier.id),
  );
}

function conditionIdForLabel(condition: string): string {
  return (
    clinicalConditions.find((candidate) => candidate.label === condition)?.id ??
    clinicalIdFromLabel(condition)
  );
}

function settingIdForLabel(setting: string): string {
  const normalized = setting.toLowerCase();
  if (normalized.includes("hausarzt")) return "hausarztpraxis";
  if (normalized.includes("notaufnahme")) return "klinik-notaufnahme";
  if (normalized.includes("kardiologie")) return "ambulant-kardiologie";
  if (normalized.includes("pneumologie")) return "ambulant-pneumologie";
  if (normalized.includes("endokrinologie")) return "ambulant-endokrinologie";
  if (normalized.includes("diabetologie")) return "ambulant-diabetologie";
  if (normalized.includes("nephrologie") || normalized.includes("hypertonie"))
    return "ambulant-nephrologie";
  return clinicalIdFromLabel(setting || "eigene-praxis");
}

function normalizeAssumption(assumption: PretestAssumption): PretestAssumption {
  return {
    ...assumption,
    conditionId:
      assumption.conditionId ?? conditionIdForLabel(assumption.condition),
    settingId: assumption.settingId ?? settingIdForLabel(assumption.setting),
    evidenceLevel: assumption.evidenceLevel ?? "direct",
  };
}

function normalizedAssumptions(): PretestAssumption[] {
  return allAssumptions().map(normalizeAssumption);
}

function allSettings(): ClinicalSetting[] {
  const settings = new Map<string, ClinicalSetting>();
  clinicalSettings.forEach((setting) => settings.set(setting.id, setting));
  normalizedAssumptions()
    .filter((assumption) => assumption.settingId !== "general")
    .forEach((assumption) => {
      if (
        !settings.has(
          assumption.settingId ?? settingIdForLabel(assumption.setting),
        )
      )
        settings.set(
          assumption.settingId ?? settingIdForLabel(assumption.setting),
          {
            id: assumption.settingId ?? settingIdForLabel(assumption.setting),
            label: assumption.setting,
          },
        );
    });
  return [...settings.values()];
}

function settingsForCondition(conditionId: string): ClinicalSetting[] {
  const generalIds = new Set(clinicalSettings.map((setting) => setting.id));
  const conditionIds = new Set(
    normalizedAssumptions()
      .filter((assumption) => assumption.conditionId === conditionId)
      .map((assumption) => assumption.settingId),
  );
  const settings = allSettings().filter(
    (setting) => generalIds.has(setting.id) || conditionIds.has(setting.id),
  );
  if (conditionId !== "tiefe-venenthrombose") return settings;
  return settings.map(setting => setting.id === "klinik-notaufnahme"
    ? { ...setting, label: setting.label + " · TVT-Modell: mittlere Wahrscheinlichkeit" }
    : setting);
}

function ensureSettingMatchesCondition(conditionId: string): void {
  const settings = settingsForCondition(conditionId);
  if (!settings.some((setting) => setting.id === state.selectedSettingId)) {
    state.selectedSettingId = settings[0]?.id ?? state.selectedSettingId;
  }
}

function allConditions(): ClinicalCondition[] {
  return mergeConditions(
    clinicalConditions,
    allTests(),
    [],
  );
}

function getSelectedCondition(): ClinicalCondition {
  return (
    allConditions().find(
      (condition) => condition.id === state.selectedConditionId,
    ) ?? allConditions()[0]
  );
}

function getSelectedSetting(): ClinicalSetting {
  return (
    settingsForCondition(state.selectedConditionId).find((setting) => setting.id === state.selectedSettingId) ??
    allSettings()[0]
  );
}

function getSelectedTest(): DiagnosticTest {
  return (
    allTests().find((test) => test.id === state.selectedTestId) ??
    curatedTests[0]
  );
}

function getSelectedProfile(): EvidenceProfile {
  const profiles = profilesForTest(getSelectedTest().id);
  return (
    profiles.find(
      (profile) => profile.id === state.selectedEvidenceProfileId,
    ) ??
    profiles.find((profile) => profile.isDefault) ??
    profiles[0]
  );
}

interface PretestResolution {
  assumption: PretestAssumption;
  probability: number;
  status: "direct" | "fallback" | "manual";
  title: string;
  message: string;
}

function resolvePretestAssumption(): PretestResolution {
  const assumption = resolveAssumption(
    normalizedAssumptions(),
    state.selectedConditionId,
    state.selectedSettingId,
    state.selectedTestId,
  ) ?? {
    id: "unavailable-" + state.selectedConditionId,
    conditionId: state.selectedConditionId,
    condition: getSelectedCondition().label,
    settingId: state.selectedSettingId,
    setting: getSelectedSetting().label,
    probability: null,
    origin: "unknown" as const,
    population: "Keine passende Quellenpopulation hinterlegt.",
    rationale: "Keine belastbare numerische Startannahme für diesen Kontext.",
    limitations:
      "Eine manuelle Eingabe bleibt eine klinische Arbeitsannahme, keine gemessene Prävalenz.",
    sources: [],
    lastReviewed: "",
    kind: "curated" as const,
    reviewStatus: "needs-review" as const,
    evidenceQuality: "unclear" as const,
    dataCompleteness: "minimal" as const,
  };
  state.selectedAssumptionId = assumption.id;
  const eligible = isEligiblePretest(assumption);
  const general = assumption.settingId === "general";
  const prefix = !general ? "" : assumption.applicableTestIds
    ? "Testbezogene Referenz · "
    : "Settingübergreifende Referenz · ";
  return {
    assumption,
    probability: eligible ? assumption.probability! : Number.NaN,
    status: eligible
      ? general || assumption.origin === "expert-estimate"
        ? "fallback"
        : "direct"
      : "manual",
    title: prefix + estimateOriginLabel(assumption),
    message: eligible
      ? assumption.origin === "expert-estimate"
        ? "Unvalidierte Arbeitsannahme: Die Quelle begründet den Kontext, nicht diesen Prozentwert."
        : "Quellenbasierter Startwert; Übertragbarkeit auf die konkrete Population prüfen."
      : "Kein ausreichend belegter numerischer Standard. Prätestwahrscheinlichkeit bewusst manuell einschätzen.",
  };
}

function resetPretestForContext(): void {
  $("pretestInputError").textContent = "";
  const next = startingPretestInput(resolvePretestAssumption().assumption);
  Object.assign(state, next);
  // The field can receive focus and a selection before the scheduled chart render.
  controls.pretestNumber.value = next.pretestInputSource === "unset"
    ? "" : formatPretestPercentInput(next.manualPretestPercent, true);
  state.pretestInterferencesOpen = false;
}

function selectedTestMatchesCondition(test: DiagnosticTest): boolean {
  return conditionIdForTest(test) === state.selectedConditionId;
}

function directionLabel(direction: ClinicalModifierDirection): string {
  if (direction === "increases") return "erhöht";
  if (direction === "decreases") return "senkt";
  return "unklar";
}

type ModifierImpactDirection =
  | "higher"
  | "lower"
  | "mixed"
  | "uncertain"
  | "none";

interface ModifierImpact {
  direction: ModifierImpactDirection;
  text: string;
  previewResult: CalculationResult | null;
}

function modifierImpact(
  profile: EvidenceProfile,
  result: CalculationResult,
): ModifierImpact {
  const modifiers = selectedModifiers();
  if (modifiers.length === 0) {
    return {
      direction: "none",
      text: "",
      previewResult: null,
    };
  }
  if (
    modifiers.some(
      (modifier) =>
        modifier.role === "test-validity" || modifier.role === "both",
    )
  ) {
    return {
      direction: "uncertain",
      previewResult: null,
      text: "Die Auswahl enthält Faktoren der Testverwertbarkeit. Sie verändern keine Prätestzahl automatisch; ein verfälschter Befund ist keine unabhängige Evidenz für oder gegen die Erkrankung.",
    };
  }

  const previewProbability = modifierPreviewProbability(
    result.pretestProbability,
    modifiers,
  );
  const previewResult =
    previewProbability == null
      ? null
      : calculateResult(profile, previewProbability);
  if (previewResult) {
    const delta = previewResult.pretestProbability - result.pretestProbability;
    const direction: ModifierImpactDirection =
      Math.abs(delta) < 0.001 ? "uncertain" : delta > 0 ? "higher" : "lower";
    return {
      direction,
      previewResult,
      text: `Klinische Modifikatoren ${direction === "higher" ? "erhöhen" : direction === "lower" ? "senken" : "verändern"} die Prätestwahrscheinlichkeit in der quantifizierten Vorschau auf ${formatPercent(previewResult.pretestProbability)}. Daraus ergäben sich Posttestwerte von ${formatPercent(previewResult.postPositiveProbability)} nach positivem und ${formatPercent(previewResult.postNegativeProbability)} nach negativem Ergebnis.`,
    };
  }

  const increases = modifiers.some(
    (modifier) => modifier.direction === "increases",
  );
  const decreases = modifiers.some(
    (modifier) => modifier.direction === "decreases",
  );
  const uncertain = modifiers.some(
    (modifier) => modifier.direction === "uncertain",
  );
  const direction: ModifierImpactDirection =
    increases && decreases
      ? "mixed"
      : increases
        ? "higher"
        : decreases
          ? "lower"
          : uncertain
            ? "uncertain"
            : "none";
  const directionText =
    direction === "higher"
      ? "eher höher"
      : direction === "lower"
        ? "eher niedriger"
        : direction === "mixed"
          ? "je nach Gewichtung höher oder niedriger"
          : "nicht eindeutig verändert";
  return {
    direction,
    previewResult: null,
    text: `Ausgewählte klinische Modifikatoren sind nicht quantifiziert. Die Rechnung bleibt unverändert; die klinische Ausgangswahrscheinlichkeit könnte ${directionText} sein. Bereits verwendete Befunde nicht erneut als unabhängige Evidenz zählen.`,
  };
}


function formatPretestPercentInput(percent: number, sourced = false): string {
  // Avoid implying that a study proportion estimates an individual to ten decimals.
  return sourced && percent >= 0.1 && percent < 99.995
    ? percent.toLocaleString("de-DE", { maximumFractionDigits: 2, useGrouping: false })
    : decimalInput(percent);
}



function useSuggestedPretest(): void {
  const resolution = resolvePretestAssumption();
  if (!Number.isFinite(resolution.probability)) return;
  Object.assign(state, startingPretestInput(resolution.assumption));
  saveAndRender();
}

function setMessage(
  element: HTMLElement,
  message: string,
  isError = false,
): void {
  element.textContent = message;
  element.classList.toggle("error", isError);
  element.classList.remove("hidden");
}

function clearMessage(element: HTMLElement): void {
  element.textContent = "";
  element.classList.add("hidden");
}

function sourceFromForm(prefix: string, kind: SourceKind): EvidenceSource {
  return {
    title: $<HTMLInputElement>(`${prefix}SourceTitle`).value.trim(),
    year: $<HTMLInputElement>(`${prefix}SourceYear`).valueAsNumber,
    url: $<HTMLInputElement>(`${prefix}SourceUrl`).value.trim(),
    kind,
    note: $<HTMLTextAreaElement>(`${prefix}SourceNote`).value.trim(),
  };
}

function localReviewMetadata(
  evidenceQuality: EvidenceQuality = "expert-opinion",
  dataCompleteness: DataCompleteness = "partial",
  reviewStatus: ReviewStatus = "draft",
): ReviewMetadata {
  return {
    reviewStatus,
    evidenceQuality,
    dataCompleteness,
    reviewNote:
      "Lokaler Vorschlag; vor Übernahme in die kuratierten Daten fachlich prüfen.",
  };
}

function uniqueId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function saveAndRender(change: "context" | "probability" = "context"): boolean {
  syncDiagnosticChain();
  const saved = persistState();
  // A context change must win over any slider events in the same frame.
  fullRenderQueued ||= change === "context";
  if (renderFrame != null) return saved;
  renderFrame = window.requestAnimationFrame(() => {
    renderFrame = null;
    const probabilityOnly = !fullRenderQueued;
    fullRenderQueued = false;
    render(probabilityOnly);
  });
  return saved;
}

function saveAndNotify(target: HTMLElement, message: string): void {
  const saved = saveAndRender();
  setMessage(target, saved ? message : temporaryOnly, !saved);
}

function populateSelect(
  select: HTMLSelectElement,
  options: { value: string; label: string }[],
  selected: string,
): void {
  select.textContent = "";
  options.forEach((optionData) => {
    const option = document.createElement("option");
    option.value = optionData.value;
    option.textContent = optionData.label;
    select.append(option);
  });
  select.value = selected;
}

function conditionGroupLabel(
  condition: ClinicalCondition,
): "Endokrinologie" | "Internistisch" {
  return [
    "herzinsuffizienz",
    "zoliakie",
    "tiefe-venenthrombose",
    "lungenembolie",
    "chronische-nierenkrankheit",
    "glomerulonephritis",
    "obstruktive-koronare-herzkrankheit",
    "akutes-koronarsyndrom-myokardschaden",
    "renale-arterienstenose",
  ].includes(condition.id)
    ? "Internistisch"
    : "Endokrinologie";
}

function populateConditionSelect(
  select: HTMLSelectElement,
  conditions: ClinicalCondition[],
  selected: string,
): void {
  select.textContent = "";
  (["Endokrinologie", "Internistisch"] as const).forEach((groupLabel) => {
    const groupConditions = conditions
      .filter((condition) => conditionGroupLabel(condition) === groupLabel)
      .sort((a, b) => a.label.localeCompare(b.label, "de"));
    if (!groupConditions.length) return;
    const group = document.createElement("optgroup");
    group.label = groupLabel;
    groupConditions.forEach((condition) => {
      const option = document.createElement("option");
      option.value = condition.id;
      option.textContent = condition.label;
      group.append(option);
    });
    select.append(group);
  });
  select.value = selected;
}

function orderedTestsForCondition(conditionId: string): DiagnosticTest[] {
  const preferredId = DEFAULT_TEST_BY_CONDITION[conditionId];
  return applicableTests(
    allTests(),
    conditionId,
    currentPracticeQuestion(),
    state.selectedSettingId,
  ).sort((a, b) => {
    const aPreferred = a.id === preferredId ? 0 : 1;
    const bPreferred = b.id === preferredId ? 0 : 1;
    return aPreferred - bPreferred || a.name.localeCompare(b.name, "de");
  });
}

function populateSelectors(): void {
  const selectedCondition = getSelectedCondition();
  const selectedTest = getSelectedTest();
  const profiles = profilesForTest(selectedTest.id);
  const selectedProfile = getSelectedProfile();
  const orderedTests = orderedTestsForCondition(selectedCondition.id);

  populateSelect(
    controls.settingSelect,
    settingsForCondition(selectedCondition.id).map((setting) => ({
      value: setting.id,
      label: setting.label,
    })),
    getSelectedSetting().id,
  );
  populateSelect(
    controls.testSelect,
    orderedTests.map((test) => ({
      value: test.id,
      label: `${test.id === DEFAULT_TEST_BY_CONDITION[selectedCondition.id] ? "Standard: " : ""}${test.custom ? "Eigener Test: " : ""}${test.name}`,
    })),
    selectedTest.id,
  );
  populateSelect(
    controls.profileSelect,
    profiles.map((profile) => ({
      value: profile.id,
      label: `${profile.kind === "scenario" ? "Szenario: " : profile.kind === "custom" ? "Eigenes Profil: " : ""}${profile.label}`,
    })),
    selectedProfile.id,
  );
  $("profileField").hidden = profiles.length < 2;
}

function populateAdminSelectors(): void {
  const selectedCondition = getSelectedCondition();
  const selectedTest = getSelectedTest();
  const profiles = profilesForTest(selectedTest.id);
  const selectedProfile = getSelectedProfile();
  const orderedTests = orderedTestsForCondition(selectedCondition.id);
  const local = pendingTest ? [...state.customTests, pendingTest] : state.customTests;
  const conditions = allConditions();
  const draftCondition = controls.modifierConditionSelect.value;
  populateConditionSelect(
    controls.modifierConditionSelect,
    conditions,
    modifierDraft && conditions.some(c => c.id === draftCondition) ? draftCondition : selectedCondition.id,
  );
  populateSelect(
    controls.profileTestSelect,
    [...curatedTests, ...local].map(t => ({ value: t.id, label: t.name })),
    state.adminMode === "profile" && controls.profileTestSelect.value
      ? controls.profileTestSelect.value : selectedTest.id,
  );
  populateSelect(
    controls.adminSettingSelect,
    settingsForCondition(selectedCondition.id).map((setting) => ({
      value: setting.id,
      label: setting.label,
    })),
    getSelectedSetting().id,
  );
  populateConditionSelect(
    controls.adminConditionSelect,
    conditions,
    selectedCondition.id,
  );
  populateSelect(
    controls.adminTestSelect,
    orderedTests.map((test) => ({
      value: test.id,
      label: `${test.id === DEFAULT_TEST_BY_CONDITION[selectedCondition.id] ? "Standard: " : ""}${selectedTestMatchesCondition(test) ? "" : "Nicht passend: "}${test.name}`,
    })),
    selectedTest.id,
  );
  populateSelect(
    controls.adminProfileSelect,
    profiles.map((profile) => ({
      value: profile.id,
      label: `${profile.kind === "scenario" ? "Szenario: " : profile.kind === "custom" ? "Eigenes Profil: " : ""}${profile.label}`,
    })),
    selectedProfile.id,
  );
  if (state.adminMode !== "catalog") return;
  populateSelect(
    controls.catalogConditionFilter,
    [
      { value: "all", label: "Alle Erkrankungen" },
      ...allConditions().map((condition) => ({
        value: condition.id,
        label: condition.label,
      })),
      ...physicalConditions.map((condition) => ({
        value: condition.id,
        label: `Körperlich: ${condition.label}`,
      })),
    ],
    controls.catalogConditionFilter.value || "all",
  );
  populateSelect(
    controls.catalogSettingFilter,
    [
      { value: "all", label: "Alle Settings" },
      { value: "general", label: "Allgemeine oder testbezogene Referenz" },
      ...allSettings().map((setting) => ({
        value: setting.id,
        label: setting.label,
      })),
      ...physicalSystems.map((system) => ({ value: system.id, label: system.label })),
    ],
    controls.catalogSettingFilter.value || "all",
  );
  populateSelect(
    controls.catalogTestFilter,
    [
      { value: "all", label: "Alle Tests und Befunde" },
      ...allTests().map((test) => ({ value: test.id, label: test.name })),
      ...physicalFindings.map((finding) => ({
        value: finding.id,
        label: `Befund: ${finding.findingLabel}`,
      })),
    ],
    controls.catalogTestFilter.value || "all",
  );
  if (!catalogFiltersLoaded) {
    loadCatalogFilters();
    catalogFiltersLoaded = true;
  }
}

function loadCatalogFilters(): void {
  try {
    const parsed = JSON.parse(
      window.localStorage.getItem(CATALOG_FILTER_KEY) ?? "{}",
    ) as Record<string, string>;
    // Keep filters, but do not restore or retain free text from older versions.
    if ("search" in parsed) {
      delete parsed.search;
      window.localStorage.setItem(CATALOG_FILTER_KEY, JSON.stringify(parsed));
    }
    controls.catalogDomainFilter.value =
      parsed.domain ?? controls.catalogDomainFilter.value;
    controls.catalogConditionFilter.value =
      parsed.conditionId ?? controls.catalogConditionFilter.value;
    controls.catalogSettingFilter.value =
      parsed.settingId ?? controls.catalogSettingFilter.value;
    controls.catalogTestFilter.value =
      parsed.testId ?? controls.catalogTestFilter.value;
    controls.catalogStatusFilter.value =
      parsed.status ?? controls.catalogStatusFilter.value;
    controls.catalogReviewFilter.value =
      parsed.reviewStatus ?? controls.catalogReviewFilter.value;
    controls.catalogQualityFilter.value =
      parsed.evidenceQuality ?? controls.catalogQualityFilter.value;
    controls.catalogCompletenessFilter.value =
      parsed.dataCompleteness ?? controls.catalogCompletenessFilter.value;
    controls.catalogSortSelect.value =
      parsed.sortBy ?? controls.catalogSortSelect.value;
  } catch {
    // Filtering still works when storage is disabled.
  }
}

function saveCatalogFilters(): void {
  const filters = {
      domain: controls.catalogDomainFilter.value,
      conditionId: controls.catalogConditionFilter.value,
      settingId: controls.catalogSettingFilter.value,
      testId: controls.catalogTestFilter.value,
      status: controls.catalogStatusFilter.value,
      reviewStatus: controls.catalogReviewFilter.value,
      evidenceQuality: controls.catalogQualityFilter.value,
      dataCompleteness: controls.catalogCompletenessFilter.value,
      sortBy: controls.catalogSortSelect.value,
  };
  try {
    window.localStorage.setItem(CATALOG_FILTER_KEY, JSON.stringify(filters));
  } catch {
    setMessage(controls.actionMessage, "Filter nur für diese Sitzung aktiv. Lokaler Speicher nicht verfügbar.", true);
  }
}

function setBar(element: HTMLElement, probability: number): void {
  element.style.width = `${Number.isFinite(probability) ? clamp(probability * 100, 0, 100) : 0}%`;
}

function renderScenarioBanner(profile: EvidenceProfile): void {
  if (profile.kind !== "scenario") {
    controls.scenarioBanner.classList.add("hidden");
    controls.scenarioBanner.textContent = "";
    return;
  }
  const sourceProfile = profile.deviationFromProfileId
    ? allProfiles().find(
        (candidate) => candidate.id === profile.deviationFromProfileId,
      )
    : null;
  controls.scenarioBanner.textContent = `Eigene Abweichung${sourceProfile ? ` von „${sourceProfile.label}“` : ""}. Grund: ${profile.deviationReason ?? "nicht angegeben"}`;
  controls.scenarioBanner.classList.remove("hidden");
}

function renderMismatchWarning(test: DiagnosticTest): void {
  if (selectedTestMatchesCondition(test)) {
    controls.mismatchWarning.classList.add("hidden");
    controls.mismatchWarning.textContent = "";
    return;
  }
  const selectedCondition = getSelectedCondition();
  controls.mismatchWarning.textContent = `⚠ Test passt nicht zur gewählten Erkrankung: hinterlegt für „${test.condition}“, berechnet für „${selectedCondition.label}“.`;
  controls.mismatchWarning.classList.remove("hidden");
}

function createDisclosure(
  className: string,
  summaryText: string,
  onToggle: (open: boolean) => void,
  open = false,
): HTMLDetailsElement {
  const details = document.createElement("details");
  details.className = className;
  details.open = open;
  const summary = document.createElement("summary");
  summary.textContent = summaryText;
  details.append(summary);
  details.addEventListener("toggle", () => onToggle(details.open));
  return details;
}

function renderPretestStatus(resolution: PretestResolution): void {
  controls.pretestStatus.className = "pretest-status " + resolution.status;
  controls.pretestStatus.replaceChildren();
  const available = Number.isFinite(resolution.probability);
  const details = createDisclosure(
    "pretest-status-disclosure " + resolution.status,
    `${available && resolution.status === "direct" ? "✓" : "!"} ${resolution.title}: ${available ? formatPercent(resolution.probability) : "kein numerischer Standard"} · Kontext anzeigen`,
    (open) => {
      state.pretestStatusExpanded = open;
      persistState();
    },
    Boolean(state.pretestStatusExpanded),
  );
  const message = document.createElement("p");
  message.textContent =
    resolution.message + " " + resolution.assumption.rationale;
  details.append(message);
  controls.pretestStatus.append(details);
  controls.pretestSuggestionMarker.hidden = !available;
  controls.pretestSuggestionMarker.disabled = !available;
  if (available) {
    controls.pretestRangeWrap.style.setProperty(
      "--pretest-suggestion-left",
      `${resolution.probability * 100}%`,
    );
    controls.pretestSuggestionMarker.textContent = `Vorschlag ${formatPercent(resolution.probability)} (${resolution.assumption.origin === "expert-estimate" ? "Schätzung" : "Quelle"})`;
    controls.pretestSuggestionMarker.setAttribute(
      "aria-label",
      "Vorschlag " + formatPercent(resolution.probability) + " übernehmen",
    );
  }
}

function renderPretestInputHint(resolution: PretestResolution): void {
  controls.pretestSuggestionHint.textContent =
    resolution.assumption.probability === null &&
    resolution.assumption.sourceCheck?.status === "verified"
      ? "Für diese Kategorie ist kein numerischer Startwert vorgesehen."
      : state.pretestInputSource === "unset"
        ? (getSelectedSetting().reason ?? (state.selectedTestId === "compression-ultrasound-dvt"
          ? "Für proximale TVT fehlt in dieser Auswahl ein eigener Ausgangswert. Keine Übernahme aus allen Beinvenenthrombosen oder nach D-Dimer."
          : "Prätest noch nicht festgelegt."))
        : state.pretestInputSource === "manual"
          ? "Manuelle Arbeitsannahme; nicht als gemessene Prävalenz ausgewiesen."
          : state.pretestInputSource === "illustrative"
            ? `Lehrbeispiel: ${formatPercent(state.manualPretestPercent / 100)}. Keine Erkrankungs- oder Settingprävalenz.`
            : state.clinicalContext === "follow-up"
              ? "Startreferenz der genannten Population; keine individuelle Verlaufs- oder Rezidivwahrscheinlichkeit."
              : resolution.assumption.origin === "expert-estimate"
                ? "Unvalidierte Arbeitsannahme, keine gemessene Prävalenz."
                : resolution.assumption.settingId === "general"
                  ? "Übertragene Referenz, keine Messung im gewählten Setting. Vergleichbarkeit prüfen."
                  : "Startwert gilt nur für die unten genannte Population.";
  if (state.pretestInputSource !== "unset" &&
      (state.manualPretestPercent === 0 || state.manualPretestPercent === 100)) {
    controls.pretestSuggestionHint.textContent += " Bei 0 oder 100 % kann keine endliche positive LR die Annahme ändern. Das ist keine diagnostische Gewissheit.";
  }
  controls.pretestSuggestionHint.classList.toggle(
    "is-example",
    state.pretestInputSource === "illustrative",
  );
  $("useExamplePretestButton").classList.toggle(
    "hidden",
    state.pretestInputSource !== "unset" ||
      getSelectedProfile().calculationMode !== "binary-lr",
  );
}

function createEstimateAlert(
  text: string,
  severity: "moderate" | "high" = "moderate",
): HTMLDivElement {
  const alert = document.createElement("div");
  alert.className = `estimate-alert ${severity}`;
  alert.textContent = `${severity === "high" ? "⚠" : "!"} ${text}`;
  return alert;
}

function createEstimateDetails(
  className: string,
  summaryText: string,
  open: boolean,
  onToggle: (open: boolean) => void,
): HTMLDetailsElement {
  return createDisclosure(
    `estimate-disclosure ${className}`,
    summaryText,
    onToggle,
    open,
  );
}

function renderPretestEstimatePanel(
  assumption: PretestAssumption,
  profile: EvidenceProfile,
): void {
  controls.pretestEstimatePanel.textContent = "";
  controls.pretestEstimatePanel.classList.remove("is-empty");

  const heading = document.createElement("div");
  heading.className = "estimate-panel-heading";
  const title = document.createElement("strong");
  title.textContent = "Prätest-Datenbasis";
  const confidence = document.createElement("span");
  const isWorkingEstimate = assumption.origin === "expert-estimate";
  confidence.className = `quality-pill quality-${isWorkingEstimate ? "d" : assumption.evidenceQuality}`;
  confidence.textContent = isWorkingEstimate
    ? "Arbeitsannahme"
    : qualityLabel(assumption.evidenceQuality);
  heading.append(title, confidence);

  const population = document.createElement("p");
  population.className = "compact-note";
  const populationLabel = document.createElement("strong");
  populationLabel.textContent = "Population: ";
  population.append(populationLabel, assumption.population);

  const grid = document.createElement("div");
  grid.className = "estimate-meta-grid";
  const rows: Array<[string, string]> = [
    ["Setting", getSelectedSetting().label],
    ...(assumption.settingId === "general"
      ? [["Referenz", assumption.setting + " (nicht settingspezifisch)"] as [string, string]]
      : []),
    ["Basis", formatPercent(assumption.probability)],
    [
      pretestRangeLabel(assumption),
      assumption.rangeLow != null && assumption.rangeHigh != null
        ? `${formatPercent(assumption.rangeLow)}–${formatPercent(assumption.rangeHigh)}`
        : "nicht hinterlegt",
    ],
    ["Herkunft", estimateOriginLabel(assumption)],
  ];
  rows.forEach(([label, value]) => {
    const labelElement = document.createElement("span");
    labelElement.textContent = label;
    const valueElement = document.createElement("strong");
    valueElement.textContent = value;
    grid.append(labelElement, valueElement);
  });

  const note = document.createElement("p");
  note.className = "muted compact-note";
  note.textContent = `${assumption.rationale} Grenzen: ${assumption.limitations} Quellenprüfung ist keine menschliche fachliche Freigabe.`;

  const modifierWrap = document.createElement("div");
  modifierWrap.className = "estimate-chip-row";
  const modifiersToShow = selectedModifiers().slice(0, 6);
  modifiersToShow.forEach((modifier) => {
    const chip = document.createElement("span");
    chip.className = `estimate-chip ${modifier.direction}`;
    chip.textContent = `${modifier.label} · ${directionLabel(modifier.direction)}`;
    modifierWrap.append(chip);
  });

  const highWarningWrap = document.createElement("div");
  highWarningWrap.className = "estimate-warning-list";
  (profile.preanalytics ?? []).forEach((issue) =>
    highWarningWrap.append(
      createEstimateAlert(
        issue,
        profile.preanalyticRisk === "high" ? "high" : "moderate",
      ),
    ),
  );
  (profile.medicationInterferences ?? []).forEach((medication) =>
    highWarningWrap.append(createEstimateAlert(medication, "high")),
  );
  const moderateWarningWrap = document.createElement("div");
  moderateWarningWrap.className = "estimate-warning-list";
  if (profile.applicabilityWarning)
    moderateWarningWrap.append(
      createEstimateAlert(profile.applicabilityWarning, "moderate"),
    );

  const sources = [...assumption.sources, ...profile.sources].filter(
    (source, index, items) =>
      items.findIndex((candidate) => candidate.url === source.url) === index,
  );
  const detailCount =
    1 +
    modifiersToShow.length +
    (profile.applicabilityWarning ? 1 : 0) +
    sources.length;
  const contextDetails = createEstimateDetails(
    "context",
    `! Kontext zur Prätest-Datenbasis anzeigen (${detailCount})`,
    Boolean(state.pretestEstimateDetailsOpen),
    (open) => {
      state.pretestEstimateDetailsOpen = open;
      persistState();
    },
  );
  contextDetails.append(note);
  if (modifierWrap.childElementCount > 0) contextDetails.append(modifierWrap);
  if (moderateWarningWrap.childElementCount > 0)
    contextDetails.append(moderateWarningWrap);

  const sourcesDetails = document.createElement("details");
  sourcesDetails.className = "estimate-sources";
  const summary = document.createElement("summary");
  summary.textContent = `Quellen (${sources.length})`;
  const sourceList = document.createElement("ul");
  sources.forEach((source) => {
    const item = document.createElement("li");
    const link = sourceLink(
      `${source.title}${source.year ? ` (${source.year})` : ""}`,
      source.url,
    );
    item.append(link);
    if (source.note) {
      item.append(` – ${source.note}`);
    }
    sourceList.append(item);
  });
  sourcesDetails.append(summary, sourceList);
  contextDetails.append(sourcesDetails);

  const highWarningCount =
    (profile.preanalytics?.length ?? 0) +
    (profile.medicationInterferences?.length ?? 0);
  const interferenceDetails = createEstimateDetails(
    "interference",
    `⚠ Wichtige Interferenzen anzeigen (${highWarningCount})`,
    Boolean(state.pretestInterferencesOpen),
    (open) => {
      state.pretestInterferencesOpen = open;
      persistState();
    },
  );
  interferenceDetails.append(highWarningWrap);

  controls.pretestEstimatePanel.append(heading, population, grid);
  const primarySource = assumption.sources[0];
  if (primarySource) {
    const sourceLine = document.createElement("p");
    sourceLine.className = "muted compact-note";
    sourceLine.append("Grundlage: ");
    sourceLine.append(
      sourceLink(
        `${primarySource.title} (${primarySource.year})`,
        primarySource.url,
      ),
    );
    controls.pretestEstimatePanel.append(sourceLine);
  }
  controls.pretestEstimatePanel.append(contextDetails);
  if (highWarningWrap.childElementCount > 0)
    controls.pretestEstimatePanel.append(interferenceDetails);
}

function renderModifierSelector(pretestProbability: number): void {
  const modifiers = modifiersForCondition(state.selectedConditionId);
  const visibleModifiers = state.modifierListExpanded
    ? modifiers
    : modifiers.slice(0, 6);
  const selected = selectedModifiers();
  if (modifiers.length === 0) {
    controls.modifierOptions.textContent =
      "Für diese Erkrankung sind noch keine klinischen Modifikatoren hinterlegt.";
    controls.modifierSummary.textContent = "";
    controls.toggleModifierListButton.classList.add("hidden");
    controls.applyModifiedPretestButton.classList.add("hidden");
    return;
  }

  const inputs = controls.modifierOptions.querySelectorAll("input");
  if (inputs.length !== visibleModifiers.length ||
    visibleModifiers.some((modifier, i) => inputs[i].value !== modifier.id)) {
    controls.modifierOptions.replaceChildren(...visibleModifiers.map((modifier) => {
      const label = document.createElement("label");
      label.className = `modifier-option ${modifier.direction}`;
      const input = document.createElement("input");
      input.type = "checkbox";
      input.value = modifier.id;
      const text = document.createElement("span");
      text.textContent = `${modifier.label} (${directionLabel(modifier.direction)})`;
      label.append(input, text);
      return label;
    }));
  }
  for (const input of controls.modifierOptions.querySelectorAll("input")) {
    input.checked = state.selectedModifierIds.includes(input.value);
  }

  controls.toggleModifierListButton.classList.toggle(
    "hidden",
    modifiers.length <= 6,
  );
  controls.toggleModifierListButton.textContent = state.modifierListExpanded
    ? "Weniger anzeigen"
    : "Mehr anzeigen";

  const preview = modifierPreviewProbability(pretestProbability, selected);
  const qualitative = selected.filter(
    (modifier) =>
      modifier.likelihoodRatio == null && modifier.probabilityFactor == null,
  );
  const directions = selected
    .map(
      (modifier) => `${modifier.label}: ${directionLabel(modifier.direction)}`,
    )
    .join("; ");
  if (selected.length === 0) {
    controls.modifierSummary.textContent =
      "Keine Modifikatoren ausgewählt. Die Prätestwahrscheinlichkeit bleibt eine klinische Einschätzung.";
  } else if (selected.some(m => m.role === "test-validity" || m.role === "both")) {
    controls.modifierSummary.textContent =
      "Testverwertbarkeit prüfen. Der Befund kann verfälscht sein. Keine automatische Änderung der Prätestwahrscheinlichkeit.";
  } else if (preview != null) {
    controls.modifierSummary.textContent = `Ausgewählt: ${directions}. Quantifizierte Vorschau: ${formatPercent(preview)}. Qualitative Modifikatoren werden zusätzlich nur als Hinweis gewertet.`;
  } else {
    const higher = selected.some(
      (modifier) => modifier.direction === "increases",
    );
    const lower = selected.some(
      (modifier) => modifier.direction === "decreases",
    );
    const directionText =
      higher && lower
        ? "höher oder niedriger"
        : higher
          ? "höher"
          : lower
            ? "niedriger"
            : "anders";
    controls.modifierSummary.textContent = `Ausgewählt: ${directions}. Die Rechnung bleibt unverändert; klinisch kann die wahre Posttestwahrscheinlichkeit ${directionText} liegen.`;
  }
  controls.applyModifiedPretestButton.classList.toggle(
    "hidden",
    preview == null,
  );
  if (preview != null) {
    controls.applyModifiedPretestButton.textContent = `Modifizierte Prätestwahrscheinlichkeit ${formatPercent(preview)} übernehmen`;
  }
  if (qualitative.length > 0 && preview != null) {
    controls.modifierSummary.textContent += ` Nicht quantifiziert: ${qualitative.map((modifier) => modifier.label).join(", ")}.`;
  }
}

function renderModifierImpact(
  profile: EvidenceProfile,
  result: CalculationResult,
): ModifierImpact {
  const impact = modifierImpact(profile, result);
  [controls.resultModifierImpact, controls.nomogramModifierImpact].forEach(
    (element) => {
      element.className = `modifier-impact ${impact.direction}`;
      element.textContent = "";
      if (impact.direction === "none") {
        element.classList.add("hidden");
        return;
      }
      const arrow = document.createElement("span");
      arrow.className = "modifier-impact-arrow";
      arrow.setAttribute("aria-hidden", "true");
      arrow.textContent =
        impact.direction === "higher"
          ? "↑"
          : impact.direction === "lower"
            ? "↓"
            : "↕";
      const text = document.createElement("span");
      text.textContent = impact.text;
      element.append(arrow, text);
    },
  );
  return impact;
}

function renderCohortExplanation(
  element: HTMLElement,
  profile: EvidenceProfile,
  result: CalculationResult,
  positiveLabel: string,
  negativeLabel: string,
): void {
  const explanation = cohortExplanationParts(
    profile,
    result,
    positiveLabel,
    negativeLabel,
  );
  if (!explanation) {
    element.className = "cohort-explanation warning";
    element.textContent =
      "Für eine belastbare 1000er-Erklärung müssen Sensitivität und Spezifität direkt für diese Population und diesen Cut-off hinterlegt sein.";
    return;
  }

  element.className = "cohort-explanation";
  let treeDetails = element.querySelector<HTMLDetailsElement>(
    ".frequency-disclosure",
  );
  if (!treeDetails) {
    element.replaceChildren(
      document.createElement("strong"),
      document.createElement("p"),
      document.createElement("p"),
    );
    treeDetails = document.createElement("details");
    treeDetails.className = "frequency-disclosure";
    const summary = document.createElement("summary");
    summary.textContent = "Häufigkeitsbaum anzeigen";
    treeDetails.append(summary, document.createElement("div"));
    element.append(treeDetails);
  }
  // Keep the disclosure node in place so input blur cannot interrupt its click.
  const title = element.children[0];
  title.textContent = explanation.title;
  const positive = element.children[1];
  positive.textContent = explanation.positive;
  const negative = element.children[2];
  negative.textContent = explanation.negative;
  const tree = treeDetails.querySelector<HTMLDivElement>("div")!;
  renderFrequencyTree(tree, profile, result.pretestProbability);
}

function modifierPillText(modifier: ClinicalModifier): string {
  if (modifier.likelihoodRatio != null)
    return `${modifier.label} · LR ${formatRatio(modifier.likelihoodRatio)}`;
  if (modifier.probabilityFactor != null)
    return `${modifier.label} · Faktor ${formatRatio(modifier.probabilityFactor)}`;
  return modifier.label;
}

function renderDecisionModifiers(): void {
  const modifiers = modifiersForCondition(state.selectedConditionId);
  controls.decisionModifierContent.textContent = "";
  if (!modifiers.length) {
    controls.decisionModifierContent.append(element("p", "Für diese Erkrankung sind noch keine Entscheidungsfaktoren hinterlegt.", "muted"));
    return;
  }
  const intro = document.createElement("p");
  intro.className = "muted decision-intro";
  intro.textContent =
    "Ein Hinweis kann den Verdacht verändern oder den Test verfälschen. Bereits berücksichtigte Befunde nicht doppelt zählen.";
  controls.decisionModifierContent.append(intro);

  const groups: Array<{
    title: string;
    className: string;
    items: ClinicalModifier[];
  }> = [
    {
      title: "Prätest ↑",
      className: "increases",
      items: modifiers.filter(
        (modifier) =>
          modifier.direction === "increases" &&
          modifier.role !== "test-validity",
      ),
    },
    {
      title: "Prätest ↓ / niedrig",
      className: "decreases",
      items: modifiers.filter(
        (modifier) =>
          modifier.direction === "decreases" &&
          modifier.role !== "test-validity",
      ),
    },
    {
      title: "Kontextabhängig",
      className: "uncertain",
      items: modifiers.filter(
        (modifier) =>
          modifier.direction === "uncertain" &&
          modifier.role !== "test-validity",
      ),
    },
    {
      title: "Testverwertbarkeit / Interferenz",
      className: "uncertain",
      items: modifiers.filter(
        (m) => m.role === "test-validity" || m.role === "both",
      ),
    },
  ];

  const grid = document.createElement("div");
  grid.className = "decision-grid";
  groups.forEach((group) => {
    if (!group.items.length) return;
    const section = document.createElement("section");
    section.className = `decision-group ${group.className}`;
    const heading = document.createElement("h3");
    heading.textContent = group.title;
    section.append(heading);
    const list = document.createElement("ul");
    group.items.forEach((modifier) => {
      const item = element("li", modifierPillText(modifier));
      if (modifier.quantificationStatus !== "qualitative")
        item.className = "quantified";
      list.append(item);
    });
    section.append(list);
    grid.append(section);
  });
  controls.decisionModifierContent.append(grid);
}

function renderDetails(
  test: DiagnosticTest,
  profile: EvidenceProfile,
  assumption: PretestAssumption,
  result: CalculationResult | null,
  pretestProbability: number,
  pretestResolution: PretestResolution,
): void {
  const selectedCondition = getSelectedCondition();
  const selectedSetting = getSelectedSetting();
  const modifiers = selectedModifiers();
  const rows = [
    ["Setting", selectedSetting.label],
    ["Geprüfte Erkrankung", selectedCondition.label],
    ["Prätest-Status", pretestResolution.title],
    ["Prätest-Begründung", assumption.rationale],
    ["Test", test.name],
    ["Evidenzprofil", profile.label],
    [
      "Typ",
      profile.kind === "scenario"
        ? "Szenario"
        : profile.kind === "custom"
          ? "Eigenes Profil"
          : "Kuratierte Quelle",
    ],
    ["Methode", profile.method],
    ["Zweck", purposeLabel(profile.purpose)],
    ["Material", profile.specimen ?? "Nicht separat hinterlegt"],
    [
      "Kurz-Durchführung",
      profile.procedure ?? "Nach lokalem Laborprotokoll durchführen.",
    ],
    ["Cut-off", profile.cutoff],
    ["Präanalytik", joinedList(profile.preanalytics)],
    ["Interferenzen", joinedList(profile.medicationInterferences)],
    ["Falsch positiv", joinedList(profile.falsePositiveReasons)],
    ["Falsch negativ", joinedList(profile.falseNegativeReasons)],
    ["Interpretation", joinedList(profile.interpretationCautions)],
    ["Sensitivität", formatPercent(profile.sensitivity)],
    ["Spezifität", formatPercent(profile.specificity)],
    [
      "Berechnungsart",
      profile.calculationMode === "binary-lr"
        ? "Bayes-Berechnung"
        : profile.calculationMode === "categorical"
          ? "Kategorische Risikoklassifikation"
          : "Klinischer Workflow",
    ],
    ["PPV", result ? formatPercent(result.ppv) : "nicht berechenbar"],
    ["NPV", result ? formatPercent(result.npv) : "nicht berechenbar"],
    ["Prätest-Setting", assumption.setting],
    [
      "Aktuell verwendete Prätestwahrscheinlichkeit",
      formatPercent(pretestProbability),
    ],
    [
      "Vorgeschlagene Prätestwahrscheinlichkeit",
      formatPercent(pretestResolution.probability),
    ],
    [
      "Klinische Modifikatoren",
      modifiers.length > 0
        ? modifiers
            .map(
              (modifier) =>
                `${modifier.label} (${directionLabel(modifier.direction)})`,
            )
            .join("; ")
        : "Keine ausgewählt",
    ],
    ["Stand des Profils", profile.lastReviewed],
  ].filter(([, value]) => value !== "Nicht separat hinterlegt");
  const values = controls.details.querySelectorAll(".detail-value");
  if (values.length === rows.length) {
    rows.forEach(([label, value], i) => {
      const caption = values[i].previousElementSibling!;
      if (caption.textContent !== label) caption.textContent = label;
      if (values[i].textContent !== value) values[i].textContent = value;
    });
    return;
  }
  controls.details.textContent = "";
  rows.forEach(([label, value]) => {
    const row = document.createElement("div");
    row.className = "detail-row";
    const labelEl = document.createElement("span");
    labelEl.className = "detail-label";
    labelEl.textContent = label;
    const valueEl = document.createElement("span");
    valueEl.className = "detail-value";
    valueEl.textContent = value;
    row.append(labelEl, valueEl);
    controls.details.append(row);
  });
}

function renderSources(
  title: string,
  item: EvidenceProfile | PretestAssumption,
): HTMLElement {
  const section = document.createElement("details");
  section.className = "evidence-disclosure";
  section.dataset.sourceId = item.id;
  const heading = document.createElement("summary");
  heading.textContent = `${title} · ${item.sources.length} ${item.sources.length === 1 ? "Quelle" : "Quellen"}`;
  const meta = document.createElement("p");
  meta.className = "muted";
  meta.textContent = `Population: ${item.population}`;
  const rationale = document.createElement("p");
  rationale.textContent = `Begründung: ${item.rationale}`;
  const limitations = document.createElement("p");
  limitations.textContent = `Grenzen: ${item.limitations}`;
  const structuredNotes =
    "preanalytics" in item ? profileStructuredNotes(item) : "";
  const notes = document.createElement("p");
  notes.className = "muted";
  notes.textContent = structuredNotes
    ? `Praktische Hinweise: ${structuredNotes}`
    : "";
  const list = document.createElement("ul");
  list.className = "source-list";
  item.sources.forEach((source) => {
    const sourceItem = document.createElement("li");
    sourceItem.className = "source-item";
    const badge = document.createElement("span");
    badge.className = "badge";
    badge.textContent = source.kind;
    const link = sourceLink(`${source.title} (${source.year})`, source.url);
    const note = document.createElement("p");
    note.className = "muted";
    note.textContent = source.note;
    sourceItem.append(badge, link, note);
    list.append(sourceItem);
  });
  section.append(heading, meta, rationale, limitations);
  if (structuredNotes) section.append(notes);
  section.append(list);
  return section;
}

function createAdminCard(
  title: string,
  badge: string,
  badgeClass: string,
  rows: [string, string][],
  sources: EvidenceSource[] = [],
): HTMLElement {
  const card = document.createElement("section");
  card.className = "admin-data-card";
  const headingRow = document.createElement("div");
  headingRow.className = "admin-data-card-heading";
  const heading = document.createElement("h4");
  heading.textContent = title;
  const badgeEl = document.createElement("span");
  badgeEl.className = `badge ${badgeClass}`;
  badgeEl.textContent = badge;
  headingRow.append(heading, badgeEl);
  const list = document.createElement("dl");
  list.className = "admin-data-list";
  rows.forEach(([label, value]) => {
    const term = document.createElement("dt");
    term.textContent = label;
    const detail = document.createElement("dd");
    detail.textContent = value;
    list.append(term, detail);
  });
  card.append(headingRow, list);
  if (sources.length > 0) {
    const sourceList = document.createElement("ul");
    sourceList.className = "admin-source-list";
    sources.forEach((source) => {
      const item = document.createElement("li");
      const link = sourceLink(`${source.title} (${source.year})`, source.url);
      const note = document.createElement("span");
      note.textContent = ` - ${source.note}`;
      item.append(link, note);
      sourceList.append(item);
    });
    card.append(sourceList);
  }
  return card;
}

function renderAdminOverview(): void {
  const { test, profile, assumption, pretestResolution, result } =
    currentCalculation();
  const selectedSetting = getSelectedSetting();
  const selectedCondition = getSelectedCondition();
  controls.adminOverview.textContent = "";
  controls.adminOverview.append(
    createAdminCard(
      "Kontext und Prätest",
      estimateOriginLabel(assumption),
      pretestResolution.status === "direct"
        ? "badge-success"
        : pretestResolution.status === "fallback"
          ? "badge-warning"
          : "badge-info",
      [
        ["Setting", selectedSetting.label],
        ["Erkrankung", selectedCondition.label],
        ["Wahrscheinlichkeit", formatPercent(pretestResolution.probability)],
        [
          "Spanne",
          assumption.rangeLow != null && assumption.rangeHigh != null
            ? `${formatPercent(assumption.rangeLow)}-${formatPercent(assumption.rangeHigh)}`
            : "Nicht hinterlegt",
        ],
        ["Status", pretestResolution.message],
      ],
      assumption.sources,
    ),
    createAdminCard(
      "Prätest-Annahme",
      assumption.custom ? "Eigene Daten" : "Kuratierte Daten",
      assumption.custom ? "badge-warning" : "badge-info",
      [
        ["Population", assumption.population],
        ["Begründung", assumption.rationale],
        ["Grenzen", assumption.limitations],
        ["Letzte Prüfung", assumption.lastReviewed],
      ],
      assumption.sources,
    ),
    createAdminCard(
      "Diagnostischer Test",
      selectedTestMatchesCondition(test) ? "Passend" : "Kontext-Warnung",
      selectedTestMatchesCondition(test) ? "badge-success" : "badge-danger",
      [
        ["Name", test.name],
        ["Test-Erkrankung", test.condition],
        ["Kategorie", test.category],
        ["Beschreibung", test.description],
        [
          "Zuordnung",
          selectedTestMatchesCondition(test)
            ? "Test passt zur gewählten Erkrankung."
            : `Test ist für ${test.condition} hinterlegt, nicht für ${selectedCondition.label}.`,
        ],
      ],
    ),
    createAdminCard(
      "Evidenzprofil",
      profile.kind === "scenario"
        ? "Szenario"
        : profile.kind === "custom"
          ? "Eigenes Profil"
          : "Kuratierte Quelle",
      profile.kind === "curated" ? "badge-info" : "badge-warning",
      [
        ["Profil", profile.label],
        ["Methode", profile.method],
        ["Zweck", purposeLabel(profile.purpose)],
        ["Material", profile.specimen ?? "Nicht separat hinterlegt"],
        [
          "Kurz-Durchführung",
          profile.procedure ?? "Nach lokalem Laborprotokoll durchführen.",
        ],
        ["Cut-off", profile.cutoff],
        [
          "Sensitivität / Spezifität",
          `${formatPercent(profile.sensitivity)} / ${formatPercent(profile.specificity)}`,
        ],
        [
          "LR+ / LR−",
          result
            ? `${formatRatio(result.lrPositive)} / ${formatRatio(result.lrNegative)}`
            : "nicht binär berechenbar",
        ],
        ["Population", profile.population],
        ["Begründung", profile.rationale],
        ["Grenzen", profile.limitations],
        ["Präanalytik", joinedList(profile.preanalytics)],
        ["Interferenzen", joinedList(profile.medicationInterferences)],
        ["Falsch positiv", joinedList(profile.falsePositiveReasons)],
        ["Falsch negativ", joinedList(profile.falseNegativeReasons)],
        ["Interpretation", joinedList(profile.interpretationCautions)],
        ["Letzte Prüfung", profile.lastReviewed],
      ],
      profile.sources,
    ),
  );
}

function sourceSummary(sources: EvidenceSource[]): string {
  return sources.length > 0
    ? sources.map((source) => `${source.title} (${source.year})`).join("; ")
    : "Keine Quelle hinterlegt";
}

function joinedList(
  values: string[] | undefined,
  fallback = "Nicht separat hinterlegt",
): string {
  return values && values.length > 0 ? values.join("; ") : fallback;
}

function profileStructuredNotes(profile: EvidenceProfile): string {
  const sections: string[] = [];
  if (profile.preanalytics?.length)
    sections.push(`Präanalytik: ${joinedList(profile.preanalytics)}`);
  if (profile.medicationInterferences?.length) {
    sections.push(
      `Medikamentöse/Substanz-Interferenzen: ${joinedList(profile.medicationInterferences)}`,
    );
  }
  if (profile.falsePositiveReasons?.length)
    sections.push(
      `Falsch-positive Gründe: ${joinedList(profile.falsePositiveReasons)}`,
    );
  if (profile.falseNegativeReasons?.length)
    sections.push(
      `Falsch-negative Gründe: ${joinedList(profile.falseNegativeReasons)}`,
    );
  if (profile.interpretationCautions?.length) {
    sections.push(
      `Interpretationshinweise: ${joinedList(profile.interpretationCautions)}`,
    );
  }
  if (profile.implementationNotes)
    sections.push(`Implementierung: ${profile.implementationNotes}`);
  return sections.join(" ");
}

function conditionLabelForId(conditionId: string): string {
  return conditionLabel(conditionId, allConditions());
}

function settingLabelForId(
  settingId: string | undefined,
  fallback = "Alle Settings",
): string {
  if (!settingId) return fallback;
  if (settingId === "general") return "Allgemeine Erkrankungsannahme";
  return (
    allSettings().find((setting) => setting.id === settingId)?.label ??
    settingId
  );
}

function modifierSummaryForCondition(conditionId: string, testId?: string): string {
  const modifiers = allModifiers().filter((m) => m.conditionId === conditionId && (!testId || modifierApplies(m.id, testId)));
  if (modifiers.length === 0) return "Keine hinterlegt";
  return modifiers
    .map(
      (modifier) => `${modifier.label} (${directionLabel(modifier.direction)})`,
    )
    .join("; ");
}

function reviewLabel(value: ReviewStatus): string {
  if (value === "needs-review") return "Prüfung ausstehend";
  if (value === "reviewed") return "Geprüft";
  return "Entwurf";
}

function completenessLabel(value: DataCompleteness): string {
  return { complete: "Vollständig", partial: "Teilweise", minimal: "Minimal" }[value];
}

function textSearchValue(values: unknown[]): string {
  return values
    .flatMap((value) => (Array.isArray(value) ? value : [value]))
    .filter((value) => value != null)
    .map((value) => String(value).toLowerCase())
    .join(" ");
}

function catalogMetadataCells(item: ReviewMetadata): string[] {
  return [
    reviewLabel(item.reviewStatus),
    qualityLabel(item.evidenceQuality),
    completenessLabel(item.dataCompleteness),
  ];
}

function catalogRows(): CatalogRow[] {
  const assumptions = normalizedAssumptions();
  const assumptionRows: CatalogRow[] = assumptions.map(
    (assumption) => {
      const conditionId =
        assumption.conditionId ?? conditionIdForLabel(assumption.condition);
      const cells = [
        "Prätest-Annahme",
        assumption.condition,
        assumption.setting,
        `${formatPercent(assumption.probability)}${assumption.rangeLow != null && assumption.rangeHigh != null ? ` (${formatPercent(assumption.rangeLow)}-${formatPercent(assumption.rangeHigh)})` : ""}`,
        modifierSummaryForCondition(conditionId),
        "–",
        "–",
        "–",
        "–",
        "–",
        "–",
        "–",
        "–",
        ...catalogMetadataCells(assumption),
        sourceSummary(assumption.sources),
        `${assumption.rationale} Grenzen: ${assumption.limitations}`,
      ];
      return {
        key: `assumption:${assumption.id}`,
        kind: "assumption",
        domain: "diagnostic-tests",
        id: assumption.id,
        status: assumption.kind,
        reviewStatus: assumption.reviewStatus,
        evidenceQuality: assumption.evidenceQuality,
        dataCompleteness: assumption.dataCompleteness,
        conditionId,
        settingId: assumption.settingId,
        cells,
        searchText: textSearchValue([
          ...cells,
          assumption.population,
          assumption.sources.map((source) => source.note),
          assumption.reviewNote,
        ]),
        sortValues: {
          condition: assumption.condition,
          setting: assumption.setting,
          test: "",
          lrPositive: null,
          lrNegative: null,
          reviewStatus: assumption.reviewStatus,
        },
        detail: {
          title: `Prätest-Annahme: ${assumption.condition} / ${assumption.setting}`,
          sources: sourceSummary(assumption.sources),
          population: assumption.population,
          rationale: assumption.rationale,
          limitations: assumption.limitations,
          reviewNote: assumption.reviewNote,
        },
      };
    },
  );
  const pretestGapRows: CatalogRow[] = pretestEvidenceGaps.map((gap) => {
    const settingLabels = gap.settingIds
      .map((settingId) => settingLabelForId(settingId, settingId))
      .join(", ");
    const cells = [
      "Prätest-Lücke",
      conditionLabelForId(gap.conditionId),
      settingLabels,
      "keine belastbare Setting-Schätzung",
      "Population prüfen",
      "–",
      "–",
      "–",
      "–",
      "–",
      "–",
      "–",
      "–",
      ...catalogMetadataCells(gap),
      sourceSummary(gap.searchedSources),
      `${gap.summary} Nächster Schritt: ${gap.recommendedNextStep}`,
    ];
    return {
      key: `pretest-gap:${gap.id}`,
      kind: "pretest-gap",
      domain: "diagnostic-tests",
      id: gap.id,
      status: "curated",
      reviewStatus: gap.reviewStatus,
      evidenceQuality: gap.evidenceQuality,
      dataCompleteness: gap.dataCompleteness,
      conditionId: gap.conditionId,
      settingId: gap.settingIds[0],
      settingIds: gap.settingIds,
      selectionSettingId: gap.settingIds.includes(controls.catalogSettingFilter.value)
        ? controls.catalogSettingFilter.value : gap.settingIds[0],
      cells,
      searchText: textSearchValue([
        ...cells,
        gap.searchedQuestion,
        gap.searchedSources.map((source) => source.note),
        gap.reviewNote,
      ]),
      sortValues: {
        condition: conditionLabelForId(gap.conditionId),
        setting: settingLabels,
        test: "",
        lrPositive: null,
        lrNegative: null,
        reviewStatus: gap.reviewStatus,
      },
      detail: {
        title: `Prätest-Lücke: ${conditionLabelForId(gap.conditionId)}`,
        sources: sourceSummary(gap.searchedSources),
        population: settingLabels,
        rationale: `${gap.summary} Recherchefrage: ${gap.searchedQuestion}`,
        limitations: gap.recommendedNextStep,
        reviewNote: gap.reviewNote,
      },
    };
  });
  const modifierRows: CatalogRow[] = allModifiers().map((modifier) => {
    const cells = [
      "Klinischer Modifikator",
      conditionLabelForId(modifier.conditionId),
      "–",
      modifier.role === "test-validity" ? "Testgüte" : modifier.role === "both" ? "Prätest und Testgüte" : "Prätest",
      `${modifier.label}; ${modifier.category}; Richtung: ${directionLabel(modifier.direction)}${modifier.quantificationStatus === "qualitative" ? "; qualitativ" : ""}${modifier.likelihoodRatio != null ? `; LR ${formatRatio(modifier.likelihoodRatio)}` : ""}${modifier.probabilityFactor != null ? `; Faktor ${formatRatio(modifier.probabilityFactor)}` : ""}`,
      "–",
      "–",
      "–",
      "–",
      "–",
      "–",
      "–",
      "–",
      ...catalogMetadataCells(modifier),
      sourceSummary(modifier.sources),
      `${modifier.rationale}${modifier.overlapWarning ? ` Doppelzählung: ${modifier.overlapWarning}` : ""} Grenzen: ${modifier.limitations}`,
    ];
    return {
      key: `modifier:${modifier.id}`,
      kind: "modifier",
      domain: "diagnostic-tests",
      id: modifier.id,
      status: modifier.kind,
      reviewStatus: modifier.reviewStatus,
      evidenceQuality: modifier.evidenceQuality,
      dataCompleteness: modifier.dataCompleteness,
      conditionId: modifier.conditionId,
      cells,
      searchText: textSearchValue([
        ...cells,
        modifier.sources.map((source) => source.note),
        modifier.reviewNote,
      ]),
      sortValues: {
        condition: conditionLabelForId(modifier.conditionId),
        setting: "",
        test: "",
        lrPositive: null,
        lrNegative: null,
        reviewStatus: modifier.reviewStatus,
      },
      detail: {
        title: `Klinischer Modifikator: ${modifier.label}`,
        sources: sourceSummary(modifier.sources),
        population: conditionLabelForId(modifier.conditionId),
        rationale: `${modifier.rationale}${modifier.overlapWarning ? ` Doppelzählung beachten: ${modifier.overlapWarning}` : ""}`,
        limitations: modifier.limitations,
        reviewNote: modifier.reviewNote,
      },
    };
  });
  const profileRows: CatalogRow[] = allProfiles().flatMap((profile) => {
    const test = allTests().find(
      (candidate) => candidate.id === profile.testId,
    );
    if (!test) return [];
    const conditionId = conditionIdForTest(test);
    const contexts = catalogTools!.catalogContexts(test, assumptions, settingsForCondition(conditionId).map(s => s.id), controls.catalogSettingFilter.value);
    const ratios = tryResolveLikelihoodRatios(profile);
    return contexts.map(({ assumption, settingIds }) => {
      const eligible = assumption && isEligiblePretest(assumption);
      const outcome = eligible
        ? calculateProfileOutcome(profile, assumption.probability ?? Number.NaN)
        : null;
      const result = outcome?.status === "computed" ? outcome.result : null;
      const cells = [
        "Test / Evidenzprofil",
        test.condition,
        assumption?.setting ?? (clinicalSettings.find(s => s.id === settingIds[0] && s.manualOnly)?.label ?? "") + " · Keine Prätest-Annahme",
        eligible ? formatPercent(assumption.probability) : "–",
        modifierSummaryForCondition(conditionId, test.id),
        test.name,
        profile.label,
        profile.cutoff,
        formatPercent(profile.sensitivity),
        formatPercent(profile.specificity),
        formatRatio(ratios?.lrPositive ?? null),
        formatRatio(ratios?.lrNegative ?? null),
        result?.ppv != null && result.npv != null
          ? `${formatPercent(result.ppv)} / ${formatPercent(result.npv)}`
          : "–",
        ...catalogMetadataCells(profile),
        sourceSummary(profile.sources),
        `Methode: ${profile.method}. Durchführung: ${profile.procedure ?? "Nach Laborprotokoll."} Begründung: ${profile.rationale} Grenzen: ${profile.limitations} ${profileStructuredNotes(profile)}`,
      ];
      return {
        key: `profile:${profile.id}:${assumption?.id ?? "none"}`,
        kind: "profile",
        domain: "diagnostic-tests",
        id: profile.id,
        status: profile.kind,
        reviewStatus: profile.reviewStatus,
        evidenceQuality: profile.evidenceQuality,
        dataCompleteness: profile.dataCompleteness,
        conditionId,
        settingId: assumption?.settingId,
        assumptionId: assumption?.id,
        settingIds,
        selectionSettingId: settingIds.includes(controls.catalogSettingFilter.value)
          ? controls.catalogSettingFilter.value
          : settingIds.includes(state.selectedSettingId) ? state.selectedSettingId : settingIds[0],
        testId: test.id,
        cells,
        searchText: textSearchValue([
          ...cells,
          test.description,
          profile.population,
          profileStructuredNotes(profile),
          profile.sources.map((source) => source.note),
          profile.reviewNote,
          assumption?.population,
          assumption?.rationale,
        ]),
        sortValues: {
          condition: test.condition,
          setting: settingLabelForId(assumption?.settingId, ""),
          test: test.name,
          lrPositive: ratios?.lrPositive ?? null,
          lrNegative: ratios?.lrNegative ?? null,
          reviewStatus: profile.reviewStatus,
        },
        detail: {
          title: profile.label.startsWith(test.name) ? profile.label : `${test.name}: ${profile.label}`,
          sources: sourceSummary(profile.sources),
          population: profile.population + (assumption && assumption.population !== profile.population
            ? " Prätest: " + assumption.population : ""),
          rationale: `Test: ${profile.rationale}${assumption ? ` Prätest: ${assumption.rationale}` : ""}`,
          limitations: `${profile.limitations} ${profileStructuredNotes(profile)}${assumption ? ` Prätest-Grenzen: ${assumption.limitations}` : ""}`,
          reviewNote: profile.reviewNote,
        },
      };
    });
  });
  const physicalRows: CatalogRow[] = physicalFindings.map((finding) => {
    const condition = physicalConditions.find(
      (candidate) => candidate.id === finding.conditionId,
    );
    const system = physicalSystems.find(
      (candidate) => candidate.id === finding.systemId,
    );
    const source = physicalSourceCitation(finding);
    const cells = [
      "Körperlicher Befund",
      condition?.label ?? finding.conditionId,
      system?.label ?? finding.systemId,
      finding.withheld ? "–" : `McGee: ${formatPhysicalPretestRange(finding)}`,
      "–",
      finding.findingLabel,
      finding.endpointType === "prognosis" ? "Prognose nach McGee" : "Untersuchungsbefund nach McGee",
      finding.positiveCriterion,
      "–",
      "–",
      finding.withheld ? "zurückgestellt" : formatPhysicalLr(finding.lrPositive),
      finding.withheld ? "zurückgestellt" : formatPhysicalLr(finding.lrNegative),
      "nicht berichtet",
      reviewLabel(finding.reviewStatus),
      qualityLabel("unclear"),
      completenessLabel("partial"),
      source,
      `${finding.limitations} ${finding.reviewNote ?? ""}`,
    ];
    return {
      key: `physical-finding:${finding.id}`,
      kind: "physical-finding",
      domain: "physical-exam",
      id: finding.id,
      status: "curated",
      reviewStatus: finding.reviewStatus,
      evidenceQuality: "unclear",
      dataCompleteness: "partial",
      conditionId: finding.conditionId,
      settingId: finding.systemId,
      testId: finding.id,
      cells,
      searchText: textSearchValue([cells, finding.source.note]),
      sortValues: {
        condition: condition?.label ?? finding.conditionId,
        setting: system?.label ?? finding.systemId,
        test: finding.findingLabel,
        lrPositive: finding.lrPositive.value,
        lrNegative: finding.lrNegative.value,
        reviewStatus: finding.reviewStatus,
      },
      detail: {
        title: `Körperlicher Befund: ${finding.findingLabel}`,
        sources: source,
        population: finding.withheld ? "Zuordnung offen" : `Prätestbereich nach McGee: ${formatPhysicalPretestRange(finding)}.`,
        rationale: finding.withheld?.reason ?? `Kriterium erfüllt: LR+ ${formatPhysicalLr(finding.lrPositive)}. Kriterium nicht erfüllt: LR− ${formatPhysicalLr(finding.lrNegative)}.`,
        limitations: finding.limitations,
        reviewNote: finding.reviewNote,
      },
    };
  });
  return [
    ...assumptionRows,
    ...pretestGapRows,
    ...modifierRows,
    ...profileRows,
    ...physicalRows,
  ];
}

function renderDataCatalog(): void {
  if (!catalogTools) {
    catalogPromise ??= Promise.all([
      import("./app/catalog"),
      import("./data/pretest-evidence-gaps.json"),
    ]).then(([module, gaps]) => {
      pretestEvidenceGaps = gaps.default as PretestEvidenceGap[];
      catalogTools = module;
      if (state.drawerOpen && state.adminMode === "catalog") renderDataCatalog();
    }).catch(() => {
      catalogPromise = null;
      setMessage(controls.actionMessage, "Datenkatalog nicht verfügbar. Bitte die Seite mit Internetverbindung neu laden.", true);
    });
    return;
  }
  const testFilter = controls.catalogTestFilter.value || "all";
  const testFilterConditionId =
    testFilter === "all"
      ? null
      : (() => {
          const test = allTests().find(
            (candidate) => candidate.id === testFilter,
          );
          return test ? conditionIdForTest(test) : physicalFindings.find(f => f.id === testFilter)?.conditionId ?? "";
        })();
  const rows = catalogTools.sortCatalogRows(
    catalogTools.filterCatalogRows(
      catalogRows(),
      {
        conditionId: controls.catalogConditionFilter.value || "all",
        settingId: controls.catalogSettingFilter.value || "all",
        testId: testFilter,
        status: controls.catalogStatusFilter.value || "all",
        reviewStatus: controls.catalogReviewFilter.value || "all",
        evidenceQuality: controls.catalogQualityFilter.value || "all",
        dataCompleteness: controls.catalogCompletenessFilter.value || "all",
        search: controls.catalogSearchInput.value,
        domain: controls.catalogDomainFilter.value || "all",
        sortBy: (controls.catalogSortSelect.value ||
          "condition") as CatalogSortKey,
      },
      testFilterConditionId,
    ),
    (controls.catalogSortSelect.value || "condition") as CatalogSortKey,
  );
  const pageCount = Math.max(1, Math.ceil(rows.length / CATALOG_PAGE_SIZE));
  catalogPage = Math.min(catalogPage, pageCount - 1);
  const pageRows = visibleCatalogRows = rows.slice(
    catalogPage * CATALOG_PAGE_SIZE,
    (catalogPage + 1) * CATALOG_PAGE_SIZE,
  );
  if (
    selectedCatalogRowKey &&
    !pageRows.some((row) => row.key === selectedCatalogRowKey)
  )
    selectedCatalogRowKey = "";
  if (!selectedCatalogRowKey && pageRows[0])
    selectedCatalogRowKey = pageRows[0].key;
  controls.catalogTableBody.textContent = "";
  controls.catalogTableBody.closest(".catalog-table-wrap")!.scrollTop = 0;
  pageRows.forEach((row) => {
    const tr = document.createElement("tr");
    tr.dataset.kind = row.kind;
    tr.dataset.id = row.id;
    tr.dataset.key = row.key;
    tr.dataset.settingId = row.selectionSettingId ?? row.settingId ?? "";
    tr.classList.toggle("is-selected", row.key === selectedCatalogRowKey);
    row.cells.forEach((value, index) => {
      const td = document.createElement("td");
      td.textContent = value;
      if (index === 0) {
        const detail = element("button", row.detail.title, "catalog-entry");
        detail.type = "button";
        detail.setAttribute("aria-controls", "catalogDetailPanel");
        detail.setAttribute("aria-pressed", String(row.key === selectedCatalogRowKey));
        td.replaceChildren(detail);
        const context = row.kind === "assumption" ? row.cells[3] : row.kind === "profile"
          ? [row.cells[1], row.cells[2], row.cells[3]].join(" · ") : row.cells[1];
        if (!row.detail.title.includes(context)) td.append(element("span", context, "catalog-context"));
      }
      if (index === 13) {
        td.textContent = "";
        td.append(reviewBadge(row.reviewStatus));
      }
      if (index === 14) {
        td.textContent = "";
        td.append(qualityBadge(row.evidenceQuality));
      }
      if (index === 15) {
        td.textContent = "";
        td.append(completenessBadge(row.dataCompleteness));
      }
      tr.append(td);
    });
    const actions = document.createElement("td");
    const selectButton = document.createElement("button");
    selectButton.type = "button";
    selectButton.className = "compact-button";
    selectButton.dataset.catalogAction = "select";
    selectButton.textContent = "Im Rechner auswählen";
    const correctButton = document.createElement("button");
    correctButton.type = "button";
    correctButton.className = "compact-button";
    correctButton.dataset.catalogAction = "correct";
    correctButton.textContent = "Als Korrektur öffnen";
    const exportButton = document.createElement("button");
    exportButton.type = "button";
    exportButton.className = "compact-button secondary-button";
    exportButton.dataset.catalogAction = "export";
    exportButton.textContent = "JSON-Vorschlag";
    actions.append(selectButton, correctButton, exportButton);
    tr.append(actions);
    controls.catalogTableBody.append(tr);
  });
  if (rows.length === 0) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 19;
    td.textContent = "Keine Einträge für diese Filter.";
    tr.append(td);
    controls.catalogTableBody.append(tr);
  }
  controls.catalogPageStatus.textContent = `${rows.length} Einträge · Seite ${catalogPage + 1} von ${pageCount}`;
  controls.catalogPreviousPageButton.disabled = catalogPage === 0;
  controls.catalogNextPageButton.disabled = catalogPage >= pageCount - 1;
  renderCatalogDetail(
    pageRows.find((row) => row.key === selectedCatalogRowKey) ?? pageRows[0],
  );
}

function badge(text: string, className: string): HTMLElement {
  const element = document.createElement("span");
  element.className = `catalog-badge ${className}`;
  element.textContent = text;
  return element;
}

function reviewBadge(value: ReviewStatus): HTMLElement {
  return badge(reviewLabel(value), `review-${value}`);
}

function qualityBadge(value: EvidenceQuality): HTMLElement {
  return badge(qualityLabel(value), `quality-${value}`);
}

function completenessBadge(value: DataCompleteness): HTMLElement {
  return badge(completenessLabel(value), `complete-${value}`);
}

function renderCatalogDetail(row: CatalogRow | undefined): void {
  controls.catalogDetailPanel.textContent = "";
  controls.markCatalogNeedsReviewButton.hidden = controls.markCatalogReviewedButton.hidden =
    !row || row.kind === "pretest-gap";
  if (!row) {
    controls.catalogDetailPanel.textContent = "Kein Eintrag ausgewählt.";
    return;
  }
  const heading = document.createElement("h4");
  heading.textContent = row.detail.title;
  const meta = document.createElement("div");
  meta.className = "catalog-detail-meta";
  meta.append(
    reviewBadge(row.reviewStatus),
    qualityBadge(row.evidenceQuality),
    completenessBadge(row.dataCompleteness),
  );
  const list = document.createElement("dl");
  [
    ["Erkrankung", row.cells[1]],
    ["Setting", row.cells[2]],
    ["Prätest", row.cells[3]],
    ["Grenzwert / Kriterium", row.cells[7]],
    ["Sensitivität / Spezifität", row.cells[8] === "–" ? "–" : row.cells[8] + " / " + row.cells[9]],
    ["LR+ / LR−", row.cells[10] === "–" && row.cells[11] === "–" ? "–" : row.cells[10] + " / " + row.cells[11]],
    ["PPV / NPV", row.cells[12]],
    ["Population / Kontext", row.detail.population],
    ["Quellen", row.detail.sources],
    ["Begründung", row.detail.rationale],
    ["Grenzen / Fallstricke", row.detail.limitations],
    ["Prüfnotiz", row.detail.reviewNote ?? "–"],
  ].forEach(([label, value]) => {
    if (!value || value === "–") return;
    const dt = document.createElement("dt");
    dt.textContent = label;
    const dd = document.createElement("dd");
    dd.textContent = value;
    if (label === "Quellen") {
      const item = catalogItem(row.kind, row.id);
      const sources = item && ("sources" in item ? item.sources : "searchedSources" in item ? item.searchedSources : []);
      if (sources?.length) {
        const references = element("ul");
        const prior = row.assumptionId ? allAssumptions().find(a => a.id === row.assumptionId) : undefined;
        const citations = [...sources, ...(prior?.sources ?? []).filter(s => !sources.some(t => s.url === t.url))];
        for (const source of citations) {
          const entry = element("li");
          if (!sources.includes(source)) entry.append("Prätest: ");
          entry.append(sourceLink(source.title + " (" + source.year + ")", source.url));
          references.append(entry);
        }
        dd.replaceChildren(references);
      }
    }
    list.append(dt, dd);
  });
  const actions = document.createElement("div");
  actions.className = "button-row";
  const selectButton = document.createElement("button");
  selectButton.type = "button";
  selectButton.className = "compact-button";
  selectButton.dataset.catalogAction = "select";
  selectButton.dataset.kind = row.kind;
  selectButton.dataset.id = row.id;
  selectButton.dataset.settingId = row.selectionSettingId ?? row.settingId ?? "";
  selectButton.textContent = "Im Rechner öffnen";
  const correctButton = document.createElement("button");
  correctButton.type = "button";
  correctButton.className = "compact-button";
  correctButton.dataset.catalogAction = "correct";
  correctButton.dataset.kind = row.kind;
  correctButton.dataset.id = row.id;
  correctButton.textContent = "Korrekturformular öffnen";
  const exportButton = document.createElement("button");
  exportButton.type = "button";
  exportButton.className = "compact-button secondary-button";
  exportButton.dataset.catalogAction = "export";
  exportButton.dataset.kind = row.kind;
  exportButton.dataset.id = row.id;
  exportButton.textContent = "JSON-Vorschlag exportieren";
  actions.append(selectButton, correctButton, exportButton);
  const back = element("button", "Zurück zur Liste", "compact-button");
  back.type = "button";
  back.onclick = () => controls.catalogTableBody.querySelector<HTMLButtonElement>(".is-selected button")?.focus();
  actions.append(back);
  controls.catalogDetailPanel.append(heading, meta, actions, list);
}

function renderEvidence(
  profile: EvidenceProfile,
  assumption: PretestAssumption,
  pretestResolution: PretestResolution,
): void {
  const openSources = new Set(
    Array.from(
      controls.evidencePanel.querySelectorAll<HTMLDetailsElement>(
        "details[open]",
      ),
    ).map((d) => d.dataset.sourceId),
  );
  controls.evidencePanel.textContent = "";
  const modifiers = selectedModifiers();
  if (profile.kind === "scenario") {
    const scenario = document.createElement("p");
    scenario.className = "scenario-note";
    scenario.textContent = `Szenario: ${profile.deviationReason ?? "Abweichung ohne Begründung"}`;
    controls.evidencePanel.append(scenario);
  }
  controls.evidencePanel.append(
    renderSources("Testgüte / Evidenzprofil", profile),
    renderSources(
      pretestResolution.status === "manual"
        ? "Manuelle Prätestwahrscheinlichkeit"
        : "Prätest-Annahme",
      assumption,
    ),
  );
  if (modifiers.length > 0) {
    const modifierSection = document.createElement("section");
    const heading = document.createElement("h3");
    heading.textContent = "Klinische Modifikatoren";
    modifierSection.append(heading);
    modifiers.forEach((modifier) => {
      const paragraph = document.createElement("p");
      paragraph.textContent = `${modifier.label} (${directionLabel(modifier.direction)}): ${modifier.rationale} Grenzen: ${modifier.limitations}`;
      modifierSection.append(paragraph);
    });
    controls.evidencePanel.append(modifierSection);
  }
  controls.evidencePanel
    .querySelectorAll<HTMLDetailsElement>("details")
    .forEach((d) => {
      d.open = openSources.has(d.dataset.sourceId);
    });
}

function guidanceForCondition(
  conditionId: string,
): ConditionGuidance | undefined {
  return conditionGuidance.find(
    (guidance) => guidance.conditionId === conditionId,
  );
}

function appendGuidanceList(
  parent: HTMLElement,
  title: string,
  items: string[],
): void {
  if (items.length === 0) return;
  const section = document.createElement("details");
  section.className = "guidance-section";
  const heading = document.createElement("summary");
  heading.textContent = `${title} · ${items.length} Hinweise`;
  const list = document.createElement("ul");
  items.forEach((item) => {
    const li = document.createElement("li");
    li.textContent = item;
    list.append(li);
  });
  section.append(heading, list);
  parent.append(section);
}

function renderGuidanceLinks(
  parent: HTMLElement,
  links: EvidenceSource[],
): void {
  const section = document.createElement("details");
  section.className = "guidance-section";
  const heading = document.createElement("summary");
  heading.textContent = `Leitlinien und Quellen · ${links.length} Belege`;
  const list = document.createElement("ul");
  list.className = "source-list guidance-link-list";
  links.forEach((source) => {
    const item = document.createElement("li");
    item.className = "source-item";
    const badge = document.createElement("span");
    badge.className = "badge";
    badge.textContent = source.kind;
    const link = sourceLink(`${source.title} (${source.year})`, source.url);
    const note = document.createElement("p");
    note.className = "muted";
    note.textContent = source.note;
    item.append(badge, link, note);
    list.append(item);
  });
  section.append(heading, list);
  parent.append(section);
}

function renderConditionGuidance(): void {
  const selectedCondition = getSelectedCondition();
  const guidance = guidanceForCondition(selectedCondition.id);
  const key = `${selectedCondition.id}:${conditionGuidance.length}`;
  if (guidanceRenderKey === key) return;
  guidanceRenderKey = key;
  controls.conditionGuidanceTitle.textContent = `Weiterführende Informationen: ${selectedCondition.label}`;
  controls.conditionGuidanceContent.textContent = "";

  if (!guidance) {
    const note = document.createElement("p");
    note.className = "muted";
    note.textContent =
      "Für diese Erkrankung ist noch keine kuratierte Kurznotiz hinterlegt. Die testbezogenen Quellen bleiben in „Zahlen, Herkunft und Begründung“ sichtbar.";
    controls.conditionGuidanceContent.append(note);
    return;
  }

  const summary = document.createElement("p");
  summary.className = "guidance-summary";
  summary.textContent = guidance.summary;
  controls.conditionGuidanceContent.append(summary);
  appendGuidanceList(
    controls.conditionGuidanceContent,
    "Wann testen?",
    guidance.whenToTest,
  );
  appendGuidanceList(
    controls.conditionGuidanceContent,
    "Geeignete Tests",
    guidance.recommendedTests,
  );
  appendGuidanceList(
    controls.conditionGuidanceContent,
    "Wichtige Fallstricke",
    guidance.pitfalls,
  );
  appendGuidanceList(
    controls.conditionGuidanceContent,
    "Setting-Hinweise",
    guidance.settingNotes,
  );
  renderGuidanceLinks(controls.conditionGuidanceContent, guidance.links);
}

function renderPosttestUncertainty(
  profile: EvidenceProfile,
  assumption: PretestAssumption,
  result: CalculationResult,
): void {
  const usesSuggestedPretest =
    state.pretestInputSource === "assumption" &&
    assumption.probability != null &&
    Math.abs(result.pretestProbability - assumption.probability) < 1e-12;
  const prior = usesSuggestedPretest && assumption.rangeLow != null && assumption.rangeHigh != null
    ? {low: assumption.rangeLow, high: assumption.rangeHigh} : undefined;
  const positive = posttestRanges(result.pretestProbability, result.lrPositive, prior, profile.lrPositiveInterval);
  const negative = posttestRanges(result.pretestProbability, result.lrNegative, prior, profile.lrNegativeInterval);
  const bounds = ({ low, high }: { low: number; high: number }) => {
    const from = formatPercent(low);
    const to = formatPercent(high);
    return from === to ? from : from + "–" + to;
  };
  const describe = ({varyingPrior, varyingLR}: ReturnType<typeof posttestRanges>) => [
    varyingPrior && "Vortest variiert: " + bounds(varyingPrior),
    varyingLR && "LR variiert: " + bounds(varyingLR),
  ].filter(Boolean).join("\n");
  const show = Boolean(positive.varyingPrior || positive.varyingLR || negative.varyingLR);
  controls.uncertaintySummary.classList.toggle("hidden", !show);
  $("positiveRange").textContent = show ? describe(positive) || "Keine Spanne belegt" : "";
  $("negativeRange").textContent = show ? describe(negative) || "Keine Spanne belegt" : "";
  $("rangeBasis").textContent = !show ? "" : [
    positive.varyingPrior && pretestRangeLabel(assumption) + " bei fester LR.",
    (positive.varyingLR || negative.varyingLR) && "LR-Intervall bei festem Vortestwert.",
    "Kein individuelles Vertrauensintervall.",
  ].filter(Boolean).join(" ");
}

function drawNomogram(result: CalculationResult): void {
  const impact = modifierImpact(getSelectedProfile(), result);
  drawNomogramCanvases(
    {
      positive: controls.nomogramPositive,
      negative: controls.nomogramNegative,
    },
    result,
    impact,
  );
}

function clearNomogram(): void {
  [controls.nomogramPositive, controls.nomogramNegative].forEach((canvas) => {
    const context = canvas.getContext("2d");
    context?.clearRect(0, 0, canvas.width, canvas.height);
    canvas.setAttribute(
      "aria-label",
      "Keine Posttestberechnung: gültige Prätestwahrscheinlichkeit und binäre Testgüte erforderlich.",
    );
    canvas.textContent = canvas.getAttribute("aria-label")!;
  });
}

function currentCalculation(): {
  test: DiagnosticTest;
  profile: EvidenceProfile;
  assumption: PretestAssumption;
  pretestResolution: PretestResolution;
  pretestProbability: number;
  result: CalculationResult | null;
  notComputableReason?: string;
} {
  const test = getSelectedTest();
  const profile = getSelectedProfile();
  const pretestResolution = resolvePretestAssumption();
  const pretestProbability = state.pretestInputSource === "assumption"
    ? pretestResolution.probability
    : state.pretestInputSource === "unset" ? Number.NaN : state.manualPretestPercent / 100;
  const outcome = calculateProfileOutcome(profile, pretestProbability);
  return {
    test,
    profile,
    assumption: pretestResolution.assumption,
    pretestResolution,
    pretestProbability,
    result: outcome.status === "computed" ? outcome.result : null,
    notComputableReason:
      outcome.status === "not-computable" ? outcome.reason : undefined,
  };
}

// Match only shared clinical questions. Switching tabs alone keeps both scenarios intact.
const examToTest = new Map([
  ["cushing-syndrom", "cushing-syndrom-hyperkortisolismus"],
  ["herzinsuffizienz", "herzinsuffizienz"],
  ["lungenembolie", "lungenembolie"],
  ["beinvenenthrombose", "tiefe-venenthrombose"],
  ["schilddruesenknoten-karzinomrisiko", "schilddrusenknoten-malignitatsrisiko"],
  ["hyperthyreose", "schilddrusenfunktionsstorung"],
  ["hypothyreose", "schilddrusenfunktionsstorung"],
  ["schilddruesenerkrankung", "schilddrusenfunktionsstorung"],
]);

function updateExamContinuation() {
  const current = physicalFindings.find(row => row.id === state.selectedPhysicalFindingId);
  const id = current?.endpointType === "prognosis" ? undefined : examToTest.get(state.selectedPhysicalConditionId ?? "");
  const target = clinicalConditions.find(condition => condition.id === id);
  const button = $("examTests");
  button.hidden = !target;
  button.textContent = target ? `Zu den Tests: ${target.label} →` : "";
}

function renderPhysicalMain(): void {
  if (!examModule) return;
  if (!exam) {
    exam = examModule.mountPhysicalExam(controls.physicalExamGrid, (finding, percent, source) => {
      const changed = state.selectedPhysicalFindingId !== finding.id;
      state.selectedPhysicalSystemId = finding.systemId;
      state.selectedPhysicalConditionId = finding.conditionId;
      state.selectedPhysicalFindingId = finding.id;
      state.physicalPretestPercent = percent;
      state.physicalInputSource = source;
      if (changed) updateExamContinuation();
      persistState();
    });
    const button = element("button", "", "exam-link");
    button.id = "examTests";
    button.type = "button";
    button.onclick = () => {
      const id = examToTest.get(state.selectedPhysicalConditionId ?? "");
      if (id) void switchView("diagnostic-tests", id);
    };
    controls.physicalExamGrid.querySelector(".exam-charts")!.after(button);
  }
  exam.restore(state.selectedPhysicalFindingId, state.physicalPretestPercent ?? null, state.physicalInputSource);
  updateExamContinuation();
}
function renderMode(): void {
  const physicalMode = state.appMode === "physical-exam";
  $("practicePanel").classList.toggle("hidden", physicalMode);
  if (physicalMode) $("probabilitySummary").classList.add("hidden");
  controls.calculatorGrid.classList.toggle("hidden", physicalMode);
  controls.physicalExamGrid.classList.toggle("hidden", !physicalMode);
  controls.diagnosticModeTab.classList.toggle("is-active", !physicalMode);
  controls.physicalModeTab.classList.toggle("is-active", physicalMode);
  controls.diagnosticModeTab.setAttribute(
    "aria-selected",
    String(!physicalMode),
  );
  controls.physicalModeTab.setAttribute("aria-selected", String(physicalMode));
  controls.diagnosticModeTab.tabIndex = physicalMode ? -1 : 0;
  controls.physicalModeTab.tabIndex = physicalMode ? 0 : -1;
}

function currentPracticeQuestion(): PracticeQuestion | undefined {
  return applicableQuestion(
    practiceQuestions,
    state.selectedConditionId,
    state.clinicalContext ?? "suspicion",
    state.selectedPracticeQuestionId,
  );
}

function syncDiagnosticChain(): void {
  if (!diagnosticChains.length) return;
  const { selectedConditionId, selectedSettingId, selectedDiagnosticChainId } =
    state;
  // Keep a manually chosen example until the next disease or question selection.
  if (
    state.diagnosticChainConditionId === selectedConditionId &&
    diagnosticChains.some((chain) => chain.id === selectedDiagnosticChainId)
  )
    return;
  const preferred =
    chainsForContext(
      diagnosticChains,
      selectedConditionId,
      selectedSettingId,
    )[0] ??
    diagnosticChains.find((chain) => chain.conditionId === selectedConditionId);
  state.selectedDiagnosticChainId = preferred?.id;
  state.diagnosticChainConditionId = selectedConditionId;
}

function setCondition(id: string, question?: PracticeQuestion): void {
  state.selectedFindingCategory = undefined;
  state.selectedConditionId = id;
  state.selectedPracticeQuestionId = question?.id;
  const context = state.clinicalContext ?? "suspicion";
  state.clinicalContext = question?.contexts.includes(context)
    ? context
    : (question?.contexts[0] ?? "suspicion");
  state.diagnosticChainConditionId = undefined;
  ensureSettingMatchesCondition(id);
  selectDefaultTestForCondition(id);
  state.selectedModifierIds = [];
  resetPretestForContext();
  practiceRenderKey = "";
}

function selectCondition(id: string, question?: PracticeQuestion): void {
  setCondition(id, question);
  saveAndRender();
}

function testScope(testId: string, assumptions = normalizedAssumptions()) {
  const { selectedConditionId, selectedSettingId } = state;
  const source = resolveAssumption(assumptions, selectedConditionId, selectedSettingId, testId);
  const scoped = source ?? assumptions.find(a => a.conditionId === selectedConditionId &&
    a.settingId === "general" && a.applicableTestIds?.includes(testId));
  return priorScope(testId, scoped?.id);
}

function selectTest(id: string, profileId?: string): void {
  if (!orderedTestsForCondition(state.selectedConditionId).some(t => t.id === id)) return;
  const previousScope = testScope(state.selectedTestId);
  const profiles = profilesForTest(id);
  const preferred = profileId ?? (state.selectedTestId === id ? state.selectedEvidenceProfileId : undefined);
  if (state.selectedTestId !== id) state.selectedFindingCategory = undefined;
  state.selectedTestId = id;
  state.selectedEvidenceProfileId =
    profiles.find(p => p.id === preferred)?.id ??
    profiles.find(p => p.isDefault)?.id ?? profiles[0]?.id;
  if (testScope(id) !== previousScope) {
    state.selectedModifierIds = [];
    resetPretestForContext();
  }
  saveAndRender();
}

function selectHit(hit: Hit): void {
  const {test, conditionId} = hit;
  if (!test) {
    selectCondition(conditionId, hit.question);
    return;
  }
  const current = currentPracticeQuestion();
  const {question, allowed} = testContext(test, practiceQuestions, state.selectedSettingId, current);
  if (!allowed) return;
  if (state.selectedConditionId !== conditionId || current?.id !== question?.id) {
    selectCondition(conditionId, question);
  }
  selectTest(test.id, hit.profile?.id);
  if (matchMedia("(max-width: 980px)").matches || controls.nomogramSizeToggle.checked)
    requestAnimationFrame(() => jumpTo(controls.nomogramCard));
}

const openPracticeCase = mountCaseFinder($("caseFinder"), prepareCaseReference, startCalculator);
const finder = mountTestFinder($("practicePanel"), selectCondition, selectHit, (context, question) => {
  const previous = currentPracticeQuestion();
  state.clinicalContext = context;
  state.selectedPracticeQuestionId = question?.id;
  state.selectedFindingCategory = undefined;
  if (previous?.id !== currentPracticeQuestion()?.id) {
    state.selectedModifierIds = [];
    selectDefaultTestForCondition(state.selectedConditionId);
    resetPretestForContext();
  }
  saveAndRender();
}, openPracticeCase);

function updatePracticePanel(): void {
  const q = currentPracticeQuestion();
  const key = [
    state.selectedConditionId,
    state.selectedTestId,
    state.selectedEvidenceProfileId,
    state.selectedSettingId,
    state.clinicalContext,
    q?.id,
    practiceQuestions.length,
    state.customTests.length,
    state.customEvidenceProfiles.length,
    state.customAssumptions.length,
    state.customModifiers.length,
  ].join("|");
  if (key === practiceRenderKey) return;
  practiceRenderKey = key;
  populateSelectors();
  const conditions = allConditions();
  const tests = allTests();
  finder.update({
    conditions,
    index: practiceIndex(conditions, conditionGuidance, tests, allModifiers()),
    questions: practiceQuestions,
    question: q,
    tests,
    profiles: allProfiles(),
    choices: orderedTestsForCondition(state.selectedConditionId),
    test: getSelectedTest(),
    context: state.clinicalContext ?? "suspicion",
    setting: state.selectedSettingId,
  });
  renderPractice(
    $("practiceSteps"),
    q,
    state.selectedFindingCategory,
    conditionGuidance.find((g) => g.conditionId === state.selectedConditionId),
    (finding) => {
      state.selectedFindingCategory = finding;
      persistState();
    },
  );
}


function renderMain(probabilityOnly = false): void {
  if (!curatedAssumptions.length) return;
  if (!allTests().some(t => t.conditionId === state.selectedConditionId))
    setCondition(defaultState.selectedConditionId);
  ensureSettingMatchesCondition(state.selectedConditionId);
  if (
    !applicableTests(
      allTests(),
      state.selectedConditionId,
      currentPracticeQuestion(),
      state.selectedSettingId,
    ).some((t) => t.id === state.selectedTestId)
  ) {
    selectDefaultTestForCondition(state.selectedConditionId);
    resetPretestForContext();
  }
  // Apply sourced defaults only after lazy data arrive; never replace a manual/cleared input.
  if (!startupAssumptionApplied && curatedAssumptions.length > 0) {
    startupAssumptionApplied = true;
    if (state.pretestInputSource === "assumption") {
      resetPretestForContext();
    }
  }
  const {
    test,
    profile,
    assumption,
    pretestResolution,
    pretestProbability,
    result,
    notComputableReason,
  } = currentCalculation();
  const pretestPercent = clampProbabilityPercent(pretestProbability * 100);
  const noNumericCategory =
    assumption.probability === null &&
    assumption.sourceCheck?.status === "verified";
  controls.pretestRange.disabled = noNumericCategory;
  controls.pretestNumber.disabled = noNumericCategory;
  state.selectedEvidenceProfileId = profile.id;
  updatePracticePanel();
  controls.pretestRange.value = Number.isFinite(pretestPercent)
    ? String(pretestPercent)
    : "0";
  controls.pretestRange.dataset.unset = String(
    !Number.isFinite(pretestPercent),
  );
  controls.pretestRange.setAttribute(
    "aria-valuetext",
    Number.isFinite(pretestPercent)
      ? `${formatPercent(pretestProbability)}; ${pretestInputLabel(state.pretestInputSource)}`
      : "Prätest nicht festgelegt",
  );
  controls.pretestNumber.setAttribute(
    "aria-invalid",
    String(Boolean($("pretestInputError").textContent)),
  );
  if (state.pretestInputSource !== "unset") {
    $("pretestInputError").textContent = "";
    controls.pretestNumber.removeAttribute("aria-invalid");
  }
  // An input event may already have followed a context change in this frame.
  // Preserve partial decimals and invalid text for correction, not an earlier prior.
  const field = controls.pretestNumber;
  const editing = document.activeElement === field && state.pretestInputSource === "manual"
    && parseProbabilityPercent(field.value) === state.manualPretestPercent;
  if (!editing && !$("pretestInputError").textContent) {
    const value = state.pretestInputSource === "unset" ? ""
      : state.pretestInputSource === "assumption" ? formatPretestPercentInput(pretestProbability * 100, true)
      : decimalInput(state.manualPretestPercent);
    if (field.value !== value) field.value = value;
  }
  controls.pretestValue.textContent = formatPercent(pretestProbability);
  setBar(controls.pretestBar, pretestProbability);
  const isComputable = result != null;
  $("toResults").hidden = !isComputable;
  $("toResults").textContent = isComputable && profile.lrDerivation === "derived"
    ? "Pro 1.000 Personen" : "Ergebnis einordnen";
  $("jumpResult").textContent = isComputable ? "Nomogramm ↓" : "Einordnung ↓";
  $("nomogramTitle").textContent = isComputable || profile.calculationMode === "binary-lr"
    ? "Nomogramm" : "Klinische Einordnung";
  const applicability = $("applicabilityNote");
  $("thyroidSymptoms").hidden = test.id !== "thyroid-function-reflex";
  applicability.textContent = dDimerWarning(test.id, pretestProbability);
  applicability.classList.toggle("hidden", !applicability.textContent);
  $("probabilitySummary").classList.toggle("hidden", !result);
  if (result) {
    const origin =
      state.pretestInputSource === "assumption"
        ? pretestResolution.title
        : pretestInputLabel(state.pretestInputSource);
    $("summaryTest").textContent = test.condition + " · " + origin;
    $("summaryPre").textContent = formatPercent(result.pretestProbability);
    $("summaryPositive").textContent = formatPercent(
      result.postPositiveProbability,
    );
    $("summaryNegative").textContent = formatPercent(
      result.postNegativeProbability,
    );
  }
  controls.calculationModeBadge.textContent = isComputable
    ? state.pretestInputSource === "illustrative"
      ? "Bayes-Berechnung · Lehrbeispiel"
      : "Bayes-Berechnung"
    : profile.calculationMode === "binary-lr"
      ? "Prätestwert erforderlich"
      : profile.calculationMode === "categorical"
        ? "Risikokategorie"
        : "Klinischer Workflow";
  controls.calculationModeBadge.className = `calculation-mode-badge mode-${profile.calculationMode}`;
  controls.calculationUnavailable.classList.toggle("hidden", isComputable);
  controls.nomogramUnavailable.classList.toggle("hidden", isComputable);
  controls.nomogramCard.classList.toggle("is-unavailable", !isComputable);
  const exampleNote = $("nomogramExampleNote");
  exampleNote.classList.toggle(
    "hidden",
    !isComputable || state.pretestInputSource !== "illustrative",
  );
  exampleNote.textContent = `Lehrbeispiel · Prätest ${formatPercent(pretestProbability)} · keine Erkrankungs- oder Settingprävalenz`;
  if (result) {
    controls.lrPositive.textContent = formatRatio(result.lrPositive);
    controls.lrNegative.textContent = formatRatio(result.lrNegative);
    controls.postPositiveValue.textContent = formatPercent(
      result.postPositiveProbability,
    );
    controls.postNegativeValue.textContent = formatPercent(
      result.postNegativeProbability,
    );
    setBar(controls.postPositiveBar, result.postPositiveProbability);
    setBar(controls.postNegativeBar, result.postNegativeProbability);
    controls.interpretation.textContent = describeResult(result);
    renderCohortExplanation(
      controls.cohortExplanation,
      profile,
      result,
      "positivem Test",
      "negativem Test",
    );
    renderPosttestUncertainty(profile, assumption, result);
    drawNomogram(result);
  } else {
    for (const id of ["summaryTest", "summaryPre", "summaryPositive", "summaryNegative", "positiveRange", "negativeRange", "rangeBasis"])
      $(id).replaceChildren();
    const modeLabel =
      profile.calculationMode === "categorical"
        ? "Kategorische Risikoklassifikation"
        : "Klinischer Workflow";
    const reason = notComputableReason ?? "Keine binäre Testgüte hinterlegt.";
    const ratios = tryResolveLikelihoodRatios(profile);
    controls.lrPositive.textContent = formatRatio(ratios?.lrPositive ?? null);
    controls.lrNegative.textContent = formatRatio(ratios?.lrNegative ?? null);
    controls.postPositiveValue.textContent = "–";
    controls.postNegativeValue.textContent = "–";
    setBar(controls.postPositiveBar, 0);
    setBar(controls.postNegativeBar, 0);
    controls.calculationUnavailable.textContent = `${profile.calculationMode === "binary-lr" ? "Berechnung noch nicht möglich" : modeLabel}: ${reason}`;
    controls.nomogramUnavailable.textContent = `Kein Nomogramm: ${reason}`;
    controls.interpretation.textContent =
      profile.calculationMode === "binary-lr"
        ? "Für die Rechnung fehlt ein gültiger Prätestwert. Testgüte allein bestimmt keine Posttestwahrscheinlichkeit."
        : "Dieses Verfahren wird als Kontext oder Ablauf dargestellt. Ohne belastbare binäre Likelihood-Ratios wird keine Posttestwahrscheinlichkeit berechnet.";
    controls.cohortExplanation.className = "cohort-explanation warning";
    controls.cohortExplanation.textContent =
      profile.calculationMode === "binary-lr"
        ? "Keine 1000er-Veranschaulichung ohne gültige Ausgangswahrscheinlichkeit."
        : "Keine 1000er-Veranschaulichung: Für dieses Profil liegt keine direkt anwendbare Sensitivität/Spezifität vor.";
    controls.uncertaintySummary.classList.add("hidden");
    clearNomogram();
  }
  const categoryKey = [
    profile.id,
    state.selectedSettingId,
    state.selectedConditionId,
    state.clinicalContext,
  ].join("|");
  if (categoryRenderKey !== categoryKey) {
    probabilityOnly = false;
    renderProfileCategories($("profileCategories"), profile);
    renderResultEvidence($("resultEvidenceLabel"), $("resultEvidence"), profile);
    categoryRenderKey = categoryKey;
  }
  if (!probabilityOnly) {
    renderScenarioBanner(profile);
    renderMismatchWarning(test);
    renderPretestStatus(pretestResolution);
    renderPretestEstimatePanel(assumption, profile);
    renderDecisionModifiers();
    renderEvidence(profile, assumption, pretestResolution);
    renderConditionGuidance();
  }
  renderPretestInputHint(pretestResolution);
  $("nomogramProfile").textContent = $("profileField").hidden
    ? test.name + " · " + profile.label : test.name;
  const reference = profile.sources[0];
  $("printEvidence").textContent = [
    profile.label, profile.population, profile.cutoff,
    reference && `${reference.title} (${reference.year})`,
    profile.kind !== "curated" ? "Eigene Angabe" : profile.reviewStatus !== "reviewed" ? "Fachliche Freigabe offen" : "",
  ].filter(Boolean).join(" · ");
  const tests = orderedTestsForCondition(state.selectedConditionId);
  const testIds = new Set(tests.map(t => t.id));
  const assumptions = normalizedAssumptions();
  const activeScope = testScope(test.id, assumptions);
  updateTestComparison({
    tests,
    sharedTestIds: new Set(tests.filter(t => testScope(t.id, assumptions) === activeScope).map(t => t.id)),
    profiles: allProfiles().filter(p => testIds.has(p.testId)),
    selected: profile.id,
    pretest: pretestProbability,
  });
  if (!probabilityOnly || state.selectedModifierIds.length) {
    renderModifierSelector(pretestProbability);
  }
  if (result) renderModifierImpact(profile, result);
  else {
    controls.resultModifierImpact.classList.add("hidden");
    controls.nomogramModifierImpact.classList.add("hidden");
  }
  renderDetails(
    test,
    profile,
    assumption,
    result,
    pretestProbability,
    pretestResolution,
  );
  const selectedChain = diagnosticChains.find(
    (chain) => chain.id === state.selectedDiagnosticChainId,
  );
  const chainContext = $("diagnosticChainContext");
  chainContext.textContent = chainContextNote(selectedChain, test, state.selectedSettingId, pretestProbability);
  chainContext.classList.toggle("hidden", !chainContext.textContent);
  if (probabilityOnly && selectedChain?.calculationPolicy !== "conditional-lr") return;
  if (!probabilityOnly) {
    populateSelect(
      controls.diagnosticChainSelect,
      diagnosticChains.map((chain) => ({ value: chain.id, label: chain.label })),
      selectedChain?.id ?? "",
    );
    if (!selectedChain) {
      const placeholder = new Option("Beispiel auswählen", "", true, true);
      placeholder.disabled = true;
      controls.diagnosticChainSelect.prepend(placeholder);
    }
  }
  const chainViewModels = selectedChain
    ? [
        calculateDiagnosticChain(
          selectedChain,
          allTests(),
          allProfiles(),
          pretestProbability,
        ),
      ].filter((chain): chain is NonNullable<typeof chain> => chain != null)
    : [];
  renderDiagnosticChains(
    controls.diagnosticChainsPanel,
    chainViewModels,
    pretestProbability,
  );
}

function renderDrawer(): void {
  if (state.drawerOpen) populateAdminSelectors();
  controls.drawer.classList.toggle(
    "is-fullscreen",
    Boolean(state.catalogFullscreen && state.adminMode === "catalog"),
  );
  controls.drawerOpenButton.setAttribute(
    "aria-expanded",
    String(state.drawerOpen),
  );
  if (!state.drawerOpen) return;
  document
    .querySelectorAll<HTMLButtonElement>("[data-admin-mode]")
    .forEach((button) => {
      button.classList.toggle(
        "is-active",
        button.dataset.adminMode === state.adminMode,
      );
      button.setAttribute("aria-pressed", String(button.dataset.adminMode === state.adminMode));
    });
  document.querySelectorAll<HTMLElement>("[data-panel]").forEach((panel) => {
    panel.classList.toggle("hidden", panel.dataset.panel !== state.adminMode);
  });
  controls.customDataSummary.textContent = `${state.customTests.length} eigene Tests, ${state.customEvidenceProfiles.length} eigene Evidenzprofile/Szenarien, ${state.customAssumptions.length} eigene Prätest-Annahmen und ${state.customModifiers.length} eigene Modifikatoren.`;
  controls.catalogFullscreenButton.textContent = state.catalogFullscreen
    ? "Normalbreite"
    : "Vollbildmodus";
  if (state.adminMode === "data") renderAdminOverview();
  if (state.adminMode === "catalog") renderDataCatalog();
  if (state.adminMode === "profile") renderProfilePreview();
  if (state.adminMode === "scenario") renderScenarioPreview();
}

function render(probabilityOnly = false): void {
  if (!probabilityOnly) renderMode();
  if (state.appMode === "diagnostic-tests") renderMain(probabilityOnly);
  else if (physicalFindings.length > 0) renderPhysicalMain();
  if (state.drawerOpen) renderDrawer();
}

function openDrawer(
  mode: CalculatorState["adminMode"] = state.adminMode,
): void {
  state.drawerOpen = true;
  state.adminMode = mode;
  clearMessage(controls.actionMessage);
  controls.drawer.querySelector(".drawer-header")!.after(storageWarning, controls.actionMessage);
  controls.drawer.showModal();
  controls.drawer.scrollTop = 0;
  renderDrawer();
}

function closeDrawer(): void {
  state.drawerOpen = false;
  controls.drawer.close();
  $("loadingStatus").before(storageWarning);
  $("resetButton").parentElement!.after(controls.actionMessage);
  renderDrawer();
  controls.drawerOpenButton.focus({ preventScroll: true });
}

function toggleDisclaimer(): void {
  const expanded =
    controls.disclaimerToggleButton.getAttribute("aria-expanded") === "true";
  const nextExpanded = !expanded;
  controls.disclaimerToggleButton.setAttribute(
    "aria-expanded",
    String(nextExpanded),
  );
  controls.disclaimerContent.classList.toggle("hidden", !nextExpanded);
  controls.disclaimerToggleIcon.textContent = nextExpanded ? "−" : "+";
  controls.disclaimerToggleLabel.textContent = nextExpanded
    ? "Details ausblenden"
    : "Details anzeigen";
}

function handleNomogramSizeToggle(): void {
  const expanded = controls.nomogramSizeToggle.checked;
  controls.calculatorGrid.classList.toggle("nomogram-focus", expanded);
  controls.nomogramCard.classList.toggle("is-focused", expanded);
  window.requestAnimationFrame(() => {
    if (state.appMode === "diagnostic-tests" && curatedAssumptions.length) {
      const result = currentCalculation().result;
      if (result) drawNomogram(result);
    }
  });
  if (expanded) {
    controls.nomogramCard.scrollIntoView({
      block: "start",
      behavior: "smooth",
    });
  }
}

function profileFromForm(kind: "custom" | "scenario"): EvidenceProfile {
  const prefix = kind === "custom" ? "profile" : "scenario";
  const sensitivity = $<HTMLInputElement>(prefix + "Sensitivity").valueAsNumber / 100;
  const specificity = $<HTMLInputElement>(prefix + "Specificity").valueAsNumber / 100;
  const ratios = likelihoodRatiosFromSensitivitySpecificity(
    sensitivity,
    specificity,
  );
  const baseProfile = getSelectedProfile();
  if (kind === "scenario") {
    return {
      ...baseProfile,
      id: uniqueId("scenario-profile"),
      // Changing test performance invalidates the original study's intervals and verification.
      sourceCheck: undefined,
      sensitivityInterval: undefined,
      specificityInterval: undefined,
      lrPositiveInterval: undefined,
      lrNegativeInterval: undefined,
      resultCategories: undefined,
      nonComputableReason: undefined,
      label: $<HTMLInputElement>("scenarioLabel").value.trim(),
      kind: "scenario",
      calculationMode: "binary-lr",
      lrDerivation: "derived",
      sensitivity,
      specificity,
      lrPositive: ratios.lrPositive,
      lrNegative: ratios.lrNegative,
      procedure:
        $<HTMLInputElement>("scenarioProcedure").value.trim() ||
        baseProfile.procedure,
      intendedUse: baseProfile.intendedUse ?? baseProfile.purpose ?? "scenario",
      preanalyticRisk: baseProfile.preanalyticRisk ?? "unclear",
      applicabilityWarning:
        baseProfile.applicabilityWarning ?? baseProfile.limitations,
      reviewPriority: "medium",
      rationale: `Abweichendes Szenario zu ${baseProfile.label}.`,
      limitations: baseProfile.limitations,
      deviationFromProfileId: baseProfile.id,
      deviationReason: $<HTMLTextAreaElement>("scenarioReason").value.trim(),
      lastReviewed: new Date().toISOString().slice(0, 10),
      isDefault: false,
      sources: baseProfile.sources,
      ...localReviewMetadata("expert-opinion", "partial"),
    };
  }
  const testId = controls.profileTestSelect.value || getSelectedTest().id;
  return {
    id: uniqueId("custom-profile"),
    testId,
    label: $<HTMLInputElement>("profileLabel").value.trim(),
    kind: "custom",
    calculationMode: "binary-lr",
    lrDerivation: "derived",
    method: $<HTMLInputElement>("profileMethod").value.trim(),
    cutoff: $<HTMLInputElement>("profileCutoff").value.trim(),
    procedure: $<HTMLInputElement>("profileProcedure").value.trim(),
    intendedUse: "lokales Evidenzprofil",
    preanalyticRisk: "unclear",
    applicabilityWarning:
      $<HTMLTextAreaElement>("profileLimitations").value.trim(),
    reviewPriority: "medium",
    sensitivity,
    specificity,
    lrPositive: ratios.lrPositive,
    lrNegative: ratios.lrNegative,
    population: $<HTMLTextAreaElement>("profilePopulation").value.trim(),
    rationale: $<HTMLTextAreaElement>("profileRationale").value.trim(),
    limitations: $<HTMLTextAreaElement>("profileLimitations").value.trim(),
    sources: [sourceFromForm("profile", "Lokale Annahme")],
    lastReviewed: new Date().toISOString().slice(0, 10),
    isDefault: profilesForTest(testId).length === 0,
    ...localReviewMetadata("expert-opinion", "partial"),
  };
}

function renderProfilePreview(): void {
  const profile = profileFromForm("custom");
  const issues = validateEvidenceProfile(profile);
  $("profilePreview").textContent = issues.length
    ? `Bitte prüfen: ${issues.map((issue) => issue.message).join(" ")}`
    : `Vorschau: LR+ ${formatRatio(profile.lrPositive ?? null)}, LR− ${formatRatio(profile.lrNegative ?? null)}.`;
}

function renderScenarioPreview(): void {
  const profile = profileFromForm("scenario");
  const issues = validateEvidenceProfile(profile);
  $("scenarioPreview").textContent = issues.length
    ? `Bitte prüfen: ${issues.map((issue) => issue.message).join(" ")}`
    : `Vorschau: Szenario zu „${getSelectedProfile().label}“ mit LR+ ${formatRatio(profile.lrPositive ?? null)}, LR− ${formatRatio(profile.lrNegative ?? null)}.`;
}

function saveCustomTest(): void {
  clearMessage($("customTestMessage"));
  const test: DiagnosticTest = {
    id: uniqueId("custom-test"),
    name: $<HTMLInputElement>("customTestName").value.trim(),
    category: $<HTMLInputElement>("customTestCategory").value.trim(),
    condition: $<HTMLInputElement>("customTestCondition").value.trim(),
    conditionId: conditionIdForLabel(
      $<HTMLInputElement>("customTestCondition").value.trim(),
    ),
    description: $<HTMLTextAreaElement>("customTestDescription").value.trim(),
    evidenceProfiles: [],
    custom: true,
  };
  if (!test.name || !test.category || !test.condition || !test.description) {
    setMessage(
      $("customTestMessage"),
      "Bitte Name, Kategorie, Krankheitsbild und Beschreibung ausfüllen.",
      true,
    );
    return;
  }
  pendingTest = test;
  state.adminMode = "profile";
  renderDrawer();
  controls.profileTestSelect.value = test.id;
  renderProfilePreview();
  setMessage($("profileMessage"), "Entwurf: „" + test.name + "“ wird zusammen mit dem ersten gültigen Profil gespeichert.");
  controls.profileTestSelect.focus();
}

function saveProfile(kind: "custom" | "scenario"): void {
  const messageEl = $(kind === "custom" ? "profileMessage" : "scenarioMessage");
  clearMessage(messageEl);
  const profile = profileFromForm(kind);
  const issues = validateEvidenceProfile(profile);
  if (issues.length > 0) {
    setMessage(messageEl, issues.map((issue) => issue.message).join(" "), true);
    return;
  }
  if (pendingTest?.id === profile.testId) {
    state.customTests = [...state.customTests, pendingTest];
    pendingTest = undefined;
  }
  const test = [...curatedTests, ...state.customTests].find(t => t.id === profile.testId);
  if (!test) {
    setMessage(messageEl, "Bitte einen vorhandenen Test auswählen.", true);
    return;
  }
  state.customEvidenceProfiles = [...state.customEvidenceProfiles, profile];
  state.appMode = "diagnostic-tests";
  if (test.conditionId !== state.selectedConditionId) setCondition(test.conditionId);
  const previous = testScope(state.selectedTestId);
  state.selectedTestId = profile.testId;
  state.selectedEvidenceProfileId = profile.id;
  if (testScope(state.selectedTestId) !== previous) resetPretestForContext();
  saveAndNotify(
    messageEl,
    kind === "scenario"
      ? "Szenario gespeichert."
      : "Evidenzprofil gespeichert.",
  );
}

function saveCustomAssumption(): void {
  clearMessage($("customAssumptionMessage"));
  const range = parseRangePercent($<HTMLInputElement>("customAssumptionRange").value);
  if (!range) {
    setMessage($("customAssumptionMessage"), "Spanne in Prozent angeben, z. B. 0,5–2 oder 5-20, oder das Feld leer lassen.", true);
    return;
  }
  const condition = $<HTMLInputElement>(
    "customAssumptionCondition",
  ).value.trim();
  const setting = $<HTMLInputElement>("customAssumptionSetting").value.trim();
  const settingId =
    $<HTMLInputElement>("customAssumptionSettingId").value.trim() ||
    settingIdForLabel(setting);
  const evidenceLevel = $<HTMLSelectElement>("customAssumptionEvidenceLevel")
    .value as "direct" | "fallback";
  const assumption: PretestAssumption = {
    id: uniqueId("custom-pretest"),
    condition,
    conditionId: conditionIdForLabel(condition),
    setting,
    settingId: evidenceLevel === "fallback" ? "general" : settingId,
    evidenceLevel,
    population: $<HTMLTextAreaElement>(
      "customAssumptionPopulation",
    ).value.trim(),
    probability: $<HTMLInputElement>("customAssumptionProbability").valueAsNumber / 100,
    ...range,
    rationale: $<HTMLTextAreaElement>("customAssumptionRationale").value.trim(),
    limitations: $<HTMLTextAreaElement>(
      "customAssumptionLimitations",
    ).value.trim(),
    sources: [sourceFromForm("customAssumption", "Lokale Annahme")],
    lastReviewed: new Date().toISOString().slice(0, 10),
    kind: "custom",
    custom: true,
    ...localReviewMetadata("expert-opinion", "partial"),
  };
  const issues = validatePretestAssumption(assumption);
  if (issues.length > 0) {
    setMessage(
      $("customAssumptionMessage"),
      issues.map((issue) => issue.message).join(" "),
      true,
    );
    return;
  }
  state.customAssumptions = [...state.customAssumptions, assumption];
  if (!allTests().some(t => t.conditionId === assumption.conditionId)) {
    saveAndNotify($("customAssumptionMessage"), "Annahme gespeichert. Für dieses Krankheitsbild fehlt noch ein Test mit Evidenzprofil.");
    return;
  }
  state.appMode = "diagnostic-tests";
  state.selectedAssumptionId = assumption.id;
  state.selectedConditionId =
    assumption.conditionId ?? state.selectedConditionId;
  if (assumption.settingId !== "general")
    state.selectedSettingId = assumption.settingId ?? state.selectedSettingId;
  state.manualPretestPercent = clampProbabilityPercent(
    (assumption.probability ?? Number.NaN) * 100,
  );
  state.pretestInputSource =
    assumption.probability == null ? "unset" : "manual";
  saveAndNotify($("customAssumptionMessage"), "Prätest-Annahme gespeichert.");
}

function modifierFromForm(): ClinicalModifier {
  const optionalNumber = (id: string) => {
    const field = $<HTMLInputElement>(id);
    return field.value || field.validity.badInput ? field.valueAsNumber : undefined;
  };
  const likelihoodRatio = optionalNumber("modifierLikelihoodRatio");
  const probabilityFactor = optionalNumber("modifierProbabilityFactor");
  const quantificationStatus = likelihoodRatio != null
    ? "likelihood-ratio"
    : probabilityFactor != null
      ? "probability-factor"
      : "qualitative";
  return {
    id: uniqueId("custom-modifier"),
    conditionId: controls.modifierConditionSelect.value,
    label: $<HTMLInputElement>("modifierLabel").value.trim(),
    category: $<HTMLSelectElement>("modifierCategory")
      .value as ClinicalModifier["category"],
    direction: $<HTMLSelectElement>("modifierDirection")
      .value as ClinicalModifierDirection,
    likelihoodRatio,
    probabilityFactor,
    quantificationStatus,
    rationale: $<HTMLTextAreaElement>("modifierRationale").value.trim(),
    limitations: $<HTMLTextAreaElement>("modifierLimitations").value.trim(),
    sources: [sourceFromForm("modifier", "Lokale Annahme")],
    lastReviewed: new Date().toISOString().slice(0, 10),
    kind: "custom",
    custom: true,
    ...localReviewMetadata(
      "expert-opinion",
      quantificationStatus === "qualitative" ? "partial" : "complete",
    ),
  };
}

function saveModifier(): void {
  clearMessage($("modifierMessage"));
  const modifier = modifierFromForm();
  const issues = validateClinicalModifier(modifier);
  if (issues.length > 0) {
    setMessage(
      $("modifierMessage"),
      issues.map((issue) => issue.message).join(" "),
      true,
    );
    return;
  }
  state.customModifiers = [...state.customModifiers, modifier];
  state.appMode = "diagnostic-tests";
  if (state.selectedConditionId !== modifier.conditionId) setCondition(modifier.conditionId);
  state.selectedModifierIds = [
    ...new Set([...state.selectedModifierIds, modifier.id]),
  ];
  saveAndNotify($("modifierMessage"), "Klinischer Modifikator gespeichert.");
}

function fillSourceForm(
  prefix: string,
  source: EvidenceSource | undefined,
): void {
  if (!source) return;
  $<HTMLInputElement>(`${prefix}SourceTitle`).value = source.title;
  $<HTMLInputElement>(`${prefix}SourceYear`).value = String(source.year);
  $<HTMLInputElement>(`${prefix}SourceUrl`).value = source.url;
  $<HTMLTextAreaElement>(`${prefix}SourceNote`).value = source.note;
}

function copyCurrentPretestToForm(): void {
  const { assumption, pretestResolution } = currentCalculation();
  const selectedSetting = getSelectedSetting();
  const selectedCondition = getSelectedCondition();
  fillAssumptionForm(
    assumption,
    selectedCondition.label,
    selectedSetting.label,
    selectedSetting.id,
    pretestResolution.probability,
  );
  state.adminMode = "assumption";
  renderDrawer();
}

function fillAssumptionForm(
  assumption: PretestAssumption,
  conditionLabel = assumption.condition,
  settingLabel = assumption.setting,
  settingId = assumption.settingId ?? settingIdForLabel(assumption.setting),
  probability = assumption.probability,
): void {
  $<HTMLInputElement>("customAssumptionCondition").value = conditionLabel;
  $<HTMLInputElement>("customAssumptionSetting").value = settingLabel;
  $<HTMLInputElement>("customAssumptionSettingId").value = settingId;
  $<HTMLSelectElement>("customAssumptionEvidenceLevel").value =
    assumption.evidenceLevel ?? "direct";
  $<HTMLInputElement>("customAssumptionProbability").value = String(
    probability == null ? "" : probability * 100,
  );
  $<HTMLInputElement>("customAssumptionRange").value =
    assumption.rangeLow != null && assumption.rangeHigh != null
      ? `${formatPretestPercentInput(assumption.rangeLow * 100)}–${formatPretestPercentInput(assumption.rangeHigh * 100)}`
      : "";
  $<HTMLTextAreaElement>("customAssumptionPopulation").value =
    assumption.population;
  $<HTMLTextAreaElement>("customAssumptionRationale").value =
    `Lokale Korrektur: ${assumption.rationale}`;
  $<HTMLTextAreaElement>("customAssumptionLimitations").value =
    assumption.limitations;
  fillSourceForm("customAssumption", assumption.sources[0]);
}

function copyCurrentTestToForm(): void {
  const test = getSelectedTest();
  $<HTMLInputElement>("customTestName").value = `${test.name} (lokale Kopie)`;
  $<HTMLInputElement>("customTestCategory").value = test.category;
  $<HTMLInputElement>("customTestCondition").value = test.condition;
  $<HTMLTextAreaElement>("customTestDescription").value = test.description;
  state.adminMode = "test";
  renderDrawer();
}

function copyCurrentProfileToForm(): void {
  fillProfileForm(getSelectedProfile());
  state.adminMode = "profile";
  renderDrawer();
}

function fillProfileForm(profile: EvidenceProfile): void {
  controls.profileTestSelect.value = profile.testId;
  $<HTMLInputElement>("profileLabel").value =
    `${profile.label} (lokale Korrektur)`;
  $<HTMLInputElement>("profileMethod").value = profile.method;
  $<HTMLInputElement>("profileCutoff").value = profile.cutoff;
  $<HTMLInputElement>("profileProcedure").value =
    profile.procedure ?? "Nach lokalem Laborprotokoll durchführen.";
  $<HTMLInputElement>("profileSensitivity").value =
    profile.sensitivity == null
      ? ""
      : String(profile.sensitivity * 100);
  $<HTMLInputElement>("profileSpecificity").value =
    profile.specificity == null
      ? ""
      : String(profile.specificity * 100);
  $<HTMLTextAreaElement>("profilePopulation").value = profile.population;
  $<HTMLTextAreaElement>("profileRationale").value =
    `Lokale Korrektur: ${profile.rationale}`;
  $<HTMLTextAreaElement>("profileLimitations").value = profile.limitations;
  fillSourceForm("profile", profile.sources[0]);
}

function fillModifierForm(modifier: ClinicalModifier): void {
  modifierDraft = true;
  controls.modifierConditionSelect.value = modifier.conditionId;
  $<HTMLInputElement>("modifierLabel").value =
    `${modifier.label} (lokale Korrektur)`;
  $<HTMLSelectElement>("modifierCategory").value = modifier.category;
  $<HTMLSelectElement>("modifierDirection").value = modifier.direction;
  $<HTMLInputElement>("modifierLikelihoodRatio").value =
    modifier.likelihoodRatio == null ? "" : String(modifier.likelihoodRatio);
  $<HTMLInputElement>("modifierProbabilityFactor").value =
    modifier.probabilityFactor == null
      ? ""
      : String(modifier.probabilityFactor);
  $<HTMLTextAreaElement>("modifierRationale").value =
    `Lokale Korrektur: ${modifier.rationale}`;
  $<HTMLTextAreaElement>("modifierLimitations").value = modifier.limitations;
  fillSourceForm("modifier", modifier.sources[0]);
}

function catalogItem(
  kind: CatalogRowKind,
  id: string,
):
  | PretestAssumption
  | PretestEvidenceGap
  | ClinicalModifier
  | EvidenceProfile
  | PhysicalFinding
  | undefined {
  if (kind === "assumption")
    return allAssumptions().find((item) => item.id === id);
  if (kind === "pretest-gap")
    return pretestEvidenceGaps.find((item) => item.id === id);
  if (kind === "modifier") return allModifiers().find((item) => item.id === id);
  if (kind === "physical-finding")
    return physicalFindings.find((item) => item.id === id);
  return allProfiles().find((item) => item.id === id);
}

function selectCatalogItem(kind: CatalogRowKind, id: string, settingId?: string): void {
  const item = catalogItem(kind, id);
  if (!item) return;
  if (kind === "physical-finding") {
    const finding = item as PhysicalFinding;
    state.appMode = "physical-exam";
    state.selectedPhysicalSystemId = finding.systemId;
    state.selectedPhysicalConditionId = finding.conditionId;
    state.selectedPhysicalFindingId = finding.id;
    state.physicalPretestPercent = null;
    state.physicalInputSource = "unset";
  } else {
    const profile = kind === "profile" ? item as EvidenceProfile : undefined;
    const assumption = kind === "assumption" ? normalizeAssumption(item as PretestAssumption) : undefined;
    const conditionId = profile
      ? allTests().find(t => t.id === profile.testId)?.conditionId
      : assumption?.conditionId ?? (item as ClinicalModifier | PretestEvidenceGap).conditionId;
    if (!conditionId) return;
    const settings = settingsForCondition(conditionId).map(s => s.id);
    const selected = settings.includes(state.selectedSettingId) ? state.selectedSettingId : settings[0];
    const candidates = settingId && settings.includes(settingId)
      ? [settingId] : [...new Set([selected, ...settings])];
    const assumptions = normalizedAssumptions();
    const tests = allTests().filter(t => t.conditionId === conditionId)
      .sort((a,b) => Number(b.id === DEFAULT_TEST_BY_CONDITION[conditionId]) - Number(a.id === DEFAULT_TEST_BY_CONDITION[conditionId]));
    // General references may be shadowed by a more specific setting or test.
    const options = candidates.flatMap(setting => applicableTests(tests, conditionId, undefined, setting)
      .map(test => ({ setting, test })));
    const choice = options.find(({ setting, test }) => {
      if (profile) return test.id === profile.testId;
      if (assumption) return resolveAssumption(assumptions, conditionId, setting, test.id)?.id === assumption.id;
      return kind !== "modifier" || modifierApplies(id, test.id);
    });
    if (!choice) {
      setMessage(controls.actionMessage, "Kein passendes Verfahren für diese Auswahl. Die bisherige Rechnung bleibt erhalten.", true);
      return;
    }
    const { setting, test } = choice;
    state.appMode = "diagnostic-tests";
    state.selectedSettingId = setting;
    setCondition(conditionId, testContext(test, practiceQuestions, setting).question);
    state.selectedTestId = test.id;
    const profiles = profilesForTest(test.id);
    state.selectedEvidenceProfileId = profile?.id ?? (profiles.find(p => p.isDefault) ?? profiles[0]).id;
    if (kind === "modifier") state.selectedModifierIds = [id];
    resetPretestForContext();
  }
  closeDrawer();
  saveAndRender();
  requestAnimationFrame(() => jumpTo(kind === "physical-finding" ? $("physicalDetail") : controls.nomogramCard));
}

function openCatalogItemForCorrection(kind: CatalogRowKind, id: string): void {
  const item = catalogItem(kind, id);
  if (!item) return;
  if (kind === "assumption") {
    fillAssumptionForm(normalizeAssumption(item as PretestAssumption));
    state.adminMode = "assumption";
  } else if (kind === "modifier") {
    fillModifierForm(item as ClinicalModifier);
    state.adminMode = "modifier";
  } else if (kind === "physical-finding") {
    setMessage(
      controls.actionMessage,
      "Korrekturen für McGee-Befunde bitte als JSON-Vorschlag exportieren oder im Repository bearbeiten.",
    );
  } else if (kind === "pretest-gap") {
    setMessage(
      controls.actionMessage,
      "Prätest-Lücken bitte als neue Prätest-Annahme oder Quellenkorrektur im Repository bearbeiten.",
    );
  } else {
    fillProfileForm(item as EvidenceProfile);
    state.adminMode = "profile";
  }
  renderDrawer();
}

function cloneAsProposal<
  T extends PretestAssumption | ClinicalModifier | EvidenceProfile,
>(item: T): T {
  return {
    ...item,
    id: uniqueId(`proposal-${item.id}`),
    kind: "custom",
    custom: true,
    sourceCheck: item.sourceCheck?.status === "withdrawn" ? item.sourceCheck : undefined,
    isDefault: "isDefault" in item ? false : undefined,
    rationale: `Vorschlag/Korrektur: ${item.rationale}`,
    lastReviewed: new Date().toISOString().slice(0, 10),
    ...localReviewMetadata(
      item.evidenceQuality ?? "expert-opinion",
      item.dataCompleteness ?? "partial",
    ),
  } as T;
}

function exportCatalogProposal(kind: CatalogRowKind, id: string): void {
  const item = catalogItem(kind, id);
  if (!item) return;
  if (kind === "physical-finding") {
    const finding = item as PhysicalFinding;
    downloadJson("mcgee-befund-vorschlag.json", {
      schemaVersion: 1,
      type: "physical-finding-proposal",
      finding: {
        ...finding,
        reviewStatus: "needs-review",
        reviewNote: `Vorschlag/Korrektur exportiert am ${new Date().toISOString().slice(0, 10)}.`,
      },
    });
    setMessage(
      controls.actionMessage,
      "JSON-Vorschlag für körperlichen Befund exportiert.",
    );
    return;
  }
  if (kind === "pretest-gap") {
    downloadJson("pretest-luecke-vorschlag-v7.json", {
      schemaVersion: 7,
      type: "pretest-evidence-gap",
      gap: item as PretestEvidenceGap,
    });
    setMessage(
      controls.actionMessage,
      "JSON-Vorschlag für Prätest-Lücke exportiert.",
    );
    return;
  }
  const proposal = cloneAsProposal(
    item as PretestAssumption | ClinicalModifier | EvidenceProfile,
  );
  const payload = buildExport(
    [],
    kind === "profile" ? [proposal as EvidenceProfile] : [],
    kind === "assumption" ? [proposal as PretestAssumption] : [],
    kind === "modifier" ? [proposal as ClinicalModifier] : [],
  );
  downloadJson("likelihood-ratio-vorschlag-v7.json", payload);
  setMessage(controls.actionMessage, "JSON-Vorschlag exportiert.");
}

function selectedCatalogParts(): { kind: CatalogRowKind; id: string } | null {
  if (!selectedCatalogRowKey) return null;
  const row = visibleCatalogRows.find(item => item.key === selectedCatalogRowKey);
  if (!row) return null;
  const {kind, id} = row;
  if (
    (kind === "assumption" ||
      kind === "modifier" ||
      kind === "profile" ||
      kind === "physical-finding") &&
    id
  )
    return { kind, id };
  return null;
}

function markSelectedCatalogReviewStatus(reviewStatus: ReviewStatus): void {
  const parts = selectedCatalogParts();
  if (!parts) return;
  const item = catalogItem(parts.kind, parts.id);
  if (!item) return;
  if (parts.kind === "physical-finding") {
    const finding = item as PhysicalFinding;
    downloadJson("mcgee-review-vorschlag.json", {
      schemaVersion: 1,
      type: "physical-finding-review-proposal",
      finding: {
        ...finding,
        reviewStatus,
        reviewNote: `Lokale Review-Markierung: ${reviewStatus}. Vor Übernahme in kuratierte Daten fachlich prüfen.`,
      },
    });
    setMessage(
      controls.actionMessage,
      `Review-Vorschlag für körperlichen Befund als JSON exportiert.`,
    );
    return;
  }
  const proposal = {
    ...cloneAsProposal(
      item as PretestAssumption | ClinicalModifier | EvidenceProfile,
    ),
    reviewStatus,
    reviewNote: `Lokale Review-Markierung: ${reviewStatus}. Vor Übernahme in kuratierte Daten fachlich prüfen.`,
  };
  if (parts.kind === "assumption")
    state.customAssumptions = [
      ...state.customAssumptions,
      proposal as PretestAssumption,
    ];
  if (parts.kind === "modifier")
    state.customModifiers = [
      ...state.customModifiers,
      proposal as ClinicalModifier,
    ];
  if (parts.kind === "profile")
    state.customEvidenceProfiles = [
      ...state.customEvidenceProfiles,
      proposal as EvidenceProfile,
    ];
  saveAndNotify(
    controls.actionMessage,
    `Katalogeintrag lokal mit Status „${reviewLabel(reviewStatus)}“ vorgeschlagen.`,
  );
}

async function copySummary(): Promise<void> {
  const {
    test,
    profile,
    assumption,
    pretestResolution,
    pretestProbability,
    result,
    notComputableReason,
  } = currentCalculation();
  const selectedCondition = getSelectedCondition();
  const selectedSetting = getSelectedSetting();
  const cohortExplanation = result
    ? cohortExplanationParts(
        profile,
        result,
        "positivem Test",
        "negativem Test",
      )
    : null;
  const mismatch = selectedTestMatchesCondition(test)
    ? ""
    : `Warnung: Test für ${test.condition}, Prätestwahrscheinlichkeit für ${selectedCondition.label}.`;
  const lines = [
    `Setting: ${selectedSetting.label}`,
    `Geprüfte Erkrankung: ${selectedCondition.label}`,
    `Test: ${test.name}`,
    `Evidenzprofil: ${profile.label}`,
    mismatch,
    dDimerWarning(test.id, pretestProbability),
    profile.kind === "scenario"
      ? `Szenario-Begründung: ${profile.deviationReason ?? "–"}`
      : "",
    `Testpopulation: ${profile.population}`,
    `Methode und Schwelle: ${profile.method}, ${profile.cutoff}`,
    `Grenzen: ${profile.limitations}`,
    ...profile.sources.map(
      (s) => `Testquelle: ${s.title} (${s.year}). ${s.url} ${s.note}`,
    ),
    `Prätest: ${formatPercent(pretestProbability)} (${pretestInputLabel(state.pretestInputSource)})`,
    `Prätest-Datenbasis: ${pretestResolution.title}; ${assumption.setting}. Unabhängig von der Recheneingabe zu prüfen.`,
    `Quellenpopulation: ${assumption.population}`,
    `Begründung des Startwerts: ${assumption.rationale}`,
    ...assumption.sources.map(
      (source) =>
        `Prätestquelle: ${source.title} (${source.year}). ${source.url} ${source.note}`,
    ),
    result
      ? `LR+: ${formatRatio(result.lrPositive)} | LR−: ${formatRatio(result.lrNegative)}`
      : `Berechnungsart: ${profile.calculationMode === "categorical" ? "kategorische Risikoklassifikation" : profile.calculationMode === "binary-lr" ? "binärer Test" : "klinischer Workflow"}`,
    result
      ? `Posttest positiv: ${formatPercent(result.postPositiveProbability)}`
      : `Keine Posttestberechnung: ${notComputableReason ?? "keine binären LR-Daten"}`,
    result
      ? `Posttest negativ: ${formatPercent(result.postNegativeProbability)}`
      : "",
    result
      ? `PPV: ${formatPercent(result.ppv)} | NPV: ${formatPercent(result.npv)}`
      : "",
    result && cohortExplanation
      ? ""
      : result
        ? "Anschaulich bei 1000 ähnlichen Patienten: Sensitivität und Spezifität sind für dieses Profil nicht direkt hinterlegt; deshalb wird keine scheinpräzise Hochrechnung erzeugt."
        : "",
    cohortExplanation
      ? `${cohortExplanation.title}: ${cohortExplanation.positive} ${cohortExplanation.negative}`
      : "",
  ].filter(Boolean);
  await navigator.clipboard.writeText(lines.join("\n"));
  setMessage(controls.actionMessage, "Kurzbericht kopiert.");
}

async function importUserData(file: File): Promise<boolean> {
  if (file.size > 2 * 1024 * 1024)
    throw new Error("Import ist größer als 2 MiB.");
  const parsed = parseUserDataExport(
    await file.text(),
    allTests().map((t) => t.id),
  );
  const protectedIds = new Set([
    ...curatedTests.map((t) => t.id),
    ...curatedTests.flatMap((t) => t.evidenceProfiles.map((p) => p.id)),
    ...curatedAssumptions.map((a) => a.id),
    ...curatedModifiers.map((m) => m.id),
  ]);
  const incomingIds = [
    ...parsed.customTests,
    ...parsed.customTests.flatMap((t) => t.evidenceProfiles),
    ...parsed.customEvidenceProfiles,
    ...parsed.customAssumptions,
    ...parsed.customModifiers,
  ];
  if (incomingIds.some((item) => protectedIds.has(item.id))) {
    throw new Error(
      "Eine ID gehört bereits zu kuratierten Daten. Für einen eigenen Vorschlag bitte eine neue ID vergeben.",
    );
  }
  const merged = mergeUserData(
    buildExport(
      state.customTests,
      state.customEvidenceProfiles,
      state.customAssumptions,
      state.customModifiers,
    ),
    parsed,
  );
  // A correction must not move existing evidence to a different clinical test.
  const priorTest = new Map(allProfiles().map(p => [p.id, p.testId]));
  for (const profile of merged.data.customEvidenceProfiles) {
    if (priorTest.has(profile.id) && priorTest.get(profile.id) !== profile.testId)
      throw new Error("Testzuordnung eines vorhandenen Profils geändert. Bitte eine neue Profil-ID verwenden.");
  }
  const affected = new Set([
    ...parsed.customTests.map(t => t.id),
    ...parsed.customEvidenceProfiles.map(p => p.testId),
  ]);
  for (const test of merged.data.customTests.filter(t => affected.has(t.id))) {
    const evidenceProfiles = merged.data.customEvidenceProfiles.filter(p => p.testId === test.id);
    const issues = validateDiagnosticTest({ ...test, evidenceProfiles });
    if (issues.length) throw new Error(test.name + ": " + issues[0].message);
  }
  if (
    [
      merged.data.customTests,
      merged.data.customEvidenceProfiles,
      merged.data.customAssumptions,
      merged.data.customModifiers,
    ].some((items) => items.length > 500)
  ) {
    throw new Error(
      "Zusammengeführt wären mehr als 500 Einträge je Sammlung gespeichert. Bitte zuerst eigene Daten exportieren und reduzieren.",
    );
  }
  if (
    merged.conflicts.length &&
    !window.confirm(
      `${merged.conflicts.length} vorhandene eigene Einträge werden aktualisiert. Andere Ergänzungen bleiben erhalten. Fortfahren?\n${merged.conflicts.slice(0, 10).join(", ")}`,
    )
  )
    return false;
  state.appMode = "diagnostic-tests";
  state.customTests = merged.data.customTests;
  state.customEvidenceProfiles = merged.data.customEvidenceProfiles;
  state.customAssumptions = merged.data.customAssumptions;
  state.customModifiers = merged.data.customModifiers;
  practiceRenderKey = "";
  categoryRenderKey = "";
  controls.modifierOptions.replaceChildren();
  state.selectedTestId =
    parsed.customTests[0]?.id ??
    parsed.customEvidenceProfiles[0]?.testId ??
    state.selectedTestId;
  state.selectedEvidenceProfileId =
    parsed.customEvidenceProfiles[0]?.id ?? state.selectedEvidenceProfileId;
  state.selectedAssumptionId =
    parsed.customAssumptions[0]?.id ?? state.selectedAssumptionId;
  state.selectedModifierIds = parsed.customModifiers[0]
    ? [parsed.customModifiers[0].id]
    : state.selectedModifierIds;
  state.selectedConditionId =
    parsed.customTests[0]?.conditionId ??
    allTests().find((t) => t.id === parsed.customEvidenceProfiles[0]?.testId)
      ?.conditionId ??
    parsed.customAssumptions[0]?.conditionId ??
    parsed.customModifiers[0]?.conditionId ??
    state.selectedConditionId;
  state.selectedSettingId =
    parsed.customAssumptions[0]?.settingId &&
    parsed.customAssumptions[0].settingId !== "general"
      ? parsed.customAssumptions[0].settingId
      : state.selectedSettingId;
  Object.assign(state, illustrativePretestInput());
  state.selectedPracticeQuestionId = undefined;
  saveAndRender();
  return true;
}

controls.drawerOpenButton.prepend(createIcon(Database, { width: "18", height: "18", "aria-hidden": "true" }));
controls.drawerOpenButton.addEventListener("click", () => void switchView("admin"));
controls.disclaimerToggleButton.addEventListener("click", toggleDisclaimer);
controls.drawerCloseButton.addEventListener("click", closeDrawer);
controls.drawer.addEventListener("cancel", (event) => {
  event.preventDefault();
  closeDrawer();
});
controls.drawer.addEventListener("click", (event) => {
  if (event.target !== controls.drawer) return;
  const { left, top, right, bottom } = controls.drawer.getBoundingClientRect();
  if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom)
    closeDrawer();
});
controls.catalogFullscreenButton.addEventListener("click", () => {
  state.catalogFullscreen = !state.catalogFullscreen;
  saveAndRender();
});
controls.markCatalogNeedsReviewButton.addEventListener("click", () =>
  markSelectedCatalogReviewStatus("needs-review"),
);
controls.markCatalogReviewedButton.addEventListener("click", () =>
  markSelectedCatalogReviewStatus("reviewed"),
);
document
  .querySelectorAll<HTMLButtonElement>("[data-admin-mode]")
  .forEach((button) => {
    button.addEventListener("click", async () => {
      state.adminMode = button.dataset
        .adminMode as CalculatorState["adminMode"];
      if (state.adminMode === "catalog") {
        try {
          await ensurePhysicalFindings();
        } catch {
          setMessage(controls.actionMessage, "Körperliche Befunde konnten nicht geladen werden. Bitte die Verbindung prüfen und neu laden.", true);
        }
      }
      renderDrawer();
    });
  });

// Keep the current view usable until the requested data arrive. The last click wins.
let viewRequest = 0;
async function switchView(view: CalculatorState["appMode"] | "admin", conditionId?: string) {
  const request = ++viewRequest;
  const physical = view === "physical-exam";
  const status = $("loadingStatus");
  status.hidden = physical ? !!examModule : !!curatedTests.length;
  status.textContent = physical ? "Befunde werden geladen …" : "Testdaten werden geladen …";
  try {
    await (physical ? ensurePhysicalFindings() : ensureContextData());
  } catch {
    if (request !== viewRequest) return;
    status.textContent = (physical ? "Befunde" : "Testdaten") + " nicht verfügbar. Bitte die Seite mit Internetverbindung neu laden.";
    status.hidden = false;
    return;
  }
  if (request !== viewRequest) return;
  status.hidden = true;
  $("inhalt").classList.remove("bad-shortcut");
  if (view === "admin") return openDrawer("data");
  if (conditionId && !openTopic({ kind: "erkrankung", id: conditionId })) return;
  state.appMode = view;
  saveAndRender();
  if (conditionId) requestAnimationFrame(() => jumpTo($("settingsTitle")));
}
controls.diagnosticModeTab.addEventListener("click", () => void switchView("diagnostic-tests"));
controls.physicalModeTab.addEventListener("click", () => void switchView("physical-exam"));
[controls.physicalModeTab, controls.diagnosticModeTab].forEach((tab, index, tabs) => {
  tab.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const target = tabs[event.key === "Home" ? 0 : event.key === "End" ? 1 : 1 - index];
    target.click();
    target.focus();
  });
});
function jumpTo(section: HTMLElement) {
  section.focus({preventScroll:true});
  section.scrollIntoView({block:"start"});
}
// In-page jumps should not add a detour between a case and its reference.
for (const link of document.querySelectorAll<HTMLAnchorElement>(".finder-jump, .finder-back")) {
  link.onclick = event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    jumpTo($(link.hash.slice(1)));
  };
}
const chartButtons = document.querySelectorAll<HTMLButtonElement>("#probabilitySummary button");
function selectChart(target: string) {
  for (const other of chartButtons)
    other.setAttribute("aria-pressed", String(other.getAttribute("aria-controls") === target));
  controls.nomogramCard.dataset.chart = target;
}
for (const button of chartButtons) button.onclick = () => {
  const target = button.getAttribute("aria-controls")!;
  selectChart(target);
  const result = currentCalculation().result;
  if (result) drawNomogram(result);
  if (!matchMedia("(max-width: 640px)").matches)
    $(target).scrollIntoView({block: "nearest"});
};
$("backToTestCompare").onclick = $("toTestCompare").onclick = () => jumpTo($("testCompare"));
$("toResults").onclick = () => jumpTo($("resultsCard"));
const updateTestComparison = mountTestComparison($("testCompare"), profile => {
  selectTest(profile.testId, profile.id);
  requestAnimationFrame(() => jumpTo(controls.nomogramCard));
}, setPretestFromSlider);
controls.testSelect.addEventListener("change", () => {
  const test = orderedTestsForCondition(state.selectedConditionId)
    .find(t => t.id === controls.testSelect.value);
  if (test) selectHit({test, label: test.name, conditionId: test.conditionId});
});
controls.settingSelect.addEventListener("change", () => {
  state.selectedSettingId = controls.settingSelect.value;
  if (
    !orderedTestsForCondition(state.selectedConditionId).some(
      (t) => t.id === state.selectedTestId,
    )
  )
    selectDefaultTestForCondition(state.selectedConditionId);
  resetPretestForContext();
  saveAndRender();
});
controls.conditionSelect.addEventListener("change", () => {
  selectCondition(controls.conditionSelect.value);
});
controls.adminSettingSelect.addEventListener("change", () => {
  state.selectedSettingId = controls.adminSettingSelect.value;
  if (!orderedTestsForCondition(state.selectedConditionId).some(t => t.id === state.selectedTestId))
    selectDefaultTestForCondition(state.selectedConditionId);
  resetPretestForContext();
  saveAndRender();
});
controls.adminConditionSelect.addEventListener("change", () => {
  selectCondition(controls.adminConditionSelect.value);
});
controls.adminTestSelect.addEventListener("change", () => {
  selectTest(controls.adminTestSelect.value);
});
controls.adminProfileSelect.addEventListener("change", () => {
  state.selectedEvidenceProfileId = controls.adminProfileSelect.value;
  saveAndRender();
});
const catalogFilterControls = [
  controls.catalogSearchInput,
  controls.catalogDomainFilter,
  controls.catalogConditionFilter,
  controls.catalogSettingFilter,
  controls.catalogTestFilter,
  controls.catalogStatusFilter,
  controls.catalogReviewFilter,
  controls.catalogQualityFilter,
  controls.catalogCompletenessFilter,
  controls.catalogSortSelect,
];
$("catalogClear").onclick = () => {
  for (const control of catalogFilterControls) {
    if (control instanceof HTMLInputElement) control.value = "";
    else control.selectedIndex = 0;
  }
  controls.catalogSearchInput.dispatchEvent(new Event("input"));
  controls.catalogSearchInput.focus();
};
catalogFilterControls.forEach((control) => {
  control.addEventListener(
    control instanceof HTMLInputElement ? "input" : "change",
    () => {
      saveCatalogFilters();
      selectedCatalogRowKey = "";
      catalogPage = 0;
      renderDataCatalog();
    },
  );
});

function handleCatalogAction(
  button: HTMLButtonElement,
  row?: HTMLTableRowElement,
): void {
  const kind = (button.dataset.kind ?? row?.dataset.kind) as CatalogRowKind;
  const id = button.dataset.id ?? row?.dataset.id ?? "";
  const settingId = button.dataset.settingId ?? row?.dataset.settingId;
  if (!kind || !id) return;
  if (button.dataset.catalogAction === "select")
    selectCatalogItem(kind, id, settingId);
  if (button.dataset.catalogAction === "correct")
    openCatalogItemForCorrection(kind, id);
  if (button.dataset.catalogAction === "export")
    exportCatalogProposal(kind, id);
}

controls.catalogTableBody.addEventListener("click", (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>(
    "button[data-catalog-action]",
  );
  const row = (event.target as HTMLElement).closest<HTMLTableRowElement>(
    "tr[data-kind][data-id]",
  );
  if (button && row) {
    handleCatalogAction(button, row);
    return;
  }
  if (!row) return;
  selectedCatalogRowKey = row.dataset.key ?? "";
  for (const tr of controls.catalogTableBody.querySelectorAll<HTMLTableRowElement>("tr")) {
    tr.classList.toggle("is-selected", tr === row);
    tr.querySelector(".catalog-entry")?.setAttribute("aria-pressed", String(tr === row));
  }
  renderCatalogDetail(visibleCatalogRows.find(item => item.key === selectedCatalogRowKey));
  jumpTo(controls.catalogDetailPanel);
});
controls.catalogPreviousPageButton.addEventListener("click", () => {
  catalogPage = Math.max(0, catalogPage - 1);
  selectedCatalogRowKey = "";
  renderDataCatalog();
});
controls.catalogNextPageButton.addEventListener("click", () => {
  catalogPage += 1;
  selectedCatalogRowKey = "";
  renderDataCatalog();
});
controls.catalogDetailPanel.addEventListener("click", (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>(
    "button[data-catalog-action]",
  );
  if (!button) return;
  handleCatalogAction(button);
});
controls.profileSelect.addEventListener("change", () => {
  state.selectedEvidenceProfileId = controls.profileSelect.value;
  saveAndRender();
});
function setPretestFromSlider(percent: number) {
  $("pretestInputError").textContent = "";
  state.pretestInputSource = "manual";
  state.manualPretestPercent = percent;
  saveAndRender("probability");
}
controls.pretestRange.addEventListener("input", () => setPretestFromSlider(controls.pretestRange.valueAsNumber));
controls.pretestNumber.addEventListener("input", () => {
  const parsed = parseProbabilityPercent(controls.pretestNumber.value);
  state.pretestInputSource = parsed == null ? "unset" : "manual";
  state.manualPretestPercent = parsed ?? 0;
  $("pretestInputError").textContent =
    parsed == null && controls.pretestNumber.value.trim()
      ? "Gültigen Wert zwischen 0 und 100 % eingeben. Keine Rechnung mit ungültigem Wert."
      : "";
  saveAndRender("probability");
});
controls.pretestNumber.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    event.preventDefault();
    controls.pretestNumber.blur();
  }
});
controls.pretestSuggestionMarker.addEventListener("click", useSuggestedPretest);
$("useExamplePretestButton").addEventListener("click", () => {
  Object.assign(state, illustrativePretestInput());
  $("pretestInputError").textContent = "";
  saveAndRender();
});
controls.diagnosticChainSelect.addEventListener("change", () => {
  state.selectedDiagnosticChainId = controls.diagnosticChainSelect.value;
  saveAndRender();
});
controls.modifierOptions.addEventListener("change", (event) => {
  const input = event.target as HTMLInputElement;
  if (input.type !== "checkbox") return;
  state.selectedModifierIds = input.checked
    ? [...new Set([...state.selectedModifierIds, input.value])]
    : state.selectedModifierIds.filter((id) => id !== input.value);
  saveAndRender();
});
controls.toggleModifierListButton.addEventListener("click", () => {
  state.modifierListExpanded = !state.modifierListExpanded;
  saveAndRender();
});
controls.applyModifiedPretestButton.addEventListener("click", () => {
  const preview = modifierPreviewProbability(
    currentCalculation().pretestProbability,
    selectedModifiers(),
  );
  if (preview == null) return;
  state.pretestInputSource = "manual";
  state.manualPretestPercent = clampProbabilityPercent(preview * 100);
  setMessage(
    controls.actionMessage,
    "Modifizierte Prätestwahrscheinlichkeit übernommen.",
  );
  saveAndRender();
});

$("copySummaryButton").addEventListener("click", () => {
  copySummary().catch(() =>
    setMessage(controls.actionMessage, "Kopieren nicht möglich.", true),
  );
});
controls.nomogramSizeToggle.addEventListener(
  "change",
  handleNomogramSizeToggle,
);
$("resetButton").addEventListener("click", () => {
  state = resetCalculation(state);
  resetPretestForContext();
  selectChart("nomogramPositive");
  finder.reset();
  practiceRenderKey = "";
  setMessage(controls.actionMessage, "Rechnung zurückgesetzt. Eigene Daten bleiben erhalten.");
  saveAndRender();
});
$("exportButton").addEventListener("click", () => {
  downloadJson(
    "likelihood-ratio-eigene-daten-v7.json",
    buildExport(
      state.customTests,
      state.customEvidenceProfiles,
      state.customAssumptions,
      state.customModifiers,
    ),
  );
  setMessage(controls.actionMessage, "Eigene Daten exportiert.");
});
$("importButton").addEventListener("click", () =>
  $<HTMLInputElement>("importFile").click(),
);
$<HTMLInputElement>("importFile").addEventListener("change", (event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = "";
  if (!file) return;
  if (!controls.drawer.open || state.adminMode !== "data") return;
  clearMessage(controls.actionMessage);
  importUserData(file)
    .then((imported) =>
      setMessage(
        controls.actionMessage,
        !imported ? "Import abgebrochen. Eigene Daten unverändert."
          : storageWarning.classList.contains("hidden") ? "Eigene Daten zusammengeführt." : temporaryOnly,
        imported && !storageWarning.classList.contains("hidden"),
      ),
    )
    .catch((error) =>
      setMessage(
        controls.actionMessage,
        error instanceof Error ? error.message : "Import fehlgeschlagen.",
        true,
      ),
    );
});
$("clearCustomButton").addEventListener("click", () => {
  if (!window.confirm("Alle eigenen Tests, Profile, Prätestannahmen und Modifikatoren auf diesem Gerät löschen? Dies kann nicht rückgängig gemacht werden. Bei Bedarf vorher exportieren.")) return;
  pendingTest = undefined;
  state.customTests = [];
  state.customEvidenceProfiles = [];
  state.customAssumptions = [];
  state.customModifiers = [];
  state.selectedModifierIds = [];
  state.selectedTestId = defaultState.selectedTestId;
  state.selectedEvidenceProfileId = defaultState.selectedEvidenceProfileId;
  state.selectedAssumptionId = defaultState.selectedAssumptionId;
  state.selectedSettingId = defaultState.selectedSettingId;
  state.selectedConditionId = defaultState.selectedConditionId;
  state.selectedPracticeQuestionId = undefined;
  state.selectedFindingCategory = undefined;
  state.clinicalContext = "suspicion";
  resetPretestForContext();
  const saved = saveAndRender();
  setMessage(controls.actionMessage, saved ? "Eigene Daten gelöscht." : "Die gespeicherten Daten konnten nicht gelöscht werden.", !saved);
});
$("useOverviewSelectionButton").addEventListener("click", () => {
  state.appMode = "diagnostic-tests";
  setMessage(controls.actionMessage, "Auswahl ist im Rechner aktiv.");
  saveAndRender();
});
$("copyPretestToFormButton").addEventListener(
  "click",
  copyCurrentPretestToForm,
);
$("copyTestToFormButton").addEventListener("click", copyCurrentTestToForm);
$("copyProfileToFormButton").addEventListener(
  "click",
  copyCurrentProfileToForm,
);
$("saveCustomTestButton").addEventListener("click", saveCustomTest);
$("saveProfileButton").addEventListener("click", () => saveProfile("custom"));
$("saveScenarioButton").addEventListener("click", () =>
  saveProfile("scenario"),
);
$("saveCustomAssumptionButton").addEventListener("click", saveCustomAssumption);
$("saveModifierButton").addEventListener("click", saveModifier);
controls.drawer.querySelector('[data-panel="modifier"]')!.addEventListener("input", () => {
  modifierDraft = true;
});
controls.drawer.querySelector('[data-panel="profile"]')!.addEventListener("input", renderProfilePreview);
controls.drawer.querySelector('[data-panel="scenario"]')!.addEventListener("input", renderScenarioPreview);

function redrawTestCharts() {
  if (state.appMode !== "diagnostic-tests" || !curatedTests.length) return;
  const result = currentCalculation().result;
  if (result) drawNomogram(result);
}
prepareNomogramPrint(redrawTestCharts);
// Reading layout inside the observer can trigger a second layout while WebKit
// is still presenting the first frame. Hidden charts report a zero width.
new ResizeObserver(([entry]) => {
  if (!entry.contentRect.width || resizeFrame != null) return;
  resizeFrame = window.requestAnimationFrame(() => {
    resizeFrame = null;
    if (controls.nomogramCard.getClientRects().length) redrawTestCharts();
  });
}).observe(controls.nomogramCard);

// Only public catalogue IDs travel in the fragment, never inputs or test results.
function topicLink(hash = location.hash) {
  const params = new URLSearchParams(hash.slice(1));
  const kind = (["erkrankung", "frage", "untersuchung", "befund", "testprofil"] as const).find(key => params.has(key));
  return kind && { kind, id: params.size === 1 ? params.get(kind) : null };
}

function openTopic({ kind, id }: NonNullable<ReturnType<typeof topicLink>>) {
  if (!id) return;
  if (kind === "untersuchung" || kind === "befund") {
    const topic = physicalConditions.find(item => item.id === id);
    const finding = kind === "befund" ? physicalFindings.find(row => row.id === id)
      : topic && groupFindings(physicalFindings, topic)[0]?.[1][0];
    if (!finding) return;
    state.appMode = "physical-exam";
    if (finding.id !== state.selectedPhysicalFindingId) {
      state.physicalPretestPercent = null;
      state.physicalInputSource = "unset";
    }
    state.selectedPhysicalSystemId = finding.systemId;
    state.selectedPhysicalConditionId = finding.conditionId;
    state.selectedPhysicalFindingId = finding.id;
    return kind === "befund" ? "physicalDetail" : "physicalCompare";
  }
  if (kind === "testprofil") {
    const profile = curatedTests.flatMap(test => test.evidenceProfiles).find(row => row.id === id);
    const test = curatedTests.find(row => row.id === profile?.testId);
    if (!profile || !test) return;
    const { question, allowed } = testContext(test, practiceQuestions, "hausarztpraxis");
    if (!allowed) return;
    state.appMode = "diagnostic-tests";
    if (state.selectedEvidenceProfileId !== id || state.selectedTestId !== test.id ||
        state.selectedConditionId !== test.conditionId || state.selectedSettingId !== "hausarztpraxis" ||
        currentPracticeQuestion()?.id !== question?.id) {
      state.selectedSettingId = "hausarztpraxis";
      setCondition(test.conditionId, question);
      state.selectedTestId = test.id;
      state.selectedEvidenceProfileId = id;
      resetPretestForContext();
    }
    return "settingsTitle";
  }
  const question = kind === "frage" ? practiceQuestions.find(item => item.id === id) : undefined;
  const conditionId = kind === "frage" ? question?.conditionId : id;
  if (!conditionId || !clinicalConditions.some(item => item.id === conditionId)) return;
  state.appMode = "diagnostic-tests";
  state.clinicalContext = "suspicion";
  state.selectedFindingCategory = undefined;
  if (!clinicalSettings.some(setting => setting.id === state.selectedSettingId))
    state.selectedSettingId = defaultState.selectedSettingId;
  finder.reset(question ? "questions" : "areas");
  setCondition(conditionId, question);
  return "settingsTitle";
}

async function prepareCaseReference(hash: string) {
  const target = topicLink(hash);
  if (!target || (target.kind !== "befund" && target.kind !== "testprofil")) throw Error("Keine Referenz");
  const physical = target.kind === "befund";
  await (physical ? ensurePhysicalFindings() : ensureContextData());
  if (physical ? !physicalFindings.some(row => row.id === target.id) :
    !curatedTests.some(test => test.evidenceProfiles.some(profile => profile.id === target.id) &&
      testContext(test, practiceQuestions, "hausarztpraxis").allowed)) throw Error("Keine passende Referenz");
  const restoreExam = exam?.captureSearch();
  const restoreFinder = finder.captureSearch();
  const previous = { ...state };
  const initialPriorApplied = startupAssumptionApplied;
  const previousChart = controls.nomogramCard.dataset.chart;
  const invalidShortcut = $("inhalt").classList.contains("bad-shortcut");
  return {
    show() {
      const destination = openTopic(target);
      if (!destination) throw Error("Referenz nicht gefunden");
      $("inhalt").classList.remove("bad-shortcut");
      if (physical) exam?.clearSearch();
      else {
        finder.reset();
        selectChart(target.id === "d-dimer-dvt-high-sensitivity" ? "nomogramNegative" : "nomogramPositive");
      }
      practiceRenderKey = "";
      syncDiagnosticChain();
      render();
      persistState();
      $("loadingStatus").hidden = true;
      jumpTo($(destination));
    },
    restore() {
      // Revert navigation, not user data added in the meantime.
      const { customTests, customEvidenceProfiles, customAssumptions, customModifiers } = state;
      state = { ...previous, customTests, customEvidenceProfiles, customAssumptions, customModifiers };
      $("inhalt").classList.toggle("bad-shortcut", invalidShortcut);
      if (invalidShortcut) $("loadingStatus").hidden = false;
      startupAssumptionApplied = initialPriorApplied;
      selectChart(previousChart ?? "nomogramPositive");
      practiceRenderKey = "";
      render();
      restoreExam?.();
      restoreFinder();
      persistState();
    },
  };
}

async function prepareCalculator() {
  const needsExam = topic ? topic.kind === "untersuchung" || topic.kind === "befund" : state.appMode === "physical-exam";
  await (needsExam ? ensurePhysicalFindings() : ensureContextData());
  const destination = topic && openTopic(topic);
  if (topic && !destination)
    await (state.appMode === "physical-exam" ? ensurePhysicalFindings() : ensureContextData());
  return destination;
}

const viewButtons = [controls.physicalModeTab, controls.diagnosticModeTab, controls.drawerOpenButton];
let calculatorStarted = false;
// A second shortcut can arrive while the first view's data is still loading.
const initialHash = location.hash;
window.addEventListener("hashchange", () => {
  const fragment = new URLSearchParams(location.hash.slice(1));
  if (!fragment.has("praxis") && (topicLink() || fragment.has("beispiel"))) location.reload();
});
// A public case link does not require either of the large calculator catalogues.
if (directPractice) $("loadingStatus").hidden = true;
else startCalculator();
function startCalculator() {
  if (calculatorStarted) return;
  calculatorStarted = true;
  $("loadingStatus").hidden = false;
  for (const button of viewButtons) button.disabled = true;
  void prepareCalculator()
  .then((destination) => {
    if (location.hash !== initialHash && (topicLink() || exampleFragment())) return;
    if (example) {
      state.selectedSettingId = example.settingId;
      state.selectedFindingCategory = undefined;
      setCondition(example.conditionId);
      selectChart(example.negative ? "nomogramNegative" : "nomogramPositive");
    } else if (heartSoundExample) {
      const finding = physicalFindings.find(item => item.id === thirdHeartSoundId);
      if (!finding) throw new Error("Beispielbefund zum dritten Herzton fehlt.");
      state.selectedPhysicalSystemId = finding.systemId;
      state.selectedPhysicalConditionId = finding.conditionId;
      state.selectedPhysicalFindingId = finding.id;
      state.physicalPretestPercent = heartSoundPriorPercent;
      state.physicalInputSource = "illustrative";
    }
    syncDiagnosticChain();
    render();
    if (invalidExample || (topic && !destination)) {
      // Do not reload the same broken shortcut on returning from a valid practice case.
      history.replaceState(null, "", location.pathname);
      $("inhalt").classList.add("bad-shortcut");
      const resume = element("button", "Zur bisherigen Auswahl", "secondary-button");
      resume.type = "button";
      resume.onclick = () => void switchView(state.appMode);
      $("loadingStatus").replaceChildren("Das verlinkte Thema ist nicht verfügbar. ", resume);
      return;
    }
    $("loadingStatus").hidden = true;
    if (example || heartSoundExample || destination) {
      // Consume the shortcut once so a reload keeps subsequent manual changes.
      persistState();
      const url = new URL(location.href);
      if (destination || exampleFragment() !== null) url.hash = "";
      url.searchParams.delete("beispiel");
      history.replaceState(history.state, "", url);
      jumpTo(destination ? $(destination) : heartSoundExample ? $("physicalDetail") : controls.nomogramCard);
    }
  })
  .catch((error) => {
    console.error(error);
    $("loadingStatus").textContent =
      "Auswahl nicht verfügbar. Bitte den anderen Bereich wählen oder die Seite mit Internetverbindung neu laden.";
  })
  .finally(() => {
    for (const button of viewButtons) button.disabled = false;
  });
}
