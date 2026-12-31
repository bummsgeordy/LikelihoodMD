import "./simulation.css";
import { examplePrior, simulationExample, teachingProfiles } from "./lib/simulationExample";
import "./information.css";
import { currentTeachingExample, showTeachingProfile } from "./information";
import { priorScope } from "./app/lrComparison";
import { dDimerWarning } from "./app/practice";
import testsRaw from "./data/tests.json";
import type { DiagnosticTest, EvidenceProfile } from "./types";
import {
  calculateProfileOutcome,
  formatPercent,
  decimalInput,
  formatRatio,
  parseProbabilityPercent,
  tryResolveLikelihoodRatios,
  validBinaryRatios,
} from "./lib/calculations";
import { lectureCases } from "./lib/learning";
import { expectedInformation } from "./lib/information";
import { gainReading } from "./lib/informationReading";
import { drawNomogramCanvases, prepareNomogramPrint } from "./ui/renderNomogram";
import { renderFrequencyTree } from "./ui/frequencyTree";
import { element as el, sourceLink } from "./ui/dom";
import { mountTestComparison } from "./ui/lrComparison";

const tests = testsRaw as DiagnosticTest[];
const $ = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const input = (id: string) => $<HTMLInputElement>(id);
const select = (id: string) => $<HTMLSelectElement>(id);
const profiles = tests.flatMap((t) => t.evidenceProfiles);
select("exampleSelect").add(
  new Option("Freies LR-Szenario (keine klinische Testgüte)", ""),
);
const grouped = new Map<string, HTMLOptGroupElement>();
for (const test of [...tests].sort((a,b) => a.condition.localeCompare(b.condition, "de"))) {
  for (const profile of test.evidenceProfiles) {
    if (!tryResolveLikelihoodRatios(profile)) continue;
    let group = grouped.get(test.condition);
    if (!group) {
      group = el("optgroup");
      group.label = test.condition;
      grouped.set(test.condition, group);
      select("exampleSelect").append(group);
    }
    group.append(new Option(`${test.name} · ${profile.label}`, profile.id));
  }
}
const updateTestComparison = mountTestComparison($("testCompare"), profile => {
  select("exampleSelect").value = profile.id;
  selectExample();
  const workbench = document.querySelector<HTMLElement>(".workbench")!;
  workbench.focus({preventScroll: true});
  workbench.scrollIntoView({block: "start"});
}, percent => {
  input("pretestRange").value = String(percent);
  input("pretestNumber").value = numberText(percent);
  schedule();
});
let active: EvidenceProfile | undefined;
let frame: number | undefined;
let caseStep = 0;
const numberText = (n: number) =>
  n.toLocaleString("de-DE", { maximumFractionDigits: 11, useGrouping: false });
const logSlider = (value: number, min: number, max: number) =>
  (Math.log(value / min) / Math.log(max / min)) * 1000;
const fromSlider = (value: number, min: number, max: number) =>
  min * Math.pow(max / min, value / 1000);
const preset = new URLSearchParams(location.hash.slice(1));
const initialProfile = profiles.find(p => p.id === preset.get("profil") && tryResolveLikelihoodRatios(p) && expectedInformation(p, 0.5));
const initialPercent = parseProbabilityPercent(preset.get("praetest") ?? "");
const publicPrior = preset.get("beispiel") === "selten" ? "1" : preset.get("beispiel") === "gleichstand" ? "50" : "";
const initialPrior = initialProfile && initialPercent !== null ? initialPercent / 100 : examplePrior(publicPrior || preset.get("praetest") || "");
if (preset.has("praetest") || preset.has("profil"))
  history.replaceState(history.state, "", location.pathname + location.search);
input("pretestNumber").value = decimalInput(initialProfile && initialPercent !== null ? initialPercent : initialPrior * 100);
if (parseProbabilityPercent(input("comparisonNumber").value) === initialPrior * 100)
  input("comparisonNumber").value = initialPrior === 0.5 ? "10" : "50";
input("lrPositiveNumber").value = numberText(simulationExample.positive);
input("lrNegativeNumber").value = numberText(simulationExample.negative);

