import type { NightSummary, SleepSegment, SleepStage } from '../types';
import { nightKeyForEnd } from './dates';

type Interval = [number, number];

/** Longueur (en minutes) de l'union d'intervalles : évite de compter deux fois
 *  les nuits enregistrées à la fois par l'iPhone et la montre. */
function unionMinutes(intervals: Interval[]): number {
  if (intervals.length === 0) return 0;
  const sorted = [...intervals].sort((a, b) => a[0] - b[0]);
  let total = 0;
  let [cs, ce] = sorted[0];
  for (let i = 1; i < sorted.length; i++) {
    const [s, e] = sorted[i];
    if (s <= ce) {
      ce = Math.max(ce, e);
    } else {
      total += ce - cs;
      cs = s;
      ce = e;
    }
  }
  total += ce - cs;
  return total / 60000;
}

const ASLEEP: SleepStage[] = ['asleep', 'core', 'deep', 'rem'];

/** Regroupe les segments par nuit (jour du réveil) et calcule les totaux. */
export function summarizeNights(segments: SleepSegment[]): Record<string, NightSummary> {
  const byNight: Record<string, { seg: SleepSegment; s: number; e: number }[]> = {};
  for (const seg of segments) {
    const s = new Date(seg.start).getTime();
    const e = new Date(seg.end).getTime();
    if (!isFinite(s) || !isFinite(e) || e <= s) continue;
    // On ignore les segments absurdes (> 16 h)
    if (e - s > 16 * 3600 * 1000) continue;
    const key = nightKeyForEnd(new Date(e));
    (byNight[key] ??= []).push({ seg, s, e });
  }

  const out: Record<string, NightSummary> = {};
  for (const [key, items] of Object.entries(byNight)) {
    const pick = (stages: SleepStage[]) =>
      items.filter((i) => stages.includes(i.seg.stage)).map((i) => [i.s, i.e] as Interval);

    const asleepIv = pick(ASLEEP);
    const asleepMin = unionMinutes(asleepIv);
    if (asleepMin < 30) continue; // sieste ou bruit : on ne compte pas ça comme une nuit

    const inBedMin = unionMinutes([...pick(['inBed']), ...asleepIv]);
    const starts = asleepIv.map((i) => i[0]);
    const ends = asleepIv.map((i) => i[1]);
    const hasStages = items.some((i) => ['core', 'deep', 'rem'].includes(i.seg.stage));

    out[key] = {
      asleepMin: Math.round(asleepMin),
      inBedMin: Math.round(inBedMin),
      awakeMin: Math.round(unionMinutes(pick(['awake']))),
      coreMin: Math.round(unionMinutes(pick(['core']))),
      deepMin: Math.round(unionMinutes(pick(['deep']))),
      remMin: Math.round(unionMinutes(pick(['rem']))),
      hasStages,
      bedtime: new Date(Math.min(...starts)).toISOString(),
      wakeTime: new Date(Math.max(...ends)).toISOString(),
    };
  }
  return out;
}
