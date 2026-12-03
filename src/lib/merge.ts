import type { DayRecord, RecordMap } from '../types';
import { addDays, localDateKey } from './dates';

/** On garde 60 jours d'historique, pas plus. */
const KEEP_DAYS = 60;

/**
 * Fusionne de nouveaux enregistrements dans l'historique : un champ fourni
 * remplace l'ancien, un champ absent ne l'efface pas.
 */
export function mergeRecords(base: RecordMap, incoming: DayRecord[], now = new Date()): RecordMap {
  const out: RecordMap = { ...base };
  for (const rec of incoming) {
    const prev = out[rec.date];
    const merged: DayRecord = { ...(prev ?? {}), date: rec.date, source: rec.source, updatedAt: rec.updatedAt };
    for (const k of ['sleep', 'steps', 'activeKcal', 'exerciseMin', 'restingHR', 'workouts'] as const) {
      if (rec[k] !== undefined) (merged as unknown as Record<string, unknown>)[k] = rec[k];
    }
    out[rec.date] = merged;
  }
  const oldest = localDateKey(addDays(now, -KEEP_DAYS));
  for (const key of Object.keys(out)) if (key < oldest) delete out[key];
  return out;
}
