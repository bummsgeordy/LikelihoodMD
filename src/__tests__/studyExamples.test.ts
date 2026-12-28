import { describe, expect, it } from "vitest";
import { symptoms, symptomBands } from "../data/thyroidSymptoms";
import tests from "../data/tests.json";
import { posttestProbability, tryResolveLikelihoodRatios } from "../lib/calculations";
import { entropyBits, expectedInformation, fourAlternatives } from "../lib/information";
import { bits, decisionReading, explainAverage, gainReading, practiceQuestion } from "../lib/informationReading";
import type { DiagnosticTest } from "../types";

describe("Carlé et al., Tabelle 2 und Abbildung 3", () => {
  it("trennt die 13 Scoremerkmale von den übrigen Merkmalen", () => {
    expect(symptoms).toHaveLength(34);
    expect(new Set(symptoms.map(s => s.label)).size).toBe(34);
    expect(symptoms.filter(s => s.core).map(s => s.label)).toEqual([
      "Schmerzen vorn am Hals", "Schluckbeschwerden", "Globusgefühl", "Pfeifende Atmung",
      "Atemnot", "Herzklopfen", "Verstopfung", "Haarausfall", "Trockene, empfindliche Haut",
      "Innere Unruhe", "Stimmungsschwankungen", "Müdigkeit", "Schwindel",
    ]);
    for (const [value, low, high] of [
      ...symptoms.flatMap(s => [s.yes, s.no, s.dor]), ...symptomBands.map(b => b.ratio),
    ]) {
      expect(low).toBeGreaterThan(0);
      expect(low).toBeLessThanOrEqual(value);
      expect(high).toBeGreaterThanOrEqual(value);
    }
  });

  it("nutzt die berichteten LR statt gerundeter Prozentwerte oder der Odds Ratio", () => {
    const fatigue = symptoms.find(s => s.label === "Müdigkeit")!;
    expect(fatigue.yes).toEqual([1.96, 1.72, 2.18]);
    expect(fatigue.no).toEqual([0.33, 0.23, 0.46]);
    expect(symptomBands.map(b => b.ratio[0])).toEqual([0.21, 0.47, 1.16, 1.90, 3.52, 6.29]);
    expect(posttestProbability(0.05, symptomBands[5].ratio[0])).toBeCloseTo(0.248715, 6);
  });
});

describe("Informationsgewinn", () => {
  it("unterscheidet mittleren Gewinn, einzelne Befunde und Entscheidungswechsel", () => {
    const dst = (tests as DiagnosticTest[]).find(t => t.id === "dst-1mg")!.evidenceProfiles[0];
    const low = expectedInformation(dst, 0.1)!;
    expect(gainReading(low)).toContain("57,9 %");
    expect(explainAverage(low)).toContain("negativen Befunde (81,7 %");
    expect(decisionReading(low, 0.1, "20")).toContain("18,3 %");
    expect(decisionReading(low, 0.1, "10")).toContain("81,7 %");
    expect(decisionReading(low, 0.1, "0,1")).toContain("Weder");
    expect(decisionReading(low, 0.1, "100")).toContain("kleiner als 100");
    const even = expectedInformation(dst, 0.5)!;
    expect(gainReading(even)).toContain("71,7 %");
    expect(explainAverage(even)).toContain("Beide Ausgänge");
    expect(explainAverage(expectedInformation(dst, 0.99)!)).toContain("negatives Ergebnis");
    expect(gainReading(expectedInformation(dst, 0)!)).not.toContain("%");
    expect(bits(0.00001, 3)).toBe("<0,001 Bit");
  });

  it("stimmt in allen geeigneten Profilen mit dem Nomogramm überein", () => {
    for (const profile of (tests as DiagnosticTest[]).flatMap(test => test.evidenceProfiles)) {
      const ratios = tryResolveLikelihoodRatios(profile);
      if (!ratios || !expectedInformation(profile, 0.5)) continue;
      expect(practiceQuestion(profile.testId)).not.toEqual(practiceQuestion("unbekannt"));
      for (const prior of [0, 0.00006, 0.1, 0.5, 0.95, 1]) {
        const info = expectedInformation(profile, prior)!;
        expect(info.positive.weight + info.negative.weight).toBeCloseTo(1, 12);
        expect(info.positive.posterior).toBeCloseTo(posttestProbability(prior, ratios.lrPositive), 10);
        expect(info.negative.posterior).toBeCloseTo(posttestProbability(prior, ratios.lrNegative), 10);
        expect(info.after).toBeLessThanOrEqual(info.before + 1e-12);
        expect(info.reduction).toBeLessThanOrEqual(info.before);
      }
    }
  });

  it("reproduziert die beiden Verteilungen nach Willis", () => {
    const example = fourAlternatives(0.7);
    expect(example.before).toBe(2);
    expect(example.after).toBeCloseTo(1.35678, 5);
    expect(example.reduction).toBeCloseTo(0.64322, 5);
    expect(fourAlternatives(0.25).reduction).toBe(0);
    expect(fourAlternatives(1).after).toBe(0);
    expect(() => entropyBits([0.5, 0.6])).toThrow(RangeError);
    expect(() => entropyBits([NaN])).toThrow(RangeError);
  });

  it("gewichtet beide Ausgänge und verwendet keine rückgerechnete Testgüte", () => {
    const dst = (tests as DiagnosticTest[]).find(t => t.id === "dst-1mg")!.evidenceProfiles[0];
    expect(expectedInformation(dst, 0.1)?.reduction).toBeCloseTo(0.271686, 6);
    expect(expectedInformation({ ...dst, sensitivity: 0.5, specificity: 0.5 }, 0.1)?.reduction).toBeCloseTo(0);
    expect(expectedInformation({ ...dst, sensitivity: 1, specificity: 0 }, 0.5)?.reduction).toBe(0);
    expect(expectedInformation({ ...dst, lrDerivation: "reported" }, 0.1)).toBeNull();
    expect(expectedInformation(dst, NaN)).toBeNull();
  });
});
