import { StyleSheet, Text, View } from 'react-native';
import { fmtDayShort, fmtDuration, lastNDays } from '../lib/dates';
import { Body, C, Card, Section, Title } from '../ui';
import type { SanteState } from '../useSante';

const BAR_MAX_MIN = 10 * 60;
const CHART_H = 150;

function SleepChart({ s }: { s: SanteState }) {
  const target = s.settings.sleepTargetH * 60;
  const targetY = (target / BAR_MAX_MIN) * CHART_H;
  return (
    <View>
      <View style={[st.chart, { height: CHART_H }]}>
        <View style={[st.targetLine, { bottom: targetY }]} />
        <Text style={[st.targetLabel, { bottom: targetY + 2 }]}>{s.settings.sleepTargetH} h</Text>
        {s.metrics.sleepSeries.map((d) => {
          const min = d.minutes ?? 0;
          const h = Math.min(CHART_H, (min / BAR_MAX_MIN) * CHART_H);
          const color = !d.minutes ? C.line : min >= target - 30 ? C.good : min >= 360 ? C.warn : C.bad;
          return (
            <View key={d.date} style={st.barSlot}>
              {d.minutes ? <Text style={st.barValue}>{(min / 60).toFixed(1)}</Text> : null}
              <View style={[st.bar, { height: Math.max(4, h), backgroundColor: color }]} />
            </View>
          );
        })}
      </View>
      <View style={st.labels}>
        {s.metrics.sleepSeries.map((d) => (
          <Text key={d.date} style={st.dayLabel}>
            {fmtDayShort(d.date)}
          </Text>
        ))}
      </View>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={st.stat}>
      <Text style={st.statValue}>{value}</Text>
      <Text style={st.statLabel}>{label}</Text>
    </View>
  );
}

export default function Week({ s }: { s: SanteState }) {
  const m = s.metrics;
  const days = lastNDays(new Date(), 7);
  const steps = days.map((d) => s.records[d]?.steps).filter((x): x is number => x !== undefined);
  const totalSteps = steps.reduce((a, b) => a + b, 0);

  return (
    <View style={{ gap: 14 }}>
      <Title>7 derniers jours</Title>

      <Section>Sommeil (heures)</Section>
      <Card>
        <SleepChart s={s} />
      </Card>

      <View style={st.stats}>
        <Stat label="Moyenne / nuit" value={fmtDuration(m.avgSleepMin)} />
        <Stat label="Dette" value={fmtDuration(m.sleepDebtMin)} />
        <Stat label="Coucher moyen" value={m.avgBedtime ?? '–'} />
        <Stat label="Réveil moyen" value={m.avgWakeTime ?? '–'} />
      </View>

      <Section>Activité</Section>
      <View style={st.stats}>
        <Stat label="Pas sur 7 j" value={steps.length ? totalSteps.toLocaleString('fr-FR') : '–'} />
        <Stat label="Activité 7 j" value={m.exercise7dMin !== undefined ? `${Math.round(m.exercise7dMin)} min` : '–'} />
      </View>

      <Card style={{ gap: 8 }}>
        {m.workouts7d.length === 0 ? (
          <Body dim>Aucune séance enregistrée cette semaine.</Body>
        ) : (
          m.workouts7d.map((w, i) => (
            <View key={i} style={st.workout}>
              <Text style={st.workoutName}>{w.name}</Text>
              <Text style={st.workoutMin}>{fmtDuration(w.minutes)}</Text>
            </View>
          ))
        )}
      </Card>
    </View>
  );
}

const st = StyleSheet.create({
  chart: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', paddingTop: 18 },
  targetLine: { position: 'absolute', left: 0, right: 0, height: 1, backgroundColor: C.accent, opacity: 0.5 },
  targetLabel: { position: 'absolute', right: 0, color: C.accent, fontSize: 11, fontWeight: '700' },
  barSlot: { flex: 1, alignItems: 'center', justifyContent: 'flex-end' },
  bar: { width: 22, borderRadius: 6 },
  barValue: { color: C.sub, fontSize: 11, marginBottom: 4, fontWeight: '600' },
  labels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  dayLabel: { flex: 1, textAlign: 'center', color: C.sub, fontSize: 12, fontWeight: '600' },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  stat: { width: '48.5%', backgroundColor: C.card, borderRadius: 16, padding: 12, borderWidth: 1, borderColor: C.line },
  statValue: { color: C.text, fontSize: 20, fontWeight: '800' },
  statLabel: { color: C.sub, fontSize: 12, fontWeight: '600', marginTop: 2 },
  workout: { flexDirection: 'row', justifyContent: 'space-between' },
  workoutName: { color: C.text, fontSize: 15, fontWeight: '600' },
  workoutMin: { color: C.sub, fontSize: 15 },
});
