// The index is intentionally small. Evidence and vignettes are loaded on demand.
export const cases = [
  ["obstruktion", "Pneumologie", "Atemnot: Was klärt die Spirometrie?", "Obstruktion Asthma COPD Lungenfunktion FEV1 FVC Tiffeneau Reversibilität Bronchodilatation FeNO Peak Flow PEF Giemen Luftnot Dyspnoe Exspirationszeit Atemgeräusch-Score"],
  ["pleuraerguss", "Pneumologie", "Pleuraerguss: Was sagt der Klopfschall?", "Erguss Klopfschalldämpfung gedämpfter Dämpfung Atemgeräusch abgeschwächtes Perkussion Fremitus Stimmfremitus Stimmresonanz Guarino Thoraxsonografie Thoraxsonographie Ultraschall Luftnot Dyspnoe Atemnot"],
  ["knisterrasseln", "Pneumologie", "Rasseln: Was sagen Klang und Zeitpunkt aus?", "Auskultation Sklerosiphonie Sklerophonie Sklerofonie Sklerosifonie Sklerosiphony Klettverschluss Velcro crackles Knisterrasseln Knistern RG Rasselgeräusche feinblasig frühinspiratorisch spätinspiratorisch endinspiratorisch beidseits basal interstitielle Lungenerkrankung ILD IPF Lungenfibrose Honigwabenmuster HRCT"],
  ["allergietest", "Pneumologie", "Allergietest positiv, aber keine Beschwerden?", "Sensibilisierung Allergien Allergologie IgE Pricktest Exposition Gräserpollen Pollen Rhinitis Inhalationsallergene Nahrungsmittel Lebensmittel Erdnuss symptomfrei Symptome"],
  ["herzinsuffizienz", "Kardiologie", "NT-proBNP: In der Praxis oder bei akuter Luftnot?", "Dyspnoe Atemnot Herzinsuffizienz Herzschwäche natriuretisches Peptid Vorhofflimmern BNP"],
  ["arr", "Endokrinologie", "Ist das Aldosteron-Renin-Verhältnis verwertbar?", "ARR Aldosteron Renin Ratio Hypertonie primärer Hyperaldosteronismus PRA DRC Betablocker Spironolacton Aliskiren Reninhemmer"],
  ["albuminurie", "Nephrologie", "Einmal Albumin im Urin: schon CKD?", "Niere Nierenkrankheit Niereninsuffizienz Albuminurie UACR ACR Albumin Kreatinin Quotient Persistenz"],
  ["calprotectin", "Gastroenterologie", "Darmbeschwerden: Was klärt Calprotectin?", "fäkales Kalprotektin Stuhl Durchfall Diarrhö Reizdarm CED Crohn Colitis ulcerosa"],
  ["tvt", "Angiologie", "Wann hilft ein D-Dimer bei Thromboseverdacht?", "Tiefe Venenthrombose Beinvenenthrombose TVT DVT Wells D-Dimere Bein FEU DDU"],
  ["ferritin", "Hämatologie", "Wie verändert Entzündung die Deutung von Ferritin?", "Eisenmangel Anämie Eisenspeicher Transferrinsättigung CRP"],
  ["ana", "Rheumatologie", "Positive ANA: Verdacht auf Lupus?", "Antinukleäre Antikörper SLE Lupus erythematodes HEp-2 Titer"],
  ["urintest", "Hausarztmedizin", "Positiver Urintest: Welche Rolle spielen Beschwerden?", "Harnwegsinfekt HWI Zystitis Urinstix Teststreifen Nitrit Leukozyten Bakteriurie Dysurie"],
  ["mangelernaehrung", "Ernährungsmedizin", "Screening auffällig: Liegt Mangelernährung vor?", "Ernährung Gewicht Gewichtsverlust MUST GLIM Screening"],
  ["luftnot", "Allgemeine Innere Medizin", "Luftnot: Zwei auffällige Befunde, eine Ursache?", "Dyspnoe Atemnot Herz Lunge mehrere Ursachen Abhängigkeit NT-proBNP BNP"],
  ["hba1c", "Diabetologie", "Warum passen HbA1c und Glukose nicht zusammen?", "Diabetes Blutzucker Erythrozyten Hämolyse Anämie Langzeitwert HbA1c Glucose"],
] as const;

export type CaseEntry = typeof cases[number];
export type CaseId = CaseEntry[0];
export const respiratory = cases.filter(([, field]) => field === "Pneumologie");

export function findCase(id: string | null) {
  return cases.find(([key]) => key === id);
}

function normalize(term: string) {
  return term.toLowerCase().replaceAll("ß", "ss").replace(/([aou])e/g, "$1")
    .normalize("NFKD").replace(/\p{M}/gu, "").replace(/[^a-z0-9]+/g, " ").trim()
    .replace(/\bfev 1\b/g, "fev1")
    .replace(/\b(fruh|spat|end) inspiratorisch/g, "$1inspiratorisch")
    .replace(/\b(positiv|negativ|feinblasig|(?:fruh|spat|end)?inspiratorisch|fruh|spat|fein|basal|gedampft|abgeschwacht)e[nrms]?\b/g, "$1");
}

const index = cases.map(entry => {
  const [id, field, question, aliases] = entry;
  const title = normalize(question);
  const words = normalize([id, field, question, aliases].join(" ")).split(" ");
  return { entry, title, words, joined: words.join("") };
});

// Matching routes a reader to a question, never directly to an LR or a diagnosis.
export function searchCases(input: string, field = ""): CaseEntry[] {
  const query = normalize(input);
  const terms = query.split(" ").filter(term => term && !/^(?:ein|eine|der|die|das|mit|bei|oder|und|ohne|auf|was|verdacht|bedeutet)$/.test(term));
  if (input.trim() && !terms.length) return [];
  return index.filter(({ entry, words, joined }) =>
    (!field || entry[1] === field) && terms.every(term =>
      term.length <= 3 ? words.includes(term) : words.some(w => w.includes(term)) ||
        (term.length > 4 && joined.includes(term))))
    .sort((a, b) => Number(b.title.includes(query)) - Number(a.title.includes(query)))
    .map(item => item.entry);
}

export function matchNote(id: CaseId) {
  if (id === "obstruktion") return "Auskultation und Spirometrie beantworten unterschiedliche Fragen.";
  if (id === "knisterrasseln") return "Feinblasig, früh oder spät? Nicht jedes Rasseln ist Sklerosiphonie.";
  if (id === "pleuraerguss") return "Klopfschall, Atemgeräusch und Bildgebung getrennt einordnen.";
  return "Beispiel und Gegenbeispiel";
}
