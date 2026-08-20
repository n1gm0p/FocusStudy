/** Compact relative time: "now", "5m", "2h", "3d". */
export function formatTimeAgo(iso: string, nowMs: number): string {
  const started = Date.parse(iso);

  if (!Number.isFinite(started)) {
    return "";
  }

  const elapsedSec = Math.max(0, Math.floor((nowMs - started) / 1000));

  if (elapsedSec < 60) {
    return "now";
  }

  const minutes = Math.floor(elapsedSec / 60);

  if (minutes < 60) {
    return `${minutes}m`;
  }

  const hours = Math.floor(minutes / 60);

  if (hours < 24) {
    return `${hours}h`;
  }

  const days = Math.floor(hours / 24);

  if (days < 7) {
    return `${days}d`;
  }

  return `${Math.floor(days / 7)}w`;
}
