import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildFacts } from '../src/lib/ai';
import { parseBridgeUrl, parseLooseNumber, parseStage } from '../src/lib/bridge';
import { localDateKey } from '../src/lib/dates';
import { mergeRecords } from '../src/lib/merge';
import { computeWeek, suggestedBedtime } from '../src/lib/metrics';
import { buildAdvice, buildIndicators, overallLevel, rulesSummary } from '../src/lib/rules';
import { summarizeNights } from '../src/lib/sleep';
import type { RecordMap, SleepSegment } from '../src/types';

// Les tests tournent avec TZ=Europe/Paris (voir package.json)
const iso = (s: string) => new Date(s).toISOString();

describe('sommeil', () => {
  it('ne compte pas deux fois une nuit vue par l’iPhone et la montre, et la rattache au jour du réveil', () => {
    const segs: SleepSegment[] = [
      // iPhone : « endormi » 23:30 → 07:00
      { start: iso('2026-12-01T23:30:00'), end: iso('2026-12-02T07:00:00'), stage: 'asleep' },
      // Montre : phases qui recouvrent la même période
      { start: iso('2026-12-01T23:40:00'), end: iso('2026-12-02T02:00:00'), stage: 'core' },
      { start: iso('2026-12-02T02:00:00'), end: iso('2026-12-02T03:00:00'), stage: 'deep' },
      { start: iso('2026-12-02T03:00:00'), end: iso('2026-12-02T03:20:00'), stage: 'awake' },
      { start: iso('2026-12-02T03:20:00'), end: iso('2026-12-02T06:50:00'), stage: 'rem' },
    ];
    const nights = summarizeNights(segs);
    assert.deepEqual(Object.keys(nights), ['2026-12-02']);
    const n = nights['2026-12-02'];
    assert.equal(n.asleepMin, 450); // 7 h 30, pas 7 h 30 + phases
    assert.equal(n.deepMin, 60);
    assert.equal(n.awakeMin, 20);
    assert.equal(n.hasStages, true);
  });

  it('ignore une sieste de moins de 30 min', () => {
    const nights = summarizeNights([
      { start: iso('2026-12-02T14:00:00'), end: iso('2026-12-02T14:20:00'), stage: 'asleep' },
    ]);
    assert.deepEqual(nights, {});
  });
});

describe('pont Raccourcis', () => {
  it('lit les libellés français et les nombres à la française', () => {
    assert.equal(parseStage('Sommeil profond'), 'deep');
    assert.equal(parseStage('Éveillé'), 'awake');
    assert.equal(parseStage('Au lit'), 'inBed');
    assert.equal(parseStage('Paradoxal'), 'rem');
    assert.equal(parseStage('3'), 'core');
    assert.equal(parseLooseNumber('8 432'), 8432);
    assert.equal(parseLooseNumber('412,5 kcal'), 412.5);
    assert.equal(parseLooseNumber('1,234.5'), 1234.5);
  });

  it('transforme l’URL du raccourci en journées', () => {
    const sleep = [
      '2026-12-01T23:30:00+01:00~2026-12-02T07:10:00+01:00~Endormi',
      '2026-12-02T01:00:00+01:00~2026-12-02T02:00:00+01:00~Profond',
    ].join(';');
    const url =
      `santeia://import?v=1&date=2026-12-02&sleep=${encodeURIComponent(sleep)}` +
      `&steps=${encodeURIComponent('9 120')}&kcal=${encodeURIComponent('431,7')}&exercise=34&rhr=58`;
    const res = parseBridgeUrl(url, new Date('2026-12-02T21:00:00+01:00'));
    assert.equal(res.errors.length, 0);
    assert.equal(res.nights, 1);
    const day = res.records.find((r) => r.date === '2026-12-02')!;
    assert.equal(day.steps, 9120);
    assert.equal(day.activeKcal, 432);
    assert.equal(day.exerciseMin, 34);
    assert.equal(day.restingHR, 58);
    assert.equal(day.sleep?.asleepMin, 460);
  });

  it('signale les lignes illisibles sans planter', () => {
    const res = parseBridgeUrl('santeia://import?sleep=nimporte%20quoi;2026-12-01T23:00~pas%20une%20date~Endormi');
    assert.equal(res.records.length, 0);
    assert.equal(res.errors.length, 2);
  });
});

