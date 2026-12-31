import type { CaseId } from "../app/caseIndex.ts";
import type { EvidenceSource, SourceCheck } from "../types.ts";

export interface CaseSource extends EvidenceSource {
  sourceCheck: SourceCheck;
  recheck: string;
}

export function evidence(
  kind: EvidenceSource["kind"], title: string, year: number, url: string,
  location: string, note: string, recheck: string, status: "verified" | "restricted" = "verified",
): CaseSource {
  return {
    kind, title, year, url: url.startsWith("10.") ? "https://doi.org/" + url : url, note, recheck,
    sourceCheck: { status, checkedAt: "2026-12-31", location, note },
  };
}

interface StudyBase {
  source: CaseSource;
  population: string;
  outcome: string;
  unit: string;
  positive: string;
  negative: string;
  initialResult?: "negative";
}

export type StudyExample = StudyBase & ({
  counts: { tp: number; fn: number; fp: number; tn: number };
  positiveCI: [number, number];
  negativeCI: [number, number];
} | {
  reported: { lrPositive: number; lrNegative: number };
});

export interface CaseVariant {
  label: string;
  finding: string;
  answer: string;
  limit: string;
  // Only public catalogue keys; never move findings or personalized priors between contexts.
  profileId?: string;
  findingId?: string;
  link?: CaseId;
  study?: StudyExample;
}

export interface PracticeCase {
  situation: string;
  target: string;
  prior: string;
  variants: CaseVariant[];
  followUp: string;
  method: string;
  sources: CaseSource[];
  reviewStatus: "needs-review";
}
