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

const pneumoniaPrognosis: FindingContext = {
  hint: "Prognose bei bereits diagnostizierter Pneumonie. Der Ausgangswert ist das Sterberisiko, nicht die Wahrscheinlichkeit einer Pneumonie.",
  comparison: {
    title: "NICE NG250 (2025), Abschnitt 1.2",
    url: "https://www.nice.org.uk/guidance/NG250/chapter/recommendations",
    note: "Bei Erwachsenen mit ambulant erworbener Pneumonie ordnet der CRB-65 in der Primärversorgung das 30-Tage-Sterberisiko ein, der CURB-65 im Krankenhaus. Die Leitlinie empfiehlt die klinische Beurteilung zusammen mit dem Score. Einzelkriterien nicht erneut einrechnen.",
  },
};

const contextualEvidence: Record<string, FindingContext> = {
  "pneumonie-all-vital-signs-normal": {
    hint: "Das erfüllte Kriterium sind hier normale Vitalzeichen. Daher senkt eine LR+ unter 1 die Wahrscheinlichkeit einer Pneumonie.",
    comparison: {
      title: "Marchello et al. 2019, Metaanalyse",
      url: "https://doi.org/10.3122/jabfm.2019.02.180219",
      note: "Bei ambulant untersuchten Erwachsenen mit akutem Atemwegsinfekt betrug die LR für normale Vitalzeichen 0,24 (95-%-KI 0,17–0,34). Bei zusätzlich unauffälliger Lungenuntersuchung betrug sie 0,10 (0,07–0,13). Die Kombination ist kein zweiter unabhängiger Test.",
    },
  },
  "diabetischer-fuss-probe-to-bone-positive-detecting-osteomyelitis": {
    comparison: {
      title: "IWGDF/IDSA 2023, Empfehlung 7",
      url: "https://doi.org/10.1093/cid/ciad527",
      note: "Ein tastbarer Knochen im Ulkus stützt den Osteomyelitisverdacht besonders bei hohem Ausgangsrisiko. Ein negativer Befund entlastet eher bei niedrigem Risiko. Zusammen mit Röntgen und Entzündungsmarkern beurteilen, nicht isoliert.",
    },
  },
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
  if (finding.endpointType === "prognosis") {
    if (finding.conditionId === "pneumonie" || finding.conditionId === "pneumonie-mortalitaet")
      return pneumoniaPrognosis;
    if (finding.conditionId === "copd-prognose") return {
      hint: "Prognose bei akuter COPD-Exazerbation. BAP-65 ist kein Test auf das Vorliegen einer COPD.",
      comparison: {
        title: "Shorr et al. 2011, Validierungsstudie",
        url: "https://doi.org/10.1378/chest.10-3035",
        note: "In der Klinik wurden Krankenhaussterblichkeit und Beatmungsbedarf untersucht. Die Risikoklasse liefert keine einheitliche Wahrscheinlichkeit für beide Ereignisse.",
      },
    };
    return { hint: "Prognose: Der Ausgangswert muss zum genannten Ereignis und Zeitraum passen. Er ist nicht die Wahrscheinlichkeit der Grunderkrankung." };
  }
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
