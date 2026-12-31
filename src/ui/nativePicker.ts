import { ChevronDown, createElement } from "lucide";
import { element as el } from "./dom";

// Keep the platform picker and keyboard interaction, but wrap the selected label.
export function nativePicker(select: HTMLSelectElement) {
  const shell = el("span", "", "finder-picker");
  const caption = el("span");
  caption.setAttribute("aria-hidden", "true");
  select.replaceWith(shell);
  shell.append(select, caption, createElement(ChevronDown, { "aria-hidden": "true", width: "19", height: "19" }));
  const sync = () => {
    caption.textContent = select.selectedOptions[0]?.textContent ?? "";
    shell.hidden = select.hidden;
  };
  select.addEventListener("change", sync);
  sync();
  return sync;
}
