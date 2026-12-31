import "../physicalExam.css";
import { sortedFindings, type Order } from "../app/lrComparison";
import { attachProbabilityPlot, sortControls } from "./lrComparison";
import {
  Activity,
  ArrowLeft,
  ArrowUp,
  BookOpen,
  ChartNoAxesColumn,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  CircleMinus,
  Droplet,
  HeartPulse,
  LayoutGrid,
  Microscope,
  ScanLine,
  Search,
  Wind,
  X,
  createElement,
  type IconNode,
} from "lucide";
import catalog from "virtual:physical-catalog";
import { unpackFindings } from "../lib/physicalCatalog";
import { respiratory, searchCases } from "../app/caseIndex";
import { caseLink, caseLinks } from "./caseLinks";
import { physicalContext } from "../app/physicalContext";
import conditions from "../data/physical-conditions.json";
import systems from "../data/physical-systems.json";
import type { PhysicalFinding } from "../types";
import {
  createFindingSearch,
  effusionGroup,
  findingParts,
  findingResult,
  formatPhysicalPretestRange,
  groupFindings,
  physicalTarget,
  physicalSourceCitation,
} from "../app/physicalExam";
import {
  describeResult,
  decimalInput,
  formatPercent,
  formatRatio,
  isProbability,
  parseProbabilityPercent,
} from "../lib/calculations";
import { element as el, sourceLink } from "./dom";
import { drawSingleNomogramOnCanvas, prepareNomogramPrint, printingNomograms } from "./renderNomogram";

export { conditions, systems };
export const findings = unpackFindings(catalog);
const topics = new Map(conditions.map((topic) => [topic.id, topic]));
const regions = new Map(systems.map((system) => [system.id, system]));
const symbols: Record<string, IconNode> = {
  "vitalzeichen-akut": Activity,
  "endokrinologie-diabetologie": Microscope,
  "lunge-thorax": Wind,
  "herz-kreislauf": HeartPulse,
  abdomen: ScanLine,
  "gefaesse-thrombose": Droplet,
};
const icon = (node: IconNode) =>
  createElement(node, { "aria-hidden": "true", width: "18", height: "18" });
const sides = ["Positive", "Negative"] as const;
const signs = ["LR+", "LR−"];
const labels = ["Kriterium erfüllt", "Nicht erfüllt"];
const colors = ["#167044", "#a4480a"];

function button(name: string, style: string, click: () => void) {
  const b = el("button", name, style);
  b.type = "button";
  b.addEventListener("click", click);
  return b;
}

function findingRow(
  finding: PhysicalFinding,
  select: () => void,
  context?: string,
) {
  const row = button("", "exam-row", select);
  row.dataset.finding = finding.id;
  const text = el("span", "", "exam-row-text");
  text.append(el("strong", findingParts(finding).name));
  if (context) {
    const prefix = finding.endpointType === "prognosis" && !context.startsWith("Prognose") ? "Prognose: " : "";
    text.append(el("small", prefix + context));
  }
  row.append(text);
  [finding.lrPositive, finding.lrNegative].forEach((lr, i) => {
    const value = lr.value == null || lr.notReported ? null : decimalInput(lr.value);
    const unavailable = finding.withheld ? "zurückgestellt" : "nicht berichtet";
    const cell = el("span", value ?? "–", "exam-lr");
    cell.setAttribute(
      "aria-label",
      signs[i] + " " + (value ?? unavailable),
    );
    if (!value) cell.title = unavailable;
    row.append(cell);
  });
  row.append(icon(ChevronRight));
  return row;
}

function comparisonRow(finding: PhysicalFinding, select: () => void) {
  const row = findingRow(finding, select);
  row.dataset.target = physicalTarget(finding);
  const { lrPositive, lrNegative } = findingResult(finding, NaN);
  return attachProbabilityPlot(row, [lrPositive, lrNegative]);
}

function listHeading(title: string) {
  const h = el("div", "", "exam-list-heading");
  h.append(el("span", title), el("span", "LR+"), el("span", "LR−"));
  return h;
}

