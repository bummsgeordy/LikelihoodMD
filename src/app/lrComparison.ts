import { tryResolveLikelihoodRatios } from "../lib/calculations";
import type { DiagnosticTest, EvidenceProfile, PhysicalFinding } from "../types";

export type Order = "context" | "positive" | "negative";

// Missing directions sort last, including when neither row reports that LR.
export function byEvidence(a: number | undefined, b: number | undefined, order: Order) {
  if (order === "context") return 0;
  const score = (lr?: number) =>
    lr != null && Number.isFinite(lr) && lr > 0
      ? order === "positive" ? -lr : lr
      : Infinity;
  const x = score(a), y = score(b);
  return x === y ? 0 : x - y;
}

export function sortedFindings(group: PhysicalFinding[], order: Order) {
  const value = (f: PhysicalFinding) => {
    const lr = order === "positive" ? f.lrPositive : f.lrNegative;
    return lr.notReported ? undefined : lr.value ?? undefined;
  };
  return [...group].sort((a, b) => byEvidence(value(a), value(b), order));
}

// Keep distinct diagnostic questions in separate groups even at the same prior.
const contexts: Record<string, string> = {
  "saline-infusion-test": "Bestätigungsdiagnostik nach PA-Vorbefund",
  "arr": "Screening bei Hypertonie",
  "thyroid-doppler-graves": "Nur Basedow vs. destruktive Thyreoiditis",
  "trab-graves": "Basedow vs. gemischte Kontrollgruppen",
  "compression-ultrasound-dvt": "Proximale Beinvenenthrombose",
  "d-dimer-dvt": "Verdacht auf Beinvenenthrombose",
  "lung-ultrasound-b-lines-hf": "Akute Dyspnoe in der Notaufnahme",
  "d-dimer-pe": "Ausschluss bei geeignetem klinischem Verdacht",
  "ctpa-pe": "Bildgebung bei Verdacht auf Lungenembolie",
  "ntprobnp": "Nicht akuter Verdacht · Gesamtgruppe",
  "ntprobnp-af": "Nicht akut · mit bekanntem Vorhofflimmern",
  "ntprobnp-no-af": "Nicht akut · ohne bekanntes Vorhofflimmern",
  "thyroid-mibi-indeterminate-nodule": "Erst nach unklarer Zytologie",
  "stress-cmr-cad": "Anatomische Stenose · getrennte MRT-Studien",
  "exercise-ecg-cad": "Stenose ≥ 50 % · COME-CCT",
  "coronary-ct-angiography-cad": "Stenose ≥ 50 % · COME-CCT",
};

export function comparisonGroups(
  tests: DiagnosticTest[],
  profiles: EvidenceProfile[],
  order: Order,
) {
  const groups = new Map<string, {
    test: DiagnosticTest;
    profile: EvidenceProfile;
    lrPositive: number;
    lrNegative: number;
  }[]>();
  const byId = new Map(tests.map(t => [t.id, t]));
  for (const profile of profiles) {
    const test = byId.get(profile.testId);
    if (!test) continue;
    const lr = tryResolveLikelihoodRatios(profile);
    if (!lr) continue;
    const group = profile.kind !== "curated" || test.custom
      ? "Eigene Profile und Szenarien"
      : contexts[test.id] ?? "";
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group)!.push({ test, profile, ...lr });
  }
  const field = order === "positive" ? "lrPositive" : "lrNegative";
  for (const rows of groups.values())
    rows.sort((a, b) => byEvidence(a[field], b[field], order));
  // A larger LR in another population is not grounds to promote that group.
  return groups;
}

// With no sourced prior, a change of endpoint or selected population still matters.
// In particular, "DVT" is not interchangeable with "proximal DVT".
export function priorScope(testId: string, assumptionId?: string) {
  return [assumptionId ?? "", contexts[testId] ?? ""].join("|");
}
