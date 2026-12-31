import type {
  CalculationResult,
  EvidenceProfile,
  ProfileCalculationOutcome,
} from "../types";

export const MIN_PROBABILITY_PERCENT = 0;
export const MAX_PROBABILITY_PERCENT = 100;

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(Math.max(value, min), max);
}

export function clampProbabilityPercent(value: number): number {
  if (!Number.isFinite(value)) return Number.NaN;
  return clamp(value, MIN_PROBABILITY_PERCENT, MAX_PROBABILITY_PERCENT);
}

export function probabilityToOdds(probability: number): number {
  if (!isProbability(probability)) return Number.NaN;
  return probability / (1 - probability);
}

export function oddsToProbability(odds: number): number {
  if (odds === Number.POSITIVE_INFINITY) return 1;
  if (!Number.isFinite(odds) || odds < 0) return Number.NaN;
  return odds / (1 + odds);
}

export function posttestProbability(
  pretestProbability: number,
  likelihoodRatio: number,
): number {
  if (
    !isProbability(pretestProbability) ||
    !Number.isFinite(likelihoodRatio) ||
    likelihoodRatio <= 0
  )
    return Number.NaN;
  if (pretestProbability === 0 || pretestProbability === 1)
    return pretestProbability;
  if (likelihoodRatio === 1) return pretestProbability;
  // Work in log odds to retain very small probabilities and avoid overflow.
  const logOdds =
    Math.log(pretestProbability) -
    Math.log1p(-pretestProbability) +
    Math.log(likelihoodRatio);
  const result = logOdds >= 0
    ? 1 / (1 + Math.exp(-logOdds))
    : Math.exp(logOdds) / (1 + Math.exp(logOdds));
  // A finite positive LR cannot turn an interior prior into certainty.
  return result === 1 ? 1 - Number.EPSILON / 2 : result === 0 ? Number.MIN_VALUE : result;
}

export function isProbability(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0 &&
    value <= 1
  );
}

export function parseProbabilityPercent(value: string): number | null {
  const normalized = value.trim().replace(",", ".");
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(normalized)) return null;
  const number = Number(normalized);
  if ((number / 100 === 0 && /[1-9]/.test(normalized)) ||
      (number === 100 && !/^0*100(?:\.0*)?$/.test(normalized))) return null;
  return isProbability(number / 100) ? number : null;
}

// Editable fields must round-trip without exponent notation or rounding to 0/100.
const inputFormat = new Intl.NumberFormat("de-DE", { maximumSignificantDigits: 17, useGrouping: false });
export function decimalInput(value: number): string {
  return Number.isFinite(value) ? inputFormat.format(value) : "";
}

export function parseRangePercent(value: string): { rangeLow?: number; rangeHigh?: number } | null {
  if (!value.trim()) return {};
  const parts = value.split(/[-–]/);
  if (parts.length !== 2) return null;
  const low = parseProbabilityPercent(parts[0]);
  const high = parseProbabilityPercent(parts[1]);
  if (low === null || high === null || low > high) return null;
  return { rangeLow: low / 100, rangeHigh: high / 100 };
}

export function likelihoodRatiosFromSensitivitySpecificity(
  sensitivity: number,
  specificity: number,
): { lrPositive: number; lrNegative: number } {
  if (!isProbability(sensitivity) || !isProbability(specificity))
    return { lrPositive: NaN, lrNegative: NaN };
  return {
    lrPositive:
      specificity < 1
        ? sensitivity / (1 - specificity)
        : Number.POSITIVE_INFINITY,
    lrNegative:
      specificity > 0
        ? (1 - sensitivity) / specificity
        : Number.POSITIVE_INFINITY,
  };
}

// Only observed counts, never reconstructed from a rounded LR.
export function likelihoodRatiosFromCounts({ tp, fn, fp, tn }: {
  tp: number; fn: number; fp: number; tn: number;
}) {
  if (![tp, fn, fp, tn, tp + fn + fp + tn].every(n => Number.isSafeInteger(n) && n > 0))
    return null;
  return {
    lrPositive: (tp / (tp + fn)) / (fp / (tn + fp)),
    lrNegative: (fn / (tp + fn)) / (tn / (tn + fp)),
  };
}

// The two results of a binary test cannot both favour the same hypothesis.
// Either polarity is possible; a neutral demonstration has two LRs of 1.
export function validBinaryRatios(positive: number, negative: number): boolean {
  return Number.isFinite(positive) && Number.isFinite(negative) && positive > 0 && negative > 0 &&
    ((positive === 1 && negative === 1) || (positive > 1 && negative < 1) || (positive < 1 && negative > 1));
}

export function tryResolveLikelihoodRatios(
  profile: EvidenceProfile,
): { lrPositive: number; lrNegative: number } | null {
  if (
    profile.calculationMode !== "binary-lr" ||
    profile.sourceCheck?.status === "withdrawn"
  )
    return null;
  // A declared source is binding. Never substitute a different estimate on failure.
  let ratios: { lrPositive: number; lrNegative: number };
  if (profile.lrDerivation === "derived") {
    if (!isProbability(profile.sensitivity) || !isProbability(profile.specificity))
      return null;
    ratios = likelihoodRatiosFromSensitivitySpecificity(
      profile.sensitivity,
      profile.specificity,
    );
  } else if (
    profile.lrDerivation === "reported" &&
    typeof profile.lrPositive === "number" &&
    typeof profile.lrNegative === "number"
  ) {
    ratios = { lrPositive: profile.lrPositive, lrNegative: profile.lrNegative };
  } else {
    return null;
  }
  return validBinaryRatios(ratios.lrPositive, ratios.lrNegative)
    ? ratios
    : null;
}

