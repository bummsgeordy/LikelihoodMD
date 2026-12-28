import type { EvidenceProfile } from "../types";
import { isProbability } from "./calculations";
import { cohortCounts } from "./cohortExplanation";

export function entropyBits(distribution: readonly number[]) {
  const total = distribution.reduce((sum, p) => sum + p, 0);
  if (!distribution.every(isProbability) || Math.abs(total - 1) > 1e-10) {
    throw new RangeError("Wahrscheinlichkeiten müssen zusammen 100 % ergeben.");
  }
  return distribution.reduce((h, p) => p === 0 ? h : h - p * Math.log2(p), 0);
}

// Willis, Fig. 1–2. The remaining three alternatives share the residual mass.
export function fourAlternatives(first: number) {
  const other = (1 - first) / 3;
  const distribution = [first, other, other, other];
  const before = entropyBits([0.25, 0.25, 0.25, 0.25]);
  const after = entropyBits(distribution);
  return { distribution, before, after, reduction: before - after };
}

// Mutual information H(D) − E[H(D|result)]. Use the same evidence
// requirements as the frequency tree, without inverting rounded LRs.
export function expectedInformation(profile: EvidenceProfile, prior: number) {
  const counts = cohortCounts(profile, prior, 1);
  if (!counts) return null;
  const branch = (cases: number, controls: number) => {
    const weight = cases + controls;
    if (weight === 0) return { weight, posterior: null, entropy: null };
    const posterior = cases / weight;
    return { weight, posterior, entropy: entropyBits([posterior, controls / weight]) };
  };
  const before = entropyBits([prior, 1 - prior]);
  const positive = branch(counts.truePositive, counts.falsePositive);
  const negative = branch(counts.falseNegative, counts.trueNegative);
  const after = positive.weight * (positive.entropy ?? 0) + negative.weight * (negative.entropy ?? 0);
  return { before, after, reduction: Math.max(0, before - after), positive, negative };
}
