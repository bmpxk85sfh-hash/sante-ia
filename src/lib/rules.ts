import type { Advice, Indicator, Level, WeekMetrics } from '../types';
import { fmtDuration } from './dates';
import { suggestedBedtime } from './metrics';

/**
 * Repères utilisés (adultes) :
 * - sommeil : 7 à 9 h par nuit, objectif réglable (8 h par défaut) ;
 * - régularité : heure de coucher qui varie de moins de 30 min d'un soir à l'autre ;
 * - activité : 150 min d'activité modérée par semaine (OMS) ;
 * - pas : bénéfices nets jusqu'à ~8 000 pas/jour chez les moins de 60 ans.
 * Ce sont des repères généraux, pas un avis médical.
 */

const RANK: Record<Level, number> = { bad: 0, warn: 1, info: 2, good: 3 };

export function buildIndicators(m: WeekMetrics, sleepTargetH: number): Indicator[] {
  const out: Indicator[] = [];
  const target = sleepTargetH * 60;

  if (m.lastNight) {
    const a = m.lastNight.asleepMin;
    const level: Level = a >= target - 30 ? 'good' : a >= 360 ? 'warn' : 'bad';
    const stages = m.lastNight.hasStages
      ? `profond ${fmtDuration(m.lastNight.deepMin)} · paradoxal ${fmtDuration(m.lastNight.remMin)}`
      : undefined;
    out.push({ key: 'night', label: 'Nuit dernière', value: fmtDuration(a), level, detail: stages });
  } else {
    out.push({ key: 'night', label: 'Nuit dernière', value: '–', level: 'info', detail: 'Pas de nuit enregistrée' });
  }

  if (m.sleepDebtMin !== undefined) {
    const d = m.sleepDebtMin;
    const level: Level = d < 120 ? 'good' : d <= 300 ? 'warn' : 'bad';
    out.push({
      key: 'debt',
      label: 'Dette de sommeil (7 j)',
      value: fmtDuration(d),
      level,
      detail: `${m.daysWithSleep} nuit${m.daysWithSleep > 1 ? 's' : ''} mesurée${m.daysWithSleep > 1 ? 's' : ''}`,
    });
  }

  if (m.bedtimeSdMin !== undefined) {
    const sd = m.bedtimeSdMin;
    const level: Level = sd < 30 ? 'good' : sd <= 60 ? 'warn' : 'bad';
    out.push({
      key: 'regularity',
      label: 'Régularité du coucher',
      value: `± ${Math.round(sd)} min`,
      level,
      detail: m.avgBedtime ? `coucher moyen ${m.avgBedtime}, réveil ${m.avgWakeTime ?? '–'}` : undefined,
    });
  }

  if (m.todaySteps !== undefined || m.avgSteps !== undefined) {
    const ref = m.avgSteps ?? m.todaySteps ?? 0;
    const level: Level = ref >= 8000 ? 'good' : ref >= 5000 ? 'warn' : 'bad';
    out.push({
      key: 'steps',
      label: 'Pas',
      value: m.todaySteps !== undefined ? m.todaySteps.toLocaleString('fr-FR') : '–',
      level,
      detail: m.avgSteps !== undefined ? `moyenne 6 j : ${Math.round(m.avgSteps).toLocaleString('fr-FR')}` : undefined,
    });
  }

  if (m.exercise7dMin !== undefined) {
    const e = m.exercise7dMin;
    const level: Level = e >= 150 ? 'good' : e >= 75 ? 'warn' : 'bad';
    const n = m.workouts7d.length;
    out.push({
      key: 'exercise',
      label: 'Activité (7 j)',
      value: `${Math.round(e)} min`,
      level,
      detail: `objectif 150 min · ${n} séance${n > 1 ? 's' : ''}`,
    });
  }

  if (m.restingHRToday !== undefined && m.restingHRAvg !== undefined) {
    const delta = m.restingHRToday - m.restingHRAvg;
    const level: Level = delta >= 7 ? 'bad' : delta >= 4 ? 'warn' : 'good';
    out.push({
      key: 'rhr',
      label: 'FC au repos',
      value: `${m.restingHRToday} bpm`,
      level,
      detail: `${delta >= 0 ? '+' : ''}${Math.round(delta)} vs ta moyenne`,
    });
  }

  return out;
}

