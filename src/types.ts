export type SleepStage = 'inBed' | 'asleep' | 'awake' | 'core' | 'deep' | 'rem';

/** Un morceau de nuit tel que fourni par Santé (dates ISO 8601). */
export interface SleepSegment {
  start: string;
  end: string;
  stage: SleepStage;
}

/** Résumé d'une nuit, rattachée au jour du réveil. */
export interface NightSummary {
  asleepMin: number;
  inBedMin: number;
  awakeMin: number;
  coreMin: number;
  deepMin: number;
  remMin: number;
  hasStages: boolean;
  /** Heure d'endormissement (ISO) */
  bedtime: string;
  /** Heure de réveil (ISO) */
  wakeTime: string;
}

export interface WorkoutEntry {
  name: string;
  minutes: number;
}

export type DataSource = 'healthkit' | 'raccourci';

/** Tout ce qu'on sait d'une journée (date locale AAAA-MM-JJ). */
export interface DayRecord {
  date: string;
  sleep?: NightSummary;
  steps?: number;
  activeKcal?: number;
  exerciseMin?: number;
  restingHR?: number;
  workouts?: WorkoutEntry[];
  source: DataSource;
  updatedAt: string;
}

export type RecordMap = Record<string, DayRecord>;

export interface Settings {
  sleepTargetH: number;
  notifEnabled: boolean;
  notifHour: number;
  notifMinute: number;
  healthkitConnected: boolean;
  shortcutName: string;
}

export type Level = 'good' | 'warn' | 'bad' | 'info';

export interface Indicator {
  key: string;
  label: string;
  value: string;
  level: Level;
  detail?: string;
}

export interface Advice {
  level: Level;
  text: string;
}

export interface WeekMetrics {
  today: string;
  daysWithSleep: number;
  lastNight?: NightSummary;
  avgSleepMin?: number;
  sleepDebtMin?: number;
  bedtimeSdMin?: number;
  avgBedtime?: string; // "23:40"
  avgWakeTime?: string;
  avgSteps?: number;
  todaySteps?: number;
  exercise7dMin?: number;
  todayExerciseMin?: number;
  todayKcal?: number;
  workouts7d: WorkoutEntry[];
  restingHRToday?: number;
  restingHRAvg?: number;
  sleepSeries: { date: string; minutes?: number }[];
}

export interface Analysis {
  date: string;
  text: string;
  engine: 'ia-locale' | 'regles';
  createdAt: string;
  /** Empreinte des faits analysés : on ne relance l'IA que s'ils changent. */
  factsKey?: string;
}
