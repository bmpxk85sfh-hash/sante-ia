import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Analysis, DayRecord, RecordMap, Settings } from '../types';
import { mergeRecords } from './merge';

export { mergeRecords };

const K_RECORDS = 'records:v1';
const K_SETTINGS = 'settings:v1';
const K_ANALYSES = 'analyses:v1';

export const DEFAULT_SETTINGS: Settings = {
  sleepTargetH: 8,
  notifEnabled: true,
  notifHour: 21,
  notifMinute: 0,
  healthkitConnected: false,
  shortcutName: 'Pont Santé',
};

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

const writeJson = (key: string, value: unknown) => AsyncStorage.setItem(key, JSON.stringify(value));

export const loadRecords = () => readJson<RecordMap>(K_RECORDS, {});

export async function saveRecords(incoming: DayRecord[]): Promise<RecordMap> {
  const merged = mergeRecords(await loadRecords(), incoming);
  await writeJson(K_RECORDS, merged);
  return merged;
}

export async function loadSettings(): Promise<Settings> {
  return { ...DEFAULT_SETTINGS, ...(await readJson<Partial<Settings>>(K_SETTINGS, {})) };
}

export const saveSettings = (s: Settings) => writeJson(K_SETTINGS, s);

export const loadAnalyses = () => readJson<Record<string, Analysis>>(K_ANALYSES, {});

export async function saveAnalysis(a: Analysis): Promise<void> {
  const all = await loadAnalyses();
  all[a.date] = a;
  const keys = Object.keys(all).sort();
  for (const k of keys.slice(0, Math.max(0, keys.length - 30))) delete all[k];
  await writeJson(K_ANALYSES, all);
}

export async function wipeAll(): Promise<void> {
  await AsyncStorage.multiRemove([K_RECORDS, K_ANALYSES]);
}
