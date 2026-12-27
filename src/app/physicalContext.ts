import { thirdHeartSoundId } from "./physicalExam.ts";
import type { PhysicalFinding } from "../types";

export interface FindingContext {
  hint?: string;
  comparison?: { title: string; url: string; note: string };
}

// These studies describe other populations; they never replace the displayed book LR.
const renalColic = {
  title: "Dahm et al. 2022, Tabelle 2",
  url: "https://doi.org/10.1002/emp2.12831",
  note: "Bei Verdacht auf Nierenkolik war kein Einzelzeichen beweisend. Für > 0 Erythrozyten pro Gesichtsfeld bei starker Vergrößerung ergaben sich LR+ 2,2 (95-%-KI 1,3–3,6) und LR− 0,29 (0,21–0,39). Anderes Kollektiv und definiertes Mikroskopiekriterium.",
};

const contextualEvidence: Record<string, FindingContext> = {
  [thirdHeartSoundId]: {
    comparison: {
      title: "Martindale et al. 2016, Metaanalyse",
      url: "https://doi.org/10.1111/acem.12878",
      note: "Bei akuter Atemnot in der Notaufnahme lag die LR+ eines auskultierten S3 für akute Herzinsuffizienz bei 4,0 (95-%-KI 2,7–5,9). Diese engere Fragestellung unterscheidet sich vom Beispiel nach McGee.",
    },
  },
  "cushing-syndrom-skinfold-thickness-1-8-mm": {
    hint: "Sehr breite Unsicherheit. Die Hautfaltendicke ist kein allgemeiner Suchtest auf Cushing.",
    comparison: {
      title: "Studie zur Hautfaltendicke, 1994",
      url: "https://doi.org/10.1001/archinte.154.7.777",
      note: "Untersucht wurden Frauen im reproduktiven Alter in einem endokrinologischen Zentrum. Die Studie zum Morbus Cushing lässt sich nicht ohne Weiteres auf alle Menschen mit Verdacht auf Hyperkortisolismus übertragen.",
    },
  },
};

export function physicalContext(finding: PhysicalFinding): FindingContext {
  if (finding.conditionId === "abdominalschmerz" && finding.id.endsWith("-detecting-ureterolithiasis"))
    return {
      hint: "Bauchschmerzkohorte mit 4 % Uretersteinen. Nicht auf Personen mit bereits vermuteter Nierenkolik übertragen.",
      comparison: renalColic,
    };
  if (/bei Kindern/.test(finding.findingLabel))
    return { hint: "Pädiatrische Daten. Diese LR gilt nicht für die Untersuchung Erwachsener." };
  if (/Wells-Score|Genfer Score/.test(finding.findingLabel))
    return { hint: "Nicht doppelt zählen: Beruht der Prätest schon auf diesem Score oder seinen Kriterien, ist diese LR keine unabhängige Zusatzinformation." };
  return contextualEvidence[finding.id] ?? {};
}
