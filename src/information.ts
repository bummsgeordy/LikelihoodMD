import rawTests from "./data/tests.json";
import type { DiagnosticTest } from "./types";
import { formatPercent, formatRatio, tryResolveLikelihoodRatios } from "./lib/calculations";
import { cohortCounts, formatExpectedCount } from "./lib/cohortExplanation";
import { entropyBits, expectedInformation, fourAlternatives } from "./lib/information";
import { examplePrior, teachingProfiles } from "./lib/simulationExample";
import { element, sourceLink } from "./ui/dom";

const at = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const bits = (n: number, precision = 2) => n.toFixed(precision).replace(".", ",") + " Bit";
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
let prior = examplePrior("10");

function compareThresholds() {
  const rows = at<HTMLTableElement>("thresholds").tBodies[0].rows;
  at("comparisonTitle").textContent = "NT-proBNP bei " + formatPercent(prior) + " Prätest · je 1.000 Personen";
  ["ntprobnp-125", "ntprobnp-400"].forEach((id, i) => {
    const profile = profiles.find(p => p.id === id)!;
    const counts = cohortCounts(profile, prior)!;
    rows[0].cells[i + 1].textContent = formatExpectedCount(counts.falseNegative);
    rows[1].cells[i + 1].textContent = formatExpectedCount(counts.falsePositive);
    rows[2].cells[i + 1].textContent = expectedInformation(profile, prior)!.reduction.toFixed(3).replace(".", ",");
  });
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
  at("population").replaceChildren(element("strong", test.name + " · "), profile.population);
  for (const key of ["positive", "negative"] as const) {
    const branch = info[key];
    at(key + "Frequency").textContent = formatPercent(branch.weight) + " aller Tests";
    at(key + "Post").textContent = formatPercent(branch.posterior) + " Nachtest";
    at(key + "Entropy").textContent = branch.entropy === null ? "–" : bits(branch.entropy, 3) + " verbleiben";
  }
  at("expectedBits").textContent = bits(info.before, 3) + " → " + bits(info.after, 3) +
    " · Gewinn: " + bits(info.reduction, 3);
  const positiveRaisesEntropy = (info.positive.entropy ?? 0) > info.before;
  at("explanation").textContent = positiveRaisesEntropy
    ? "Ein positives Ergebnis rückt die Wahrscheinlichkeit näher an 50 %. Der Verdacht wächst, aber die Ja-nein-Frage wird offener. Im Mittel über beide Ausgänge sinkt die Unsicherheit trotzdem."
    : "Bei diesem Ausgangswert machen beide Ergebnisse die Ja-nein-Frage klarer. Im Durchschnitt wiegt das häufigere Ergebnis stärker.";
  const compare = profile.testId === "ntprobnp";
  at("thresholds").hidden = !compare;
  if (compare) compareThresholds();
  at("consequences").textContent = compare
    ? "Die niedrigere Schwelle übersieht weniger Erkrankte. Dafür fällt der Test bei mehr Menschen ohne Herzinsuffizienz positiv aus. Die Messung bleibt dieselbe."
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
  at("study").replaceChildren(sourceLink(profile.sources[0].title, profile.sources[0].url));
  at<HTMLAnchorElement>("openSimulation").href = "../#profil=" + profile.id + "&praetest=" + prior * 100;
}

drawDistribution("beforeFinding", [0.25, 0.25, 0.25, 0.25]);
share.oninput = updateFinding;
for (const button of document.querySelectorAll<HTMLButtonElement>("[data-share]")) {
  button.onclick = () => { share.value = button.dataset.share!; updateFinding(); };
}
for (const example of teachingProfiles) select.add(new Option(example.label, example.id));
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
at("lectureToggle").onclick = () => {
  at("lectureToggle").setAttribute("aria-pressed", String(document.body.classList.toggle("lecture")));
};
updateFinding();
updateProfile();
window.addEventListener("pageshow", () => { updateFinding(); updateProfile(); });
