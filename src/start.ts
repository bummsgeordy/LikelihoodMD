import { Activity, ArrowRight, ArrowUpRight, ArrowDown, ChevronRight, ClipboardCheck, HeartPulse, createIcons } from "lucide";
import { formatPercent, posttestProbability } from "./lib/calculations";
import { STORAGE_KEY } from "./lib/sessionKey";
import { examplePrior, simulationExample } from "./lib/simulationExample";

createIcons({
  icons: { Activity, ArrowRight, ArrowUpRight, ArrowDown, ChevronRight, ClipboardCheck, HeartPulse },
  nameAttr: "data-icon",
  attrs: { "aria-hidden": "true", width: "19", height: "19" },
});

const { positive, negative } = simulationExample;
const bars = document.getElementById("previewBars")!;
const priorField = document.querySelector<HTMLFieldSetElement>("#previewPrior")!;
const previewLink = document.querySelector<HTMLAnchorElement>("#previewLink")!;
const insight = document.getElementById("previewInsight")!;

function renderExample() {
  const prior = examplePrior(priorField.querySelector<HTMLInputElement>(":checked")!.value);
  const postPositive = posttestProbability(prior, positive);
  const postNegative = posttestProbability(prior, negative);
  bars.replaceChildren();
  for (const [label, probability, state] of [
    ["Vor dem Test", prior, "initial"],
    [`Positiver Test (LR+ ${positive.toLocaleString("de-DE")})`, postPositive, "positive"],
    [`Negativer Test (LR− ${negative.toLocaleString("de-DE")})`, postNegative, "negative"],
  ] as const) {
    const row = document.createElement("div");
    row.className = "preview-row " + state;
    const value = document.createElement("strong");
    value.textContent = formatPercent(probability);
    const bar = document.createElement("meter");
    bar.value = probability;
    bar.setAttribute("aria-hidden", "true");
    row.append(label, value, bar);
    bars.append(row);
  }
  const takeaway = prior === 0.01
    ? `Auch nach einem positiven Test bleibt die Erkrankung mit ${formatPercent(postPositive)} unwahrscheinlich.`
    : prior === 0.5
      ? `Trotz negativem Test bleibt hier eine Wahrscheinlichkeit von ${formatPercent(postNegative)}.`
      : `Ein positiver Test erhöht die Wahrscheinlichkeit auf ${formatPercent(postPositive)}. Die Erkrankung ist damit noch nicht bestätigt.`;
  insight.textContent = "Fiktives Beispiel: " + takeaway;
  previewLink.hash = prior === simulationExample.prior ? "" : prior === .5 ? "beispiel=gleichstand" : "beispiel=selten";
}

function showResume() {
  const note = document.getElementById("resumeNote")!;
  try {
    const previous = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    note.hidden = previous?.appMode !== "physical-exam" && previous?.appMode !== "diagnostic-tests";
  } catch {
    note.hidden = true;
  }
  const link = document.querySelector(".start-action")!;
  if (note.hidden) link.removeAttribute("aria-describedby");
  else link.setAttribute("aria-describedby", note.id);
}

priorField.hidden = false;
priorField.addEventListener("change", renderExample);
renderExample();
showResume();
window.addEventListener("pageshow", () => {
  renderExample();
  showResume();
});
