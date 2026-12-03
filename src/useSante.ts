import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Linking } from 'react-native';
import type { Analysis, Level, RecordMap, Settings } from './types';
import { aiStatus, buildFacts, generateAnalysis, type AiStatus } from './lib/ai';
import { parseBridgeUrl } from './lib/bridge';
import { localDateKey } from './lib/dates';
import { connectHealth, explainHealthError, healthAvailable, readHealth } from './lib/healthkit';
import { computeWeek } from './lib/metrics';
import { scheduleDaily } from './lib/notifications';
import { buildAdvice, buildIndicators, overallLevel } from './lib/rules';
import {
  DEFAULT_SETTINGS,
  loadAnalyses,
  loadRecords,
  loadSettings,
  saveAnalysis,
  saveRecords,
  saveSettings,
  wipeAll,
} from './lib/storage';

export interface Notice {
  level: Level;
  text: string;
}

function derive(records: RecordMap, settings: Settings) {
  const metrics = computeWeek(records, settings.sleepTargetH);
  const indicators = buildIndicators(metrics, settings.sleepTargetH);
  const advice = buildAdvice(metrics, indicators, settings.sleepTargetH);
  return { metrics, indicators, advice, level: overallLevel(indicators) };
}

function teaser(d: ReturnType<typeof derive>): string {
  const first = d.advice[0]?.text ?? 'Ouvre l’app pour ton bilan.';
  return first.length > 140 ? `${first.slice(0, 137)}…` : first;
}

export function useSante() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [records, setRecords] = useState<RecordMap>({});
  const [analysis, setAnalysis] = useState<Analysis>();
  const [ai, setAi] = useState<AiStatus>();
  const [aiNote, setAiNote] = useState<string>();
  const [busy, setBusy] = useState<'sync' | 'ia'>();
  const [notice, setNotice] = useState<Notice>();
  const [ready, setReady] = useState(false);

  // Miroirs pour lire l'état le plus récent depuis les callbacks asynchrones
  const settingsRef = useRef(settings);
  const recordsRef = useRef(records);
  const analysisRef = useRef(analysis);
  const running = useRef(false);
  settingsRef.current = settings;
  recordsRef.current = records;
  analysisRef.current = analysis;

  const derived = useMemo(() => derive(records, settings), [records, settings]);

  const analyze = useCallback(async (recs: RecordMap, s: Settings, force = false) => {
    const d = derive(recs, s);
    const facts = buildFacts(d.metrics, d.indicators, d.advice, s.sleepTargetH);
    const prev = analysisRef.current;
    if (!force && prev && prev.date === d.metrics.today && prev.factsKey === facts) {
      await scheduleDaily(s, teaser(d)).catch(() => {});
      return;
    }
    setBusy('ia');
    try {
      const { analysis: a, aiError } = await generateAnalysis(d.metrics, d.indicators, d.advice, s.sleepTargetH);
      await saveAnalysis(a);
      setAnalysis(a);
      setAiNote(aiError);
      await scheduleDaily(s, teaser(d)).catch(() => {});
    } finally {
      setBusy(undefined);
    }
  }, []);

  /** Relit Santé (si autorisé) puis met à jour le bilan. */
  const refresh = useCallback(
    async (force = false) => {
      if (running.current) return;
      running.current = true;
      const s = settingsRef.current;
      let recs = recordsRef.current;
      try {
        if (s.healthkitConnected && healthAvailable()) {
          setBusy('sync');
          try {
            recs = await saveRecords(await readHealth(8));
            setRecords(recs);
          } catch (e) {
            setNotice({ level: 'bad', text: explainHealthError(e) });
          }
        }
        await analyze(recs, s, force);
      } finally {
        setBusy(undefined);
        running.current = false;
      }
    },
    [analyze],
  );

  useEffect(() => {
    (async () => {
      const [s, r, all] = await Promise.all([loadSettings(), loadRecords(), loadAnalyses()]);
      settingsRef.current = s;
      recordsRef.current = r;
      analysisRef.current = all[localDateKey(new Date())];
      setSettings(s);
      setRecords(r);
      setAnalysis(analysisRef.current);
      setAi(await aiStatus());
      setReady(true);
      await refresh();
    })();
  }, [refresh]);

  const connect = useCallback(async () => {
    if (!healthAvailable()) {
      setNotice({ level: 'bad', text: 'Santé n’est pas disponible sur cet appareil.' });
      return;
    }
    try {
      await connectHealth();
      const s = { ...settingsRef.current, healthkitConnected: true };
      settingsRef.current = s;
      setSettings(s);
      await saveSettings(s);
      setNotice({ level: 'good', text: 'Santé connecté. Lecture des 8 derniers jours…' });
      await refresh(true);
    } catch (e) {
      setNotice({ level: 'bad', text: explainHealthError(e) });
    }
  }, [refresh]);

  /** Données envoyées par le raccourci « Pont Santé » (santeia://import?...). */
  const importFromUrl = useCallback(
    async (url: string) => {
      const res = parseBridgeUrl(url);
      if (res.records.length === 0) {
        setNotice({ level: 'bad', text: `Rien d’importé. ${res.errors.slice(0, 2).join(' ')}` });
        return;
      }
      const recs = await saveRecords(res.records);
      setRecords(recs);
      const errs = res.errors.length ? ` (${res.errors.length} ligne(s) ignorée(s))` : '';
      setNotice({
        level: res.errors.length ? 'warn' : 'good',
        text: `Raccourci : ${res.nights} nuit(s) et l’activité du jour importées${errs}.`,
      });
      await analyze(recs, settingsRef.current, true);
    },
    [analyze],
  );

  const runShortcut = useCallback(async () => {
    const name = encodeURIComponent(settingsRef.current.shortcutName);
    try {
      await Linking.openURL(`shortcuts://run-shortcut?name=${name}`);
    } catch {
      setNotice({ level: 'bad', text: 'Impossible d’ouvrir Raccourcis.' });
    }
  }, []);

  const updateSettings = useCallback(
    async (patch: Partial<Settings>) => {
      const s = { ...settingsRef.current, ...patch };
      settingsRef.current = s;
      setSettings(s);
      await saveSettings(s);
      if ('notifEnabled' in patch || 'notifHour' in patch || 'notifMinute' in patch) {
        const ok = await scheduleDaily(s, teaser(derive(recordsRef.current, s))).catch(() => false);
        if (s.notifEnabled && !ok) {
          setNotice({ level: 'warn', text: 'Notifications refusées : autorise-les dans Réglages › Notifications.' });
        }
      }
      if ('sleepTargetH' in patch) await analyze(recordsRef.current, s);
    },
    [analyze],
  );

  const wipe = useCallback(async () => {
    await wipeAll();
    setRecords({});
    setAnalysis(undefined);
    analysisRef.current = undefined;
    setNotice({ level: 'info', text: 'Historique effacé.' });
  }, []);

  return {
    ready,
    settings,
    records,
    analysis,
    ai,
    aiNote,
    busy,
    notice,
    dismissNotice: () => setNotice(undefined),
    ...derived,
    refresh,
    connect,
    importFromUrl,
    runShortcut,
    updateSettings,
    wipe,
  };
}

export type SanteState = ReturnType<typeof useSante>;
