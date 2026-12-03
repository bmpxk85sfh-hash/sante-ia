import { StyleSheet, Text, View } from 'react-native';
import { fmtDayLong } from '../lib/dates';
import type { Indicator } from '../types';
import { Body, Button, C, Card, Dot, Pill, Section, Title, levelColor } from '../ui';
import type { SanteState } from '../useSante';

function IndicatorTile({ i }: { i: Indicator }) {
  return (
    <View style={st.tile}>
      <View style={st.tileHead}>
        <Dot level={i.level} />
        <Text style={st.tileLabel} numberOfLines={1}>
          {i.label}
        </Text>
      </View>
      <Text style={[st.tileValue, { color: i.level === 'info' ? C.text : levelColor(i.level) }]}>{i.value}</Text>
      {i.detail ? (
        <Text style={st.tileDetail} numberOfLines={2}>
          {i.detail}
        </Text>
      ) : null}
    </View>
  );
}

export default function Today({ s }: { s: SanteState }) {
  const noData = Object.keys(s.records).length === 0;
  const time = s.analysis
    ? new Date(s.analysis.createdAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
    : undefined;

  return (
    <View style={{ gap: 14 }}>
      <View style={st.header}>
        <View>
          <Text style={st.date}>{fmtDayLong(s.metrics.today)}</Text>
          <Title>Ton bilan</Title>
        </View>
        <Pill level={s.level} />
      </View>

      {noData ? (
        <Card>
          <Body>
            Aucune donnée pour l’instant. Va dans Réglages pour autoriser Santé, ou utilise le raccourci « Pont Santé ».
          </Body>
        </Card>
      ) : null}

      <Card style={{ gap: 10 }}>
        <View style={st.analysisHead}>
          <Text style={st.engine}>
            {s.busy === 'ia'
              ? 'Analyse en cours…'
              : s.analysis
                ? `${s.analysis.engine === 'ia-locale' ? 'IA locale' : 'Analyse par règles'} · ${time}`
                : 'Pas encore d’analyse'}
          </Text>
        </View>
        {s.analysis ? <Body>{s.analysis.text}</Body> : null}
        {s.aiNote && s.analysis?.engine === 'regles' ? <Text style={st.note}>{s.aiNote}</Text> : null}
      </Card>

      <Section>Indicateurs</Section>
      <View style={st.grid}>
        {s.indicators.map((i) => (
          <IndicatorTile key={i.key} i={i} />
        ))}
      </View>

      <Section>À faire</Section>
      <Card style={{ gap: 12 }}>
        {s.advice.map((a, idx) => (
          <View key={idx} style={st.advice}>
            <View style={{ paddingTop: 7 }}>
              <Dot level={a.level} />
            </View>
            <Text style={st.adviceText}>{a.text}</Text>
          </View>
        ))}
      </Card>

      <Button
        label={s.busy === 'sync' ? 'Lecture de Santé…' : 'Actualiser'}
        loading={!!s.busy}
        onPress={() => s.refresh(true)}
      />
      <Text style={st.disclaimer}>
        Repères généraux (OMS, recommandations de sommeil), pas un avis médical. Tout est calculé sur ton iPhone.
      </Text>
    </View>
  );
}

const st = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  date: { color: C.sub, fontSize: 14, fontWeight: '600', textTransform: 'capitalize' },
  analysisHead: { flexDirection: 'row', justifyContent: 'space-between' },
  engine: { color: C.accent, fontSize: 13, fontWeight: '700' },
  note: { color: C.faint, fontSize: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: { width: '48.5%', backgroundColor: C.card, borderRadius: 16, padding: 12, borderWidth: 1, borderColor: C.line, gap: 4 },
  tileHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  tileLabel: { color: C.sub, fontSize: 12, fontWeight: '700', flex: 1 },
  tileValue: { fontSize: 22, fontWeight: '800' },
  tileDetail: { color: C.faint, fontSize: 12 },
  advice: { flexDirection: 'row', gap: 10 },
  adviceText: { color: C.text, fontSize: 15, lineHeight: 21, flex: 1 },
  disclaimer: { color: C.faint, fontSize: 12, textAlign: 'center', marginTop: 4 },
});