/** Les 3 conseils les plus utiles, du plus urgent au moins urgent. */
export function buildAdvice(m: WeekMetrics, indicators: Indicator[], sleepTargetH: number): Advice[] {
  const by = (k: string) => indicators.find((i) => i.key === k);
  const out: Advice[] = [];

  const debt = by('debt');
  const bed = suggestedBedtime(m, sleepTargetH);
  if (debt && debt.level !== 'good' && bed) {
    out.push({
      level: debt.level,
      text: `Ce soir, vise un coucher vers ${bed} : avec ton réveil moyen (${m.avgWakeTime}), ça te donne ${sleepTargetH} h. Rattrape la dette sur plusieurs soirs, pas en une grasse matinée.`,
    });
  } else if (by('night')?.level === 'bad') {
    out.push({
      level: 'bad',
      text: 'Nuit courte : évite la caféine après 14 h aujourd’hui et garde les révisions lourdes pour le matin.',
    });
  }

  const reg = by('regularity');
  if (reg && reg.level !== 'good') {
    out.push({
      level: reg.level,
      text: `Ton heure de coucher varie de ${reg.value}. Fixe une heure (±30 min), y compris le week-end : c’est souvent plus efficace que dormir plus longtemps.`,
    });
  }

  const rhr = by('rhr');
  if (rhr && rhr.level !== 'good') {
    out.push({
      level: rhr.level,
      text: `FC au repos au-dessus de ta moyenne (${rhr.detail}) : signe possible de fatigue, de stress ou d’un début d’infection. Journée plus légère côté sport.`,
    });
  }

  const ex = by('exercise');
  if (ex && ex.level !== 'good' && m.exercise7dMin !== undefined) {
    const missing = Math.max(0, 150 - Math.round(m.exercise7dMin));
    out.push({
      level: ex.level,
      text: `Il te manque ${missing} min d’activité sur 7 jours. Deux séances de 30 min (escalade, footing, vélo) suffisent à combler l’écart.`,
    });
  }

  const steps = by('steps');
  if (steps && steps.level !== 'good') {
    out.push({
      level: steps.level,
      text: 'Peu de pas : une marche de 20 min (≈ 2 000 pas) entre deux sessions de révision, ça aide aussi la concentration.',
    });
  }

  if (m.daysWithSleep === 0) {
    out.push({
      level: 'info',
      text: 'Aucune nuit enregistrée : active le suivi du sommeil (Santé › Sommeil) ou porte ta montre la nuit.',
    });
  }

  if (out.length === 0) {
    out.push({ level: 'good', text: 'Tout est dans le vert : garde le même rythme cette semaine.' });
  }

  return out.sort((a, b) => RANK[a.level] - RANK[b.level]).slice(0, 3);
}

export function overallLevel(indicators: Indicator[]): Level {
  const levels = indicators.map((i) => i.level).filter((l) => l !== 'info');
  if (levels.includes('bad')) return 'bad';
  if (levels.includes('warn')) return 'warn';
  return levels.length ? 'good' : 'info';
}

/** Texte du bilan sans IA (repli quand le modèle local n'est pas disponible). */
export function rulesSummary(m: WeekMetrics, indicators: Indicator[], advice: Advice[]): string {
  const lvl = overallLevel(indicators);
  const head =
    lvl === 'good'
      ? 'Bonne journée côté récupération.'
      : lvl === 'warn'
        ? 'Journée correcte, avec un ou deux points à surveiller.'
        : lvl === 'bad'
          ? 'Récupération insuffisante : ton corps tire sur la réserve.'
          : 'Pas encore assez de données pour un vrai bilan.';
  const facts = indicators
    .filter((i) => i.value !== '–')
    .map((i) => `${i.label} : ${i.value}`)
    .join(' · ');
  return [head, facts, ...advice.map((a) => `• ${a.text}`)].filter(Boolean).join('\n');
}