function syncRanges() {
  const p = parseProbabilityPercent(input("pretestNumber").value);
  if (p !== null) input("pretestRange").value = String(p);
  for (const [suffix, min, max] of [
    ["Positive", 1, 250],
    ["Negative", 0.0001, 1],
  ] as const) {
    const v = parseLR(input("lr" + suffix + "Number").value);
    if (v !== null)
      input("lr" + suffix + "Range").value = String(logSlider(v, min, max));
  }
}
function parseLR(text: string): number | null {
  const normalized = text.trim().replace(",", ".");
  if (!/^(\d+(\.\d*)?|\.\d+)$/.test(normalized)) return null;
  const n = Number(normalized);
  return Number.isFinite(n) && n > 0 && n <= 100000 ? n : null;
}
function hypothetical(positive: number, negative: number): EvidenceProfile {
  return {
    id: "hypothetical",
    testId: "hypothetical",
    label: "Hypothetisches LR-Szenario",
    kind: "scenario",
    calculationMode: "binary-lr",
    lrDerivation: "reported",
    method: "Freie LR-Eingabe",
    cutoff: "Nicht klinisch festgelegt",
    population: "Hypothetisch",
    sensitivity: null,
    specificity: null,
    lrPositive: positive,
    lrNegative: negative,
    rationale: "Didaktische Variation",
    limitations: "Kein klinischer Test; keine belegte Sensitivität/Spezifität.",
    sources: [],
    lastReviewed: "2026-09-05",
    reviewStatus: "needs-review",
    evidenceQuality: "unclear",
    dataCompleteness: "minimal",
  };
}
function summarize(profile: EvidenceProfile, p: number) {
  const o = calculateProfileOutcome(profile, p);
  return o.status === "computed"
    ? `Prätest ${formatPercent(p)} · positiv ${formatPercent(o.result.postPositiveProbability)} · negativ ${formatPercent(o.result.postNegativeProbability)}`
    : "Keine gültige Berechnung";
}
function schedule() {
  if (frame !== undefined) return;
  frame = requestAnimationFrame(() => {
    frame = undefined;
    render();
  });
}
function render() {
  if ($("testWorkbench").hidden) return;
  const percent = parseProbabilityPercent(input("pretestNumber").value),
    plus = parseLR(input("lrPositiveNumber").value),
    minus = parseLR(input("lrNegativeNumber").value);
  const pairConflict = plus !== null && minus !== null && !validBinaryRatios(plus, minus);
  const valid = percent !== null && plus !== null && minus !== null && !pairConflict;
  const canCompareProfiles = select("comparisonProfile").options.length > 0;
  const comparison = select("comparisonMode");
  comparison.querySelector<HTMLOptionElement>('option[value="profile"]')!.disabled = !canCompareProfiles;
  if (!canCompareProfiles) comparison.value = "pretest";
  const mode = comparison.value;
  $("comparisonPretest").hidden = mode === "profile";
  $("comparisonProfileWrap").hidden = mode !== "profile";
  $("simulationProfile").textContent = active
    ? select("exampleSelect").selectedOptions[0].text
    : "Freies LR-Szenario";
  $("testCompare").hidden = !active;
  if (active) {
    const condition = tests.find(t => t.id === active?.testId)?.conditionId;
    const matching = tests.filter(t => t.conditionId === condition);
    updateTestComparison({
      tests: matching,
      sharedTestIds: new Set(matching.filter(t => priorScope(t.id) === priorScope(active!.testId)).map(t => t.id)),
      profiles: matching.flatMap(t => t.evidenceProfiles),
      selected: active.id,
      pretest: percent == null ? NaN : percent / 100,
    });
  }
  $("inputError").textContent = pairConflict
    ? "Kein gültiges binäres LR-Paar: Eine LR muss über und die andere unter 1 liegen. Sind beide 1, ändert sich nichts."
    : !valid ? "Prätest 0–100 % und zwei LR größer als 0 bis maximal 100.000 erforderlich."
    : percent === 0 || percent === 100
      ? "Mathematischer Grenzfall: Eine endliche positive LR kann 0 oder 100 % nicht verändern. Keine diagnostische Gewissheit."
      : dDimerWarning(active?.testId ?? "", percent / 100);
  input("pretestNumber").setAttribute("aria-invalid", String(percent === null));
  input("lrPositiveNumber").setAttribute("aria-invalid", String(plus === null || pairConflict));
  input("lrNegativeNumber").setAttribute("aria-invalid", String(minus === null || pairConflict));
  for (const panel of document.querySelectorAll<HTMLElement>(".simulation-grid :is(.positive-panel,.negative-panel)"))
    panel.hidden = !valid;
  if (!valid) {
    $("simulationBits").textContent = "Keine Berechnung bei ungültiger Eingabe.";
    $("parameterMode").textContent = "";
    $("resultAnnouncement").textContent = "";
    $("resultLine").textContent = "Keine Berechnung bei ungültiger Eingabe.";
    for (const id of ["nomogramPositive", "nomogramNegative"]) {
      const canvas = $<HTMLCanvasElement>(id);
      canvas.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
      canvas.textContent = $("resultLine").textContent;
      canvas.setAttribute("aria-label", canvas.textContent ?? "");
    }
    for (const id of ["treeA", "treeB", "scenarioAResult", "scenarioBResult", "comparisonCaution"])
      $(id).replaceChildren();
    return;
  }
  const p = percent / 100,
    profile = active ?? hypothetical(plus, minus),
    outcome = calculateProfileOutcome(profile, p);
  $("parameterMode").textContent = active
    ? "Katalogprofil mit hypothetischem Prätestwert. Eine LR-Änderung wechselt in ein freies Szenario."
    : "Hypothetisches LR-Szenario; kein klinischer Standard.";
  if (outcome.status !== "computed") return;
  drawNomogramCanvases(
    {
      positive: $<HTMLCanvasElement>("nomogramPositive"),
      negative: $<HTMLCanvasElement>("nomogramNegative"),
    },
    outcome.result,
    { direction: "none" },
  );
  $("resultLine").textContent = summarize(profile, p);
  const information = expectedInformation(profile, p);
  $("simulationBits").textContent = information
    ? $("simulationProfile").textContent + " bei " + formatPercent(p) + " Prätest: " + gainReading(information)
    : "Für den Mittelwert verwenden wir nur Profile mit gemeinsam belegter Sensitivität und Spezifität. Für diese Auswahl fehlen solche Daten.";
  const other =
    mode === "profile"
      ? profiles.find(
          (candidate) => candidate.id === select("comparisonProfile").value,
        )
      : profile;
  const otherPercent =
    mode === "profile"
      ? percent
      : parseProbabilityPercent(input("comparisonNumber").value);
  $("comparisonCaution").textContent =
    mode === "profile"
      ? "Profile unterscheiden sich ggf. in Population, Methode und Cut-off. Dies ist kein direkter Überlegenheitsnachweis."
      : "Beide Szenarien verwenden denselben Nenner: 1000 Personen. Die Ausgangswerte sind didaktisch gewählt, keine beobachteten Setting-Prävalenzen.";
  $("scenarioAResult").textContent = summarize(profile, p);
  renderFrequencyTree($("treeA"), profile, p, 1000, "h4");
  if (other && otherPercent !== null) {
    $("scenarioBResult").textContent =
      summarize(other, otherPercent / 100) +
      " · " +
      other.label +
      " · " +
      other.population +
      " " + dDimerWarning(other.testId, otherPercent / 100);
    renderFrequencyTree($("treeB"), other, otherPercent / 100, 1000, "h4");
  } else {
    $("scenarioBResult").textContent =
      mode === "profile"
        ? "Ein Katalogprofil auswählen; andere Tests werden nicht als vergleichbar angeboten."
        : "Gültigen Prätestwert für Szenario B eingeben.";
    $("treeB").replaceChildren();
  }
}
function selectExample() {
  active = profiles.find((p) => p.id === select("exampleSelect").value);
  $("exampleEvidence").replaceChildren();
  select("comparisonProfile").replaceChildren();
  if (active) {
    const lr = tryResolveLikelihoodRatios(active);
    if (lr) {
      input("lrPositiveNumber").value = numberText(
        Number(lr.lrPositive.toPrecision(4)),
      );
      input("lrNegativeNumber").value = numberText(
        Number(lr.lrNegative.toPrecision(4)),
      );
    }
    $("exampleEvidence").append(
      el("p", `${active.population} · ${active.method} · ${active.cutoff}`),
      el("p", active.limitations, "muted"),
      el(
        "p",
        `LR+ ${formatRatio(lr?.lrPositive ?? null)} / LR− ${formatRatio(lr?.lrNegative ?? null)} aus dem gemeinsamen Katalog. Quellenübertragbarkeit beachten; menschliche Freigabe offen.`,
        "muted",
      ),
    );
    for (const [index, s] of active.sources.entries()) {
      if (index) $("exampleEvidence").append(" · ");
      $("exampleEvidence").append(sourceLink(s.title, s.url));
    }
    for (const p of profiles.filter(
      (p) => p.id !== active?.id && p.testId === active?.testId && tryResolveLikelihoodRatios(p),
    ))
      select("comparisonProfile").add(new Option(p.label, p.id));
  }
  syncRanges();
  schedule();
}
for (const id of [
  "pretestNumber",
  "lrPositiveNumber",
  "lrNegativeNumber",
  "comparisonNumber",
])
  input(id).addEventListener("input", () => {
    if (id.startsWith("lr")) {
      active = undefined;
      select("exampleSelect").value = "";
      $("exampleEvidence").replaceChildren();
      select("comparisonProfile").replaceChildren();
    }
    syncRanges();
    schedule();
  });
