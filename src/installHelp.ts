import { guides, installGuide } from "./installGuide";
import "./installHelp.css";

interface InstallEvent extends Event {
  prompt(): Promise<{ outcome: "accepted" | "dismissed" }>;
}

function node<K extends keyof HTMLElementTagNameMap>(tag: K, text?: string) {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  return el;
}

export function mountInstallHelp(root: HTMLElement) {
  const key = "klinisch-denken:install-hint";
  const standalone = matchMedia("(display-mode: standalone), (display-mode: minimal-ui), (display-mode: window-controls-overlay)");
  if (!window.isSecureContext || window.top !== window || standalone.matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone ||
      document.referrer.startsWith("android-app://")) return;

  // One invitation per origin. Do not rely on storage being available in private browsing.
  try {
    if (localStorage.getItem(key)) return;
  } catch {
    try { if (sessionStorage.getItem(key)) return; } catch { /* No storage. */ }
  }

  const show = root.querySelector<HTMLButtonElement>(".install-open")!;
  const hide = root.querySelector<HTMLButtonElement>(".install-hide")!;
  const dialog = node("dialog");
  dialog.setAttribute("aria-labelledby", "install-title");
  const title = node("h2", "Als App speichern");
  title.id = "install-title";
  const label = node("label", "Gerät und Browser");
  const select = node("select");
  select.id = "install-device";
  label.htmlFor = select.id;
  for (const [id, guide] of Object.entries(guides)) select.add(new Option(guide.label, id));
  const detected = installGuide(navigator.userAgent, navigator.maxTouchPoints);
  select.value = detected;
  const list = node("ol");
  const native = node("button", "App installieren");
  native.type = "button";
  native.className = "install-native";
  const close = node("button", "Schließen");
  close.type = "button";
  const actions = node("div");
  actions.append(native, close);
  const note = node("p", "Öffne jede installierte App einmal online über ihr eigenes Symbol und lass sie vollständig laden. Teste sie danach im Flugmodus. Externe Links benötigen Internet.");
  dialog.append(title, label, select, list, note, actions);
  root.append(dialog);
  root.hidden = false;
  let pending: InstallEvent | undefined;

  function update() {
    const guide = guides[select.value as keyof typeof guides];
    list.replaceChildren(...guide.steps.map(step => node("li", step)));
    native.hidden = !pending || select.value !== detected;
  }

  function remember() {
    try { localStorage.setItem(key, "seen"); }
    catch {
      try { sessionStorage.setItem(key, "seen"); } catch { /* This document only. */ }
    }
  }

  function dismiss() {
    if (dialog.open) dialog.close();
    cleanup();
  }
  function capture(event: Event) {
    event.preventDefault();
    pending = event as InstallEvent;
    update();
  }
  function open() {
    update();
    dialog.showModal();
  }
  function storage(event: StorageEvent) {
    if (event.key === key && event.newValue) dismiss();
  }
  function cleanup() {
    window.removeEventListener("beforeinstallprompt", capture);
    window.removeEventListener("appinstalled", dismiss);
    window.removeEventListener("pagehide", dismiss);
    window.removeEventListener("storage", storage);
    standalone.removeEventListener("change", dismiss);
    show.removeEventListener("click", open);
    hide.removeEventListener("click", dismiss);
    dialog.removeEventListener("close", dismiss);
    dialog.remove();
    root.hidden = true;
  }
  dialog.addEventListener("close", dismiss);
  show.addEventListener("click", open);
  hide.addEventListener("click", dismiss);
  close.addEventListener("click", () => dialog.close());
  select.addEventListener("change", update);
  native.addEventListener("click", async () => {
    if (!pending) return;
    const event = pending;
    pending = undefined;
    native.hidden = true;
    try {
      if ((await event.prompt())?.outcome === "accepted") dismiss();
    } catch {
      // The manual instructions remain usable if the browser revoked its prompt.
      select.focus();
    }
  });
  window.addEventListener("beforeinstallprompt", capture);
  window.addEventListener("appinstalled", dismiss);
  window.addEventListener("pagehide", dismiss);
  window.addEventListener("storage", storage);
  standalone.addEventListener("change", dismiss);
  // A deferred write lets a cancelled mount (e.g. React StrictMode) clean up first.
  queueMicrotask(() => { if (!root.hidden && dialog.isConnected) remember(); });
  return cleanup;
}
