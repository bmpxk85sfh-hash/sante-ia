import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { isBridgeUrl } from './src/lib/bridge';
import { initNotifications } from './src/lib/notifications';
import SettingsScreen from './src/screens/Settings';
import Today from './src/screens/Today';
import Week from './src/screens/Week';
import { C, levelColor } from './src/ui';
import { useSante } from './src/useSante';

initNotifications();

type Tab = 'today' | 'week' | 'settings';
const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: 'today', label: 'Aujourd’hui', icon: '◎' },
  { key: 'week', label: 'Semaine', icon: '▥' },
  { key: 'settings', label: 'Réglages', icon: '⚙︎' },
];

function Main() {
  const s = useSante();
  const [tab, setTab] = useState<Tab>('today');
  const lastActive = useRef(Date.now());

  // Liens santeia://import?... envoyés par le raccourci « Pont Santé »
  useEffect(() => {
    if (!s.ready) return;
    Linking.getInitialURL().then((url) => {
      if (isBridgeUrl(url)) s.importFromUrl(url);
    });
    const sub = Linking.addEventListener('url', ({ url }) => {
      if (isBridgeUrl(url)) {
        setTab('today');
        s.importFromUrl(url);
      }
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.ready]);

  // Relecture de Santé quand l'app revient au premier plan (au plus toutes les 10 min)
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active' && Date.now() - lastActive.current > 10 * 60 * 1000) {
        lastActive.current = Date.now();
        s.refresh();
      }
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!s.ready) {
    return (
      <View style={[styles.fill, styles.center]}>
        <ActivityIndicator color={C.accent} />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.fill} edges={['top']}>
      {s.notice ? (
        <Pressable onPress={s.dismissNotice} style={[styles.notice, { borderColor: levelColor(s.notice.level) }]}>
          <Text style={styles.noticeText}>{s.notice.text}</Text>
          <Text style={styles.noticeClose}>✕</Text>
        </Pressable>
      ) : null}

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl refreshing={s.busy === 'sync'} onRefresh={() => s.refresh(true)} tintColor={C.accent} />
        }
      >
        {tab === 'today' ? <Today s={s} /> : tab === 'week' ? <Week s={s} /> : <SettingsScreen s={s} />}
      </ScrollView>

      <SafeAreaView edges={['bottom']} style={styles.tabbar}>
        {TABS.map((t) => {
          const active = t.key === tab;
          return (
            <Pressable key={t.key} onPress={() => setTab(t.key)} style={styles.tab}>
              <Text style={[styles.tabIcon, active && { color: C.accent }]}>{t.icon}</Text>
              <Text style={[styles.tabLabel, active && { color: C.accent }]}>{t.label}</Text>
            </Pressable>
          );
        })}
      </SafeAreaView>
    </SafeAreaView>
  );
}

export default function App() {
  return (
    <SafeAreaProvider style={{ backgroundColor: C.bg }}>
      <StatusBar style="light" />
      <Main />
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: C.bg },
  center: { alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: 18, paddingBottom: 40, maxWidth: 720, width: '100%', alignSelf: 'center' },
  notice: {
    marginHorizontal: 18,
    marginTop: 8,
    padding: 12,
    borderRadius: 14,
    borderWidth: 1,
    backgroundColor: C.cardHi,
    flexDirection: 'row',
    gap: 10,
  },
  noticeText: { color: C.text, fontSize: 14, flex: 1, lineHeight: 19 },
  noticeClose: { color: C.sub, fontSize: 14 },
  tabbar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: C.line,
    backgroundColor: C.card,
    paddingTop: 8,
  },
  tab: { flex: 1, alignItems: 'center', gap: 2, paddingBottom: 6 },
  tabIcon: { color: C.faint, fontSize: 20 },
  tabLabel: { color: C.faint, fontSize: 11, fontWeight: '700' },
});
