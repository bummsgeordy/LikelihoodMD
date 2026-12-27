import { formatPercent, posttestProbability } from "./lib/calculations";
import { drawSingleNomogramOnCanvas, prepareNomogramPrint } from "./ui/renderNomogram";

const slider = document.querySelector<HTMLInputElement>("#prior")!;
const priorText = document.querySelector<HTMLElement>("#priorText")!;
const reset = document.querySelector<HTMLButtonElement>("#guideReset")!;
const chart = document.querySelector<HTMLCanvasElement>("#guideChart")!;
const outcomes = Array.from(document.querySelectorAll<HTMLButtonElement>(".guide-outcomes button"));
const [lrPositive, lrNegative] = outcomes.map(button => Number(button.dataset.lr));
const initial = outcomes.findIndex(button => button.getAttribute("aria-pressed") === "true");
let selected = initial;
let frame = 0;

function render() {
  frame = 0;
  const pretestProbability = slider.valueAsNumber / 100;
  const postPositiveProbability = posttestProbability(pretestProbability, lrPositive);
  const postNegativeProbability = posttestProbability(pretestProbability, lrNegative);
  priorText.textContent = formatPercent(pretestProbability);
  slider.setAttribute("aria-valuetext", priorText.textContent);
  outcomes.forEach((button, index) => {
    button.setAttribute("aria-pressed", String(selected === index));
    button.querySelector("strong")!.textContent = formatPercent(index ? postNegativeProbability : postPositiveProbability);
  });
  const result = { pretestProbability, lrPositive, lrNegative, postPositiveProbability, postNegativeProbability, ppv: null, npv: null };
  drawSingleNomogramOnCanvas(chart, result, selected ? lrNegative : lrPositive,
    selected ? postNegativeProbability : postPositiveProbability,
    selected ? "#ad4a0b" : "#167044", selected ? "negative" : "positive", { direction: "none" });
}

function update() {
  if (!frame) frame = requestAnimationFrame(render);
}

slider.hidden = reset.hidden = chart.hidden = false;
outcomes.forEach((button, index) => {
  button.disabled = false;
  button.addEventListener("click", () => { selected = index; update(); });
});
slider.addEventListener("input", update);
reset.addEventListener("click", () => {
  slider.value = slider.defaultValue;
  selected = initial;
  update();
});
new ResizeObserver(update).observe(chart);
window.addEventListener("pageshow", update);
prepareNomogramPrint(render);
render();