input("pretestRange").addEventListener("input", () => {
  input("pretestNumber").value = numberText(
    Number(input("pretestRange").value),
  );
  schedule();
});
for (const [suffix, min, max] of [
  ["Positive", 1, 250],
  ["Negative", 0.0001, 1],
] as const)
  input("lr" + suffix + "Range").addEventListener("input", () => {
    active = undefined;
    select("exampleSelect").value = "";
    $("exampleEvidence").replaceChildren();
    select("comparisonProfile").replaceChildren();
    input("lr" + suffix + "Number").value = numberText(
      fromSlider(Number(input("lr" + suffix + "Range").value), min, max),
    );
    schedule();
  });
document.querySelectorAll("#testWorkbench input").forEach((i) =>
  i.addEventListener("change", () => {
    requestAnimationFrame(() => {
      $("resultAnnouncement").textContent = $("resultLine").textContent;
    });
  }),
);
select("exampleSelect").addEventListener("change", selectExample);
$("informationExample").onclick = () => {
  select("exampleSelect").value = teachingProfiles[0].id;
  selectExample();
};
// Both URLs serve the same workbench. Keep relative site links valid when
// the history entry changes depth without loading another document.
const home = document.querySelector<HTMLAnchorElement>(".site-home")!.href;
const testURL = new URL("simulation/", home);
const willisURL = new URL("informationsgewinn/", testURL);
for (const link of document.querySelectorAll<HTMLAnchorElement>('a[href]:not([href^="#"])'))
  link.href = new URL(link.getAttribute("href")!, document.baseURI).href;
