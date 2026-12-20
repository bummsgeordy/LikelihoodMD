/// <reference types="vite/client" />

export function registerOffline(path: string): void {
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  window.addEventListener("load", async () => {
    const sw = navigator.serviceWorker;
    const registration = await sw.register(path, { updateViaCache: "none" }).catch(() => null);
    if (!registration) return;
    const installed = matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone;
    if (installed && navigator.storage?.persist) {
      void navigator.storage.persist().catch(() => { /* Best-effort storage still works. */ });
    }

    const button = document.createElement("button");
    button.type = "button";
    button.className = "offline-update";
    button.textContent = "Neue Version laden";
    button.addEventListener("click", () => {
      if (!registration.waiting) return;
      sw.addEventListener("controllerchange", () => location.reload(), { once: true });
      registration.waiting.postMessage({ type: "SKIP_WAITING" });
    });
    function offerUpdate() {
      if (registration?.waiting && sw.controller && !button.isConnected) {
        document.querySelector(".site-header")?.after(button);
      }
    }
    function watchInstall() {
      registration?.installing?.addEventListener("statechange", offerUpdate);
    }
    offerUpdate();
    watchInstall();
    registration.addEventListener("updatefound", watchInstall);
    sw.addEventListener("controllerchange", () => button.remove());
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && navigator.onLine) void registration.update().catch(() => {});
    });
  });
}