export function resolveLikelihoodRatios(profile: EvidenceProfile): {
  lrPositive: number;
  lrNegative: number;
} {
  const ratios = tryResolveLikelihoodRatios(profile);
  if (!ratios)
    throw new Error(
      profile.nonComputableReason ??
        "Dieses Profil besitzt keine valide binäre Likelihood-Ratio.",
    );
  return ratios;
}

export function predictiveValues(
  pretestProbability: number,
  sensitivity: number | null,
  specificity: number | null,
): { ppv: number | null; npv: number | null } {
  if (!isProbability(pretestProbability) || !isProbability(sensitivity) || !isProbability(specificity)) {
    return { ppv: null, npv: null };
  }

  const ppvDenominator =
    sensitivity * pretestProbability +
    (1 - specificity) * (1 - pretestProbability);
  const npvDenominator =
    specificity * (1 - pretestProbability) +
    (1 - sensitivity) * pretestProbability;

  return {
    ppv:
      ppvDenominator > 0
        ? (sensitivity * pretestProbability) / ppvDenominator
        : null,
    npv:
      npvDenominator > 0
        ? (specificity * (1 - pretestProbability)) / npvDenominator
        : null,
  };
}

export function calculateResult(
  profile: EvidenceProfile,
  pretestProbability: number,
): CalculationResult {
  const { lrPositive, lrNegative } = resolveLikelihoodRatios(profile);
  const { ppv, npv } = predictiveValues(
    pretestProbability,
    profile.lrDerivation === "derived" ? profile.sensitivity : null,
    profile.lrDerivation === "derived" ? profile.specificity : null,
  );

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
    ppv,
    npv,
  };
}

export function calculateProfileOutcome(
  profile: EvidenceProfile,
  pretestProbability: number,
): ProfileCalculationOutcome {
  const ratios = tryResolveLikelihoodRatios(profile);
  if (!ratios) {
    return {
      status: "not-computable",
      reason:
        profile.nonComputableReason ??
        (profile.calculationMode === "categorical"
          ? "Dieses Verfahren liefert Kategorien statt einer universellen binären Likelihood-Ratio."
          : profile.calculationMode === "binary-lr"
            ? "Für dieses Profil liegt kein vollständiges, gültiges LR-Paar vor."
            : "Dieses Verfahren ist ein klinischer Workflow und nicht als einzelner binärer LR-Test berechenbar."),
    };
  }
  if (!isProbability(pretestProbability))
    return {
      status: "not-computable",
      reason: "Keine gültige Prätestwahrscheinlichkeit angegeben.",
    };
  return {
    status: "computed",
    result: calculateResult(profile, pretestProbability),
  };
}

export function describeResult(
  result: CalculationResult,
  positive = "Positives Ergebnis",
  negative = "Negatives Ergebnis",
): string {
  if (!Number.isFinite(result.pretestProbability))
    return "Keine gültige Ausgangswahrscheinlichkeit.";
  const change = (post: number) => {
    if (!Number.isFinite(post)) return "LR nicht berichtet";
    const delta = (post - result.pretestProbability) * 100;
    if (delta === 0) return "unverändert";
    const amount =
      Math.abs(delta) < 0.001
        ? "unter 0,001"
        : Math.abs(delta).toLocaleString("de-DE", { maximumFractionDigits: 3 });
    return (
      (delta < 0 ? "Abnahme um " : "Zunahme um ") + amount + " Prozentpunkte"
    );
  };
  return `${positive}: ${change(result.postPositiveProbability)}. ${negative}: ${change(result.postNegativeProbability)}.`;
}

export function formatPercent(probability: number | null, digits = 1): string {
  if (!isProbability(probability)) return "–";
  const percent = probability * 100;
  if (probability === Number.MIN_VALUE) return "<0,001 %";
  if (percent !== 0 && Math.abs(percent) < 0.001)
    return `${percent.toExponential(1).replace(".", ",")} %`;
  if (probability < 1 && probability > 0.99999) return ">99,999 %";
  const precision =
    percent !== 0 && Math.abs(percent) < 1
      ? Math.max(digits, Math.ceil(-Math.log10(Math.abs(percent))) + 1)
      : probability < 1 && probability >= 0.995
        ? Math.max(digits, 3)
        : digits;
  const formatted =
    percent > 0 && percent < 1
      ? percent.toLocaleString("de-DE", {
          maximumFractionDigits: precision,
          useGrouping: false,
        })
      : percent.toFixed(precision).replace(".", ",");
  return `${formatted} %`;
}

export function formatRatio(value: number | null, digits = 2): string {
  if (value == null || !Number.isFinite(value)) return "–";
  if (value > 0 && value < 0.001)
    return value.toExponential(1).replace(".", ",");
  return value
    .toFixed(value > 0 && value < 0.1 ? Math.max(4, digits) : digits)
    .replace(".", ",");
}
