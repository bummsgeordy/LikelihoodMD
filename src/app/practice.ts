import type {
  ClinicalCondition,
  ClinicalModifier,
  ConditionGuidance,
  ClinicalContext,
  DiagnosticChain,
  DiagnosticTest,
  PracticeQuestion,
} from "../types";

export const contextLabels: Record<ClinicalContext, string> = {
  screening: "Screening",
  suspicion: "Gezielter Verdacht",
  incidental: "Zufallsbefund",
  "follow-up": "Verlauf",
};

export function applicableQuestion(
  questions: PracticeQuestion[],
  conditionId: string,
  context: ClinicalContext,
  selectedId?: string,
): PracticeQuestion | undefined {
  const matching = questions.filter(
    (q) => q.conditionId === conditionId && q.contexts.includes(context),
  );
  return matching.find((q) => q.id === selectedId) ?? matching[0];
}

const ultrasoundFirst = new Set(["dvt-ptp-high", "dvt-ptp-intermediate", "klinik-notaufnahme"]);

export function applicableTests(
  tests: DiagnosticTest[],
  conditionId: string,
  question?: PracticeQuestion,
  settingId = "",
): DiagnosticTest[] {
  return tests.filter((t) => {
    if (
      t.conditionId !== conditionId ||
      (question && !t.custom && !question.testIds.includes(t.id))
    )
      return false;
    if (t.id === "d-dimer-pe") return settingId !== "pe-ptp-high";
    if (t.id === "d-dimer-dvt") return !ultrasoundFirst.has(settingId);
    if (t.id === "lung-ultrasound-b-lines-hf")
      return settingId === "klinik-notaufnahme";
    if (["ntprobnp", "ntprobnp-af", "ntprobnp-no-af", "echocardiography-hf"].includes(t.id))
      return settingId !== "klinik-notaufnahme";
    if (/^thyroid-(eu|acr)-tirads-[12]$/.test(settingId))
      return t.id === "thyroid-ultrasound-tirads";
    if (
      t.id === "thyroid-mibi-indeterminate-nodule" &&
      settingId.startsWith("thyroid-")
    )
      return /^thyroid-eu-tirads-[45]$/.test(settingId);
    return true;
  });
}

// ASH model populations (PE: high, DVT: intermediate/high), not individual decision cutoffs.
export function dDimerWarning(testId: string, prior: number): string {
  if (testId === "d-dimer-pe" && prior >= 0.5)
    return "Nur Rechenbeispiel: Bei hohem Verdacht auf Lungenembolie schließen negative D-Dimere eine Embolie nicht sicher aus. In dieser Situation beginnt die Abklärung mit Bildgebung.";
  if (testId === "d-dimer-dvt" && prior >= 0.25)
    return "Nur Rechenbeispiel: Bei dieser Ausgangswahrscheinlichkeit sieht das ASH-Modell primär einen Ultraschall vor. Ein negativer D-Dimer-Test allein genügt hier nicht.";
  return "";
}

export function chainContextNote(
  chain: DiagnosticChain | undefined,
  test: DiagnosticTest,
  settingId: string,
  prior: number,
): string {
  if (!chain) return "";
  if (chain.conditionId !== test.conditionId) return "Unabhängiges Beispiel zu einer anderen Erkrankung.";
  if (test.id === "dst-macs-context")
    return "Beispiel für manifestes Cushing-Syndrom, nicht für die MACS-Abklärung.";
  if (test.id === "lung-ultrasound-b-lines-hf")
    return "Beispiel für die nicht akute Abklärung, nicht für akute Dyspnoe.";
  const first = chain.stages[0]?.testId;
  if (first === "d-dimer-pe" && settingId === "pe-ptp-high")
    return "Bei hohem klinischem Verdacht ist der gezeigte D-Dimer-Pfad nicht anwendbar. Die Abklärung beginnt mit Bildgebung.";
  if (first === "d-dimer-dvt" && ultrasoundFirst.has(settingId))
    return "Für diese Auswahl ist der D-Dimer-Pfad nicht vorgesehen. Die Abklärung beginnt mit Ultraschall.";
  return dDimerWarning(first, prior);
}

// Keep findings for different target diagnoses out of the same risk estimate.
export function modifierApplies(id: string, testId: string): boolean {
  if (
    id === "adrenal-insufficiency-hyperpigmentation" ||
    id === "ai-hyponatremia-hyperkalemia"
  )
    return testId === "primary-ai-context";
  if (
    id.startsWith("ai-pituitary-") ||
    id === "ai-multiple-pituitary-axis-deficits"
  )
    return testId === "acth-stimulation-250" || testId === "acth-stimulation-1";
  if (testId === "dst-macs-context" && id.startsWith("cushing-")) return false;
  return true;
}

export function searchTerms(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ß/g, "ss")
    .replace(/[-/.,]/g, " ")
    .replace(/\batemnot\b/g, "dyspnoe")
    .replace(/\bbluthochdruck\b/g, "hypertonie")
    .trim();
}

export function practiceIndex(
  conditions: ClinicalCondition[],
  guidance: ConditionGuidance[],
  tests: DiagnosticTest[],
  modifiers: ClinicalModifier[],
) {
  return conditions
    .map((c) => {
      const indications =
        guidance.find((g) => g.conditionId === c.id)?.whenToTest ?? [];
      const terms = searchTerms(
        [
          c.label,
          ...(c.synonyms ?? []),
          ...indications,
          ...tests.filter((t) => t.conditionId === c.id).map((t) => t.name),
          ...modifiers
            .filter((m) => m.conditionId === c.id)
            .map((m) => m.label),
        ].join(" "),
      );
      return { id: c.id, label: c.label, names: [c.label, ...(c.synonyms ?? [])].join(" "), terms };
    })
    .sort((a, b) => a.label.localeCompare(b.label, "de"));
}
