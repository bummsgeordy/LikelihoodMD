import { formatRatio, posttestProbability } from "../lib/calculations.ts";
import type {
  PhysicalCondition,
  PhysicalFinding,
  PhysicalLikelihoodRatio,
  PhysicalSystem,
} from "../types";

export const thirdHeartSoundId = "herzinsuffizienz-s-3-detecting-consensus-diagnosis-of-heart-failure";

// Keep the legacy numeric reference stable for existing correction files.
// In the sixth edition these folios correspond to Appendix 71, pp. 786.e3–31 and 786.e35.
export function physicalSourceCitation({ source }: PhysicalFinding): string {
  const page = source.sourcePage;
  const folio = Number.isInteger(page) && ((page >= 20 && page <= 48) || page === 52)
    ? ", S. 786.e" + (page - 17) : "";
  return `${source.title}, 6. Auflage, Anhang Tab. 71.1${folio} (${source.sourceBox})`;
}

export function formatPhysicalLr(lr: PhysicalLikelihoodRatio): string {
  if (lr.notReported || lr.value == null) return "nicht berichtet";
  const ci =
    lr.ciLow != null && lr.ciHigh != null
      ? ` (${formatRatio(lr.ciLow)}–${formatRatio(lr.ciHigh)})`
      : "";
  return formatRatio(lr.value) + ci;
}

export function formatPhysicalPretestRange({
  pretestRange,
}: PhysicalFinding): string {
  const format = (n: number) =>
    n.toLocaleString("de-DE", { maximumFractionDigits: 8 });
  const { low, high } = pretestRange;
  return low === high ? `${format(low)} %` : `${format(low)}–${format(high)} %`;
}

export function findingResult(
  finding: PhysicalFinding,
  pretestProbability: number,
) {
  const ratio = (lr: PhysicalLikelihoodRatio) =>
    finding.withheld || lr.notReported ? NaN : (lr.value ?? NaN);
  const lrPositive = ratio(finding.lrPositive);
  const lrNegative = ratio(finding.lrNegative);
  return {
    pretestProbability,
    lrPositive,
    lrNegative,
    postPositiveProbability: posttestProbability(
      pretestProbability,
      lrPositive,
    ),
    postNegativeProbability: posttestProbability(
      pretestProbability,
      lrNegative,
    ),
    ppv: null,
    npv: null,
  };
}

function normalize(text: string) {
  return text
    .toLowerCase()
    .replaceAll("ß", "ss")
    .replace(/([aou])e/g, "$1")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[^\p{L}\d]+/gu, " ")
    .trim();
}

// Search terms improve discovery, not grouping or clinical interpretation.
const aliases = [
  ["herzinsuffizienz", "herzschwäche", "herzdekompensation"],
  ["atemnot", "dyspnoe", "luftnot", "kurzatmigkeit"],
  ["pneumonie", "lungenentzündung"],
  ["herzinfarkt", "myokardinfarkt"],
  ["thoraxschmerz", "brustschmerz"],
  ["ödem", "wassereinlagerung"],
  ["diabetisch", "diabetes", "zuckerkrankheit"],
  ["hyperthyreose", "schilddrüsenüberfunktion"],
  ["hypothyreose", "schilddrüsenunterfunktion"],
  ["tvt", "dvt", "tiefe beinvenenthrombose"],
  ["tvt", "dvt", "tiefe armvenenthrombose"],
  ["le", "lae", "lungenembolie"],
  ["rasselgeräusch", "rg"],
  ["3 herzton", "dritter herzton", "s3"],
  ["4 herzton", "vierter herzton", "s4"],
  ["halsvenenstauung", "jugularvenendruck", "halsvenen"],
  ["vorhofflimmern", "vhf"],
  ["pavk", "schaufensterkrankheit"],
  ["hypotonie", "niedriger blutdruck"],
  ["tachykardie", "herzrasen"],
  ["bauchschmerz", "abdominalschmerz"],
  ["giemen", "wheezing"],
  ["anämie", "blutarmut"],
  ["ikterus", "gelbsucht"],
  ["cushing", "hyperkortisolismus"],
  ["koronare herzerkrankung", "khk"],
  ["aortenstenose", "aortenklappenstenose"],
  ["aorteninsuffizienz", "aortenklappeninsuffizienz"],
].map((group) => group.map(normalize));

