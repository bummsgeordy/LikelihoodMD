import type { CaseId } from "../app/caseIndex.ts";
import type { PracticeCase } from "./caseEvidence.ts";
import { ambulatoryCases } from "./ambulatoryCases.ts";
import { lungCases } from "./lungCases.ts";

export const scenarios: Record<CaseId, PracticeCase> = { ...lungCases, ...ambulatoryCases };
