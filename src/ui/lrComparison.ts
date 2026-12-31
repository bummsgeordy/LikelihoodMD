import "../lrComparison.css";
import { comparisonGroups, type Order } from "../app/lrComparison";
import { formatPercent, formatRatio, isProbability, posttestProbability } from "../lib/calculations";
import type { DiagnosticTest, EvidenceProfile } from "../types";
import { element as el, sourceLink } from "./dom";

export function sortControls(change: (order: Order) => void) {
  const root = el("div", "", "lr-tools");
  const switches = el("div", "", "lr-sort");
  switches.setAttribute("role", "group");
  switches.setAttribute("aria-label", "Aussagekraft je Zielgröße sortieren");
  for (const order of ["context", "positive", "negative"] as const) {
    const b = el("button", order === "context" ? "Nach Fragestellung" : order === "positive" ? "Hohe LR+ zuerst" : "Niedrige LR− zuerst");
    b.type = "button";
    b.setAttribute("aria-pressed", String(order === "context"));
    b.onclick = () => {
      for (const item of switches.children)
        item.setAttribute("aria-pressed", String(item === b));
      change(order);
    };
    switches.append(b);
  }
  const guide = el("details");
  guide.append(
    el("summary", "Faustregel: LR+ > 10 spricht stark dafür, LR− < 0,1 stark dagegen"),
    el("p", "LR+ gilt für ein positives Ergebnis, LR− für ein negatives. Ein Test kann in einer oder beiden Richtungen stark sein. Die LR multipliziert die Odds, nicht die Prozentzahl. LR = 1 ändert nichts."),
    el("p", "Mäßiger Effekt: LR+ 5 bis 10 oder LR− 0,1 bis 0,2. Kleiner Effekt: LR+ 2 bis unter 5 oder LR− über 0,2 bis 0,5. Zwischen 0,5 und 2 meist geringer Effekt."),
    el("p", "Ein erfülltes Kriterium kann auch gegen die Erkrankung sprechen (LR+ < 1). Keine LR beweist allein die Diagnose. Sortiert wird nach der gewählten Richtung, nicht nach Studienqualität oder klinischer Testreihenfolge."),
    sourceLink("Jaeschke et al., JAMA 1994 · Orientierungswerte", "https://doi.org/10.1001/jama.271.9.703"),
  );
  root.append(switches, guide);
  return root;
}

export function attachProbabilityPlot(row: HTMLButtonElement, ratios: number[]) {
  const plot = el("span", "", "lr-plot");
  plot.setAttribute("aria-hidden", "true");
  const values = el("span", "", "lr-values");
  const markers = ratios.map((lr, i) => {
    const line = el("span", "", "lr-segment");
    const value = el("span");
    plot.append(line);
    values.append(value);
    return { line, value, lr, sign: i ? "LR−" : "LR+" };
  });
  row.append(plot, values);
  function update(pretest: number, separate = false) {
    plot.hidden = separate || !isProbability(pretest);
    for (const { line, value, lr, sign } of markers) {
      const post = separate ? Number.NaN : posttestProbability(pretest, lr);
      line.hidden = !isProbability(post);
      if (!line.hidden) {
        line.style.left = Math.min(pretest, post) * 100 + "%";
        line.style.width = Math.abs(post - pretest) * 100 + "%";
        line.classList.toggle("before", post < pretest);
      }
      value.textContent = separate ? (sign === "LR+" ? "Andere Ausgangslage · Profil öffnen" : "")
        : !Number.isFinite(lr)
        ? sign + " nicht berichtet"
        : !isProbability(post) ? (sign === "LR+" ? "Vortestwert fehlt" : "")
        : sign + " → " + formatPercent(post);
    }
  }
  return { row, update };
}

