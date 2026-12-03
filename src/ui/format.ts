import { locale, tr } from '../i18n';
const nf = (digits: number) => new Intl.NumberFormat(locale(), { maximumFractionDigits: digits, minimumFractionDigits: digits });

export const formatMass = (kg: number) => `${nf(0).format(kg)} kg`;
export const formatSpeed = (ms: number) => `${nf(0).format(ms)} m/s`;
export const formatRatio = (value: number) => nf(2).format(value);
export const formatSeconds = (s: number) => `${nf(1).format(s)} s`;
export const formatPercent = (p: number) => `${nf(0).format(p)}%`;
export const formatTemperature = (celsius: number) => `${nf(0).format(celsius)} °C`;

export function formatAltitude(m: number): string {
  if (!Number.isFinite(m)) return tr.format.escape;
  if (Math.abs(m) < 10_000) return `${nf(0).format(m)} m`;
  return `${nf(1).format(m / 1000)} km`;
}

/** Flight clock: "T+1:05", "T+2:01:05" after an hour, "T+3d 2:01:05" after a day. */
export function formatClock(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const pad = (n: number) => n.toString().padStart(2, '0');
  const s = total % 60;
  const m = Math.floor(total / 60) % 60;
  const h = Math.floor(total / 3600) % 24;
  const d = Math.floor(total / 86_400);
  if (total < 3600) return `T+${Math.floor(total / 60)}:${pad(s)}`;
  const clock = `${h}:${pad(m)}:${pad(s)}`;
  return d > 0 ? `T+${d}d ${clock}` : `T+${clock}`;
}

/** Long spans of time: "48 s", "12 min", "1 h 32 min", "3 d 4 h". */
export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  if (s < 60) return `${s} s`;
  const minutes = Math.floor(s / 60);
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return `${hours} h ${minutes % 60} min`;
  return `${Math.floor(hours / 24)} d ${hours % 24} h`;
}
