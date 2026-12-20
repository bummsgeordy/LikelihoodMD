import { describe, expect, it } from "vitest";
import conditions from "../data/conditions.json";
import rawTests from "../data/tests.json";
import rawQuestions from "../data/practice-questions.json";
import type { DiagnosticTest, PracticeQuestion } from "../types";
import { practiceIndex } from "../app/practice";
import { groupConditions, searchCatalogue, testContext } from "../app/testFinder";

const tests = rawTests as DiagnosticTest[];
const questions = rawQuestions as PracticeQuestion[];
const index = practiceIndex(conditions, [], tests, []);
const profiles = tests.flatMap(t => t.evidenceProfiles);
const search = (term: string) => searchCatalogue(term, index, questions, tests, profiles);
const testById = (id: string) => tests.find(t => t.id === id)!;

describe("Testauswahl", () => {
  it("verteilt alle Erkrankungen genau einmal und behält eigene Themen", () => {
    const groups = groupConditions([...conditions].reverse());
    expect(groups).toHaveLength(6);
    expect(groups.flatMap(g => g.members).map(c => c.id).sort())
      .toEqual(conditions.map(c => c.id).sort());
    expect(groups[0].members[0].id).toBe("cushing-syndrom-hyperkortisolismus");
    const local = { id: "local", label: "Eigene Frage" };
    expect(groupConditions([...conditions, local]).at(-1)?.members).toEqual([local]);
  });

  it("erkennt Kürzel, Umlaute, Synonyme und einzelne Profile", () => {
    expect(search("TSH")[0].test).toBeDefined();
    expect(search("zoeliakie").some(h => h.test?.id === "ttg-iga-celiac")).toBe(true);
    expect(search("d dimer").filter(h => h.test)).toHaveLength(2);
    expect(search("Conn ARR")[0].test?.id).toBe("arr");
    expect(search("Elecsys")[0].profile?.id).toBe("lnsc-elecsys-2024");
  });

  it("ordnet alle direkten Treffer einer passenden Fragestellung zu", () => {
    for (const q of questions)
      for (const id of q.testIds)
        expect(testContext(testById(id), questions, "hausarztpraxis").question?.id).toBe(q.id);
    expect(testContext(testById("dst-1mg"), questions, "hausarztpraxis").question).toBeUndefined();
  });

  it("setzt die Settinggrenzen nicht durch eine globale Suche außer Kraft", () => {
    for (const [test, setting] of [
      ["d-dimer-pe", "pe-ptp-high"],
      ["ntprobnp", "klinik-notaufnahme"],
      ["thyroid-fna-bethesda", "thyroid-eu-tirads-1"],
    ]) expect(testContext(testById(test), questions, setting).allowed).toBe(false);
  });
});
