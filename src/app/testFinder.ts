import type { ClinicalCondition, DiagnosticTest, EvidenceProfile, PracticeQuestion } from "../types";
import { applicableTests, searchTerms, type practiceIndex } from "./practice";

export const areas = [
  { label: "Nebenniere", ids: ["cushing-syndrom-hyperkortisolismus", "primarer-hyperaldosteronismus", "phaochromozytom-paragangliom", "nebenniereninsuffizienz"] },
  { label: "Schilddrüse", ids: ["morbus-basedow", "medullares-schilddrusenkarzinom", "schilddrusenknoten-malignitatsrisiko", "schilddrusenfunktionsstorung"] },
  { label: "Hypophyse & Hormone", ids: ["akromegalie", "hyperprolaktinamie", "mannlicher-hypogonadismus", "hyperandrogenismus-zyklusstorung"] },
  { label: "Stoffwechsel", ids: ["zoliakie", "primarer-hyperparathyreoidismus", "osteoporose-frakturrisiko", "diabetes-diagnostik"] },
  { label: "Herz & Gefäße", ids: ["herzinsuffizienz", "tiefe-venenthrombose", "lungenembolie", "obstruktive-koronare-herzkrankheit", "akutes-koronarsyndrom-myokardschaden"] },
  { label: "Niere", ids: ["chronische-nierenkrankheit", "renale-arterienstenose", "glomerulonephritis"] },
];

export function groupConditions(conditions: ClinicalCondition[]) {
  const available = new Map(conditions.map(c => [c.id, c]));
  const groups = areas.map(({ label, ids }) => {
    const members: ClinicalCondition[] = [];
    for (const id of ids) {
      const condition = available.get(id);
      if (condition) members.push(condition);
      available.delete(id);
    }
    return { label, members };
  });
  if (available.size) groups.push({ label: "Weitere", members: [...available.values()] });
  return groups.filter(g => g.members.length);
}

function normalized(text: string) {
  return searchTerms(text).replace(/([aou])e/g, "$1").replace(/[^a-z0-9µ]+/g, " ").trim();
}

export interface Hit {
  label: string;
  conditionId: string;
  test?: DiagnosticTest;
  profile?: EvidenceProfile;
  question?: PracticeQuestion;
}

// Match a procedure directly before expanding the search to symptoms and indications.
export function searchCatalogue(
  term: string,
  conditions: ReturnType<typeof practiceIndex>,
  questions: PracticeQuestion[],
  tests: DiagnosticTest[],
  profiles: EvidenceProfile[],
): Hit[] {
  const words = normalized(term).split(" ").filter(Boolean);
  const match = (text: string) => {
    const haystack = normalized(text);
    return words.every(w => w.length <= 2 || /^(ana|arr|ige)$/.test(w)
      ? haystack.split(" ").includes(w)
      : haystack.includes(w) || haystack.replaceAll(" ", "").includes(w));
  };
  const names = new Map(conditions.map(c => [c.id, c.names]));
  const hits: Hit[] = [];
  for (const test of tests) {
    const { conditionId } = test;
    const label = test.name;
    const fields = [label, test.id, names.get(conditionId)].join(" ");
    if (match(fields)) hits.push({ label, conditionId, test });
    else for (const profile of profiles.filter(p => p.testId === test.id)) {
      if (match(fields + " " + profile.label))
        hits.push({ label, conditionId, test, profile });
    }
  }
  hits.sort((a,b) => a.test!.condition.localeCompare(b.test!.condition, "de") ||
    a.label.localeCompare(b.label, "de"));
  if (!words.length) return hits;
  for (const q of questions)
    if (match(q.label + " " + q.indication))
      hits.push({ label: q.label, conditionId: q.conditionId, question: q });
  for (const c of conditions)
    if (match(c.terms)) hits.push({ label: c.label, conditionId: c.id });
  return hits;
}

// A direct test hit may need a specific clinical question, e.g. central vs. primary AI.
// Never bypass a setting restriction just because the test was found by name.
export function testContext(
  test: DiagnosticTest, questions: PracticeQuestion[], setting: string,
  current?: PracticeQuestion,
) {
  const candidates = questions.filter(q =>
    q.conditionId === test.conditionId && q.testIds.includes(test.id));
  const question = candidates.find(q => q.id === current?.id) ?? candidates[0];
  const allowed = applicableTests([test], test.conditionId, question, setting).length > 0;
  return { question, allowed };
}
