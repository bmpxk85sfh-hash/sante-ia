import type { DayRecord, SleepSegment, SleepStage } from '../types';
import { localDateKey } from './dates';
import { summarizeNights } from './sleep';

/**
 * Pont Raccourcis : le raccourci « Pont Santé » ouvre
 *   santeia://import?v=1&sleep=...&steps=...&kcal=...&exercise=...&rhr=...
 * sleep = segments séparés par « ; » (ou retours à la ligne),
 *         chaque segment = début~fin~valeur (dates ISO 8601).
 */

export interface BridgeResult {
  records: DayRecord[];
  nights: number;
  errors: string[];
}

function decode(s: string): string {
  try {
    return decodeURIComponent(s.replace(/\+/g, ' '));
  } catch {
    return s;
  }
}

/** Petit parseur de query string (URLSearchParams est incomplet sous React Native). */
export function parseQuery(url: string): Record<string, string> {
  const q = url.indexOf('?');
  if (q < 0) return {};
  const out: Record<string, string> = {};
  for (const part of url.slice(q + 1).split('&')) {
    if (!part) continue;
    const eq = part.indexOf('=');
    const k = decode(eq < 0 ? part : part.slice(0, eq));
    const v = decode(eq < 0 ? '' : part.slice(eq + 1));
    out[k] = v;
  }
  return out;
}

/** Nombre écrit à la française ou à l'anglaise : « 8 432 », « 412,5 kcal », « 1,234.5 ». */
export function parseLooseNumber(raw?: string): number | undefined {
  if (!raw) return undefined;
  let s = raw.replace(/[\s   ]/g, '');
  const m = s.match(/-?[\d.,]+/);
  if (!m) return undefined;
  s = m[0];
  if (s.includes(',') && s.includes('.')) s = s.replace(/,/g, '');
  else s = s.replace(',', '.');
  const n = parseFloat(s);
  return isFinite(n) ? n : undefined;
}

const strip = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');

/** Valeur de sommeil (texte localisé FR/EN, ou code numérique HealthKit). */
export function parseStage(raw: string): SleepStage | undefined {
  const v = strip(raw.trim());
  if (/^\d$/.test(v)) {
    return (['inBed', 'asleep', 'awake', 'core', 'deep', 'rem'] as SleepStage[])[Number(v)];
  }
  if (/(eveil|awake|reveil)/.test(v)) return 'awake';
  if (/(au lit|in ?bed|dans le lit|^lit$|^bed$)/.test(v)) return 'inBed';
  if (/(profond|deep)/.test(v)) return 'deep';
  if (/(paradox|rem)/.test(v)) return 'rem';
  if (/(essentiel|core|leger|light)/.test(v)) return 'core';
  if (/(endormi|asleep|sommeil|sleep|dort)/.test(v)) return 'asleep';
  return undefined;
}

export function parseSleepText(text: string): { segments: SleepSegment[]; errors: string[] } {
  const segments: SleepSegment[] = [];
  const errors: string[] = [];
  const lines = text
    .split(/[;\n\r]+/)
    .map((l) => l.trim())
    .filter(Boolean);
  for (const line of lines) {
    const parts = line.split(/\s*[~|]\s*/);
    if (parts.length < 3) {
      errors.push(`Ligne illisible : « ${line.slice(0, 60)} »`);
      continue;
    }
    const [startRaw, endRaw, ...rest] = parts;
    const start = new Date(startRaw);
    const end = new Date(endRaw);
    const stage = parseStage(rest.join(' '));
    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      errors.push(`Date illisible (format ISO 8601 attendu) : « ${startRaw} »`);
      continue;
    }
    if (!stage) {
      errors.push(`Phase de sommeil inconnue : « ${rest.join(' ')} »`);
      continue;
    }
    segments.push({ start: start.toISOString(), end: end.toISOString(), stage });
  }
  return { segments, errors };
}

/** Transforme l'URL reçue du raccourci en enregistrements journaliers. */
export function parseBridgeUrl(url: string, now = new Date()): BridgeResult {
  const q = parseQuery(url);
  const errors: string[] = [];
  const today = q.date && /^\d{4}-\d{2}-\d{2}$/.test(q.date) ? q.date : localDateKey(now);
  const updatedAt = now.toISOString();
  const byDate: Record<string, DayRecord> = {};
  const get = (date: string) => (byDate[date] ??= { date, source: 'raccourci', updatedAt });

  let nights = 0;
  if (q.sleep) {
    const parsed = parseSleepText(q.sleep);
    errors.push(...parsed.errors);
    const summaries = summarizeNights(parsed.segments);
    for (const [date, night] of Object.entries(summaries)) {
      get(date).sleep = night;
      nights++;
    }
  }

  const steps = parseLooseNumber(q.steps);
  const kcal = parseLooseNumber(q.kcal);
  const exercise = parseLooseNumber(q.exercise);
  const rhr = parseLooseNumber(q.rhr);
  if (steps !== undefined) get(today).steps = Math.round(steps);
  if (kcal !== undefined) get(today).activeKcal = Math.round(kcal);
  if (exercise !== undefined) get(today).exerciseMin = Math.round(exercise);
  if (rhr !== undefined && rhr > 25 && rhr < 200) get(today).restingHR = Math.round(rhr);

  return { records: Object.values(byDate), nights, errors };
}

export function isBridgeUrl(url: string | null | undefined): url is string {
  return !!url && /^santeia:\/\/+import/i.test(url);
}