function week(nightsH: number[], bedtimes: string[], now: Date): RecordMap {
  const recs: RecordMap = {};
  nightsH.forEach((h, i) => {
    const day = new Date(now);
    day.setDate(day.getDate() - (nightsH.length - 1 - i));
    const key = localDateKey(day);
    const wake = new Date(`${key}T07:30:00`);
    const bed = new Date(wake.getTime() - h * 3600_000);
    const [bh, bm] = bedtimes[i].split(':').map(Number);
    if (!Number.isNaN(bh)) bed.setHours(bh, bm);
    recs[key] = {
      date: key,
      source: 'healthkit',
      updatedAt: now.toISOString(),
      steps: 4000,
      exerciseMin: 10,
      restingHR: i === nightsH.length - 1 ? 66 : 58,
      sleep: {
        asleepMin: h * 60,
        inBedMin: h * 60 + 15,
        awakeMin: 0,
        coreMin: 0,
        deepMin: 0,
        remMin: 0,
        hasStages: false,
        bedtime: bed.toISOString(),
        wakeTime: wake.toISOString(),
      },
    };
  });
  return recs;
}

describe('calculs et règles', () => {
  const now = new Date('2026-12-03T20:00:00');
  const recs = week([6, 6.5, 5.5, 7, 6, 8, 5.5], ['00:30', '01:00', '23:00', '00:00', '02:00', '23:30', '01:30'], now);
  const m = computeWeek(recs, 8, now);
  const ind = buildIndicators(m, 8);
  const adv = buildAdvice(m, ind, 8);

  it('calcule la dette de sommeil et la régularité', () => {
    assert.equal(m.daysWithSleep, 7);
    assert.equal(m.sleepDebtMin, (8 * 7 - (6 + 6.5 + 5.5 + 7 + 6 + 8 + 5.5)) * 60); // 11 h 30
    assert.ok(m.bedtimeSdMin! > 30);
    assert.equal(m.avgWakeTime, '07:30');
    assert.equal(suggestedBedtime(m, 8), '23:15');
  });

  it('classe les indicateurs et priorise les conseils', () => {
    const get = (k: string) => ind.find((i) => i.key === k)!;
    assert.equal(get('night').level, 'bad'); // 5 h 30
    assert.equal(get('debt').level, 'bad');
    assert.equal(get('steps').level, 'bad');
    assert.equal(get('exercise').level, 'bad'); // 70 min
    assert.equal(get('rhr').level, 'bad'); // +8 bpm
    assert.equal(overallLevel(ind), 'bad');
    assert.equal(adv.length, 3);
    assert.match(adv[0].text, /23:15/);
  });

  it('produit un bilan sans IA et des faits sans valeur inventée', () => {
    const text = rulesSummary(m, ind, adv);
    assert.match(text, /Récupération insuffisante/);
    const facts = buildFacts(m, ind, adv, 8);
    assert.match(facts, /Dette de sommeil \(7 j\) : 11 h 30/);
    assert.doesNotMatch(facts, /undefined|NaN/);
  });

  it('dit que tout va bien quand c’est le cas', () => {
    const good = week([8, 8, 8.5, 8, 7.75, 8, 8], ['23:30', '23:30', '23:15', '23:30', '23:45', '23:30', '23:30'], now);
    for (const r of Object.values(good)) {
      r.steps = 10000;
      r.exerciseMin = 30;
      r.restingHR = 58;
    }
    const gm = computeWeek(good, 8, now);
    const gi = buildIndicators(gm, 8);
    assert.equal(overallLevel(gi), 'good');
    assert.equal(buildAdvice(gm, gi, 8)[0].level, 'good');
  });
});

describe('historique', () => {
  it('fusionne sans effacer les champs absents et purge au-delà de 60 jours', () => {
    const now = new Date('2026-12-03T12:00:00');
    const base: RecordMap = {
      '2026-12-02': { date: '2026-12-02', source: 'healthkit', updatedAt: 'a', steps: 5000, restingHR: 60 },
      '2026-09-01': { date: '2026-09-01', source: 'healthkit', updatedAt: 'a', steps: 1 },
    };
    const out = mergeRecords(base, [{ date: '2026-12-02', source: 'raccourci', updatedAt: 'b', steps: 7000 }], now);
    assert.equal(out['2026-12-02'].steps, 7000);
    assert.equal(out['2026-12-02'].restingHR, 60);
    assert.equal(out['2026-09-01'], undefined);
  });
});
