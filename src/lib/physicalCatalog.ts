import type { PhysicalFinding } from "../types";

type Specific = Pick<PhysicalFinding, "id" | "findingLabel" | "lrPositive" | "lrNegative" | "pretestRange">;
type Common = Omit<PhysicalFinding, keyof Specific>;
export type PhysicalCatalog = { groups: Common[]; rows: [number, Specific][] };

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
