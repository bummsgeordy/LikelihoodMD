import type {
  ConditionGuidance,
  EvidenceProfile,
  FindingCategory,
  PracticeQuestion,
} from "../types";
import { element as el, sourceLink, textList } from "./dom";

export const findingLabels: Record<FindingCategory, string> = {
  normal: "Unauffällig",
  abnormal: "Auffällig",
  borderline: "Grenzwertig",
  discordant: "Widersprüchlich",
  uninterpretable: "Nicht verwertbar",
};
export function renderPractice(
  host: HTMLElement,
  current: PracticeQuestion | undefined,
  finding: FindingCategory | undefined,
  guidance: ConditionGuidance | undefined,
  onFinding: (f: FindingCategory | undefined) => void,
): void {
  host.replaceChildren();
  if (!current) {
    if (guidance) {
      const details = el("details");
      details.append(
        el("summary", "Indikation und Voraussetzungen"),
        el("p", guidance.summary),
        textList([...guidance.whenToTest, ...guidance.pitfalls]),
      );
      host.append(details);
    } else {
      host.append(
        el(
          "p",
          "Für diesen Anlass ist noch kein spezifischer Ablauf hinterlegt.",
          "muted",
        ),
      );
    }
    return;
  }
  const steps = el("div", "", "practice-steps");
  const indication = el("section");
  indication.append(el("h3", "1 · Wann testen?"), el("p", current.indication));
  const prerequisites = el("section");
  prerequisites.append(
    el("h3", "2 · Voraussetzungen"),
    textList(current.prerequisites),
  );
  const result = el("section");
  result.append(el("h3", "3 · Befund einordnen"));
  const resultLabel = el("label", "Befundkonstellation");
  const resultSelect = el("select");
  resultSelect.setAttribute("aria-label", "Befundkonstellation");
  resultLabel.append(resultSelect);
  resultSelect.add(new Option("Befund auswählen", ""));
  for (const [id, label] of Object.entries(findingLabels))
    resultSelect.add(new Option(label, id));
  resultSelect.value = finding ?? "";
  const interpretation = el("p", finding ? current.results[finding] : "");
  interpretation.setAttribute("role", "status");
  resultSelect.addEventListener("change", () => {
    const category = (resultSelect.value || undefined) as FindingCategory | undefined;
    interpretation.textContent = category ? current.results[category] : "";
    onFinding(category);
  });
  result.append(resultLabel, interpretation);
  const next = el("section");
  next.append(
    el("h3", "4 · Nächste Klärung"),
    el("p", current.reflection),
    el("p", current.burden, "muted"),
  );
  steps.append(indication, prerequisites, result, next);
  const details = el("details");
  details.append(el("summary", "Befund einordnen und nächste Schritte"), steps);
  host.append(details);
  const urgent = el("details", "", "practice-urgent");
  urgent.append(
    el("summary", "! Dringliche Konstellationen"),
    el("p", current.urgent),
  );
  const sources = el("details");
  sources.append(
    el(
      "summary",
      `${current.sources.length} Quellen · fachliche Freigabe offen`,
    ),
  );
  for (const source of current.sources) {
    const p = el("p");
    p.append(
      sourceLink(source.title, source.url),
      el("span", " · " + source.note),
    );
    sources.append(p);
  }
  host.append(urgent, sources);
}

export function renderProfileCategories(
  host: HTMLElement,
  profile: EvidenceProfile,
): void {
  host.replaceChildren();
  if (!profile.resultCategories?.length) return;
  const label = el("label", "Ergebniskategorie");
  const select = el("select");
  label.append(select);
  select.add(new Option("Kategorie auswählen", ""));
  for (const c of profile.resultCategories)
    select.add(new Option(c.label, c.id));
  const explanation = el("p");
  explanation.setAttribute("role", "status");
  select.addEventListener("change", () => {
    explanation.textContent =
      profile.resultCategories?.find((c) => c.id === select.value)
        ?.interpretation ?? "";
  });
  host.append(label, explanation);
}
