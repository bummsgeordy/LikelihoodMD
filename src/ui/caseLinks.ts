import { ChevronRight, createElement } from "lucide";
import { findCase, matchNote, type CaseEntry, type CaseId } from "../app/caseIndex";
import { element as el } from "./dom";

export function caseLink(id: CaseId, note = false) {
  const entry = findCase(id)!;
  const link = el("a", "", "case-link");
  link.href = "#praxis=" + id;
  const label = el("span", entry[2]);
  if (note) label.append(el("small", matchNote(id)));
  link.append(label, createElement(ChevronRight, { width: "18", height: "18", "aria-hidden": "true" }));
  return link;
}

export function caseLinks(entries: readonly CaseEntry[], note = false) {
  const links = el("div", "", "case-links");
  for (const [id] of entries) links.append(caseLink(id, note));
  return links;
}
