import { effusionGroup, thirdHeartSoundId } from "./physicalExam.ts";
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
  const effusion = effusionGroup(finding);
  if (effusion) {
    if (effusion === "ventilated")
      return {
        hint: "Nur bei maschineller Beatmung. Diese Referenz ist kein Modell für die ambulante Spontanatmung.",
        comparison: {
          title: "Lichtenstein et al. 2004",
          url: "https://doi.org/10.1097/00000542-200401000-00006",
          note: "CT-Vergleich je Lungenregion bei beatmeten Personen mit ARDS, nicht je Praxispatient.",
        },
      };
    if (effusion === "guarino")
      return {
        hint: "Spezialverfahren mit Stethoskop. Kein konventioneller Klopfschall. Die gerundete KI-Grenze 0 bedeutet keinen sicheren Ausschluss.",
        comparison: {
          title: "Guarino und Guarino 1994",
          url: "https://doi.org/10.1007/BF02600204",
          note: "Verschiebliches Schallniveau bei freier Flüssigkeit. Vorselektierte stationäre Gruppen; Buch-LR und Ergebnis dieser Einzelstudie sind nicht identisch.",
        },
      };
    const crackles = finding.id === "pleuraerguss-crackles";
    return {
      hint: finding.withheld?.reason ?? (crackles
        ? "Hier bedeutet vorhanden: Rasselgeräusche hörbar. Sie senken den Ergussverdacht in dieser Gruppe. Das ist keine Aussage über eine Lungenfibrose."
        : "Buchwert, keine validierte LR für die Hausarztpraxis. Einzelzeichen hängen zusammen. Die Praxisfrage zeigt separate Studiendaten und Bildgebung."),
      comparison: {
        title: "Kalantri et al. 2007, Tabelle 3",
        url: "https://doi.org/10.1016/j.rmed.2006.07.014",
        note: "Stationär ab 12 Jahren, mindestens zwei passende Beschwerden. Röntgen binnen sechs Stunden. " +
          (finding.withheld ? "Methodik und Tabelle 3 trennen den getasteten Fremitus von der abgehörten Resonanz."
            : crackles ? "In der Studie war das Fehlen der Geräusche das positive Zeichen. Die Richtungen sind hier umgekehrt."
            : "Die Buchwerte sind gerundet. Andere Untersuchungsbedingungen können zu anderen Ergebnissen führen."),
      },
    };
  }
  if (finding.id.startsWith("copd-forced-expiratory-time-")) return {
    hint: "Die Zeit wird über der Luftröhre abgehört. Nur die beobachtete Zeitklasse zählt. Im Katalog beginnt die obere Klasse bei 9 s. Bei genau 9 s ist die Zuordnung zwischen Studien uneinheitlich. Keine spirometrische COPD-Diagnose.",
    comparison: {
      title: "Straus et al. 2002, Tabellen 2 und 3",
      url: "https://pmc.ncbi.nlm.nih.gov/articles/PMC1495102/",
      note: "Die Einzelauswertung verwendet > 9 s, das kombinierte Modell ≥ 9 s. Referenz war primär eine FEV₁ unter der 5. Perzentile. Das belegt keine allgemeine Schwelle bei 9 s und nicht die Buch-LR.",
    },
  };
  if (finding.findingLabel.startsWith("Atemgeräusch-Score")) return {
    hint: "Der Wert beschreibt die Stärke des Atemgeräuschs beim tiefen Einatmen. Nur die passende Punktklasse verwenden. Die LR der anderen Klassen sind weder unabhängige Befunde noch die LR für das Gegenteil.",
    comparison: {
      title: "Pardee et al. 1976, Abstract",
      url: "https://doi.org/10.1378/chest.70.3.341",
      note: "Vier Untersucher bewerteten sechs Stellen mit je 0 bis 4 Punkten nach der Lungenfunktionsprüfung. Eine Beziehung zur FEV₁ bestätigt nicht die einzelnen Buch-LR in der heutigen Praxis.",
    },
  };
  if (finding.id.includes("early-inspiratory")) {
    const severe = finding.id.includes("severe");
    return {
      hint: (severe
        ? "Gefragt ist der Schweregrad bei bestehender Erkrankung, nicht das Vorliegen einer COPD. Die gerundete KI-Grenze 0 bedeutet keinen sicheren Ausschluss."
        : "Früh ist ein Zeitpunkt, nicht die Klangfarbe. Die breite LR-Spanne aus dem Buch ist kein Ersatz für die Spirometrie.") +
        " Nicht mit dem gleichen Zeichen aus einem anderen Kapitel verrechnen.",
      comparison: {
        title: "Melbye et al. 2021, Tabellen 2–5",
        url: "https://doi.org/10.1136/bmjresp-2020-000852",
        note: "Bevölkerung ab 40 Jahren. Auswertung von Tonaufnahmen, keine Spirometrie nach Bronchodilatation. Keine Bestätigung der Buch-LR oder eines Schweregrades.",
      },
    };
  }
  if (finding.conditionId === "rasselgeraeusche") {
    if (finding.id.endsWith("honeycombing-on-ct")) return {
      hint: "Ziel ist ein Honigwabenmuster in der CT, nicht die Diagnose IPF. Nicht mit Sklerosiphonie gleichsetzen. Die gerundete KI-Grenze 0 bedeutet keinen sicheren Ausschluss.",
      comparison: {
        title: "Fukumitsu et al. 2019, Methoden und Tabellen 2–3",
        url: "https://doi.org/10.1186/s12890-019-0916-5",
        note: "Alle Teilnehmenden hatten bereits feines Knistern und eine interstitielle Lungenerkrankung. Die digitale Klanganalyse prüft nicht die Buch-LR für Rasseln vorhanden oder fehlend.",
      },
    };
    if (finding.id.includes("interstitial-lung-disease")) return {
      hint: "Bereits ausgewählte ILD-Gruppe. Gefragt ist, ob eine idiopathische Lungenfibrose vorliegt, nicht ob überhaupt eine ILD besteht.",
      comparison: {
        title: "Moran-Mendoza et al. 2021, Tabelle 3",
        url: "https://doi.org/10.1136/bmjresp-2020-000815",
        note: "Feines Knistern nach CT-basierter Zuweisung auch bei vielen anderen interstitiellen Lungenerkrankungen. Nicht jedes Rasseln entspricht diesem Befund.",
      },
    };
    return { hint: "Nur für das angegebene Ziel in der genannten Gruppe. Andere Ursachen und ein anders definiertes Rasselgeräusch erfordern eine eigene Einordnung." };
  }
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
