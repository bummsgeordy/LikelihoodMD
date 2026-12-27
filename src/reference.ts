import {
  ArrowDown, ArrowRight, BookOpen, Calculator, ChartNoAxesColumn, Grid2x2,
  ListOrdered, MoveHorizontal, MoveVertical, Stethoscope, createIcons,
} from "lucide";

createIcons({
  icons: {
    ArrowDown, ArrowRight, BookOpen, Calculator, ChartNoAxesColumn, Grid2x2,
    ListOrdered, MoveHorizontal, MoveVertical, Stethoscope,
  },
  nameAttr: "data-icon",
  attrs: { "aria-hidden": "true", width: "19", height: "19" },
});

// Only add a keyboard stop while the table actually needs horizontal scrolling.
for (const table of document.querySelectorAll<HTMLTableElement>(".table-pan table")) {
  const pane = table.parentElement!;
  const title = pane.parentElement!.querySelector("h2")!.textContent!.trim();
  const align = () => {
    if (pane.scrollWidth > pane.clientWidth + 1) {
      pane.tabIndex = 0;
      pane.setAttribute("role", "region");
      pane.setAttribute("aria-label", title + ", horizontal verschiebbar");
    } else {
      pane.removeAttribute("tabindex");
      pane.removeAttribute("role");
      pane.removeAttribute("aria-label");
    }
  };
  align();
  if ("ResizeObserver" in window) {
    const observer = new ResizeObserver(align);
    observer.observe(table);
    observer.observe(pane);
  }
}
