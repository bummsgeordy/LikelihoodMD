export function registerOffline(path: string): void {
  if (!("serviceWorker" in navigator)) return;
  window.addEventListener("load", () => {
    // The site remains usable online when the browser disallows offline storage.
    navigator.serviceWorker.register(path).catch(() => {});
  });
}