export function mountTestComparison(
  root: HTMLElement,
  select: (p: EvidenceProfile) => void,
  changePretest: (percent: number) => void,
) {
  const baseline = el("strong");
  const heading = el("div", "", "lr-heading");
  heading.append(el("h3", "LR-Vergleich"), baseline);
  const target = el("p", "", "lr-target");
  const slider = el("input");
  slider.type = "range";
  slider.min = "0";
  slider.max = "100";
  slider.step = "any";
  slider.setAttribute("aria-label", "Gemeinsame Prätestwahrscheinlichkeit in Prozent");
  slider.oninput = () => changePretest(slider.valueAsNumber);
  const rows = el("div", "", "lr-rows");
  const hint = el("p", "", "lr-hint");
  const legend = el("div", "", "lr-legend");
  legend.append(el("span","Prätest"), el("span","Positiv"), el("span","Negativ"), el("span","Posttest 0–100 %"));
  let order: Order = "context";
  let entries: ReturnType<typeof attachProbabilityPlot>[] = [];
  type Input = { tests: DiagnosticTest[]; profiles: EvidenceProfile[]; selected?: string; pretest: number; sharedTestIds?: Set<string> };
  let current: Input;
  const tools = sortControls(next => {
    order = next;
    update(current, true);
  });
  root.classList.add("lr-compare");
  root.append(heading, target, slider, tools, legend, rows, hint);
  function update(input: Input, force = false) {
    const {tests, profiles, selected, pretest} = input;
    const rebuild = force || !current ||
      tests.length !== current.tests.length || tests.some((t, i) => t !== current.tests[i] ||
        input.sharedTestIds?.has(t.id) !== current.sharedTestIds?.has(t.id)) ||
      profiles.length !== current.profiles.length || profiles.some((p, i) => p !== current.profiles[i]);
    current = input;
    if (rebuild) {
      const groups = comparisonGroups(tests, profiles, order);
      const included = new Set<string>();
      entries = [];
      rows.replaceChildren();
      target.textContent = tests[0]?.condition ?? "";
      const matches = (group: NonNullable<ReturnType<typeof groups.get>>) =>
        group.some(entry => input.sharedTestIds?.has(entry.test.id));
      for (const [label, group] of [...groups].sort((a, b) => Number(matches(b[1])) - Number(matches(a[1])))) {
        if (label) rows.append(el("h4", label));
        for (const {test, profile, lrPositive, lrNegative} of group) {
          included.add(profile.id);
          const row = el("button", "", "lr-test");
          row.type = "button";
          row.dataset.profile = profile.id;
          row.dataset.test = test.id;
          const name = el("span", "", "lr-test-name");
          name.append(el("strong", test.name), el("small", profile.label));
          row.append(name);
          for (const [i, lr] of [lrPositive, lrNegative].entries()) {
            const text = formatRatio(lr);
            row.append(el("b", (i ? "LR− " : "LR+ ") + text));
          }
          entries.push(attachProbabilityPlot(row, [lrPositive, lrNegative]));
          row.onclick = () => select(profile);
          const evidence = el("details");
          evidence.append(el("summary", "Population, Grenzwert und Quelle"),
            el("p", profile.population), el("p", profile.method + " · " + profile.cutoff),
            el("p", profile.limitations));
          for (const [sign, interval] of [["LR+", profile.lrPositiveInterval],["LR−", profile.lrNegativeInterval]] as const) {
            if (interval) evidence.append(el("p", sign+" · 95 %-KI: "+interval.low.toLocaleString("de-DE")+"–"+interval.high.toLocaleString("de-DE")));
          }
          for (const s of profile.sources) evidence.append(sourceLink(s.title, s.url));
          rows.append(row, evidence);
        }
      }
      const excluded = profiles.filter(p=>!included.has(p.id));
      if (excluded.length) {
        const other = el("details");
        other.append(el("summary", "Ohne berechenbares LR-Paar ("+excluded.length+")"));
        for (const p of excluded)
          other.append(el("p", p.label + ": " + (p.nonComputableReason ?? "Kein gültiges LR-Paar.")));
        rows.append(other);
      }
      slider.hidden = tools.hidden = legend.hidden = !entries.length;
      hint.textContent = entries.length
        ? "Gleicher Vortestwert nur für dieselbe Zielfrage. Sortierung innerhalb der Gruppen. Unterschiedliche Populationen und Grenzwerte begrenzen den Vergleich. Keine Testkette oder Empfehlung zur Testwahl."
        : "Für diese Fragestellung fehlt ein belastbares LR-Paar. Hier ist keine Rangfolge möglich.";
    }
    baseline.textContent = isProbability(pretest) ? "Prätest " + formatPercent(pretest) : "Prätest fehlt";
    slider.hidden = legend.hidden = !isProbability(pretest) || !entries.some(entry =>
      !input.sharedTestIds || input.sharedTestIds.has(entry.row.dataset.test!));
    slider.value = String(isProbability(pretest) ? pretest * 100 : 0);
    slider.setAttribute("aria-valuetext", baseline.textContent);
    rows.style.setProperty("--prior", (isProbability(pretest) ? pretest * 100 : 0) + "%");
    for (const entry of entries) {
      entry.row.setAttribute("aria-pressed", String(entry.row.dataset.profile === selected));
      const separate = input.sharedTestIds != null && !input.sharedTestIds.has(entry.row.dataset.test!);
      entry.row.classList.toggle("lr-without-prior", separate || !isProbability(pretest));
      entry.update(pretest, separate);
    }
  }
  return update;
}
