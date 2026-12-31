import type { PhysicalFinding } from "../types";

type Specific = Pick<PhysicalFinding, "id" | "findingLabel" | "lrPositive" | "lrNegative" | "pretestRange">;
type Common = Omit<PhysicalFinding, keyof Specific>;
export type PhysicalCatalog = { groups: Common[]; rows: [number, Specific][] };

// A disputed assignment is different from a direction missing in the source.
export function validWithholding(row: PhysicalFinding, rows: PhysicalFinding[]) {
  const reason = row.withheld?.reason;
  const ids = row.withheld?.alternatives;
  return row.reviewStatus === "needs-review" && typeof reason === "string" && !!reason.trim()
    && Array.isArray(ids) && ids.length > 0 && new Set(ids).size === ids.length
    && ids.every(id => rows.some(candidate => candidate.id === id && !candidate.withheld
      && candidate.systemId === row.systemId && candidate.endpointType === row.endpointType))
    && [row.lrPositive, row.lrNegative].every(lr => lr?.value === null && lr.notReported === false
      && lr.ciLow === undefined && lr.ciHigh === undefined);
}

// Deduplicate only identical metadata, not findings with merely similar labels or sources.
export function packFindings(findings: PhysicalFinding[]): PhysicalCatalog {
  const groups: Common[] = [];
  const byContent = new Map<string, number>();
  const rows = findings.map(({ id, findingLabel, lrPositive, lrNegative, pretestRange, ...common }): [number, Specific] => {
    const key = JSON.stringify(common);
    let group = byContent.get(key);
    if (group === undefined) {
      group = groups.push(common) - 1;
      byContent.set(key, group);
    }
    return [group, { id, findingLabel, lrPositive, lrNegative, pretestRange }];
  });
  return { groups, rows };
}

export function unpackFindings({ groups, rows }: PhysicalCatalog): PhysicalFinding[] {
  return rows.map(([index, fields]) => ({
    ...groups[index],
    source: { ...groups[index].source },
    ...fields,
  }));
}
