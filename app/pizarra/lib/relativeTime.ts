const MINUTE_MS: number = 60_000;
const HOUR_MS: number = 60 * MINUTE_MS;
const DAY_MS: number = 24 * HOUR_MS;
const WEEK_MS: number = 7 * DAY_MS;

const relativeFormatter: Intl.RelativeTimeFormat = new Intl.RelativeTimeFormat("es", { numeric: "auto" });
const dateFormatter: Intl.DateTimeFormat = new Intl.DateTimeFormat("es-CO", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

/** "hace un momento", "hace 5 minutos", "ayer"... y fecha corta pasada una semana. */
export function formatRelativeTime(timestampMs: number, nowMs: number = Date.now()): string {
  const elapsed: number = Math.max(0, nowMs - timestampMs);
  if (elapsed < MINUTE_MS) {
    return "hace un momento";
  }
  if (elapsed < HOUR_MS) {
    return relativeFormatter.format(-Math.floor(elapsed / MINUTE_MS), "minute");
  }
  if (elapsed < DAY_MS) {
    return relativeFormatter.format(-Math.floor(elapsed / HOUR_MS), "hour");
  }
  if (elapsed < WEEK_MS) {
    return relativeFormatter.format(-Math.floor(elapsed / DAY_MS), "day");
  }
  return dateFormatter.format(new Date(timestampMs));
}
