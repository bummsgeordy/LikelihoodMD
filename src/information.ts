import rawTests from "./data/tests.json";
import type { DiagnosticTest } from "./types";
import { formatPercent, formatRatio, tryResolveLikelihoodRatios } from "./lib/calculations";
import { cohortCounts, formatExpectedCount } from "./lib/cohortExplanation";
import { entropyBits, expectedInformation, fourAlternatives } from "./lib/information";
import { bits, decisionReading, explainAverage, gainReading, practiceQuestion } from "./lib/informationReading";
import { dDimerWarning } from "./app/practice";
import { examplePrior, teachingProfiles } from "./lib/simulationExample";
import { element, sourceLink } from "./ui/dom";

const at = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const share = at<HTMLInputElement>("diagnosisShare");

function drawDistribution(id: string, shares: number[]) {
  at(id).replaceChildren(...shares.map((value, i) => {
    const part = element("span", value >= 0.1 ? "ABCD"[i] : "");
    part.style.width = value * 100 + "%";
    return part;
  }));
}

function updateFinding() {
  const a = share.valueAsNumber / 100;
  const { distribution, before, after, reduction } = fourAlternatives(a);
  drawDistribution("afterFinding", distribution);
  at("afterLabel").textContent = "A " + share.value + " % · B, C und D je " + Math.round(100 * distribution[1]) + " %";
  share.setAttribute("aria-valuetext", share.value + " %");
  for (const button of document.querySelectorAll<HTMLButtonElement>("[data-share]"))
    button.setAttribute("aria-pressed", String(button.dataset.share === share.value));
  at("entropyResult").textContent = bits(before) + " → " + bits(after) + " · Abnahme: " + bits(reduction);
  at("interpretation").textContent = a === 0.25
    ? "Keine der vier Möglichkeiten hat an Gewicht gewonnen. Für diese Frage ist der Befund nicht hilfreich."
    : a === 1
      ? "Im Modell bleibt nur A. Diese Gewissheit ist ein theoretischer Grenzfall, kein Versprechen eines Tests."
      : "A ist jetzt am wahrscheinlichsten. Zusammen bleiben für die drei Alternativen " +
        (100 - share.valueAsNumber) + " %. Welche davon wäre besonders wichtig, nicht zu übersehen?";
  const prior = entropyBits([0.25, 0.75]);
  const posterior = entropyBits([a, 1 - a]);
  at("binaryReading").textContent = "A gegen alle übrigen: " + bits(prior) + " → " + bits(posterior) + ". " +
    (Math.abs(prior - posterior) < 1e-10 ? "Diese Unsicherheit bleibt gleich." :
      posterior > prior ? "Der Verdacht auf A ist stärker, aber die Ja-nein-Frage ist jetzt offener als zuvor." :
        "Auch die Ja-nein-Frage ist jetzt klarer.");
}

const select = at<HTMLSelectElement>("profile");
const tests = rawTests as DiagnosticTest[];
const profiles = tests.flatMap(test => test.evidenceProfiles);
const priorButtons = document.querySelectorAll<HTMLButtonElement>("[data-prior]");
const slider = at<HTMLInputElement>("infoPrior");
const threshold = at<HTMLInputElement>("decisionThreshold");
let lastTest: string | undefined;
const simulationURL = new URL("simulation/", document.querySelector<HTMLAnchorElement>(".site-home")!.href);
let prior = examplePrior("10");

function plot(id: string, label: string, value: number, baseline: number, uncertainty = false) {
  const root = at(id);
  const delta = value - baseline;
  const flat = Math.abs(delta) < 1e-10;
  const direction = flat ? "gleich" : delta > 0 ? "↑ mehr" : "↓ weniger";
  const text = uncertainty ? bits(value, 3) : formatPercent(value);
  const change = id === "priorPlot" || id === "initialEntropy" ? "" :
    uncertainty ? " · " + direction : flat ? " · gleich" : delta > 0 ? " ↑" : " ↓";
  root.style.setProperty("--tone", flat ? "#254f74" :
    uncertainty ? (delta < 0 ? "#176459" : "#8a4375") :
    delta > 0 ? "#16694e" : "#99430c");
  const legend = element("div", label, "plot-label");
  legend.append(element("strong", text + change));
  const track = element("div", "", "plot-track");
  track.setAttribute("aria-hidden", "true");
  const bar = element("span");
  bar.style.width = value * 100 + "%";
  const before = element("i");
  before.style.left = baseline * 100 + "%";
  track.append(bar, before);
  root.replaceChildren(legend, track);
}

