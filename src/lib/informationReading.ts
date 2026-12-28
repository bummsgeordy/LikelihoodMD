import { formatPercent, parseProbabilityPercent } from "./calculations";
import type { expectedInformation } from "./information";

type Information = NonNullable<ReturnType<typeof expectedInformation>>;

export function bits(value: number, precision = 2) {
  const rounded = value.toFixed(precision);
  if (value > 0 && Number(rounded) === 0) return "<" + (10 ** -precision).toFixed(precision).replace(".", ",") + " Bit";
  return rounded.replace(".", ",") + " Bit";
}

export function gainReading(info: Information) {
  if (!info.before) return "0,000 Bit Gewinn: Im Modell steht die Antwort schon vor dem Test fest.";
  return "Im Mittel " + formatPercent(info.reduction / info.before) +
    " weniger Unsicherheit (" + bits(info.reduction, 3) + " von " + bits(info.before, 3) + ").";
}

export function explainAverage(info: Information) {
  if (!info.before) return "Bei 0 % oder 100 % kann auch ein unerwarteter Befund den Verdacht im Modell nicht ändern. Wie sicher ist deine Ausgangsannahme?";
  const positive = info.positive.entropy ?? 0;
  const negative = info.negative.entropy ?? 0;
  const harder = positive > info.before + 1e-10 ? "positives" : negative > info.before + 1e-10 ? "negatives" : null;
  if (harder) {
    const other = harder === "positives" ? info.negative : info.positive;
    return "Ein " + harder + " Ergebnis " + (harder === "positives" ? "verstärkt" : "schwächt") +
      " den Verdacht, bringt die Wahrscheinlichkeit aber näher an 50 %. Die Antwort ist damit weniger eindeutig als vorher. " +
      "Der Gewinn entsteht hier durch die " + (harder === "positives" ? "negativen" : "positiven") +
      " Befunde (" + formatPercent(other.weight) + " aller Tests). Ihr Beitrag überwiegt im Mittel.";
  }
  if (!info.reduction) return "Der Test ändert den Verdacht nicht. Welche andere Untersuchung könnte die Frage klären?";
  const both = Math.max(positive, negative) < info.before - 1e-10;
  const clearer = positive < negative ? "positiven" : "negativen";
  return (both ? "Beide Ausgänge bringen mehr Klarheit." : "Ein Ausgang lässt die Unsicherheit unverändert.") +
    (Math.abs(positive - negative) < 1e-10 ? "" : " Nach dem " + clearer + " Ergebnis bleibt weniger Unsicherheit als nach dem anderen.");
}

// One hypothetical action boundary, not a medical cut-off or a utility score.
export function decisionReading(info: Information, prior: number, input: string) {
  const percent = parseProbabilityPercent(input);
  if (!input.trim()) return "Welches Ergebnis würde den nächsten Schritt auslösen oder entfallen lassen?";
  if (percent === null || percent <= 0 || percent >= 100) return "Bitte eine Schwelle größer als 0 und kleiner als 100 eingeben.";
  const threshold = percent / 100;
  const planned = prior >= threshold;
  for (const [label, branch] of [["positives", info.positive], ["negatives", info.negative]] as const) {
    if (branch.posterior === null || (branch.posterior >= threshold) === planned) continue;
    return "Nur ein " + label + " Ergebnis " + (planned ? "ließe den Schritt entfallen" : "würde den Schritt auslösen") +
      ". Das wäre im Modell bei " + formatPercent(branch.weight) + " der Getesteten der Fall.";
  }
  return "Weder ein positives noch ein negatives Ergebnis würde den Plan ändern. " +
    (planned ? "Die Schwelle bleibt erreicht." : "Die Schwelle bleibt unterschritten.") +
    " Welche andere Frage soll der Test klären?";
}

// Reflection prompts based on the populations and limitations of the catalogue profiles.
export function practiceQuestion(testId: string): string {
  switch (testId) {
    case "dst-1mg":
    case "dst-2mg-48h":
      return "Bei fehlender Suppression: War die Einnahme korrekt, und welcher zweite Test könnte den Verdacht prüfen? Bei starkem klinischem Verdacht kann auch ein unauffälliges Ergebnis weitere Abklärung erfordern.";
    case "lnsc":
      return "Passte die Entnahme zum Schlafrhythmus, oder wäre ein auffälliger Wert zunächst unter passenden Bedingungen zu überprüfen?";
    case "urinary-free-cortisol-24h":
      return "War die Sammlung vollständig, und passt ein unauffälliger Wert zu Nierenfunktion und zeitlichem Verlauf?";
    case "arr":
      return "Passen Reninmethode und Einheiten? Könnten Medikamente oder der Kaliumstatus das Ergebnis erklären?";
    case "saline-infusion-test":
      return "Entspricht die Durchführung dem sitzenden Studienprotokoll? Die Messung liefert nach der ARR keine unabhängige zweite LR.";
    case "metanephrines-plasma":
      return "Wie würde ich eine leichte Erhöhung bewerten, wenn die Blutentnahme nicht nach Ruhe im Liegen erfolgte?";
    case "metanephrines-urine":
      return "Ist der Sammelurin vollständig, und könnten Stress oder Medikamente einen erhöhten Wert erklären?";
    case "ntprobnp":
    case "ntprobnp-af":
    case "ntprobnp-no-af":
      return "Würde ich bei diesem Wert eine Echokardiografie erwägen? Was ändert sich, wenn ich bei derselben Messung die andere Schwelle anlege?";
    case "lung-ultrasound-b-lines-hf":
      return "Welche nicht kardiale Ursache könnte die B-Linien bei akuter Atemnot erklären?";
    case "trab-graves":
      return "Wie gut passen die Vergleichsgruppen zur Person mit Thyreotoxikose? Welche andere Ursache käme bei negativen Antikörpern infrage?";
    case "thyroid-doppler-graves":
      return "Geht es tatsächlich nur um Basedow oder destruktive Thyreoiditis? Was wäre, wenn auch eine Autonomie infrage kommt?";
    case "ttg-iga-celiac":
    case "ema-iga-celiac":
      return "Sind Glutenaufnahme und Gesamt-IgA ausreichend, um einen negativen Befund zu verwerten? tTG-IgA und EMA-IgA nicht als unabhängige Hinweise zählen.";
    case "d-dimer-dvt":
    case "d-dimer-pe":
      return "Erlaubt der klinische Abklärungspfad hier überhaupt einen Ausschluss mit D-Dimeren? Ein erhöhter Wert allein beweist die Erkrankung nicht.";
    case "compression-ultrasound-dvt":
      return "Geht es um eine proximale Thrombose oder auch um die Unterschenkelvenen? Ein unauffälliger proximaler Befund beantwortet nur die erste Frage.";
    case "ctpa-pe":
      return "War die Aufnahme sicher beurteilbar? Wie würde ich einen Widerspruch zwischen Bild und klinischem Verdacht klären?";
    case "exercise-ecg-cad":
    case "stress-cmr-cad":
    case "coronary-ct-angiography-cad":
      return "Suche ich eine anatomische Stenose oder will ich wissen, ob sie den Blutfluss beeinträchtigt? Die Zahlen hier beziehen sich auf die Anatomie.";
    case "thyroid-mibi-indeterminate-nodule":
      return "Passt der Knoten zur untersuchten Gruppe mit unklarer Zytologie? Wie viele positive Befunde wären trotz gutartigem Knoten zu erwarten?";
    default:
      return "Welche weitere Abklärung käme nach einem positiven Befund infrage? Wäre die Restwahrscheinlichkeit nach einem negativen Befund dafür niedrig genug?";
  }
}
