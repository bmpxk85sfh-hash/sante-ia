import { Alert, StyleSheet, Switch, Text, View } from 'react-native';
import { Body, Button, C, Card, Pill, Row, Section, Stepper, Title } from '../ui';
import type { SanteState } from '../useSante';

const pad = (n: number) => String(n).padStart(2, '0');

export default function SettingsScreen({ s }: { s: SanteState }) {
  const st = s.settings;
  const notifMinutes = st.notifHour * 60 + st.notifMinute;

  return (
    <View style={{ gap: 14 }}>
      <Title>Réglages</Title>

      <Section>Données Santé</Section>
      <Card style={{ gap: 10 }}>
        <Row label="Accès à Santé" hint="Lecture seule : sommeil, pas, activité, entraînements, FC au repos.">
          <Pill level={st.healthkitConnected ? 'good' : 'warn'} label={st.healthkitConnected ? 'Autorisé' : 'Non'} />
        </Row>
        <Button
          label={st.healthkitConnected ? 'Relire Santé maintenant' : 'Autoriser Santé'}
          onPress={st.healthkitConnected ? () => s.refresh(true) : s.connect}
          loading={s.busy === 'sync'}
        />
      </Card>

      <Section>Plan B : raccourci « Pont Santé »</Section>
      <Card style={{ gap: 10 }}>
        <Body dim>
          Si l’accès direct à Santé échoue (droit perdu à la signature gratuite), le raccourci lit Santé à la place de
          l’app et lui envoie les chiffres. Le README explique comment le créer en 5 minutes.
        </Body>
        <Button label={`Lancer « ${st.shortcutName} »`} kind="ghost" onPress={s.runShortcut} />
      </Card>

      <Section>Objectifs</Section>
      <Card>
        <Row label="Sommeil visé" hint="Recommandé pour un adulte : 7 à 9 h">
          <Stepper
            value={st.sleepTargetH}
            step={0.5}
            min={6}
            max={10}
            format={(v) => `${Math.floor(v)} h${v % 1 ? ' 30' : ''}`}
            onChange={(v) => s.updateSettings({ sleepTargetH: v })}
          />
        </Row>
      </Card>

      <Section>Notification du soir</Section>
      <Card>
        <Row label="Activer" hint="Rappel local avec ton point du jour">
          <Switch
            value={st.notifEnabled}
            onValueChange={(v) => s.updateSettings({ notifEnabled: v })}
            trackColor={{ true: C.accent, false: C.line }}
          />
        </Row>
        <Row label="Heure">
          <Stepper
            value={notifMinutes}
            step={30}
            min={6 * 60}
            max={23 * 60 + 30}
            format={(v) => `${pad(Math.floor(v / 60))}:${pad(v % 60)}`}
            onChange={(v) => s.updateSettings({ notifHour: Math.floor(v / 60), notifMinute: v % 60 })}
          />
        </Row>
      </Card>

      <Section>IA locale</Section>
      <Card style={{ gap: 8 }}>
        <Row label="Apple Intelligence">
          <Pill level={s.ai?.available ? 'good' : 'warn'} label={s.ai?.available ? 'Prête' : 'Indisponible'} />
        </Row>
        <Body dim>
          {s.ai?.available
            ? 'Le bilan est rédigé par le modèle embarqué de l’iPhone. Aucune donnée ne quitte l’appareil.'
            : `${s.ai?.reason ?? 'Vérification…'} En attendant, le bilan est rédigé par les règles de l’app.`}
        </Body>
      </Card>

      <Section>Confidentialité</Section>
      <Card style={{ gap: 10 }}>
        <Body dim>Tout reste sur ton iPhone : pas de compte, pas de serveur, pas d’envoi de données.</Body>
        <Button
          label="Effacer l’historique de l’app"
          kind="danger"
          onPress={() =>
            Alert.alert('Effacer l’historique ?', 'Les données de Santé ne sont pas touchées.', [
              { text: 'Annuler', style: 'cancel' },
              { text: 'Effacer', style: 'destructive', onPress: s.wipe },
            ])
          }
        />
      </Card>
      <Text style={styles.version}>Santé IA · build non signé, installé via SideStore</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  version: { color: C.faint, fontSize: 12, textAlign: 'center', marginTop: 4 },
});
