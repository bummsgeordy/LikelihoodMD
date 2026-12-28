// Carlé et al. (2014), DOI 10.1530/EJE-14-0481, Table 2 and Figure 3.
// Reported estimates, not ratios reconstructed from rounded group percentages.
type Estimate = readonly [estimate: number, lower95: number, upper95: number];

interface Symptom {
  label: string;
  core: boolean;
  cases: number;
  controls: number;
  yes: Estimate;
  no: Estimate;
  dor: Estimate;
}

export const symptoms: readonly Symptom[] = [
  { label: "Schmerzen vorn am Hals", core: true, cases: 16, controls: 4, yes: [3.5, 1.95, 6.22], no: [0.88, 0.82, 0.94], dor: [3.96, 2.07, 7.57] },
  { label: "Schluckbeschwerden", core: true, cases: 29, controls: 11, yes: [2.59, 1.78, 3.7], no: [0.8, 0.71, 0.88], dor: [3.24, 2.02, 5.2] },
  { label: "Globusgefühl", core: true, cases: 36, controls: 17, yes: [2.09, 1.54, 2.8], no: [0.78, 0.68, 0.88], dor: [2.7, 1.75, 4.15] },
  { label: "Pfeifende Atmung", core: true, cases: 27, controls: 12, yes: [2.2, 1.51, 3.15], no: [0.83, 0.74, 0.92], dor: [2.65, 1.65, 4.26] },
  { label: "Atemnot", core: true, cases: 51, controls: 29, yes: [1.74, 1.4, 2.13], no: [0.69, 0.57, 0.82], dor: [2.53, 1.7, 3.76] },
  { label: "Husten tagsüber", core: false, cases: 24, controls: 16, yes: [1.46, 0.997, 2.1], no: [0.91, 0.81, 1.001], dor: [1.61, 0.996, 2.58] },
  { label: "Morgendlicher Husten", core: false, cases: 14, controls: 11, yes: [1.22, 0.72, 2], no: [0.97, 0.89, 1.04], dor: [1.25, 0.69, 2.24] },
  { label: "Herzklopfen", core: true, cases: 35, controls: 20, yes: [1.7, 1.25, 2.26], no: [0.82, 0.71, 0.93], dor: [2.07, 1.35, 3.17] },
  { label: "Verstopfung", core: true, cases: 39, controls: 17, yes: [2.29, 1.7, 3.04], no: [0.74, 0.64, 0.84], dor: [3.1, 2.02, 4.75] },
  { label: "Verminderter Appetit", core: false, cases: 20, controls: 10, yes: [2.06, 1.3, 3.2], no: [0.89, 0.81, 0.96], dor: [2.32, 1.35, 3.97] },
  { label: "Haarausfall", core: true, cases: 30, controls: 9, yes: [3.5, 2.36, 5.14], no: [0.76, 0.68, 0.85], dor: [4.58, 2.8, 7.51] },
  { label: "Trockene, empfindliche Haut", core: true, cases: 63, controls: 29, yes: [2.16, 1.78, 2.56], no: [0.53, 0.42, 0.65], dor: [4.09, 2.73, 6.16] },
  { label: "Innere Unruhe", core: true, cases: 33, controls: 17, yes: [1.97, 1.42, 2.67], no: [0.81, 0.71, 0.91], dor: [2.44, 1.57, 3.78] },
  { label: "Stimmungsschwankungen", core: true, cases: 46, controls: 20, yes: [2.23, 1.72, 2.84], no: [0.68, 0.58, 0.79], dor: [3.27, 2.17, 4.92] },
  { label: "Schüchternheit oder Empfindsamkeit", core: false, cases: 34, controls: 22, yes: [1.55, 1.14, 2.05], no: [0.85, 0.74, 0.96], dor: [1.82, 1.19, 2.79] },
  { label: "Geräuschempfindlichkeit", core: false, cases: 26, controls: 17, yes: [1.54, 1.08, 2.16], no: [0.89, 0.79, 0.98], dor: [1.73, 1.1, 2.74] },
  { label: "Schwierigkeiten bei Arbeit unter Aufsicht", core: false, cases: 25, controls: 17, yes: [1.52, 1.05, 2.16], no: [0.9, 0.8, 0.99], dor: [1.69, 1.06, 2.7] },
  { label: "Tägliche Niedergeschlagenheit", core: false, cases: 6, controls: 3, yes: [2.16, 0.85, 5.29], no: [0.97, 0.92, 1.01], dor: [2.23, 0.85, 5.74] },
  { label: "Angstattacken", core: false, cases: 9, controls: 5, yes: [1.87, 0.94, 3.65], no: [0.95, 0.89, 1.004], dor: [1.97, 0.93, 4.08] },
  { label: "Schwierigkeiten, Freundschaften zu schließen", core: false, cases: 7, controls: 4, yes: [1.82, 0.82, 3.93], no: [0.97, 0.91, 1.01], dor: [1.89, 0.81, 4.3] },
  { label: "Bevorzugtes Alleinsein", core: false, cases: 20, controls: 13, yes: [1.47, 0.95, 2.21], no: [0.93, 0.84, 1.01], dor: [1.58, 0.94, 2.63] },
  { label: "Stressempfinden", core: false, cases: 15, controls: 10, yes: [1.46, 0.88, 2.37], no: [0.95, 0.87, 1.02], dor: [1.55, 0.87, 2.73] },
  { label: "Emotionale Reaktion auf Kleinigkeiten", core: false, cases: 17, controls: 12, yes: [1.45, 0.91, 2.26], no: [0.94, 0.86, 1.01], dor: [1.54, 0.9, 2.64] },
  { label: "Gefühl, missverstanden zu werden", core: false, cases: 7, controls: 4, yes: [1.5, 0.66, 3.29], no: [0.98, 0.92, 1.02], dor: [1.54, 0.65, 3.57] },
  { label: "Geringe nervliche Belastbarkeit", core: false, cases: 8, controls: 6, yes: [1.34, 0.65, 2.67], no: [0.98, 0.92, 1.03], dor: [1.37, 0.63, 2.91] },
  { label: "Ängstliche Gedanken", core: false, cases: 20, controls: 17, yes: [1.16, 0.77, 1.73], no: [0.97, 0.87, 1.05], dor: [1.2, 0.73, 1.99] },
  { label: "Wunsch, alles selbst zu entscheiden", core: false, cases: 47, controls: 44, yes: [1.08, 0.87, 1.32], no: [0.94, 0.77, 1.11], dor: [1.15, 0.78, 1.71] },
  { label: "Neigung zu Händezittern", core: false, cases: 10, controls: 11, yes: [0.93, 0.53, 1.54], no: [1.02, 0.88, 1.12], dor: [0.92, 0.47, 1.75] },
  { label: "Häufige Medikamenteneinnahme", core: false, cases: 21, controls: 23, yes: [0.9, 0.61, 1.3], no: [1.03, 0.92, 1.13], dor: [0.88, 0.54, 1.41] },
  { label: "Müdigkeit", core: true, cases: 81, controls: 41, yes: [1.96, 1.72, 2.18], no: [0.33, 0.23, 0.46], dor: [5.94, 3.7, 9.6] },
  { label: "Schwindel", core: true, cases: 24, controls: 11, yes: [2.23, 1.48, 3.32], no: [0.86, 0.77, 0.94], dor: [2.61, 1.58, 4.3] },
  { label: "Schlaflosigkeit", core: false, cases: 27, controls: 19, yes: [1.37, 0.97, 1.91], no: [0.91, 0.8, 1.01], dor: [1.51, 0.96, 2.37] },
  { label: "Kopfschmerzen", core: false, cases: 22, controls: 16, yes: [1.32, 0.88, 1.92], no: [0.94, 0.84, 1.03], dor: [1.41, 0.86, 2.29] },
  { label: "Generalisierte Schmerzen", core: false, cases: 47, controls: 39, yes: [1.21, 0.97, 1.48], no: [0.87, 0.72, 1.02], dor: [1.4, 0.95, 2.07] },
];

// These are mutually exclusive intervals, not a series of cumulative thresholds.
export const symptomBands: readonly { label: string; ratio: Estimate }[] = [
  { label: "0", ratio: [0.21, 0.09, 0.39] },
  { label: "1–2", ratio: [0.47, 0.30, 0.72] },
  { label: "3", ratio: [1.16, 0.70, 1.87] },
  { label: "4–6", ratio: [1.90, 1.29, 2.45] },
  { label: "7–9", ratio: [3.52, 2.30, 5.36] },
  { label: "10–13", ratio: [6.29, 2.30, 17.7] },
];
