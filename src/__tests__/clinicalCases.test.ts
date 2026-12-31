import { describe, expect, it } from "vitest";
import { findCase, searchCases } from "../app/caseIndex";
import { decimalInput, describeResult, formatPercent, likelihoodRatiosFromCounts, likelihoodRatiosFromSensitivitySpecificity, parseProbabilityPercent, posttestProbability, validBinaryRatios } from "../lib/calculations";
import { lungCases } from "../data/lungCases";
import { ambulatoryCases } from "../data/ambulatoryCases";
import tests from "../data/tests.json";
import assumptions from "../data/pretest-assumptions.json";
import type { DiagnosticTest } from "../types";

describe("Themen sind keine Indexbefunde", () => {
  it.each(["Rasseln", "Rasselgeräusche", "Rasselgeraeusche", "feinblasig", "frühinspiratorisch",
    "spätinspiratorisch", "Knisterrasseln", "Sklerosiphonie", "Sklerophonie", "Velcro crackles",
    "Velcro-Crackles", "fruehinspiratorisch", "spät inspiratorisch", "RG", "spätes Knistern",
    "früh-inspiratorische Rasselgeräusche", "feinblasige RG", "feine basale Rasselgeräusche"])("%s", term => {
    expect(searchCases(term).map(([id]) => id)).toContain("knisterrasseln");
    expect(findCase(term)).toBeUndefined();
  });

  it("findet die vier unterschiedlichen Lungenfragen ohne Rechenprofil", () => {
    for (const [q, key] of Object.entries({ FEV1: "obstruktion", "Klopfschall": "pleuraerguss",
      ILD: "knisterrasseln", Pricktest: "allergietest", "FEV₁/FVC": "obstruktion",
      "Stimmresonanz": "pleuraerguss", "gedämpfter Klopfschall": "pleuraerguss" })) {
      expect(searchCases(q, "Pneumologie")[0][0]).toBe(key);
      expect(searchCases(q, "Diabetologie")).toHaveLength(0);
    }
    expect(searchCases("", "Pneumologie")).toHaveLength(4);
  });
  it("erkennt Kürzel unabhängig von ähnlich geschriebenen Wortteilen", () => {
    for (const [q, key] of Object.entries({ ANA: "ana", ARR: "arr", IgE: "allergietest",
      "positiver Pricktest": "allergietest", "Allergietest positiv ohne Symptome": "allergietest",
      "Asthma oder COPD": "obstruktion", "FEV 1": "obstruktion", "Honigwabenmuster": "knisterrasseln" }))
      expect(searchCases(q).map(([id]) => id), q).toEqual([key]);
    expect(searchCases("oder")).toHaveLength(0);
    expect(searchCases("")).toHaveLength(15);
  });
});

