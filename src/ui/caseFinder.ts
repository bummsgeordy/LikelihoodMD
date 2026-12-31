import "../caseFinder.css";
import { findCase, searchCases, cases, type CaseId } from "../app/caseIndex";
import { caseLinks } from "./caseLinks";
import { element as el } from "./dom";
import { nativePicker } from "./nativePicker";

function requestedCase() {
  const parts = new URLSearchParams(location.hash.slice(1));
  if (!parts.has("praxis")) return undefined;
  return parts.size === 1 ? findCase(parts.get("praxis")) ?? null : null;
}

type ReferenceVisit = { show: () => void; restore: () => void };

export function mountCaseFinder(
  host: HTMLElement,
  prepare: (hash: string) => Promise<ReferenceVisit>,
  startCalculator: () => void,
) {
  const picker = el("details", "", "case-picker");
  const summary = el("summary", "Praxisfragen");
  summary.append(el("span", "z. B. Atemnot, Pleuraerguss oder Ferritin"));
  const controls = el("div", "", "case-filters");
  const label = el("label", "Frage oder Befund");
  const query = el("input");
  query.type = "search";
  query.autocomplete = "off";
  query.spellcheck = false;
  query.placeholder = "z. B. FEV₁";
  label.append(query);
  const scope = el("label", "Fachgebiet");
  const select = el("select");
  select.add(new Option("Alle Fachgebiete", ""));
  const fields = [...new Set(cases.map(item => item[1]))].sort((a,b) => a.localeCompare(b, "de"));
  for (const field of fields) select.add(new Option(field, field));
  scope.append(select);
  nativePicker(select);
  controls.append(label, scope);
  const results = el("div");
  const status = el("small");
  status.setAttribute("role", "status");
  function list() {
    const matches = searchCases(query.value, select.value);
    picker.classList.toggle("case-filtered", Boolean(query.value.trim() || select.value));
    status.textContent = matches.length
      ? (matches.length === 1 ? "1 Praxisfrage" : matches.length + " Praxisfragen") + " · Fallbeispiele für die ambulante Praxis"
      : "Keine passende Praxisfrage. Filter ändern oder die Praxisfragen für die direkte Befund- und Testsuche schließen.";
    results.replaceChildren(caseLinks(matches));
  }
  query.oninput = select.onchange = list;
  query.onkeydown = event => {
    if (event.isComposing) return;
    if (event.key === "Escape") {
      event.preventDefault();
      query.value = "";
      list();
    } else if (event.key === "ArrowDown" || event.key === "Enter") {
      event.preventDefault();
      const link = results.querySelector("a");
      if (event.key === "ArrowDown") link?.focus(); else link?.click();
    }
  };
  picker.append(summary, controls, status, results);
  picker.ontoggle = () => { if (picker.open && !status.textContent) list(); };
  host.closest("main")!.querySelector(".mode-tabs")!.addEventListener("click", event => {
    if (event.target instanceof Element && event.target.closest("button")) picker.open = false;
  });

  const panel = el("section", "", "case-panel");
  panel.setAttribute("aria-label", "Antwort zur Praxisfrage");
  panel.hidden = true;
  const back = el("button", "Zurück zur Auswahl", "secondary-button");
  back.type = "button";
  const content = el("div");
  const returnToCase = el("button", "Zurück zur Praxisfrage", "secondary-button");
  returnToCase.type = "button";
  returnToCase.hidden = true;
  returnToCase.onclick = () => history.back();
  panel.append(back, content);
  host.append(returnToCase, picker, panel);
  let origin: HTMLElement | null = null;
  let originLink: HTMLAnchorElement | null = null;
  let previousTop = 0;
  // null is a broken case address, undefined is the ordinary calculator.
  let current: CaseId | null | undefined;
  let request = 0;
  let visit: { from: CaseId; restore: () => void; pickerOpen: boolean } | undefined;
  // Keep the open example and its controls in this document, not in history or storage.
  const pages = new Map<CaseId, { page: HTMLElement; link: HTMLElement; top: number }>();
  const article = () => content.firstElementChild as HTMLElement | null;
  let lastControl: HTMLElement | null = null;
  // WebKit does not always focus a tapped button.
  content.addEventListener("click", event => {
    if (event.target instanceof Element) lastControl = event.target.closest("button, a, summary, input");
  });
  function remember(link: HTMLElement) {
    const page = article();
    if (current && page?.querySelector(".case-grid")) pages.set(current, { page, link, top: window.scrollY });
  }
  function returnFocus(target: HTMLElement, top: number) {
    target.focus({preventScroll: true});
    window.scrollTo(0, top);
    const rect = target.getBoundingClientRect();
    const header = document.querySelector(".site-header")?.getBoundingClientRect().bottom ?? 0;
    if (rect.top < header || rect.bottom > innerHeight)
      target.scrollIntoView({block: "nearest"});
  }

  async function display() {
    const entry = requestedCase();
    const reference = history.state?.caseReference;
    const id = entry ? entry[0] : entry;
    if (id !== undefined && visit) {
      visit.restore();
      picker.open = visit.pickerOpen;
      visit = undefined;
      returnToCase.hidden = true;
    }
    if (id === undefined && reference && current) {
      await openReference(reference, false);
      return;
    }
    if (id === current) return;
    const token = ++request;
    current = id;
    panel.hidden = entry === undefined;
    picker.hidden = !panel.hidden;
    host.closest("main")!.classList.toggle("reading-case", !panel.hidden);
    if (entry === null) {
      back.textContent = "Zur Auswahl";
      const error = el("p", "Diese Praxisfrage ist nicht verfügbar. Bitte eine Frage aus der Übersicht wählen.", "warning");
      error.setAttribute("role", "alert");
      content.replaceChildren(error);
      back.focus();
      return;
    }
    if (!entry) {
      startCalculator();
      content.replaceChildren();
      const replacement = originLink && Array.from(document.querySelectorAll<HTMLAnchorElement>("a.case-link"))
        .find(a => a.hash === originLink?.hash && a.getClientRects().length);
      const target = origin?.isConnected && origin.getClientRects().length ? origin : replacement || summary;
      returnFocus(target, previousTop);
      return;
    }
    back.textContent = history.state?.parentCase ? "Zurück zur vorherigen Frage" :
      history.state?.fromReference ? "Zurück zum Rechner" : "Zurück zur Auswahl";
    const cached = pages.get(entry[0]);
    if (cached) {
      content.replaceChildren(cached.page);
      returnFocus(cached.link, cached.top);
      return;
    }
    const page = el("div");
    const title = el("h2", entry[2]);
    title.tabIndex = -1;
    const message = el("p", "Beispiel wird geladen …");
    message.setAttribute("role", "status");
    page.append(title, message);
    content.replaceChildren(page);
    title.focus({ preventScroll: true });
    panel.scrollIntoView({ block: "start" });
    try {
      const { showCase } = await import("./caseDetail");
      if (request !== token) return;
      showCase(page, entry[0]);
      message.remove();
    } catch {
      if (request === token)
        message.textContent = "Diese Praxisfrage ist nicht verfügbar. Zur Auswahl zurückkehren oder bei bestehender Verbindung neu laden.";
    }
  }

  async function openReference(hash: string, push: boolean) {
    const token = ++request;
    try {
      const next = await prepare(hash);
      if (request !== token || !current) return;
      if (push) history.pushState({ caseReference: hash, referenceFrom: current }, "", location.pathname);
      visit = { from: history.state?.referenceFrom ?? current, restore: next.restore, pickerOpen: picker.open };
      picker.open = false;
      current = undefined;
      host.closest("main")!.classList.remove("reading-case");
      panel.hidden = true;
      picker.hidden = false;
      returnToCase.hidden = false;
      next.show();
    } catch {
      if (request !== token) return;
      const error = el("p", "Referenz nicht verfügbar. Das Beispiel bleibt geöffnet.", "warning");
      error.tabIndex = -1;
      error.setAttribute("role", "alert");
      content.querySelector("[role=alert]")?.remove();
      content.append(error);
      error.focus();
    }
  }

  // Only public slugs enter history. Search, controls and scroll origin remain in this document.
  function openCase(id: CaseId, trigger: HTMLElement) {
    if (visit?.from === id) {
      history.back();
      return;
    }
    if (!current && !visit) {
      pages.clear();
      origin = trigger;
      originLink = trigger instanceof HTMLAnchorElement ? trigger : null;
      previousTop = window.scrollY;
    } else remember(trigger);
    history.pushState({ practice: true, parentCase: current, fromReference: !!visit }, "", location.pathname + "#praxis=" + id);
    void display();
  }
  document.addEventListener("click", event => {
    const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a.case-link, a.case-reference") : null;
    if (!link || event.defaultPrevented || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (link.classList.contains("case-reference") && current) {
      event.preventDefault();
      remember(link);
      void openReference(link.hash, true);
      return;
    }
    const entry = findCase(link.hash.slice(8));
    if (!entry) return;
    event.preventDefault();
    openCase(entry[0], link);
  });
  back.onclick = () => {
    if (history.state?.practice) history.back();
    else {
      history.replaceState(null, "", location.pathname);
      picker.open = true;
      void display();
    }
  };
  // popstate precedes native scroll restoration; by hashchange the old position is lost.
  window.addEventListener("popstate", () => {
    const page = article();
    if (!current || !page) return;
    const focused = document.activeElement;
    const target = focused instanceof HTMLElement && page.contains(focused) ? focused :
      lastControl && page.contains(lastControl) ? lastControl : page.querySelector("h2");
    if (target) remember(target);
  });
  window.addEventListener("hashchange", display);
  void display();
  return openCase;
}
