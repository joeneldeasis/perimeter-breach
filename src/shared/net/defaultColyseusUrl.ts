/** Browser-only default Colyseus URL (uses Vite env at build time). */
function buildDefaultColyseusUrl(): string {
  const configured = import.meta.env.VITE_DEFAULT_COLYSEUS_URL?.trim();
  if (configured) {
    return configured;
  }
  if (typeof location !== "undefined") {
    const scheme = location.protocol === "https:" ? "wss" : "ws";
    if (location.port === "5173" || location.port === "4173") {
      return `${scheme}://${location.hostname}:2567`;
    }
    return `${scheme}://${location.hostname}`;
  }
  return "ws://127.0.0.1:2567";
}

export const DEFAULT_COLYSEUS_URL = buildDefaultColyseusUrl();