export function showTeachingProfile(id: string, percent: number) {
  if (!Array.from(select.options).some(option => option.value === id)) return false;
  select.value = id;
  prior = percent / 100;
  updateProfile();
  return true;
}

function compareThresholds(test: DiagnosticTest) {
  const rows = at<HTMLTableElement>("thresholds").tBodies[0].rows;
  at("comparisonTitle").textContent = test.name + " bei " + formatPercent(prior) + " Prätest · je 1.000 Personen";
  const gains = [125, 400].map((threshold, i) => {
    const profile = test.evidenceProfiles.find(p => p.id === test.id + "-" + threshold)!;
    const counts = cohortCounts(profile, prior)!;
    rows[0].cells[i + 1].textContent = formatExpectedCount(counts.falseNegative);
    rows[1].cells[i + 1].textContent = formatExpectedCount(counts.falsePositive);
    const gain = expectedInformation(profile, prior)!.reduction;
    rows[2].cells[i + 1].textContent = gain.toFixed(3).replace(".", ",");
    return gain;
  });
  if (prior === 0 || prior === 1) return "An beiden Schwellen bleibt die Ausgangswahrscheinlichkeit unverändert.";
  const difference = gains[0].toFixed(3) === gains[1].toFixed(3)
    ? "Beide Schwellen liefern gerundet gleich viel Information."
    : (gains[0] > gains[1] ? "125" : "400") + " pg/ml verringert die Unsicherheit im Mittel stärker.";
  return difference + " Bei 125 pg/ml werden weniger Erkrankte übersehen, aber mehr Menschen ohne Herzinsuffizienz positiv getestet.";
}

