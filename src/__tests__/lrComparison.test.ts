import { describe, expect, it } from "vitest";
import { comparisonGroups, sortedFindings } from "../app/lrComparison";
import { resolveAssumption } from "../app/pretest";
import { tryResolveLikelihoodRatios } from "../lib/calculations";
import { applicableTests } from "../app/practice";
import { cohortCounts } from "../lib/cohortExplanation";
import raw from "../data/tests.json";
import findings from "../data/physical-findings.json";
import conditions from "../data/conditions.json";
import settings from "../data/clinical-settings.json";
import gaps from "../data/pretest-evidence-gaps.json";
import pretest from "../data/pretest-assumptions.json";
import type { DiagnosticTest, PhysicalFinding, PretestAssumption } from "../types";

const tests = raw as DiagnosticTest[];
const profiles = tests.flatMap(t => t.evidenceProfiles);

describe("LR-Vergleich", () => {
  it("ordnet die gepoolten TRAK-Werte den Generationen zu (Tozzoli, Tabellen 3 und 4)", () => {
    for (const [id, sensitivity, specificity, lr] of [
      ["trab-second-generation-meta", 0.971, 0.983, 57.117647],
      ["trab-third-generation-meta", 0.974, 0.992, 121.75],
    ] as const) {
      const profile = profiles.find(p => p.id === id)!;
      expect(profile).toMatchObject({sensitivity, specificity, lrDerivation: "derived"});
      expect(profile.sources[0].url).toContain("10.1016/j.autrev.2012.07.003");
      expect(tryResolveLikelihoodRatios(profile)!.lrPositive).toBeCloseTo(lr, 5);
    }
  });

  it("verwendet die anatomische MRT-Referenz pro Person, nicht die FFR-Analyse", () => {
    const cmr = profiles.filter(p => p.testId === "stress-cmr-cad");
    const main = cmr.find(p => p.isDefault)!;
    expect(main).toMatchObject({sensitivity: 0.84, specificity: 0.79, lrPositiveInterval: {low: 3, high: 5.3}});
    expect(main.sources[0].url).toContain("10.1001/jamacardio.2023.1290");
    expect(cmr.find(p => p.id === "stress-cmr-cad-meta-start")?.isDefault).toBe(false);
  });

  it("rekonstruiert die vier Tabellen von Jones et al. ohne Vermischung der Ausgangsrisiken", () => {
    for (const [test, n, cases, results] of [
      ["ntprobnp-af", 17403, 4168, [[4120, 11494, 48, 1741], [3884, 8540, 284, 4695]]],
      ["ntprobnp-no-af", 137944, 10417, [[9681, 58871, 736, 68656], [8029, 19248, 2388, 108279]]],
    ] as const) {
      const prior = resolveAssumption(pretest as PretestAssumption[], "herzinsuffizienz", "hausarztpraxis", test)!;
      expect(prior.probability).toBeCloseTo(cases / n, 12);
      expect(prior.sources[0].url).toContain("journal.pmed.1004550");
      const group = profiles.filter(p => p.testId === test);
      expect(group).toHaveLength(2);
      group.forEach((p, index) => {
        const c = cohortCounts(p, prior.probability!, n)!;
        expect([c.truePositive, c.falsePositive, c.falseNegative, c.trueNegative].map(Math.round)).toEqual(results[index]);
      });
    }
    const acute = applicableTests(tests, "herzinsuffizienz", undefined, "klinik-notaufnahme");
    expect(acute.map(t => t.id)).toEqual(["lung-ultrasound-b-lines-hf"]);
  });

  it("hält historische Einzelstudie und neuere CTPA-Synthese getrennt", () => {
    const ct = profiles.filter(p => p.testId === "ctpa-pe");
    expect(ct.find(p => p.isDefault)).toMatchObject({sensitivity: 0.94, specificity: 0.98});
    expect(ct.find(p => p.id === "ctpa-pe-pioped-ii")).toMatchObject({sensitivity: 0.83, isDefault: false});
  });
  it("vergleicht nur passende, berechenbare Profile und sortiert pro Fragestellung", () => {
    for (const c of conditions) {
      const matching = tests.filter(t => t.conditionId === c.id);
      for (const direction of ["positive", "negative"] as const) {
        const groups = comparisonGroups(matching, profiles, direction);
        const expected = matching.flatMap(t => t.evidenceProfiles)
          .filter(p => tryResolveLikelihoodRatios(p)).map(p => p.id);
        const ids = [...groups.values()].flat().map(r => r.profile.id);
        expect(ids.sort()).toEqual(expected.sort());
        for (const rows of groups.values()) {
          const values = rows.map(r => direction === "positive" ? -r.lrPositive : r.lrNegative);
          expect(values).toEqual([...values].sort((a,b) => a-b));
        }
      }
    }
  });

  it("trennt akute und nicht akute Dyspnoe sowie Screening und Bestätigung", () => {
    for (const id of ["herzinsuffizienz", "primarer-hyperaldosteronismus", "lungenembolie"]) {
      const groups = comparisonGroups(tests.filter(t => t.conditionId === id), profiles, "negative");
      expect(groups.size).toBe(id === "herzinsuffizienz" ? 4 : 2);
      for (const rows of groups.values())
        expect(new Set(rows.map(r => r.test.id)).size).toBe(1);
    }
  });

  it("belässt nicht berichtete Befundrichtungen am Ende, ohne die Daten zu verändern", () => {
    const data = findings as PhysicalFinding[];
    const missing = data.find(f => f.lrNegative.notReported)!;
    const present = data.find(f => !f.lrNegative.notReported && f.lrNegative.value! > 0)!;
    const original = [missing, present];
    expect(sortedFindings(original, "negative")).toEqual([present, missing]);
    expect(original[0]).toBe(missing);
  });

  it("unterscheidet in allen Standardsettings die Grundannahme von einer Evidenzlücke", () => {
    for (const c of conditions) for (const setting of settings) {
      const match = resolveAssumption(pretest as PretestAssumption[], c.id, setting.id)!;
      if (setting.manualOnly) {
        expect(match).toBeNull();
        continue;
      }
      const gap = gaps.some(g => g.conditionId === c.id && g.settingIds.includes(setting.id));
      expect(match.settingId, c.label + " / " + setting.label).toBe(gap ? "general" : setting.id);
      expect(match.sources[0].url).toMatch(/^https:\/\//);
    }
    const p = (id: string, setting: string, test?: string) =>
      resolveAssumption(pretest as PretestAssumption[], id, setting, test)?.probability;
    expect(p("lungenembolie", "hausarztpraxis")).toBe(0.12);
    expect(p("lungenembolie", "klinik-notaufnahme")).toBe(0.23);
    expect(p("lungenembolie", "pe-ptp-intermediate")).toBe(0.2);
    expect(p("akromegalie", "ambulant-diabetologie")).toBe(0.00132);
    expect(p("cushing-syndrom-hyperkortisolismus", "ambulant-diabetologie", "dst-1mg")).toBe(0.021);
    expect(p("cushing-syndrom-hyperkortisolismus", "ambulant-diabetologie", "dst-macs-context")).toBe(0.3);
  });
});
