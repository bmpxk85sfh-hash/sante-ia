import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import type { Level } from './types';

export const C = {
  bg: '#0B1020',
  card: '#141B2E',
  cardHi: '#1B2440',
  line: '#26304D',
  text: '#EEF1FA',
  sub: '#9AA4BF',
  faint: '#626C88',
  accent: '#7C9CFF',
  good: '#3DDC97',
  warn: '#F5B841',
  bad: '#FF6B6B',
  info: '#7C9CFF',
};

export const levelColor = (l: Level) => C[l];

export const LEVEL_LABEL: Record<Level, string> = {
  good: 'Bien',
  warn: 'À surveiller',
  bad: 'À corriger',
  info: 'Info',
};

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function Title({ children }: { children: ReactNode }) {
  return <Text style={s.title}>{children}</Text>;
}

export function Section({ children }: { children: ReactNode }) {
  return <Text style={s.section}>{children}</Text>;
}

export function Body({ children, dim }: { children: ReactNode; dim?: boolean }) {
  return <Text style={[s.body, dim && { color: C.sub }]}>{children}</Text>;
}

export function Dot({ level }: { level: Level }) {
  return <View style={[s.dot, { backgroundColor: levelColor(level) }]} />;
}

export function Pill({ level, label }: { level: Level; label?: string }) {
  const color = levelColor(level);
  return (
    <View style={[s.pill, { borderColor: color }]}>
      <Dot level={level} />
      <Text style={[s.pillText, { color }]}>{label ?? LEVEL_LABEL[level]}</Text>
    </View>
  );
}

export function Button({
  label,
  onPress,
  kind = 'primary',
  loading,
  disabled,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'ghost' | 'danger';
  loading?: boolean;
  disabled?: boolean;
}) {
  const bg = kind === 'primary' ? C.accent : 'transparent';
  const fg = kind === 'primary' ? '#0B1020' : kind === 'danger' ? C.bad : C.accent;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        s.button,
        { backgroundColor: bg, borderColor: kind === 'danger' ? C.bad : C.accent },
        (pressed || disabled) && { opacity: 0.6 },
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : <Text style={[s.buttonText, { color: fg }]}>{label}</Text>}
    </Pressable>
  );
}

export function Stepper({
  value,
  onChange,
  step,
  min,
  max,
  format,
}: {
  value: number;
  onChange: (v: number) => void;
  step: number;
  min: number;
  max: number;
  format: (v: number) => string;
}) {
  const set = (v: number) => onChange(Math.min(max, Math.max(min, Math.round(v * 100) / 100)));
  return (
    <View style={s.stepper}>
      <Pressable onPress={() => set(value - step)} style={s.stepBtn} hitSlop={8}>
        <Text style={s.stepSign}>−</Text>
      </Pressable>
      <Text style={s.stepValue}>{format(value)}</Text>
      <Pressable onPress={() => set(value + step)} style={s.stepBtn} hitSlop={8}>
        <Text style={s.stepSign}>+</Text>
      </Pressable>
    </View>
  );
}

export function Row({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <View style={s.row}>
      <View style={{ flex: 1, paddingRight: 12 }}>
        <Text style={s.rowLabel}>{label}</Text>
        {hint ? <Text style={s.rowHint}>{hint}</Text> : null}
      </View>
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: C.card, borderRadius: 18, padding: 16, borderWidth: 1, borderColor: C.line },
  title: { color: C.text, fontSize: 28, fontWeight: '800', letterSpacing: -0.5 },
  section: { color: C.sub, fontSize: 13, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.8, marginTop: 8 },
  body: { color: C.text, fontSize: 16, lineHeight: 23 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, borderWidth: 1, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, alignSelf: 'flex-start' },
  pillText: { fontSize: 13, fontWeight: '700' },
  button: { borderRadius: 14, borderWidth: 1, paddingVertical: 13, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center', minHeight: 48 },
  buttonText: { fontSize: 16, fontWeight: '700' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: { width: 34, height: 34, borderRadius: 17, backgroundColor: C.cardHi, alignItems: 'center', justifyContent: 'center' },
  stepSign: { color: C.text, fontSize: 20, fontWeight: '600', marginTop: -2 },
  stepValue: { color: C.text, fontSize: 16, fontWeight: '700', minWidth: 64, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  rowLabel: { color: C.text, fontSize: 16, fontWeight: '600' },
  rowHint: { color: C.sub, fontSize: 13, marginTop: 2 },
});
