import { ArrowLeft, ArrowUpRight, ChevronDown, Download, ExternalLink, MessageSquare, Printer, X, createElement, createIcons } from "lucide";
import { mountInstallHelp } from "./installHelp";
import { registerOffline } from "./registerOffline";
import "./navigation.css";

const header = document.querySelector<HTMLElement>(".site-header")!;
const home = header.querySelector<HTMLAnchorElement>(".site-home")!;
const menu = header.querySelector<HTMLButtonElement>(".site-menu")!;
const back = header.querySelector<HTMLButtonElement>(".site-back")!;
const icon = { width: "18", height: "18", "aria-hidden": "true" };
createIcons({
  icons: { MessageSquare, ExternalLink },
  nameAttr: "data-footer-icon",
  attrs: { "aria-hidden": "true", width: "16", height: "16" },
});
menu.append(createElement(ChevronDown, icon));
back.prepend(createElement(ArrowLeft, icon));
const partner = header.querySelector<HTMLAnchorElement>(".site-partner")!;
partner.append(createElement(ArrowUpRight, icon));
if (CSS.supports("container-type: inline-size")) header.classList.add("ready");
// Multiline labels and larger system fonts change the space above deep links.
if ("ResizeObserver" in window) {
  const alignHeader = () => {
    const height = header.offsetHeight;
    if (height) document.documentElement.style.setProperty("--nav-height", height + "px");
  };
  new ResizeObserver(() => requestAnimationFrame(alignHeader)).observe(header);
}
registerOffline(new URL("sw.js", home.href).href);

const help = document.querySelector<HTMLElement>(".install-help")!;
help.querySelector(".install-open")!.prepend(createElement(Download, icon));
help.querySelector(".install-hide")!.append(createElement(X, icon));
mountInstallHelp(help);

const printButton = document.querySelector<HTMLButtonElement>(".print-action");
if (printButton) {
  const label = document.createElement("span");
  label.textContent = printButton.textContent;
  printButton.title = printButton.textContent;
  printButton.setAttribute("aria-label", printButton.textContent);
  printButton.replaceChildren(createElement(Printer, icon), label);
  printButton.addEventListener("click", () => window.print());
  printButton.hidden = false;
}

function setOpen(open: boolean) {
  menu.setAttribute("aria-expanded", String(open));
}

menu.addEventListener("click", () => setOpen(menu.getAttribute("aria-expanded") !== "true"));
document.addEventListener("keydown", event => {
  if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
    setOpen(false);
    menu.focus();
  }
});
function closeOutside(event: Event) {
  if (!header.contains(event.target as Node)) setOpen(false);
}
document.addEventListener("click", closeOutside);
document.addEventListener("focusin", closeOutside);
window.addEventListener("pageshow", () => setOpen(false));

// The home link is a destination. Back is only offered after an internal visit.
if (history.length > 1 && document.referrer && new URL(document.referrer).href.startsWith(home.href)) {
  back.hidden = false;
  back.addEventListener("click", () => history.back());
}

header.querySelectorAll("a").forEach(link => {
  link.addEventListener("click", event => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    setOpen(false);
    if (link.origin === location.origin && link.pathname === location.pathname.replace(/index\.html$/, "")) {
      event.preventDefault();
      window.scrollTo(0, 0);
      if (menu.offsetWidth) menu.focus();
    }
  });
});