type PriorSource = "illustrative" | "manual" | "restored" | "unset";

export function mountPhysicalExam(
  root: HTMLElement,
  onChange: (finding: PhysicalFinding, percent: number | null, source: PriorSource) => void,
) {
  const search = createFindingSearch(findings, conditions, systems);
  const compact = matchMedia("(max-width: 900px)");
  let selected = findings[0];
  let percent: number | null = null;
  let direction = 0;
  let order: Order = "context";
  let source: PriorSource = "unset";
  let frame = 0;
  let comparisons: ReturnType<typeof comparisonRow>[] = [];
  let regionId = "";
  let previousQuery = "";

  root.classList.add("exam");
  // Only the static scaffold uses HTML; all clinical content is inserted as text.
  root.innerHTML = `
    <div class="exam-side">
      <section class="exam-pick" aria-label="Befundauswahl">
        <div class="exam-between">
          <h2><label for="physicalSearch">Befund suchen</label></h2>
          <span id="physicalCount"></span>
        </div>
        <div class="exam-search">
          <input type="search" id="physicalSearch" placeholder="Befund, Erkrankung oder Kürzel" autocomplete="off" spellcheck="false" aria-controls="physicalMatches">
        </div>
        <div id="physicalMatches" hidden></div>
        <details id="physicalRegions">
          <summary>Körpersysteme</summary>
          <div class="exam-systems"></div>
          <div id="physicalQuestions" hidden></div>
        </details>
      </section>
      <section class="exam-compare" id="physicalCompare" tabindex="-1" aria-labelledby="physicalCompareTitle">
        <div class="exam-between">
          <h2 id="physicalCompareTitle">LR-Vergleich</h2>
          <button type="button" class="exam-link exam-up">Nomogramm</button>
        </div>
        <h3 id="physicalTopic"></h3>
        <div class="exam-key">
          <span>Prätest <b id="physicalBaseline"></b></span><span>Erfüllt</span><span>Nicht erfüllt</span>
        </div>
        <div id="physicalListHead"></div>
        <div class="exam-scroll" id="physicalRows"></div>
        <p>Jeder Befund wird einzeln betrachtet. Unterschiedliche Zielgrößen und Studiengruppen sind nicht direkt vergleichbar.</p>
      </section>
    </div>
    <section class="exam-detail" id="physicalDetail" aria-labelledby="physicalFindingHint" tabindex="-1">
      <div class="exam-between">
        <div class="exam-path" id="physicalPath"></div>
        <button type="button" class="exam-link exam-down">LR-Vergleich</button>
      </div>
      <h2 id="physicalFindingHint"></h2>
      <a id="examHistory" href="../rechner/hypothyreose/" hidden>Anamnese: Wie stark sprechen Beschwerden für eine Hypothyreose?</a>
      <p class="exam-context" id="physicalContext" hidden></p>
      <div id="physicalRelated"></div>
      <div id="physicalCalculation">
      <div class="exam-prior">
        <label for="physicalPretestNumber">Prätestwahrscheinlichkeit</label>
        <input id="physicalPretestRange" type="range" min="0" max="100" step="any" aria-label="Prätestwahrscheinlichkeit in Prozent" aria-describedby="physicalPretestHint">
        <div><input id="physicalPretestNumber" type="text" inputmode="decimal" autocomplete="off" aria-label="Prätestwahrscheinlichkeit in Prozent" aria-describedby="physicalPretestHint"> %</div>
        <p class="exam-note" id="physicalPretestHint"></p>
      </div>
      <button type="button" class="exam-link" id="physicalDemo">Lehrbeispiel mit 20 %</button>
      <p class="exam-alert" role="status" hidden></p>
      <div class="exam-between">
        <h3 id="physicalNomogramTitle">Nomogramm</h3>
        <span id="physicalPretestValue"></span>
      </div>
      <div class="exam-charts"></div>
      </div>
      <details class="exam-source">
        <summary>Befund, Evidenz und Quelle</summary>
        <p id="physicalInterpretation"></p>
        <div id="physicalDetails"></div>
        <div id="physicalMethod">
          <p>LR+ gilt, wenn das Kriterium erfüllt ist. Bei „Puls nicht tastbar“ gilt daher LR+ beim fehlenden und LR− beim tastbaren Puls.</p>
          <p>Für natürliche Häufigkeiten pro 1.000 Personen fehlen hier direkte Angaben zu Sensitivität und Spezifität.</p>
        </div>
      </details>
      <p class="exam-credit"></p>
    </section>`;
  const at = <T extends HTMLElement = HTMLElement>(selector: string) =>
    root.querySelector<T>(selector)!;
  const query = at<HTMLInputElement>("#physicalSearch");
  const matches = at("#physicalMatches");
  const regionPicker = at<HTMLDetailsElement>("#physicalRegions");
  const questions = at("#physicalQuestions");
  const comparison = at("#physicalCompare");
  const list = at("#physicalRows");
  const detail = at("#physicalDetail");
  const range = at<HTMLInputElement>("#physicalPretestRange");
  const input = at<HTMLInputElement>("#physicalPretestNumber");
  const alert = at(".exam-alert");
  const charts = at(".exam-charts");
  const count = at("#physicalCount");
  at("#physicalTopic").after(sortControls((next) => {
    order = next;
    showComparison();
    setSelection(selected, percent);
  }));
  count.setAttribute("role", "status");
  const clear = button("", "exam-clear", resetSearch);
  clear.title = "Suche leeren";
  clear.setAttribute("aria-label", clear.title);
  clear.append(icon(X));
  clear.hidden = true;
  at(".exam-search").prepend(icon(Search));
  at(".exam-search").append(clear);
  regionPicker.open = !compact.matches;
  const summary = at("#physicalRegions summary");
  summary.prepend(icon(LayoutGrid));
  summary.append(el("span", conditions.length + " Fragen"), icon(ChevronDown));
  at(".exam-source summary").prepend(icon(BookOpen));
  at(".exam-source summary").append(icon(ChevronDown));
  at(".exam-credit").append(
    sourceLink(
      "McGee’s Evidence-Based Physical Diagnosis, 6. Auflage",
      "https://shop.elsevier.com/books/mcgees-evidence-based-physical-diagnosis/mcgee/978-0-443-25013-2",
    ),
    ". Lehrmaterial, fachliche Einzelprüfung ausstehend. Für die Untersuchungstechnik empfehlen wir das Original.",
  );

  function moveTo(target: HTMLElement) {
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: "start" });
  }
  const up = at("button.exam-up");
  const down = at("button.exam-down");
  const upLabel = el("span", up.textContent ?? "");
  up.replaceChildren(upLabel, icon(ArrowUp));
  down.prepend(icon(ChartNoAxesColumn));
  up.onclick = () => moveTo(detail);
  down.onclick = () => moveTo(comparison);

  function choose(
    finding: PhysicalFinding,
    origin: "search" | "question" | "list",
  ) {
    const queryText = query.value.trim();
    if (queryText) previousQuery = queryText;
    if (document.activeElement === query) query.blur();
    query.value = "";
    regionId = "";
    questions.hidden = true;
    regionPicker.open = false;
    showResults();
    if (physicalTarget(finding) !== physicalTarget(selected)) {
      percent = null;
      source = "unset";
    }
    setSelection(finding, percent);
    onChange(selected, percent, source);
    if (finding.withheld) moveTo(detail);
    else if (compact.matches) moveTo(origin === "question" ? comparison : detail);
    else if (origin !== "list") {
      const active = list.querySelector<HTMLButtonElement>(
        '[aria-pressed="true"]',
      );
      if (active) {
        const offset =
          active.getBoundingClientRect().top - list.getBoundingClientRect().top;
        if (offset < 36 || offset + active.offsetHeight > list.clientHeight)
          list.scrollTop += offset - 36;
        active.focus({ preventScroll: true });
      }
    }
  }

  function showResults() {
    const text = query.value.trim();
    matches.hidden = !text;
    clear.hidden = !query.value;
    regionPicker.hidden = !!text;
    comparison.hidden = !!text || (!questions.hidden && regionPicker.open);
    down.hidden = comparison.hidden;
    detail.hidden = comparison.hidden;
    root.classList.toggle("exam-browsing", detail.hidden);
    const hits = text ? search(text) : findings;
    count.textContent = hits.length + (text ? " Treffer" : " Befunde");
    matches.replaceChildren();
    if (!text) {
      scheduleDraw();
      return;
    }
    const themes = searchCases(text);
    if (themes.length) {
      matches.append(caseLinks(themes, true));
      count.textContent = themes.length + (themes.length === 1 ? " Frage" : " Fragen") +
        " · " + hits.length + (hits.length === 1 ? " Befund" : " Befunde");
    }
    if (!hits.length) {
      matches.append(
        el("p", themes.length
          ? "Kein gleich definierter Einzelbefund mit eigener LR. Die Praxisfrage erläutert die Abgrenzung."
          : "Kein Treffer. Anderen Begriff oder ein Kürzel versuchen."),
      );
      return;
    }
    const results = el("div", "", "exam-scroll");
    matches.append(listHeading("Befund und Fragestellung"), results);
    // Keep broad queries usable without constructing hundreds of rows on each keystroke.
    let shown = 0;
    function more() {
      const start = shown;
      shown = Math.min(shown + 40, hits.length);
      const slice = hits.slice(start, shown);
      for (const finding of slice) {
        const { endpoint } = findingParts(finding);
        const topic = topics.get(finding.conditionId)!.label;
        const context =
          endpoint && !endpoint.startsWith(topic)
            ? topic + " · " + endpoint
            : (endpoint ?? topic);
        results.append(
          findingRow(finding, () => choose(finding, "search"), context),
        );
      }
      if (shown < hits.length) {
        const next = button("Weitere Treffer", "exam-more", () => {
          next.remove();
          more();
          results
            .querySelectorAll<HTMLButtonElement>(".exam-row")
            [start + slice.length]?.focus();
        });
        results.append(next);
      }
    }
    more();
  }
  function resetSearch() {
    query.value = "";
    previousQuery = "";
    showResults();
    query.focus();
  }
  query.onfocus = () => {
    if (!query.value && previousQuery) {
      query.value = previousQuery;
      query.select();
      showResults();
    }
  };
  query.oninput = showResults;
  query.onkeydown = (event) => {
    if (event.isComposing) return;
    if (event.key === "Escape") resetSearch();
    if (event.key === "ArrowDown" || event.key === "Enter") {
      event.preventDefault();
      const first = matches.querySelector<HTMLElement>("a, button");
      if (event.key === "ArrowDown") first?.focus();
      else first?.click();
    }
  };
  matches.onkeydown = (event) => {
    if (event.key === "Escape") resetSearch();
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const items = [...matches.querySelectorAll<HTMLElement>("a, button")];
      const index = items.findIndex(item => item === document.activeElement);
      const sibling = items[index + (event.key === "ArrowDown" ? 1 : -1)];
      if (sibling instanceof HTMLElement) sibling.focus();
      else if (event.key === "ArrowUp") query.focus();
    }
  };
  function updateRegions() {
    for (const tile of root.querySelectorAll<HTMLButtonElement>(".exam-system"))
      tile.setAttribute(
        "aria-pressed",
        String(tile.dataset.system === (regionId || selected.systemId)),
      );
  }
  function showRegion(id: string) {
    previousQuery = "";
    regionId = id === regionId ? "" : id;
    questions.hidden = !regionId;
    questions.replaceChildren();
    updateRegions();
    showResults();
    if (!regionId) return;
    const back = button("Zum LR-Vergleich", "exam-link", () => {
      showRegion(id);
      moveTo(comparison);
    });
    back.prepend(icon(ArrowLeft));
    const links = el("div", "", "exam-scroll");
    const entries = conditions
      .filter((c) => c.systemId === id)
      .sort((a, b) => a.label.localeCompare(b.label, "de"));
    for (const topic of entries) {
      const groups = groupFindings(findings, topic);
      const n = groups.reduce((sum, [, group]) => sum + group.length, 0);
      if (!n) continue;
      const link = button(topic.label, "exam-question", () => {
        choose(
          topic.id === selected.conditionId ? selected : groups[0][1][0],
          "question",
        );
      });
      link.append(
        el("small", n + (n === 1 ? " Befund" : " Befunde")),
        icon(ChevronRight),
      );
      links.append(link);
    }
    questions.append(back);
    if (id === "lunge-thorax") {
      questions.append(el("h3", "Ambulante Pneumologie"), caseLinks(respiratory), el("h3", "Einzelbefunde nach Thema"));
    }
    questions.append(links);
  }
  for (const system of systems) {
    const tile = button("", "exam-system", () => showRegion(system.id));
    tile.dataset.system = system.id;
    const text = el("span", system.label);
    const n = conditions.filter((c) => c.systemId === system.id).length;
    const size = findings.filter((f) => f.systemId === system.id).length;
    text.append(el("small", `${n} Fragen · ${size} Befunde`));
    tile.append(icon(symbols[system.id] ?? Activity), text);
    at(".exam-systems").append(tile);
  }
  regionPicker.ontoggle = () => {
    if (!regionPicker.open && regionId) showRegion(regionId);
  };

  function showComparison() {
    const topic = topics.get(selected.conditionId)!;
    at("#physicalTopic").textContent = topic.label;
    comparisons = [];
    list.replaceChildren();
    const groups = groupFindings(findings.filter(f => !f.withheld), topic);
    for (const [endpoint, group] of groups) {
      if (groups.length > 1 || endpoint !== topic.label) {
        const prefix = group[0].endpointType === "prognosis" ? "Prognose: " : "";
        list.append(el("h4", prefix + endpoint, "exam-group"));
      }
      for (const finding of sortedFindings(group, order)) {
        const item = comparisonRow(finding, () => choose(finding, "list"));
        comparisons.push(item);
        list.append(item.row);
      }
    }
    at("#physicalListHead").replaceChildren(
      listHeading(
        `${comparisons.length} ${comparisons.length === 1 ? "Befund" : "Befunde"} · Posttest 0–100 %`,
      ),
    );
    list.scrollTop = 0;
  }

  const panels = sides.map((suffix, index) => {
    const tab = button("", "exam-outcome", () => {
      direction = index;
      draw();
    });
    const label = el("span", labels[index]);
    label.prepend(icon(index ? CircleMinus : CircleCheck));
    const output = el("b");
    output.id = "physicalPost" + suffix + "Value";
    const lr = el("strong");
    lr.id = "physicalLr" + suffix;
    const caption = el("small");
    tab.append(label, output, lr, caption);
    const canvas = el("canvas");
    canvas.id = "physicalNomogram" + suffix;
    canvas.setAttribute("role", "img");
    tab.setAttribute("aria-controls", canvas.id);
    const message = el("p", "", "exam-unavailable");
    charts.append(tab, canvas, message);
    return { tab, lr, output, caption, canvas, message };
  });

  function describe() {
    const topic = topics.get(selected.conditionId)!;
    const system = regions.get(selected.systemId)!;
    at("#physicalPath").replaceChildren(
      icon(symbols[system.id] ?? Activity),
      el("span", system.label),
      icon(ChevronRight),
      el("strong", topic.label),
    );
    at("#physicalFindingHint").textContent = selected.findingLabel;
    at("#examHistory").hidden = selected.conditionId !== "hypothyreose";
    const isPrognosis = selected.endpointType === "prognosis";
    const priorLabel = isPrognosis ? "Ausgangsrisiko" : "Prätestwahrscheinlichkeit";
    at('label[for="physicalPretestNumber"]').textContent = priorLabel;
    input.setAttribute("aria-label", priorLabel + " in Prozent");
    range.setAttribute("aria-label", priorLabel + " in Prozent");
    const related = at("#physicalRelated");
    related.replaceChildren();
    at("#physicalCalculation").hidden = !!selected.withheld;
    at("#physicalMethod").hidden = !!selected.withheld;
    upLabel.textContent = selected.withheld ? "Zur Einordnung" : "Nomogramm";
    for (const id of selected.withheld?.alternatives ?? []) {
      const alternative = findings.find(f => f.id === id);
      if (alternative) related.append(button(alternative.findingLabel, "exam-link", () => {
        choose(alternative, "list");
        moveTo(detail);
      }));
    }
    if (effusionGroup(selected)) related.append(caseLink("pleuraerguss", true));
    if (/rasselgeräusch/i.test(selected.findingLabel)) related.append(caseLink("knisterrasseln", true));
    if (selected.conditionId === "copd" || selected.id.includes("early-inspiratory") ||
        selected.findingLabel.startsWith("Atemgeräusch-Score")) related.append(caseLink("obstruktion"));
    const { hint, comparison } = physicalContext(selected);
    const contextNote = at("#physicalContext");
    contextNote.hidden = !hint;
    contextNote.textContent = hint ?? "";
    const details = at("#physicalDetails");
    details.replaceChildren(
      el("p", physicalSourceCitation(selected) + "."),
      el("p", selected.limitations),
    );
    if (comparison) {
      const paragraph = el("p");
      paragraph.append(el("strong", "Zum Vergleich: "), comparison.note, " ",
        sourceLink(comparison.title, comparison.url));
      details.append(paragraph);
    }
    [selected.lrPositive, selected.lrNegative].forEach((ratio, i) => {
      const panel = panels[i];
      panel.lr.textContent =
        signs[i] +
        " " +
        (ratio.notReported || ratio.value == null
          ? "nicht berichtet"
          : formatRatio(ratio.value));
      panel.caption.textContent =
        ratio.ciLow != null && ratio.ciHigh != null
          ? `95 %-KI: ${decimalInput(ratio.ciLow)}–${decimalInput(ratio.ciHigh)}`
          : "";
    });
    if (selected.lrNegative.notReported) direction = 0;
    if (selected.lrPositive.notReported) direction = 1;
  }

  function draw() {
    if (!root.getClientRects().length) return;
    const p = percent == null ? NaN : percent / 100;
    const result = findingResult(selected, p);
    at("#physicalInterpretation").textContent = selected.withheld ? "" : describeResult(
      result,
      ...labels,
    );
    const valid = isProbability(p);
    const singleChart = compact.matches && !printingNomograms();
    const invalid = !valid && !!input.value;
    alert.hidden = valid && p !== 0 && p !== 1;
    alert.textContent = !valid
      ? invalid ? "Bitte eine Wahrscheinlichkeit von 0 bis 100 % eingeben."
        : "Keine Annahme für dieses Ziel. Wert eingeben oder Lehrbeispiel wählen."
      : alert.hidden ? "" : "Bei 0 oder 100 % kann keine endliche positive LR die Annahme ändern.";
    input.setAttribute("aria-invalid", String(invalid));
    at("#physicalDemo").hidden = valid;
    at("#physicalPretestHint").textContent =
      (source === "manual" ? "Eigene Annahme." : source === "illustrative" ? "Lehrbeispiel, keine Prävalenz."
        : source === "restored" ? "Früherer Wert, Herkunft unklar. Bitte prüfen." : "Prätest offen.") +
      " Studienbereich laut Buch: " + formatPhysicalPretestRange(selected) + ".";
    range.setAttribute("aria-valuetext", valid ? formatPercent(p) : "Nicht festgelegt");
    range.dataset.unset = String(!valid);
    if (!valid) range.value = "0";
    if (valid && Number(range.value) !== percent) range.value = String(percent);
    at("#physicalPretestValue").textContent =
      (selected.endpointType === "prognosis" ? "Ausgangsrisiko " : "Prätest ") + formatPercent(p);
    at("#physicalBaseline").textContent = formatPercent(p);
    comparison.style.setProperty("--prior", (valid ? p * 100 : 0) + "%");
    for (const item of comparisons) {
      const separate = item.row.dataset.target !== physicalTarget(selected);
      item.row.classList.toggle("lr-without-prior", separate || !valid);
      item.update(p, separate);
    }
    panels.forEach(({ tab, output, canvas, message }, i) => {
      const lr = i ? result.lrNegative : result.lrPositive;
      const post = i
        ? result.postNegativeProbability
        : result.postPositiveProbability;
      const show = !singleChart || direction === i;
      const available = Number.isFinite(post);
      output.textContent = formatPercent(post);
      tab.setAttribute("aria-pressed", String(show));
      tab.disabled = !singleChart || !Number.isFinite(lr);
      canvas.hidden = !show || !available;
      if (!available) {
        canvas.getContext("2d")?.clearRect(0, 0, canvas.width, canvas.height);
        canvas.setAttribute("aria-label", valid ? "Für diese Richtung fehlt die LR." : "Vortestwert fehlt.");
      }
      message.hidden = available || !show || !valid;
      message.textContent = available
        ? ""
        : "Für diese Befundrichtung wurde keine LR berichtet.";
      if (show && available) {
        drawSingleNomogramOnCanvas(
          canvas,
          result,
          lr,
          post,
          colors[i],
          i ? "negative" : "positive",
          { direction: "none" },
        );
      }
    });
  }

  function setSelection(finding: PhysicalFinding, value: number | null) {
    const changed = !comparisons.length || finding.id !== selected.id;
    const newQuestion =
      !comparisons.length || selected.conditionId !== finding.conditionId;
    selected = finding;
    percent = finding.withheld ? null : value;
    if (changed || document.activeElement !== input)
      input.value = percent == null ? "" : decimalInput(percent);
    if (newQuestion) showComparison();
    if (changed) describe();
    updateRegions();
    for (const { row } of comparisons) {
      const active = row.dataset.finding === finding.id;
      row.setAttribute("aria-pressed", String(active));
      if (active && newQuestion && !compact.matches) {
        const offset =
          row.getBoundingClientRect().top - list.getBoundingClientRect().top;
        if (offset + row.offsetHeight > list.clientHeight)
          list.scrollTop = offset - 38;
      }
    }
    draw();
  }

  function scheduleDraw() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      draw();
    });
  }
  function changePercent(value: number | null, origin: PriorSource = "manual") {
    percent = value;
    source = percent == null ? "unset" : origin;
    onChange(selected, percent, source);
    scheduleDraw();
  }
  at("#physicalDemo").onclick = () => {
    input.value = "20";
    changePercent(20, "illustrative");
    input.focus({ preventScroll: true });
  };
  range.oninput = () => {
    const value = Number(range.value);
    input.value = decimalInput(value);
    changePercent(value);
  };
  input.oninput = () => changePercent(parseProbabilityPercent(input.value));
  input.onkeydown = (event) => {
    if (event.key === "Enter") input.blur();
  };
  new ResizeObserver(scheduleDraw).observe(charts);
  compact.addEventListener("change", scheduleDraw);
  prepareNomogramPrint(draw);
  showResults();
  return {
    captureSearch() {
      const current = { text: query.value, region: regionId, open: regionPicker.open, previousQuery, direction };
      return () => {
        query.value = current.text;
        regionPicker.open = current.open;
        if (regionId !== current.region) showRegion(current.region);
        previousQuery = current.previousQuery;
        direction = current.direction;
        showResults();
      };
    },
    clearSearch() {
      query.value = previousQuery = "";
      if (regionId) showRegion(regionId);
      showResults();
    },
    restore(id: string | undefined, percent: number | null, origin: PriorSource = "manual") {
      source = percent == null ? "unset" : origin;
      const saved = findings.find((f) => f.id === id);
      if (!saved) {
        percent = null;
        source = "unset";
      }
      const finding = saved ?? findings[0];
      if (selected.id !== finding.id) {
        query.value = previousQuery = "";
        if (regionId) showRegion(regionId);
        showResults();
      }
      setSelection(finding, percent);
    },
  };
}
