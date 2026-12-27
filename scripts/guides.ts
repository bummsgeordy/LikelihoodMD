import { readFileSync } from "node:fs";
import { DEFAULT_TEST_BY_CONDITION } from "../src/app/defaultTests.ts";
import { findingResult, physicalSourceCitation, thirdHeartSoundId } from "../src/app/physicalExam.ts";
import { physicalContext } from "../src/app/physicalContext.ts";
import { diagnosticExamples, heartSoundPriorPercent } from "../src/app/practiceExamples.ts";
import { estimateOriginLabel, isEligiblePretest, resolveAssumption } from "../src/app/pretest.ts";
import { formatPercent, formatRatio, posttestProbability, resolveLikelihoodRatios } from "../src/lib/calculations.ts";
import { simulationExample } from "../src/lib/simulationExample.ts";
import type { DiagnosticTest, EvidenceSource, PhysicalFinding, PretestAssumption } from "../src/types";

export const guidePages = [
  { id: "cushing", path: "tests/dexamethason-hemmtest/", section: "main" },
  { id: "herzton", path: "befunde/dritter-herzton/", section: "main" },
  { id: "basedow", path: "tests/trak-morbus-basedow/", section: "main" },
  { id: "zoeliakie", path: "tests/zoeliakie-ttg-iga/", section: "main" },
  { id: "bayes", path: "wissen/nachtestwahrscheinlichkeit/", section: "background" },
  { id: "fagan", path: "wissen/fagan-nomogramm/", section: "background" },
] as const;

type Guide = typeof guidePages[number];

function escape(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function citation(source: EvidenceSource) {
  if (new URL(source.url).protocol !== "https:") throw new Error("Ungültige Quelle: " + source.url);
  return `<a href="${escape(source.url)}">${escape(source.title)} (${source.year})</a>`;
}

// Only the selected numbers and their provenance go into the static HTML.
function exampleFor(page: Guide) {
  if (page.section === "background") {
    return { ...simulationExample, negativeFirst: false, note: "Fiktiver Test aus der Simulation. Die Werte dienen nur der Veranschaulichung.", evidence: "" };
  }
  if (page.id === "herzton") {
    const findings: PhysicalFinding[] = JSON.parse(readFileSync("src/data/physical-findings.json", "utf8"));
    const finding = findings.find(item => item.id === thirdHeartSoundId);
    if (!finding) throw new Error("Beispielbefund fehlt: " + thirdHeartSoundId);
    const prior = heartSoundPriorPercent / 100;
    const result = findingResult(finding, prior);
    const { comparison } = physicalContext(finding);
    return {
      prior, positive: result.lrPositive, negative: result.lrNegative, negativeFirst: false,
      note: "Frei gewählter Ausgangswert für das Lehrbeispiel. Ziel: Herzinsuffizienz nach Konsensbeurteilung.",
      evidence: `<p>LR-Werte: ${escape(physicalSourceCitation(finding))}. Die fachliche Einzelprüfung des Befunds steht noch aus.</p>`
        + (comparison ? `<p>${escape(comparison.note)} <a href="${escape(comparison.url)}">${escape(comparison.title)}</a></p>` : ""),
    };
  }
  const example = diagnosticExamples.find(item => item.slug === page.id);
  if (!example) throw new Error("Beispiel fehlt: " + page.id);
  const tests: DiagnosticTest[] = JSON.parse(readFileSync("src/data/tests.json", "utf8"));
  const assumptions: PretestAssumption[] = JSON.parse(readFileSync("src/data/pretest-assumptions.json", "utf8"));
  const test = tests.find(t => t.id === DEFAULT_TEST_BY_CONDITION[example.conditionId] && t.conditionId === example.conditionId);
  const profile = test?.evidenceProfiles.find(p => p.isDefault);
  const assumption = resolveAssumption(assumptions, example.conditionId, example.settingId, test?.id);
  if (!profile || profile.sourceCheck?.status !== "verified" || !assumption || !isEligiblePretest(assumption)
      || assumption.probability == null || assumption.settingId !== example.settingId) {
    throw new Error("Profil oder passende Ausgangswahrscheinlichkeit fehlt: " + page.id);
  }
  const { lrPositive, lrNegative } = resolveLikelihoodRatios(profile);
  return {
    prior: assumption.probability, positive: lrPositive, negative: lrNegative, negativeFirst: !!example.negative,
    note: `${estimateOriginLabel(assumption)} · ${assumption.setting}`,
    evidence: `<h2>Welches Testprofil steckt dahinter?</h2>
      <p><strong>${escape(profile.label)}</strong> · Sensitivität ${formatPercent(profile.sensitivity)}, Spezifität ${formatPercent(profile.specificity)}.</p>
      <p>${escape(profile.population)} Grenzwert: ${escape(profile.cutoff)}</p>
      <p>Testgüte: ${citation(profile.sources[0])}. ${profile.lrDerivation === "derived" ? "Die LR wurden aus Sensitivität und Spezifität berechnet." : ""}</p>
      <p>${escape(assumption.startingPoint?.justification ?? assumption.rationale)} Hintergrund zum Ausgangswert: ${citation(assumption.sources[0])}.</p>
      <p class="units">Quellenabgleich: ${escape(profile.sourceCheck.checkedAt)}. Die fachliche Freigabe steht noch aus.</p>`,
  };
}

export function renderGuide(html: string, page: Guide) {
  const { prior, positive, negative, negativeFirst, note, evidence } = exampleFor(page);
  if (!(prior > 0 && prior < 1) || ![positive, negative].every(lr => Number.isFinite(lr) && lr > 0)) {
    throw new Error("Keine berechenbaren Beispielwerte für " + page.id);
  }
  const learning = page.section === "background";
  const target = learning ? "simulation/" : "rechner/#beispiel=" + page.id;
  const labels = page.id === "herzton" ? ["S3 hörbar", "S3 nicht hörbar"] : ["Test positiv", "Test negativ"];
  const results = [positive, negative].map((lr, i) => {
    const post = posttestProbability(prior, lr);
    return `<button type="button" data-lr="${lr}" disabled aria-pressed="${negativeFirst === Boolean(i)}" aria-controls="guideChart">
      <span>${labels[i]}</span> <span>LR${i ? "−" : "+"}&nbsp;${formatRatio(lr)}</span>
      <strong>${formatPercent(post)}</strong></button>`;
  }).join("");
  const example = `<section class="reference-band worked" aria-labelledby="exampleTitle">
    <div class="guide-controls">
      <h2 id="exampleTitle">Vor und nach dem ${page.id === "herzton" ? "Abhören" : "Test"}</h2>
      <div class="guide-prior"><label for="prior">Vortestwahrscheinlichkeit</label><strong id="priorText">${formatPercent(prior)}</strong></div>
      <input id="prior" type="range" min="0.1" max="99.9" step="0.1" value="${Number((prior * 100).toPrecision(12))}" hidden />
      <div class="guide-outcomes" role="group" aria-label="Nachtestwahrscheinlichkeiten">${results}</div>
      <button id="guideReset" type="button" hidden>Zurück zum Beispiel</button>
    </div>
    <canvas id="guideChart" role="img" aria-label="Nomogramm" hidden></canvas>
    <div class="guide-context">
      <p class="units"><b>Startwert ${formatPercent(prior)}:</b> ${escape(note)}</p>
      <a class="jump" href="../../${target}">${learning ? "Beispiel in der Simulation öffnen" : "Beispiel im Rechner öffnen"}</a>
    </div>
  </section>`;
  return html.replace("<!-- example -->", () => example)
    .replace("<!-- evidence -->", () => evidence);
}