export function findingParts(finding: PhysicalFinding) {
  const [name, endpoint] = finding.findingLabel.split(" · ");
  return { name, endpoint };
}

const effusionOrder = [
  "pleuraerguss-dullness-by-conventional-percussion",
  "pleuraerguss-decreased-or-absent-breath-sounds",
  "pleuraerguss-reduced-tactile-fremitus",
];

const effusionLabels = {
  unclear: "Ungeklärte Zuordnung",
  ventilated: "Pleuraerguss · nur unter maschineller Beatmung",
  guarino: "Spezialverfahren · andere Auswahl und Methode",
  clinical: "Pleuraerguss · Einzelzeichen, Studiengruppen können abweichen",
};

export function effusionGroup(finding: PhysicalFinding) {
  if (finding.conditionId !== "pleuraerguss" && findingParts(finding).endpoint !== "Pleuraerguss") return;
  if (finding.withheld) return "unclear";
  if (finding.findingLabel.includes("maschineller Beatmung")) return "ventilated";
  return finding.id.includes("guarino") ? "guarino" : "clinical";
}

export function physicalTarget(finding: PhysicalFinding) {
  const { conditionId, endpointType } = finding;
  const target = findingParts(finding).endpoint ?? "";
  return [conditionId, endpointType, target, effusionGroup(finding)].join(":");
}

export function groupFindings(
  findings: PhysicalFinding[],
  question: PhysicalCondition,
) {
  const groups = new Map<string, PhysicalFinding[]>();
  for (const finding of findings) {
    if (finding.conditionId !== question.id) continue;
    const effusion = effusionGroup(finding);
    const target = effusion ? effusionLabels[effusion] : findingParts(finding).endpoint ?? question.label;
    if (!groups.has(target)) groups.set(target, []);
    groups.get(target)!.push(finding);
  }
  if (question.id === "pleuraerguss") {
    const rank = (f: PhysicalFinding) => {
      const i = effusionOrder.indexOf(f.id);
      return i < 0 ? effusionOrder.length : i;
    };
    for (const group of groups.values()) group.sort((a,b) => rank(a) - rank(b));
  }
  // The foot infection link is diagnostic. Do not start with the amputation prognosis.
  const primary = question.id === "diabetischer-fuss" ? "Osteomyelitis" : question.label;
  // A complication of a known condition is not a test for that condition.
  const rank = ([target, rows]: [string, PhysicalFinding[]]) =>
    rows[0].withheld ? 3 : rows[0].endpointType === "prognosis" ? 2
      : effusionGroup(rows[0]) === "ventilated" ? 1 : target.startsWith(primary) ? 0 : 1;
  return [...groups].sort((a, b) => rank(a) - rank(b));
}

export function createFindingSearch(
  findings: PhysicalFinding[],
  questions: PhysicalCondition[],
  systems: PhysicalSystem[],
) {
  const entries = findings.map((finding) => {
    const question = questions.find((q) => q.id === finding.conditionId)!;
    const system = systems.find((s) => s.id === finding.systemId)!;
    const topic = normalize(question.label);
    const name = normalize(findingParts(finding).name);
    const text = normalize(finding.findingLabel + " " + question.label);
    const related = aliases.filter((group) =>
      group.some((word) =>
        word.length <= 3
          ? (" " + text + " ").includes(" " + word + " ")
          : text.includes(word),
      ),
    );
    const index = [text, normalize(system.label), ...related.flat(),
      finding.endpointType === "prognosis" ? "prognose" : ""].join(" ");
    return { finding, name, topic, text, index };
  });
  return (input: string) => {
    const query = normalize(input);
    if (!query) return findings;
    const words = query.split(" ");
    const rank = (entry: (typeof entries)[number]) =>
      entry.name === query
        ? 0
        : entry.name.startsWith(query)
          ? 1
          : entry.topic === query
            ? 2
            : entry.text.includes(query)
              ? 3
              : 4;
    return entries
      .filter(({ index }) =>
        words.every((word) =>
          word.length <= 2 || /^(ana|arr|ige)$/.test(word)
            ? (" " + index + " ").includes(" " + word + " ")
            : index.includes(word),
        ),
      )
      .sort((a, b) => rank(a) - rank(b) ||
        Number(a.finding.endpointType === "prognosis") - Number(b.finding.endpointType === "prognosis"))
      .map(({ finding }) => finding);
  };
}
