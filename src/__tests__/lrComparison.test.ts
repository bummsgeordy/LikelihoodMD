import { describe, expect, it } from "vitest";
import { comparisonGroups, sortedFindings } from "../app/lrComparison";
import { resolveAssumption } from "../app/pretest";
import { tryResolveLikelihoodRatios } from "../lib/calculations";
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
    for (const id of ["herzinsuffizienz", "primarer-hyperaldosteronismus"]) {
      const groups = comparisonGroups(tests.filter(t => t.conditionId === id), profiles, "negative");
      expect(groups.size).toBe(2);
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
