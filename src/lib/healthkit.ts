// Chargé à la demande : si le module natif manque (build de diagnostic), l'app démarre quand même.
type HK = typeof import('@kingstinct/react-native-healthkit');
let cached: HK | null | undefined;
function hk(): HK {
  if (cached === undefined) {
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      cached = require('@kingstinct/react-native-healthkit') as HK;
    } catch {
      cached = null;
    }
  }
  if (!cached) throw new Error('Module Santé absent de ce build');
  return cached;
}
import type { DayRecord, SleepSegment, SleepStage, WorkoutEntry } from '../types';
import { addDays, localDateKey, startOfLocalDay } from './dates';
import { summarizeNights } from './sleep';
import { workoutName } from './workouts';

const SLEEP = 'HKCategoryTypeIdentifierSleepAnalysis' as const;
const STEPS = 'HKQuantityTypeIdentifierStepCount' as const;
const KCAL = 'HKQuantityTypeIdentifierActiveEnergyBurned' as const;
const EXERCISE = 'HKQuantityTypeIdentifierAppleExerciseTime' as const;
const RHR = 'HKQuantityTypeIdentifierRestingHeartRate' as const;
const WORKOUTS = 'HKWorkoutTypeIdentifier' as const;

const READ = [SLEEP, STEPS, KCAL, EXERCISE, RHR, WORKOUTS] as const;

// Valeurs HealthKit de l'analyse du sommeil : 0 au lit, 1 endormi, 2 éveillé, 3 essentiel, 4 profond, 5 paradoxal
const STAGES: SleepStage[] = ['inBed', 'asleep', 'awake', 'core', 'deep', 'rem'];

export function healthAvailable(): boolean {
  try {
    return hk().isHealthDataAvailable();
  } catch {
    return false;
  }
}

/** Ouvre la fiche d'autorisation de Santé (lecture seule). */
export async function connectHealth(): Promise<void> {
  await hk().requestAuthorization({ toRead: READ });
}

/** Message lisible quand l'accès à Santé échoue (souvent : droit HealthKit perdu à la signature). */
export function explainHealthError(e: unknown): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (/entitlement|not authorized|authorization/i.test(msg)) {
    return "L'app n'a pas le droit de lire Santé (il a sans doute sauté à la signature). Utilise le raccourci « Pont Santé » : voir Réglages.";
  }
  return `Lecture de Santé impossible : ${msg}`;
}

function toMinutes(q: { quantity: number; unit: string }): number {
  if (q.unit === 'min') return q.quantity;
  if (q.unit === 'hr' || q.unit === 'h') return q.quantity * 60;
  return q.quantity / 60; // secondes par défaut
}

async function dailySums(
  id: typeof STEPS | typeof KCAL | typeof EXERCISE,
  unit: 'count' | 'kcal' | 'min',
  start: Date,
  end: Date,
): Promise<Record<string, number>> {
  const res = await hk().queryStatisticsCollectionForQuantity(
    id,
    ['cumulativeSum'],
    start,
    { day: 1 },
    // les unités sont vérifiées par HealthKit ; le cast évite un type trop strict par identifiant
    { filter: { date: { startDate: start, endDate: end } }, unit: unit as never },
  );
  const out: Record<string, number> = {};
  for (const r of res) {
    if (!r.startDate || r.sumQuantity === undefined) continue;
    out[localDateKey(r.startDate)] = r.sumQuantity.quantity;
  }
  return out;
}

async function dailyRestingHR(start: Date, end: Date): Promise<Record<string, number>> {
  const res = await hk().queryStatisticsCollectionForQuantity(RHR, ['discreteAverage'], start, { day: 1 }, {
    filter: { date: { startDate: start, endDate: end } },
    unit: 'count/min',
  });
  const out: Record<string, number> = {};
  for (const r of res) {
    if (!r.startDate || r.averageQuantity === undefined) continue;
    out[localDateKey(r.startDate)] = r.averageQuantity.quantity;
  }
  return out;
}

/** Lit les `days` derniers jours dans Santé et les transforme en enregistrements journaliers. */
export async function readHealth(days = 8, now = new Date()): Promise<DayRecord[]> {
  const end = now;
  const start = startOfLocalDay(addDays(now, -(days - 1)));
  // Le sommeil de la première nuit commence la veille au soir
  const sleepStart = addDays(start, -1);
  const updatedAt = now.toISOString();

  const [sleepSamples, steps, kcal, exercise, rhr, workouts] = await Promise.all([
    hk().queryCategorySamples(SLEEP, {
      limit: 0,
      ascending: true,
      filter: { date: { startDate: sleepStart, endDate: end } },
    }),
    dailySums(STEPS, 'count', start, end),
    dailySums(KCAL, 'kcal', start, end),
    dailySums(EXERCISE, 'min', start, end),
    dailyRestingHR(start, end).catch(() => ({}) as Record<string, number>),
    hk().queryWorkoutSamples({ limit: 0, ascending: true, filter: { date: { startDate: start, endDate: end } } }),
  ]);

  const segments: SleepSegment[] = [];
  for (const s of sleepSamples) {
    const stage = STAGES[Number(s.value)];
    if (!stage) continue;
    segments.push({ start: s.startDate.toISOString(), end: s.endDate.toISOString(), stage });
  }
  const nights = summarizeNights(segments);

  const workoutsByDay: Record<string, WorkoutEntry[]> = {};
  for (const w of workouts) {
    const key = localDateKey(w.startDate);
    (workoutsByDay[key] ??= []).push({
      name: workoutName(Number(w.workoutActivityType)),
      minutes: Math.round(toMinutes(w.duration)),
    });
  }

  const records: DayRecord[] = [];
  for (let i = 0; i < days; i++) {
    const key = localDateKey(addDays(start, i));
    const rec: DayRecord = { date: key, source: 'healthkit', updatedAt };
    if (nights[key]) rec.sleep = nights[key];
    if (steps[key] !== undefined) rec.steps = Math.round(steps[key]);
    if (kcal[key] !== undefined) rec.activeKcal = Math.round(kcal[key]);
    if (exercise[key] !== undefined) rec.exerciseMin = Math.round(exercise[key]);
    if (rhr[key] !== undefined) rec.restingHR = Math.round(rhr[key]);
    if (workoutsByDay[key]) rec.workouts = workoutsByDay[key];
    records.push(rec);
  }
  return records;
}
