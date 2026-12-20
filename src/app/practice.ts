import type {
  ClinicalCondition,
  ClinicalModifier,
  ConditionGuidance,
  ClinicalContext,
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

export function applicableTests(
  tests: DiagnosticTest[],
  conditionId: string,
  question?: PracticeQuestion,
  settingId = "",
): DiagnosticTest[] {
  return tests.filter((t) => {
    if (
      t.conditionId !== conditionId ||
      (question && !question.testIds.includes(t.id))
    )
      return false;
    if (t.id === "d-dimer-pe") return settingId !== "pe-ptp-high";
    if (t.id === "d-dimer-dvt")
      return ![
        "dvt-ptp-high",
        "dvt-ptp-intermediate",
        "klinik-notaufnahme",
      ].includes(settingId);
    if (t.id === "lung-ultrasound-b-lines-hf")
      return settingId === "klinik-notaufnahme";
    if (t.id === "ntprobnp" || t.id === "echocardiography-hf")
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