function updateProfile() {
  const profile = profiles.find(p => p.id === select.value)!;
  const info = expectedInformation(profile, prior);
  const counts = cohortCounts(profile, prior);
  const lr = tryResolveLikelihoodRatios(profile);
  if (!info || !counts || !lr) throw new Error("Unvollständiges Lehrprofil: " + profile.id);
  for (const button of priorButtons)
    button.setAttribute("aria-pressed", String(Number(button.dataset.prior) === prior * 100));
  const test = tests.find(t => t.id === profile.testId)!;
  if (lastTest !== test.id) threshold.value = "";
  lastTest = test.id;
  at("population").replaceChildren(element("strong", test.name + " · "), profile.population);
  slider.value = String(prior * 100);
  slider.setAttribute("aria-valuetext", formatPercent(prior));
  at("infoPriorValue").textContent = formatPercent(prior);
  plot("priorPlot", "Vorher", prior, prior);
  plot("initialEntropy", "Vorher", info.before, info.before, true);
  for (const key of ["positive", "negative"] as const) {
    const branch = info[key];
    const label = key === "positive" ? "Positiv" : "Negativ";
    const reading = at(key + "Reading");
    if (branch.posterior === null || branch.entropy === null) {
      reading.textContent = at(key + "Plot").textContent = at(key + "Entropy").textContent = label + ": im Modell nicht möglich";
      continue;
    }
    const positive = key === "positive";
    reading.replaceChildren(element("strong", label + " bei " + formatPercent(branch.weight) + " der Getesteten: "),
      positive ? "Der Verdacht steigt von " + formatPercent(prior) + " auf " +
        formatPercent(branch.posterior) + ". Was müsste ich noch bestätigen?" :
        "Die Wahrscheinlichkeit sinkt auf " + formatPercent(branch.posterior) + ". Ist dieses Restrisiko vertretbar?");
    if (!info.before) reading.textContent = "";
    plot(key + "Plot", label + " · LR " + formatRatio(key === "positive" ? lr.lrPositive : lr.lrNegative, 3), branch.posterior, prior);
    plot(key + "Entropy", label, branch.entropy, info.before, true);
  }
  plot("meanEntropy", "Im Mittel", info.after, info.before, true);
  at("outcomeRates").textContent = "Im Modell fallen " + formatPercent(info.positive.weight) +
    " der Tests positiv und " + formatPercent(info.negative.weight) + " negativ aus.";
  const warning = dDimerWarning(profile.testId, prior);
  at("clinicalCaution").textContent = warning;
  at("decisionExercise").hidden = Boolean(warning) || !info.before;
  at("expectedBits").textContent = gainReading(info);
  at("explanation").textContent = explainAverage(info);
  at("clinicalQuestion").textContent = practiceQuestion(test.id);
  const updateDecision = () => {
    at("decisionReading").textContent = decisionReading(info, prior, threshold.value);
  };
  threshold.oninput = updateDecision;
  updateDecision();
  const compare = ["ntprobnp", "ntprobnp-af", "ntprobnp-no-af"].includes(test.id);
  at("thresholds").hidden = !compare;
  at("consequences").textContent = compare
    ? compareThresholds(test)
    : "Von 1.000 Personen wären im Modell etwa " +
    formatExpectedCount(counts.falseNegative) + " trotz Erkrankung negativ und " +
    formatExpectedCount(counts.falsePositive) + " ohne Erkrankung positiv.";
  at("weighting").textContent = "Verbleibende Unsicherheit: " + formatPercent(info.positive.weight) +
    " × " + bits(info.positive.entropy!, 3) + " + " + formatPercent(info.negative.weight) +
    " × " + bits(info.negative.entropy!, 3) + " ≈ " + bits(info.after, 3) + ".";
  at("performance").textContent = profile.cutoff + " · Sensitivität " + formatPercent(profile.sensitivity) +
    " · Spezifität " + formatPercent(profile.specificity) + " · LR+ " + formatRatio(lr.lrPositive) +
    " · LR− " + formatRatio(lr.lrNegative, 3);
  at("limits").textContent = profile.limitations;
  const study = at("study");
  study.replaceChildren();
  for (const source of profile.sources) {
    const line = element("p");
    line.append(sourceLink(source.title, source.url));
    study.append(line);
  }
  if (profile.reviewStatus === "needs-review") study.append("Fachliche Freigabe ausstehend.");
  at<HTMLAnchorElement>("openSimulation").href = simulationURL.href + "#profil=" + encodeURIComponent(profile.id) +
    "&praetest=" + Number((prior * 100).toFixed(10));
}

drawDistribution("beforeFinding", [0.25, 0.25, 0.25, 0.25]);
share.oninput = updateFinding;
for (const button of document.querySelectorAll<HTMLButtonElement>("[data-share]")) {
  button.onclick = () => { share.value = button.dataset.share!; updateFinding(); };
}
const featured = element("optgroup");
featured.label = "Lehrbeispiele";
for (const example of teachingProfiles) featured.append(new Option(example.label, example.id));
select.append(featured);
const groups = new Map<string, HTMLOptGroupElement>();
for (const test of tests) {
  for (const profile of test.evidenceProfiles) {
    if (teachingProfiles.some(item => item.id === profile.id) ||
        !tryResolveLikelihoodRatios(profile) || !cohortCounts(profile, 0.5)) continue;
    if (!groups.has(test.condition)) {
      const group = element("optgroup");
      group.label = test.condition;
      groups.set(test.condition, group);
      select.append(group);
    }
    groups.get(test.condition)!.append(new Option(test.name + " · " + profile.label, profile.id));
  }
}
slider.oninput = () => {
  prior = Math.round(slider.valueAsNumber * 10) / 1000;
  updateProfile();
};
select.onchange = updateProfile;
for (const button of priorButtons) {
  button.onclick = () => { prior = examplePrior(button.dataset.prior!); updateProfile(); };
}
at("compareThresholds").onclick = () => {
  select.value = "ntprobnp-125";
  prior = examplePrior("10");
  updateProfile();
  select.focus({ preventScroll: true });
  at("testwahl").scrollIntoView();
};
updateFinding();
updateProfile();
window.addEventListener("pageshow", () => { updateFinding(); updateProfile(); });