describe("Rechnen ohne künstliche Sicherheit", () => {
  it("prüft binäre Paare, ohne die Richtung eines Einzelzeichens zu erzwingen", () => {
    for (const [pos, neg] of [[4, 4], [.2, .5], [1, .2], [4, 0], [1, NaN], [Infinity, .1]])
      expect(validBinaryRatios(pos, neg)).toBe(false);
    for (const [pos, neg] of [[.25, 4], [4, .25], [1, 1]])
      expect(validBinaryRatios(pos, neg)).toBe(true);
  });
  it("prüft die synthetischen Zellen und den Basisrateneffekt", () => {
    const pair = likelihoodRatiosFromCounts({ tp: 80, fn: 20, fp: 20, tn: 80 });
    expect(pair).toEqual({ lrPositive: 4, lrNegative: 0.25 });
    expect(posttestProbability(0.2, 4)).toBeCloseTo(0.5, 14);
    expect(posttestProbability(0.2, 0.25)).toBeCloseTo(1 / 17, 14);
    expect(posttestProbability(0.01, 4)).toBeCloseTo(4 / 103, 14);
    expect(posttestProbability(0.2, 1)).toBe(0.2);
  });
  it("nennt auch sehr kleine Veränderungen nicht unverändert", () => {
    const p = 1e-17;
    const label = describeResult({ pretestProbability: p, lrPositive: 4, lrNegative: 0.25,
      postPositiveProbability: posttestProbability(p, 4), postNegativeProbability: posttestProbability(p, .25),
      ppv: null, npv: null });
    expect(label).toContain("Zunahme um unter 0,001");
    expect(label).toContain("Abnahme um unter 0,001");
  });
  it("verliert beim Bearbeiten eines gültigen Prozentwerts keine Eingabestellen", () => {
    for (const n of [0, 0.006, 1e-14, 1e-100, 1.275, 99.9999999999999, 100]) {
      expect(parseProbabilityPercent(decimalInput(n))).toBe(n);
    }
    expect(decimalInput(NaN)).toBe("");
  });
  it("trennt fehlende, ungültige und extreme Werte von Gewissheit", () => {
    for (const bad of [0, -1, 0.1, NaN, Infinity, Number.MAX_SAFE_INTEGER])
      for (const key of ["tp", "fn", "fp", "tn"])
        expect(likelihoodRatiosFromCounts({ tp: 2, fn: 3, fp: 1, tn: 5, [key]: bad })).toBeNull();
    for (const bad of [-1, 1.1, NaN, Infinity]) {
      expect(likelihoodRatiosFromSensitivitySpecificity(bad, .9).lrPositive).toBeNaN();
      expect(formatPercent(posttestProbability(bad, 4))).toBe("–");
    }
    for (const input of ["", " ", "10%", "5,,2", "5.2.3", "-1", "101", "NaN", "1e2", "99.99999999999999999999"])
      expect(parseProbabilityPercent(input)).toBeNull();
    for (const input of ["0,006", "0.006"]) expect(parseProbabilityPercent(input)).toBe(.006);
    expect(formatPercent(posttestProbability(.2, Number.MAX_VALUE))).toBe(">99,999 %");
    expect(formatPercent(posttestProbability(.2, Number.MIN_VALUE))).toBe("<0,001 %");
    expect([0, 1].map(p => posttestProbability(p, 4))).toEqual([0, 1]);
  });
  it("reproduziert Walsh, Tab. 2 gegen Tab. 3, ohne gerundete Werte weiterzurechnen", () => {
    const tests = lungCases.pleuraerguss.variants.flatMap(v => v.study?.source.title.startsWith("Walsh") ? [v.study] : []);
    expect(tests).toHaveLength(2);
    for (const [i, study] of tests.entries()) {
      const pair = likelihoodRatiosFromCounts(study.counts)!;
      expect(pair.lrPositive).toBeCloseTo([1.13, 4.08][i], 2);
      expect(pair.lrNegative).toBeCloseTo([0.36, 0.38][i], 2);
      expect(study.counts.tp + study.counts.fn).toEqual(50);
      expect(study.counts.fp + study.counts.tn).toEqual(18);
    }
  });
  it("prüft Kalantri, Tab. 3, getrennt von Thoraxseiten und Buchwerten", () => {
    const study = lungCases.pleuraerguss.variants.find(v => v.label === "Atemgeräusch")!.study!;
    expect(study.source.url).toContain("10.1016/j.rmed.2006.07.014");
    const pair = likelihoodRatiosFromCounts(study.counts)!;
    expect(pair.lrPositive).toBeCloseTo(5.24, 2);
    expect(pair.lrNegative).toBeCloseTo(0.15, 2);
    expect(study.counts.tp + study.counts.fn).toEqual(57);
    expect(study.counts.fp + study.counts.tn).toEqual(221);
  });
  it("berechnet die NT-proBNP-Schwellen aus Taylor Tab. 3 und gleicht die Teilgruppen aus Jones Tab. 2 ab", () => {
    const profiles = (tests as DiagnosticTest[]).flatMap(t => t.evidenceProfiles);
    const prior = assumptions.find(a => a.id === "heart-failure-primary-care-direct")!.probability!;
    expect(prior).toBe(14585 / 155347);
    for (const [cutoff, tp, fn, fp, tn] of [[125, 13801, 784, 70365, 70397], [400, 11913, 2672, 27788, 112974]]) {
      const profile = profiles.find(p => p.id === "ntprobnp-" + cutoff)!;
      const calc = likelihoodRatiosFromCounts({tp, fn, fp, tn})!;
      expect(profile.sensitivity).toBe(tp / (tp + fn));
      expect(profile.specificity).toBe(tn / (tn + fp));
      expect(profile.lrPositive).toBeCloseTo(calc.lrPositive, 12);
      expect(profile.lrNegative).toBeCloseTo(calc.lrNegative, 12);
      expect(posttestProbability(prior, calc.lrPositive)).toBeCloseTo(tp / (tp + fp), 12);
      expect(posttestProbability(prior, calc.lrNegative)).toBeCloseTo(fn / (tn + fn), 12);
      const af = profiles.find(p => p.id === "ntprobnp-af-" + cutoff)!;
      const noAf = profiles.find(p => p.id === "ntprobnp-no-af-" + cutoff)!;
      expect(af.sensitivity! * 4168 + noAf.sensitivity! * 10417).toBeCloseTo(tp, 8);
      expect(af.specificity! * 13235 + noAf.specificity! * 127527).toBeCloseTo(tn, 8);
    }
  });
  it("verwendet bei Calprotectin >50 µg/g die erste Zeile der Originaltabelle und beim Ausgangsfall LR−", () => {
    const [regular, ...variants] = ambulatoryCases.calprotectin.variants;
    const { counts, initialResult, positive } = regular.study!;
    expect(counts).toEqual({tp: 195, fn: 15, fp: 2219, tn: 3541});
    expect(positive).toBe(">50 µg/g");
    expect(initialResult).toBe("negative");
    const pair = likelihoodRatiosFromCounts(counts)!;
    expect(pair.lrPositive).toBeCloseTo(2.41035, 5);
    expect(pair.lrNegative).toBeCloseTo(.11619, 5);
    expect(variants.every(v => !v.study)).toBe(true);
  });
  it("nutzt bei Beschwerden die berichtete kombinierte Urinregel ohne rekonstruierte Zellzahlen", () => {
    const [symptoms, ...others] = ambulatoryCases.urintest.variants;
    expect(symptoms.study!.reported).toEqual({lrPositive: 2.2, lrNegative: .4});
    expect(symptoms.study).not.toHaveProperty("counts");
    expect(others.every(v => !v.study)).toBe(true);
  });
  it("hält die Leitlinien-Schwellen vom DRC-Studienprofil und der strittigen KI-Grenze getrennt", () => {
    const profiles = tests.find(t => t.id === "arr")!.evidenceProfiles;
    const guideline = profiles.find(p => p.id === "arr-screening-guideline")!;
    const pooled = profiles.find(p => p.id === "arr-direct-renin-li-2016")!;
    expect(guideline.calculationMode).toBe("workflow-only");
    expect(guideline.cutoff).toContain("8,2 mU/l");
    expect(pooled).not.toHaveProperty("specificityInterval");
    expect(pooled.limitations).toMatch(/95–97.*95–98/);
    for (const p of [guideline, pooled]) {
      expect(p).toHaveProperty("medicationInterferences",
        expect.arrayContaining([expect.stringMatching(/Aliskiren.*DRC falsch niedrig.*PRA falsch hoch/)]));
    }
  });
});
