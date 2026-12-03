import { Component, useEffect, useState, type ComponentType, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

/**
 * Filet de sécurité au démarrage : au lieu de fermer l'app sur une erreur JavaScript,
 * on affiche le message (sélectionnable, pour pouvoir le copier).
 * Les plantages natifs (Swift/Objective-C) ne passent pas par ici.
 */

type ErrorUtilsLike = {
  getGlobalHandler?: () => ((e: unknown, isFatal?: boolean) => void) | undefined;
  setGlobalHandler?: (h: (e: unknown, isFatal?: boolean) => void) => void;
};

const describe = (e: unknown, prefix = '') => {
  const err = e as { name?: string; message?: string; stack?: string } | undefined;
  return `${prefix}${err?.name ?? 'Erreur'} : ${err?.message ?? String(e)}\n\n${err?.stack ?? ''}`;
};

let lastError: string | undefined;
let listeners: ((msg: string) => void)[] = [];
const report = (msg: string) => {
  lastError = msg;
  listeners.forEach((l) => l(msg));
};

const EU = (globalThis as unknown as { ErrorUtils?: ErrorUtilsLike }).ErrorUtils;
const previous = EU?.getGlobalHandler?.();
EU?.setGlobalHandler?.((e, isFatal) => {
  report(describe(e, isFatal ? '[fatale] ' : ''));
  if (!isFatal && previous) previous(e, isFatal);
});

function ErrorScreen({ msg }: { msg: string }) {
  return (
    <View style={s.wrap}>
      <Text style={s.title}>Sante IA a rencontré une erreur</Text>
      <Text style={s.hint}>Appui long sur le texte › Tout sélectionner › Copier, puis envoie-le.</Text>
      <ScrollView style={s.box}>
        <Text selectable style={s.code}>
          {msg}
        </Text>
      </ScrollView>
    </View>
  );
}

class Boundary extends Component<{ children: ReactNode }, { err?: string }> {
  state: { err?: string } = {};
  static getDerivedStateFromError(e: unknown) {
    return { err: describe(e, '[rendu] ') };
  }
  render() {
    return this.state.err ? <ErrorScreen msg={this.state.err} /> : this.props.children;
  }
}

export default function Root() {
  const [err, setErr] = useState(lastError);
  useEffect(() => {
    listeners.push(setErr);
    return () => {
      listeners = listeners.filter((l) => l !== setErr);
    };
  }, []);

  if (err) return <ErrorScreen msg={err} />;

  let App: ComponentType;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    App = require('../App').default;
  } catch (e) {
    return <ErrorScreen msg={describe(e, '[chargement] ')} />;
  }
  return (
    <Boundary>
      <App />
    </Boundary>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: '#0B1020', paddingTop: 70, paddingHorizontal: 18, gap: 10 },
  title: { color: '#FF6B6B', fontSize: 20, fontWeight: '800' },
  hint: { color: '#9AA4BF', fontSize: 14 },
  box: { flex: 1, backgroundColor: '#141B2E', borderRadius: 12, padding: 12, marginBottom: 40 },
  code: { color: '#EEF1FA', fontSize: 12, fontFamily: 'Menlo' },
});
