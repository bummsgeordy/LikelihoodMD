import { Activity, ArrowRight, ArrowUpRight, ChartNoAxesCombined, ChevronRight, ClipboardCheck, HeartPulse, createIcons } from "lucide";
import { formatPercent, posttestProbability } from "./lib/calculations";
import { simulationExample } from "./lib/simulationExample";

createIcons({
  icons: { Activity, ArrowRight, ArrowUpRight, ChartNoAxesCombined, ChevronRight, ClipboardCheck, HeartPulse },
  nameAttr: "data-icon",
  attrs: { "aria-hidden": "true", width: "19", height: "19" },
});

const { prior, positive, negative } = simulationExample;
const bars = document.getElementById("previewBars")!;
for (const [label, probability, state] of [
  ["Vor dem Test", prior, "initial"],
  [`Positiver Test (LR+ ${positive.toLocaleString("de-DE")})`, posttestProbability(prior, positive), "positive"],
  [`Negativer Test (LR− ${negative.toLocaleString("de-DE")})`, posttestProbability(prior, negative), "negative"],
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
