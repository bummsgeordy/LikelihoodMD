import { formatPercent, formatRatio, tryResolveLikelihoodRatios } from "../lib/calculations";
import type { EvidenceProfile, EvidenceQuality, NumericInterval } from "../types";
import { element, sourceLink } from "./dom";

const qualityLabels: Record<EvidenceQuality, string> = {
  high: "Hoch",
  moderate: "Moderat",
  low: "Niedrig",
  "expert-opinion": "Expertenschätzung",
  unclear: "Unklar",
};

export function qualityLabel(value: EvidenceQuality): string {
  return qualityLabels[value];
}

const purposes = new Map(Object.entries({
  screening: "Früherkennung",
  rule_out: "Ausschluss",
  rule_in: "Nachweis",
  confirmation: "Bestätigung",
  "diagnostic-support": "Ergänzende Diagnostik",
  "definition-staging": "Definition und Stadieneinteilung",
  "confirmation-staging": "Bestätigung und Stadieneinteilung",
  "screening-staging": "Früherkennung und Stadieneinteilung",
  "confirmation-classification": "Bestätigung und Klassifikation",
  "differential-diagnosis": "Differenzialdiagnostik",
  "diagnostic-imaging": "Diagnostische Bildgebung",
  "functional-testing": "Funktionsdiagnostik",
  "functional-imaging": "Funktionelle Bildgebung",
  "acute-rule-out-rule-in": "Akutdiagnostik: Ausschluss oder Nachweis",
  "context-imaging": "Ergänzende Bildgebung",
  "confirmation/management": "Bestätigung und weitere Planung",
  "diagnosis-pattern": "Beurteilung eines Befundmusters",
  context: "Klinische Einordnung",
  "screening-imaging": "Bildgebung zur Früherkennung",
  "risk-stratification": "Risikoeinstufung",
  "adjunct-risk-stratification": "Ergänzende Risikoeinstufung",
  cytology: "Zytologie",
  "rule-out-adjunct": "Ergänzende Ausschlussdiagnostik",
}));

export function purposeLabel(purpose?: string): string {
  return purpose ? purposes.get(purpose) ?? purpose : "Nicht separat hinterlegt";
}

export function renderResultEvidence(
  summary: HTMLElement,
  panel: HTMLElement,
  profile: EvidenceProfile,
) {
  const ratios = tryResolveLikelihoodRatios(profile);
  const source = profile.sources[0];
  const year = source ? " (" + source.year + ")" : "";
  const title = ratios ? "Testgüte, Quelle und Grenzen" : "Quelle und Grenzen";
  summary.textContent = title + (profile.kind === "curated" ? year : " · lokale Eingabe");
  panel.replaceChildren();

  const facts = element("dl");
  const fact = (label: string, value: string) => {
    facts.append(element("dt", label), element("dd", value));
  };
  const metric = (
    label: string, value: number | null, interval: NumericInterval | undefined,
    format: typeof formatRatio,
  ) => {
    if (value == null) return;
    const uncertainty = interval ? ` (95-%-KI: ${format(interval.low)}–${format(interval.high)})` : "";
    fact(label, format(value) + uncertainty);
  };
  fact("Population", profile.population);
  fact("Methode", profile.method);
  fact("Schwelle", profile.cutoff);
  metric(profile.sensitivity === 1 ? "Sensitivität (gerundet)" : "Sensitivität",
    profile.sensitivity, profile.sensitivityInterval, formatPercent);
  metric("Spezifität", profile.specificity, profile.specificityInterval, formatPercent);
  if (ratios) {
    metric("LR+", ratios.lrPositive, profile.lrPositiveInterval, formatRatio);
    metric("LR−", ratios.lrNegative, profile.lrNegativeInterval, formatRatio);
    fact("Herkunft der LR", profile.lrDerivation === "reported"
      ? "Direkt berichtet" : "Aus Sensitivität und Spezifität berechnet");
  }
  if (!ratios && profile.nonComputableReason) fact("Keine LR-Rechnung", profile.nonComputableReason);
  fact("Grenzen", profile.limitations);
  if (profile.applicabilityWarning && profile.applicabilityWarning !== profile.limitations)
    fact("Übertragbarkeit", profile.applicabilityWarning);
  fact("Evidenzqualität", qualityLabel(profile.evidenceQuality));
  panel.append(facts);
  if (source) {
    const citation = element("p");
    citation.append(sourceLink(source.title + year, source.url));
    panel.append(citation, element("p", source.note));
  }
  const further = profile.sources.slice(1);
  if (further.length) {
    const details = element("details");
    const list = element("ul");
    details.append(element("summary", "Weitere Quellen (" + further.length + ")"), list);
    for (const {title, url, year, note} of further) {
      const item = element("li");
      item.append(sourceLink(title + " (" + year + ")", url), " ", note);
      list.append(item);
    }
    panel.append(details);
  }
  const checked = profile.kind === "curated" && profile.sourceCheck?.status === "verified";
  const review = profile.kind !== "curated" ? "Lokale Angabe, keine fachliche Freigabe"
    : profile.reviewStatus === "reviewed" ? "Fachlich geprüft" : "Fachliche Freigabe offen";
  panel.append(element("p", (checked ? "Fundstelle abgeglichen. " : "") + review + ".", "muted"));
}
