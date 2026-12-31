import type { CaseId } from "../app/caseIndex";
import type { StudyExample } from "../data/caseEvidence";
import { scenarios } from "../data/cases";
import { formatPercent, formatRatio, likelihoodRatiosFromCounts, parseProbabilityPercent, posttestProbability, validBinaryRatios } from "../lib/calculations";
import { caseLink } from "./caseLinks";
import { element as el, sourceLink } from "./dom";


function line(label: string, value: string) {
  const item = el("p");
  item.append(el("strong", label + " "), value);
  return item;
}

function group(label: string) {
  const row = el("div", "", "case-options");
  row.setAttribute("role", "group");
  row.setAttribute("aria-label", label);
  return row;
}

function option(label: string, action: () => void) {
  const button = el("button", label);
  button.type = "button";
  button.onclick = action;
  return button;
}

function markSelection(row: HTMLElement, index: number) {
  Array.from(row.children).forEach((item, i) => item.setAttribute("aria-pressed", String(i === index)));
}

function studyExample(study: StudyExample) {
  const box = el("details", "", "case-study");
  const ratios = "counts" in study ? likelihoodRatiosFromCounts(study.counts) : study.reported;
  if (!ratios || !validBinaryRatios(ratios.lrPositive, ratios.lrNegative) || study.source.sourceCheck.status !== "verified")
    return line("Keine Rechnung.", "Die verfügbaren Daten reichen dafür nicht aus.");
  box.append(el("summary", "Rechenbeispiel: " + study.unit), line("Ziel:", study.outcome),
    line("Untersucht:", study.population));
  const controls = group("Wahrscheinlichkeit vor der Untersuchung");
  const label = el("label", "Eigene Annahme (%) ");
  const input = el("input");
  input.type = "text";
  input.inputMode = "decimal";
  input.autocomplete = "off";
  label.append(input);
  let example = false;
  const preset = option("Lehrwert 20 %", () => { input.value = "20"; example = true; update(); });
  controls.append(label, preset);
  const choice = group("Ergebnis im Rechenbeispiel");
  const observedPositive = study.initialResult !== "negative";
  let positive = observedPositive;
  choice.append(option(study.positive, () => { positive = true; update(); }),
    option(study.negative, () => { positive = false; update(); }));
  const outcome = el("div", "", "case-result");
  outcome.setAttribute("role", "status");
  function update() {
    const value = parseProbabilityPercent(input.value);
    const valid = value != null && value > 0 && value < 100;
    input.setAttribute("aria-invalid", String(!valid && !!input.value));
    markSelection(choice, positive ? 0 : 1);
    const lr = positive ? ratios!.lrPositive : ratios!.lrNegative;
    const ci = "counts" in study ? (positive ? study.positiveCI : study.negativeCI) : null;
    outcome.replaceChildren(
      line(positive === observedPositive ? "Wie im Fall:" : "Gegenbeispiel statt des Fallbefunds:", positive ? study.positive : study.negative),
      line(positive ? "LR+" : "LR−", formatRatio(lr, ci ? 2 : 1) +
      (ci ? " (95-%-KI " + formatRatio(ci[0]) + "–" + formatRatio(ci[1]) + ")" : "")));
    if (!ci) outcome.append(el("p", "Gerundete LR aus der Veröffentlichung. Dort fehlen Konfidenzintervalle für diese LR."));
    if (!valid) {
      outcome.append(el("p", "Keine Nachtestwahrscheinlichkeit. " + (input.value ? "Erforderlich ist ein Zahlenwert über 0 und unter 100 %." : "Die Vortestannahme fehlt.")));
      return;
    }
    const p = value / 100;
    outcome.append(line(example ? "Lehrbeispiel:" : "Manuelle Annahme:",
      formatPercent(p) + " → " + formatPercent(posttestProbability(p, lr))));
    if (ci) outcome.append(el("p", "Mit den LR-Intervallgrenzen " + formatPercent(posttestProbability(p, ci[0])) + " bis " +
      formatPercent(posttestProbability(p, ci[1])) + ". Fester Prätest, kein individuelles Vertrauensintervall."));
  }
  input.oninput = () => { example = false; update(); };
  box.append(controls, el("strong", "Angenommenes Ergebnis für diese Rechnung:"), choice, outcome);
  if ("counts" in study) {
    const { tp, fn, fp, tn } = study.counts;
    box.append(line("Gezählt:", "Zielkriterium erfüllt: " + tp + " positiv, " + fn + " negativ. Nicht erfüllt: " + fp + " positiv, " + tn + " negativ."));
  }
  box.append(sourceLink(study.source.title + ", " + study.source.sourceCheck.location, study.source.url));
  update();
  return box;
}

export function showCase(root: HTMLElement, id: CaseId) {
  const item = scenarios[id];
  if (!item) throw new Error("Unbekannte Praxisfrage");
  const choices = group("Variante des Beispiels");
  const result = el("div", "", "case-result");
  result.setAttribute("aria-live", "polite");
  const extra = el("div");
  let selectedIndex = -1;
  function select(index: number) {
    if (index === selectedIndex) return;
    selectedIndex = index;
    const variant = item.variants[index];
    markSelection(choices, index);
    result.replaceChildren(line("Befund:", variant.finding), el("p", variant.answer, "case-answer"),
      line("Grenze:", variant.limit));
    extra.replaceChildren();
    if (variant.study) extra.append(studyExample(variant.study));
    if (variant.link) extra.append(caseLink(variant.link));
    if (variant.findingId || variant.profileId) {
      const link = el("a", variant.findingId ? "Separater Buchbefund im Rechner (McGee)" : "Separates Testprofil im Rechner · Hausarztpraxis");
      if (variant.profileId === "d-dimer-dvt-high-sensitivity") {
        extra.append(el("p", "Im Rechner: Studien zu unterschiedlichen D-Dimer-Tests. Der Praxiswert ist keine Schätzung für Wells 1."));
      }
      link.className = "case-reference";
      link.href = variant.findingId ? "#befund=" + variant.findingId : "#testprofil=" + variant.profileId;
      extra.append(link);
    }
  }
  item.variants.forEach(({label}, i) => choices.append(option(label, () => select(i))));
  const info = el("details");
  info.append(el("summary", "Methode, Übertragbarkeit und Quellen (" + item.sources.length + ")"),
    el("p", item.method));
  const refs = el("ul");
  for (const source of item.sources) {
    const { sourceCheck } = source;
    const ref = el("li");
    ref.append(sourceLink(source.title + " (" + source.year + ")", source.url),
      " · " + sourceCheck.location + ". " + source.note);
    if (sourceCheck.status === "restricted") ref.append(" Eingeschränkter Quellenabgleich.");
    refs.append(ref);
  }
  info.append(refs, el("small", "Quellenabgleich: " + item.sources[0].sourceCheck.checkedAt + ". Ärztliche Prüfung ausstehend."));
  const left = el("div");
  left.append(line("Beispiel:", item.situation), line("Zielfrage:", item.target), line("Vor dem Befund:", item.prior));
  const right = el("div");
  right.append(choices, result, line("Für die Praxis:", item.followUp), extra);
  const grid = el("div", "", "case-grid");
  grid.append(left, right);
  root.append(grid, info);
  select(0);
}
