import {
  Activity, ChevronRight, HeartPulse, LayoutGrid, Microscope, ScanLine, Search,
  Stethoscope, TestTubeDiagonal, createElement, type IconNode,
} from "lucide";
import { groupConditions, searchCatalogue, testContext, type Hit } from "../app/testFinder";
import { contextLabels, dvtUltrasoundNote, type practiceIndex } from "../app/practice";
import { tryResolveLikelihoodRatios } from "../lib/calculations";
import type {
  ClinicalCondition, ClinicalContext, DiagnosticTest, EvidenceProfile, PracticeQuestion,
} from "../types";
import { element as el } from "./dom";
import { nativePicker } from "./nativePicker";
import { caseLinks } from "./caseLinks";
import { cases as practiceCases, findCase, respiratory, searchCases, type CaseId } from "../app/caseIndex";

const symbols: Record<string, IconNode> = {
  Nebenniere: Activity, Schilddrüse: ScanLine, "Hypophyse & Hormone": TestTubeDiagonal,
  Stoffwechsel: Microscope, "Herz & Gefäße": HeartPulse, Niere: Stethoscope,
};
const icon = (node: IconNode) =>
  createElement(node, { "aria-hidden": "true", width: "19", height: "19" });

const contextNames: Record<string, string> = {
  "primary-ai": "Primäre Form",
  "central-ai": "Zentrale Form",
  "steroid-recovery": "Nach Glukokortikoiden",
  "macs-context": "Zufallsbefund: MACS",
};

interface Selection {
  conditions: ClinicalCondition[];
  index: ReturnType<typeof practiceIndex>;
  questions: PracticeQuestion[];
  tests: DiagnosticTest[];
  profiles: EvidenceProfile[];
  choices: DiagnosticTest[];
  question?: PracticeQuestion;
  test: DiagnosticTest;
  context: ClinicalContext;
  setting: string;
}

function choice(label: string, secondary: string, handler: () => void) {
  const button = el("button");
  button.type = "button";
  const name = el("span", label);
  if (secondary) name.append(el("small", secondary));
  button.append(name);
  button.onclick = handler;
  return button;
}

