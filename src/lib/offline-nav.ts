/** Full document navigation so the service worker can serve a cached shell. */
export function goOfflineCapable(path: string): void {
  window.location.assign(path);
}

export function isBrowserOffline(): boolean {
  return typeof navigator !== "undefined" && !navigator.onLine;
}
