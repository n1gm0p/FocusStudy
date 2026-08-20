/** Reads as a glance value: "0m", "45m", "2h 05m". */
export function formatFocusDuration(totalSec: number): string {
  const totalMin = Math.max(0, Math.round(totalSec / 60));
  const hours = Math.floor(totalMin / 60);
  const minutes = totalMin % 60;

  if (hours === 0) {
    return `${minutes}m`;
  }

  return `${hours}h ${String(minutes).padStart(2, "0")}m`;
}