export function mountTestFinder(
  host: HTMLElement,
  chooseCondition: (id: string, question?: PracticeQuestion) => void,
  chooseHit: (hit: Hit) => void,
  chooseContext: (context: ClinicalContext, question?: PracticeQuestion) => void,
  openCase: (id: CaseId, trigger: HTMLElement) => void,
) {
  const at = <T extends HTMLElement = HTMLElement>(id: string) => host.querySelector<T>("#" + id)!;
  const modes = host.querySelectorAll<HTMLButtonElement>("[data-finder]");
  const areas = at("finderAreas");
  const linked = at<HTMLDetailsElement>("finderCases");
  linked.append(caseLinks(respiratory));
  const search = at<HTMLInputElement>("testQuery");
  const hits = at("testHits");
  const rows = at("testRows");
  const testSelect = at<HTMLSelectElement>("testSelect");
  const question = at<HTMLSelectElement>("questionSelect");
  const condition = at<HTMLSelectElement>("conditionSelect");
  const context = at<HTMLSelectElement>("contextSelect");
  const density = at<HTMLButtonElement>("finderDensity");
  let mode = "areas";
  let compact = false;
  let input: Selection;

  const captions = Array.from(document.querySelectorAll<HTMLSelectElement>("#practicePanel select, #profileSelect"), nativePicker);

  function populateConditions() {
    condition.replaceChildren();
    for (const {label, members} of groupConditions(input.conditions)) {
      if (mode === "areas" && !members.some(c => c.id === input.test.conditionId)) continue;
      const group = el("optgroup");
      group.label = label;
      for (const c of members) group.append(new Option(c.label, c.id));
      condition.append(group);
    }
    condition.value = input.test.conditionId;
  }

  function layout() {
    for (const btn of modes)
      btn.setAttribute("aria-pressed", String(btn.dataset.finder === mode));
    areas.hidden = mode !== "areas";
    linked.hidden = mode !== "areas";
    at("finderSearch").hidden = mode !== "search";
    at("questionField").hidden = mode !== "questions";
    const searching = mode === "search" && !!search.value.trim();
    const browsing = searching || (linked.open && !linked.hidden);
    at("conditionField").hidden = mode === "questions" || browsing;
    host.closest("#calculatorGrid")!.classList.toggle("finding-test", browsing);
    const list = !compact || input.choices.length === 1;
    testSelect.hidden = list || browsing;
    rows.hidden = !list || browsing;
    density.hidden = input.choices.length < 2;
    density.textContent = list ? "Kompakt" : "Als Liste";
    at("testCount").parentElement!.hidden = browsing;
    for (const sync of captions) sync();
  }

  for (const btn of modes) btn.onclick = () => {
    mode = btn.dataset.finder!;
    if (mode !== "areas") linked.open = false;
    populateConditions();
    layout();
    if (mode === "search") search.focus();
  };
  linked.ontoggle = () => {
    if (!input) return;
    layout();
    for (const tile of areas.querySelectorAll<HTMLButtonElement>("button"))
      tile.setAttribute("aria-pressed", String(!linked.open && tile.dataset.current === "true"));
  };
  density.onclick = () => { compact = !compact; layout(); };

  function populateHits() {
    hits.replaceChildren();
    const count = at("matchCount");
    const query = search.value.trim();
    layout();
    if (!query) {
      count.textContent = "";
      return;
    }
    const results = searchCatalogue(query, input.index, input.questions, input.tests, input.profiles);
    const relevant = searchCases(query);
    const n = results.length + relevant.length;
    count.textContent = n
      ? n + " Treffer · keine diagnostische Rangfolge"
      : "Keine Treffer. Anderen Suchbegriff wählen.";
    if (relevant.length) hits.append(caseLinks(relevant, true));
    for (const hit of results) {
      const { test, profile, question, conditionId } = hit;
      const available = !test || testContext(test, input.questions, input.setting, input.question).allowed;
      const subtitle = test
        ? [test.condition, profile?.label, !available && "Nicht im gewählten Setting"].filter(Boolean).join(" · ")
        : question ? "Klinische Frage" : "Erkrankung";
      if (!available) {
        const reason = test?.id === "d-dimer-dvt" ? dvtUltrasoundNote(input.setting) : "";
        const fallback = test?.id.startsWith("d-dimer")
          ? "Bei dieser Ausgangslage zuerst die Bildgebung im Abklärungspfad prüfen."
          : "Die Population dieses Profils passt hier nicht.";
        const note = el("p", hit.label + ": " + subtitle + ". " + (reason || fallback), "finder-info");
        note.dataset.excluded = test!.id;
        hits.append(note);
        continue;
      }
      const item = choice(hit.label, subtitle, () => {
        search.value = "";
        search.blur();
        populateHits();
        chooseHit(hit);
      });
      if (test) item.dataset.test = test.id;
      else if (question) item.dataset.question = question.id;
      else item.dataset.condition = conditionId;
      item.append(icon(ChevronRight));
      hits.append(item);
    }
    hits.scrollTop = 0;
  }
  search.parentElement!.prepend(icon(Search));
  search.oninput = populateHits;
  search.onkeydown = event => {
    if (event.isComposing) return;
    if (event.key === "Escape") { search.value = ""; populateHits(); }
    const first = hits.querySelector<HTMLElement>("a, button:enabled");
    if (event.key === "Enter") first?.click();
    if (event.key === "ArrowDown" && first) {
      event.preventDefault();
      first.focus();
    }
  };

  // Two questions can share an occasion but lead to different tests (primary
  // versus central adrenal insufficiency). Keep both accessible in the area view.
  function populateContexts() {
    const related = input.questions.filter(q => q.conditionId === input.test.conditionId);
    context.replaceChildren();
    for (const id of Object.keys(contextLabels) as ClinicalContext[]) {
      const questions = related.filter(q => q.contexts.includes(id));
      if (!questions.length && id !== "suspicion" && id !== input.context) continue;
      if (questions.length < 2) {
        context.add(new Option(contextNames[questions[0]?.id] ?? contextLabels[id], id));
        continue;
      }
      for (const [i, q] of questions.entries()) {
        const option = new Option(contextNames[q.id] ?? q.label, i ? q.id : id);
        option.dataset.question = q.id;
        option.dataset.context = id;
        context.add(option);
      }
    }
    at("contextField").hidden = context.options.length < 2;
    context.value = Array.from(context.options).find(o => o.dataset.context === input.context &&
      o.dataset.question === input.question?.id)?.value ?? input.context;
  }
  context.onchange = () => {
    const {dataset, value} = context.selectedOptions[0];
    chooseContext((dataset.context ?? value) as ClinicalContext, input.questions.find(q => q.id === dataset.question));
  };
  question.onchange = () => {
    if (question.value.startsWith("praxis:")) {
      const destination = findCase(question.value.slice(7));
      question.value = input.question?.id ?? "condition:" + input.test.conditionId;
      for (const sync of captions) sync();
      if (destination) openCase(destination[0], question);
      return;
    }
    const q = input.questions.find(q => q.id === question.value);
    if (q) chooseCondition(q.conditionId, q);
    else chooseCondition(question.value.slice("condition:".length));
  };

  function update(selection: Selection) {
    input = selection;
    populateConditions();
    const {conditions, questions, test, choices, profiles} = input;
    const focused = document.activeElement;
    const focusedArea = areas.contains(focused);
    const focusedTest = rows.contains(focused);
    areas.replaceChildren();
    for (const {label, members} of groupConditions(conditions)) {
      const active = members.some(c => c.id === test.conditionId);
      const tile = choice(label, members.length + (members.length === 1 ? " Thema" : " Themen"),
        () => {
          linked.open = false;
          if (!active) chooseCondition(members[0].id);
        });
      tile.prepend(icon(symbols[label] ?? LayoutGrid));
      tile.dataset.current = String(active);
      tile.setAttribute("aria-pressed", String(active && !linked.open));
      areas.append(tile);
    }
    if (focusedArea) areas.querySelector<HTMLButtonElement>('[aria-pressed=true]')?.focus({preventScroll:true});

    const cases = el("optgroup");
    cases.label = "Klinische Fragen";
    for (const q of questions) cases.append(new Option(q.label, q.id));
    const diseases = el("optgroup");
    diseases.label = "Erkrankungen";
    for (const c of conditions) diseases.append(new Option(c.label, "condition:" + c.id));
    const examples = el("optgroup");
    examples.label = "Praxisfragen mit Beispielen";
    for (const [id,, title] of practiceCases) examples.append(new Option(title, "praxis:" + id));
    question.replaceChildren(cases, examples, diseases);
    question.value = input.question?.id ?? "condition:" + test.conditionId;
    at("questionIndication").textContent = input.question?.indication ?? "";
    populateContexts();

    rows.replaceChildren();
    at("testCount").textContent = choices.length === 1 ? "1 Verfahren" : choices.length + " Verfahren";
    for (const t of choices) {
      const sources = profiles.filter(p => p.testId === t.id);
      const numeric = sources.some(p => tryResolveLikelihoodRatios(p));
      const info = numeric ? "LR" : sources.some(p => p.calculationMode === "categorical")
        ? "Kategorien" : "Ablauf";
      const item = choice(t.name, "", () => {
        chooseHit({ test: t, label: t.name, conditionId: t.conditionId });
      });
      item.dataset.test = t.id;
      item.setAttribute("aria-pressed", String(t.id === test.id));
      item.append(el("small", info, numeric ? "has-lr" : ""), icon(ChevronRight));
      rows.append(item);
    }
    const selected = rows.querySelector<HTMLButtonElement>("[aria-pressed=true]");
    if (focusedTest) selected?.focus({preventScroll:true});
    populateHits();
    if (selected && !rows.hidden) {
      const top = selected.offsetTop;
      if (top < rows.scrollTop || top + selected.offsetHeight > rows.scrollTop + rows.clientHeight)
        rows.scrollTop = top;
    }
  }
  return {
    update,
    captureSearch() {
      const current = { mode, compact, text: search.value, open: linked.open, top: hits.scrollTop };
      return () => {
        mode = current.mode;
        compact = current.compact;
        search.value = current.text;
        linked.open = current.open;
        if (!input) return;
        populateConditions();
        populateHits();
        hits.scrollTop = current.top;
      };
    },
    reset(initialMode: "areas" | "questions" = "areas") {
      mode = initialMode;
      linked.open = false;
      search.value = "";
      compact = false;
      if (input) populateHits();
    },
  };
}
