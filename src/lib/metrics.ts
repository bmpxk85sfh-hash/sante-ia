import type { RecordMap, WeekMetrics, WorkoutEntry } from '../types';
import {
  clockFromMidnightMinutes,
  clockFromNoonMinutes,
  lastNDays,
  localDateKey,
  minutesFromMidnight,
  minutesFromNoon,
} from './dates';

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : undefined);

function sd(xs: number[]): number | undefined {
  const m = mean(xs);
  if (m === undefined || xs.length < 3) return undefined;
  return Math.sqrt(xs.reduce((a, x) => a + (x - m) ** 2, 0) / xs.length);
}

/** Tous les calculs se font ici, en code : l'IA ne reçoit que les résultats. */
export function computeWeek(records: RecordMap, sleepTargetH: number, now = new Date()): WeekMetrics {
  const days = lastNDays(now, 7);
  const today = localDateKey(now);
  const previous = days.filter((d) => d !== today);
  const target = sleepTargetH * 60;

  const nights = days.map((d) => records[d]?.sleep).filter((n) => !!n);
  const asleep = nights.map((n) => n!.asleepMin);

  const avgSleepMin = mean(asleep);
  const sleepDebtMin = asleep.length
    ? Math.max(0, asleep.reduce((acc, a) => acc + (target - a), 0))
    : undefined;

  const bedtimes = nights.map((n) => minutesFromNoon(n!.bedtime));
  const wakes = nights.map((n) => minutesFromMidnight(n!.wakeTime));
  const avgBed = mean(bedtimes);
  const avgWake = mean(wakes);

  const prevSteps = previous.map((d) => records[d]?.steps).filter((x): x is number => x !== undefined);
  const prevHR = previous.map((d) => records[d]?.restingHR).filter((x): x is number => x !== undefined);
  const exercise = days.map((d) => records[d]?.exerciseMin).filter((x): x is number => x !== undefined);
  const workouts7d: WorkoutEntry[] = days.flatMap((d) => records[d]?.workouts ?? []);

  return {
    today,
    daysWithSleep: nights.length,
    lastNight: records[today]?.sleep,
    avgSleepMin,
    sleepDebtMin,
    bedtimeSdMin: sd(bedtimes),
    avgBedtime: avgBed !== undefined ? clockFromNoonMinutes(avgBed) : undefined,
    avgWakeTime: avgWake !== undefined ? clockFromMidnightMinutes(avgWake) : undefined,
    avgSteps: mean(prevSteps),
    todaySteps: records[today]?.steps,
    exercise7dMin: exercise.length ? exercise.reduce((a, b) => a + b, 0) : undefined,
    todayExerciseMin: records[today]?.exerciseMin,
    todayKcal: records[today]?.activeKcal,
    workouts7d,
    restingHRToday: records[today]?.restingHR,
    restingHRAvg: mean(prevHR),
    sleepSeries: days.map((d) => ({ date: d, minutes: records[d]?.sleep?.asleepMin })),
  };
}

/** Heure de coucher conseillée pour atteindre l'objectif, d'après le réveil moyen. */
export function suggestedBedtime(m: WeekMetrics, sleepTargetH: number): string | undefined {
  if (!m.avgWakeTime) return undefined;
  const [h, min] = m.avgWakeTime.split(':').map(Number);
  // objectif + ~15 min pour s'endormir
  return clockFromMidnightMinutes(h * 60 + min - sleepTargetH * 60 - 15);
}
