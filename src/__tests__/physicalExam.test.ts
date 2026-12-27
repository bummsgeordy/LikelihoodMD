import { describe, expect, it } from "vitest";
import conditions from "../data/physical-conditions.json";
import systems from "../data/physical-systems.json";
import data from "../data/physical-findings.json";
import type { PhysicalFinding } from "../types";
import {
  createFindingSearch,
  findingResult,
  groupFindings,
  physicalSourceCitation,
  thirdHeartSoundId,
} from "../app/physicalExam";
import { physicalContext } from "../app/physicalContext";

const findings = data as PhysicalFinding[];

it("keeps the appendix folio and independent comparison study separate from the LR", () => {
  const s3 = findings.find(f => f.id === thirdHeartSoundId)!;
  expect(physicalSourceCitation(s3)).toContain("Tab. 71.1, S. 786.e25");
  expect(physicalContext(s3).comparison?.url).toBe("https://doi.org/10.1111/acem.12878");
  expect(findingResult(s3, 0.1).lrPositive).toBe(7.8);
  for (const f of findings) {
    expect(physicalSourceCitation(f)).toMatch(/786\.e\d+ /);
    if (/bei Kindern/.test(f.findingLabel)) expect(physicalContext(f).hint).toContain("Pädiatrische");
    if (f.id.endsWith("detecting-ureterolithiasis")) expect(physicalContext(f).hint).toContain("4 %");
    if (/Wells-Score|Genfer Score/.test(f.findingLabel)) expect(physicalContext(f).hint).toContain("Nicht doppelt");
  }
});
const search = createFindingSearch(findings, conditions, systems);

describe("Körperliche Untersuchung", () => {
  it("trennt Krankheitsnachweis, Prognose und einzelne Scoreklassen", () => {
    const prognosis = search("Prognose");
    expect(prognosis).toHaveLength(70);
    for (const f of prognosis) {
      expect(f.endpointType).toBe("prognosis");
      expect(physicalContext(f).hint).toContain("Prognose");
    }
    const crb = search("CRB-65");
    expect(crb).toHaveLength(5);
    expect(crb.every(f => f.lrNegative.notReported && f.endpointType === "prognosis")).toBe(true);
    expect(physicalContext(crb[0]).comparison?.url).toContain("NG250");
    expect(search("Pneumonie")[0].endpointType).toBeUndefined();
    const normal = search("Alle Vitalzeichen im Normbereich")[0];
    expect(physicalContext(normal).comparison?.url).toContain("10.3122/");
    expect(findingResult(normal, 0.1).postPositiveProbability).toBeLessThan(0.1);
    for (const condition of conditions) {
      const groups = groupFindings(findings, condition);
      for (const [, group] of groups)
        expect(new Set(group.map(f => f.endpointType)).size).toBe(1);
      if (groups.some(([, group]) => !group[0].endpointType))
        expect(groups[0][1][0].endpointType).toBeUndefined();
    }
  });

  it("findet alle Einträge über Körpersystem und Frage genau einmal", () => {
    const ids = systems.flatMap((system) =>
      conditions
        .filter((question) => question.systemId === system.id)
        .flatMap((question) =>
          groupFindings(findings, question).flatMap(([, group]) =>
            group.map((f) => f.id),
          ),
        ),
    );
    expect(ids.sort()).toEqual(findings.map((f) => f.id).sort());
    expect(search("  ")).toHaveLength(732);
    expect(search("unbekannterbefund")).toHaveLength(0);
  });

  it("findet Umlaute, klinische Kurzformen, Synonyme und Suchbegriffe in beliebiger Reihenfolge", () => {
    expect(search("Schilddruese")).toEqual(search("Schilddrüse"));
    expect(search("Schilddrüse").length).toBeGreaterThan(0);
    expect(search("S3 Herzschwaeche")[0].findingLabel).toContain("3. Herzton");
    expect(
      search("Atemnot").some((x) => x.findingLabel.includes("Dyspnoe")),
    ).toBe(true);
    expect(
      search("TVT").some((x) => x.conditionId === "beinvenenthrombose"),
    ).toBe(true);
    expect(search("Striae Cushing")).toEqual(search("Cushing Striae"));
    expect(search("Striae Cushing")).toHaveLength(1);
  });

  it("trennt Zielgrößen ohne die Befunde nach Testgüte zu sortieren", () => {
    const groups = groupFindings(
      findings,
      conditions.find((c) => c.id === "herzinsuffizienz")!,
    );
    expect(groups[0][0]).toBe("Herzinsuffizienz nach Konsensbeurteilung");
    expect(groups[0][1]).toHaveLength(4);
    expect(groups.some(([name]) => name === "Frühsterblichkeit")).toBe(true);
  });

  it("verwendet beide LR unabhängig, auch bei umgekehrter Richtung und fehlenden Werten", () => {
    const reverse = findings.find(
      (f) => f.lrPositive.value! < 1 && f.lrNegative.value! > 1,
    )!;
    const result = findingResult(reverse, 0.2);
    expect(result.postPositiveProbability).toBeLessThan(0.2);
    expect(result.postNegativeProbability).toBeGreaterThan(0.2);
    const single = findings.find((f) => f.lrNegative.notReported)!;
    expect(findingResult(single, 0.2).postNegativeProbability).toBeNaN();
    expect(findingResult(single, 0.2).postPositiveProbability).toBeGreaterThan(
      0,
    );
    expect(findingResult(single, NaN).postPositiveProbability).toBeNaN();
  });
});
