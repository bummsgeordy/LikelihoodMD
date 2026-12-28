import { symptoms, symptomBands } from "./data/thyroidSymptoms";
import { formatPercent, parseProbabilityPercent, posttestProbability } from "./lib/calculations";
import { element } from "./ui/dom";
import { drawSingleNomogramOnCanvas, prepareNomogramPrint } from "./ui/renderNomogram";

const at = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const prior = at<HTMLInputElement>("prior");
const slider = at<HTMLInputElement>("priorSlider");
const select = at<HTMLSelectElement>("symptom");
const chart = at<HTMLCanvasElement>("symptomChart");
const decimal = new Intl.NumberFormat("de-DE", { minimumFractionDigits: 2, maximumFractionDigits: 3 });
const n = (value: number) => decimal.format(value);
let grouped = false;
let present = true;
let band = 0;

for (const core of [true, false]) {
  const group = element("optgroup");
  group.label = core ? "13 Symptome des Scores" : "21 weitere Merkmale · nicht im Score";
  symptoms.forEach((s, i) => {
    if (s.core === core) group.append(new Option(s.label, String(i)));
    if (core && s.core) at("symptomList").append(element("li", s.label));
  });
  select.append(group);
}

const bandButtons = symptomBands.map(({ label, ratio }, i) => {
  const button = element("button");
  button.append(element("span", label + " Symptome"), element("strong"), element("span", "LR " + n(ratio[0])));
  button.onclick = () => { band = i; render(); };
  at("bands").append(button);
  return button;
});

function render() {
  const percent = parseProbabilityPercent(prior.value);
  const valid = percent !== null && percent > 0 && percent < 100;
  const p = valid ? percent / 100 : NaN;
  const post = (ratio: number) => formatPercent(posttestProbability(p, ratio));
  prior.setAttribute("aria-invalid", String(!valid));
  if (valid) {
    slider.value = String(percent);
    slider.setAttribute("aria-valuetext", formatPercent(p));
  }
  at("priorError").hidden = valid;
  at("estimate").hidden = at("intervalNote").hidden = chart.hidden = !valid;
  at("singleMode").setAttribute("aria-pressed", String(!grouped));
  at("bandMode").setAttribute("aria-pressed", String(grouped));
  at("singlePanel").hidden = grouped;
  at("bandPanel").hidden = !grouped;

  const symptom = symptoms[Number(select.value)];
  const group = symptomBands[band];
  const [ratio, low, high] = grouped ? group.ratio : present ? symptom.yes : symptom.no;
  if (grouped) {
    at("selectedTitle").textContent = group.label + " von 13 Symptomen";
    bandButtons.forEach((button, i) => {
      button.setAttribute("aria-pressed", String(i === band));
      button.querySelector("strong")!.textContent = post(symptomBands[i].ratio[0]);
    });
  } else {
    at("selectedTitle").textContent = symptom.label + (present ? " · vorhanden" : " · fehlt");
    for (const positive of [true, false]) {
      const button = at(positive ? "present" : "absent");
      const [lr] = positive ? symptom.yes : symptom.no;
      button.setAttribute("aria-pressed", String(present === positive));
      button.querySelector("strong")!.textContent = post(lr);
      button.querySelector("span")!.textContent = (positive ? "LR+ " : "LR− ") + n(lr);
    }
    const [dor, min, max] = symptom.dor;
    at("observations").textContent = "Angegeben von " + symptom.cases + " % der Erkrankten und " + symptom.controls +
      " % der Kontrollen. DOR " + n(dor) + " (95%-KI " + n(min) + "–" + n(max) + "). " +
      (symptom.core ? "" : "Nicht Teil des Scores. Nach Korrektur für Mehrfachvergleiche kein gesicherter Unterschied.");
  }
  if (!valid) {
    at("estimate").textContent = "";
    chart.removeAttribute("aria-label");
    chart.textContent = "";
    return;
  }
  at("estimate").textContent = "LR " + n(ratio) + " (95%-KI " + n(low) + "–" + n(high) +
    ") · Nachtest " + post(ratio) + " (Spanne " + post(low) + " bis " + post(high) + ")." +
    (low <= 1 && high >= 1 ? " Das Intervall schließt LR 1 ein: Auch keine Veränderung ist vereinbar." : "");
  drawSingleNomogramOnCanvas(chart, { pretestProbability: p }, ratio, posttestProbability(p, ratio),
    ratio >= 1 ? "#167044" : "#ad4a0b", ratio >= 1 ? "positive" : "negative", { direction: "none" });
}

function reset() {
  prior.value = prior.defaultValue;
  select.value = String(symptoms.findIndex(s => s.label === "Müdigkeit"));
  grouped = false;
  present = true;
  band = 0;
  render();
}

let frame = 0;
function schedule() {
  if (!frame) frame = requestAnimationFrame(() => { frame = 0; render(); });
}
at("singleMode").onclick = () => { grouped = false; render(); };
at("bandMode").onclick = () => { grouped = true; render(); };
at("present").onclick = () => { present = true; render(); };
at("absent").onclick = () => { present = false; render(); };
at("resetStudy").onclick = reset;
prior.oninput = schedule;
slider.oninput = () => {
  const percent = Math.max(0.1, Math.min(99.9, Math.round(slider.valueAsNumber * 10) / 10));
  prior.value = String(percent).replace(".", ",");
  schedule();
};
select.onchange = render;
at("thyroidModel").hidden = false;
reset();
new ResizeObserver(schedule).observe(chart);
prepareNomogramPrint(render);
window.addEventListener("pageshow", render);