const modes = [$("testMode"), $("willisMode")];
function syncView() {
  if (location.hash === "#ansicht=untersuchung" || new URLSearchParams(location.search).get("ansicht") === "untersuchung") {
    location.replace(new URL("rechner/#beispiel=herzton", home));
    return;
  }
  const willis = location.pathname.replace(/index\.html$/, "") === willisURL.pathname;
  modes.forEach((tab, i) => {
    const activeTab = willis === (i === 1);
    tab.setAttribute("aria-selected", String(activeTab));
    tab.tabIndex = activeTab ? 0 : -1;
    $(tab.getAttribute("aria-controls")!).hidden = !activeTab;
  });
  const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]')!;
  canonical.href = new URL(willis ? "/simulation/informationsgewinn/" : "/simulation/", canonical.href).href;
  document.title = willis ? "Informationsgewinn nach Willis: Welche Untersuchung hilft weiter? | LikelihoodMD"
    : "Likelihood-Ratios im Nomogramm simulieren | LikelihoodMD";
  if (!willis) schedule();
}
function switchView(willis: boolean, target = willis ? willisURL.href : testURL.href) {
  if (location.href !== target) history.pushState(null, "", target);
  syncView();
  modes[Number(willis)].focus({ preventScroll: true });
  window.scrollTo(0, 0);
}
modes.forEach((tab, i) => {
  tab.onclick = () => { if (tab.tabIndex !== 0) switchView(i === 1); };
  tab.onkeydown = event => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    switchView(event.key === "End" || (event.key !== "Home" && i === 0));
  };
});
$("showInformation").onclick = event => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  switchView(true);
  const percent = parseProbabilityPercent(input("pretestNumber").value);
  if (active && percent !== null && showTeachingProfile(active.id, percent))
    $("testwahl").scrollIntoView();
};
$("openSimulation").onclick = event => {
  if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  const { profileId, percent } = currentTeachingExample();
  select("exampleSelect").value = profileId;
  input("pretestNumber").value = numberText(percent);
  selectExample();
  switchView(false);
};
window.addEventListener("popstate", syncView);
for (const id of ["comparisonMode", "comparisonProfile"])
  select(id).addEventListener("change", schedule);
$("lectureToggle").addEventListener("click", () => {
  const enabled = document.body.classList.toggle("lecture");
  $("lectureToggle").setAttribute("aria-pressed", String(enabled));
  schedule();
});
for (const [i, c] of lectureCases.entries())
  select("caseSelect").add(new Option(c.title, String(i)));
function renderCase() {
  const c = lectureCases[Number(select("caseSelect").value) ?? 0];
  $("caseContent").replaceChildren(el("p", c.question));
  if (caseStep >= 1) $("caseContent").append(el("p", c.clue, "reveal-step"));
  if (caseStep >= 2) $("caseContent").append(el("p", c.answer, "reveal-step"));
  if (caseStep >= 3)
    $("caseContent").append(
      el("p", c.transfer, "reveal-step"),
      sourceLink("Quelle", c.source),
    );
  $<HTMLButtonElement>("revealCase").disabled = caseStep >= 3;
}
select("caseSelect").addEventListener("change", () => {
  caseStep = 0;
  renderCase();
});
$("revealCase").addEventListener("click", () => {
  caseStep = Math.min(3, caseStep + 1);
  renderCase();
});
$("resetCase").addEventListener("click", () => {
  caseStep = 0;
  renderCase();
});
window.addEventListener("resize", schedule);
prepareNomogramPrint(render);
select("exampleSelect").value = initialProfile?.id ?? "";
selectExample();
syncView();
renderCase();
