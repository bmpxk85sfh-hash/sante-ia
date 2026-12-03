const pad = (n: number) => String(n).padStart(2, '0');

/** Date locale au format AAAA-MM-JJ. */
export function localDateKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function startOfLocalDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

export function addDays(d: Date, n: number): Date {
  const r = new Date(d);
  r.setDate(r.getDate() + n);
  return r;
}

/** Les n derniers jours (du plus ancien au plus récent), aujourd'hui inclus. */
export function lastNDays(today: Date, n: number): string[] {
  const out: string[] = [];
  for (let i = n - 1; i >= 0; i--) out.push(localDateKey(addDays(today, -i)));
  return out;
}

/**
 * Une nuit appartient au jour du réveil : on décale la fin de 6 h,
 * donc tout ce qui se termine entre 18 h la veille et 18 h le jour J compte pour J.
 */
export function nightKeyForEnd(end: Date): string {
  return localDateKey(new Date(end.getTime() + 6 * 3600 * 1000));
}

/** "7 h 05" */
export function fmtDuration(min?: number): string {
  if (min === undefined || !isFinite(min)) return '–';
  const m = Math.round(Math.abs(min));
  const h = Math.floor(m / 60);
  const r = m % 60;
  const sign = min < 0 ? '−' : '';
  return h > 0 ? `${sign}${h} h ${pad(r)}` : `${sign}${r} min`;
}

/** "23:40" à partir d'une date ISO. */
export function fmtClock(iso?: string): string {
  if (!iso) return '–';
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** Minutes depuis midi (pour moyenner des heures de coucher autour de minuit). */
export function minutesFromNoon(iso: string): number {
  const d = new Date(iso);
  return (d.getHours() * 60 + d.getMinutes() + 720) % 1440;
}

export function clockFromNoonMinutes(m: number): string {
  const total = (Math.round(m) + 720) % 1440;
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}

/** Minutes depuis minuit (pour les heures de réveil). */
export function minutesFromMidnight(iso: string): number {
  const d = new Date(iso);
  return d.getHours() * 60 + d.getMinutes();
}

export function clockFromMidnightMinutes(m: number): string {
  const total = ((Math.round(m) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}

const JOURS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

export function fmtDayShort(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  return JOURS[new Date(y, m - 1, d).getDay()];
}

export function fmtDayLong(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return `${JOURS[date.getDay()]} ${d} ${MOIS[m - 1]}`;
}
