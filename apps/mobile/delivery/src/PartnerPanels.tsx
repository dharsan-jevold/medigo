import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

type Mode = 'system' | 'light' | 'dark';
const light = { ink: '#153540', muted: '#617a82', line: '#d9e8eb', fill: '#ddf3f2', paper: '#ffffff', accent: '#087d83' };
const night = { ink: '#edf9fb', muted: '#a8c0c4', line: '#28505a', fill: '#1a4549', paper: '#122c35', accent: '#64d8cf' };
const choices = [
  ['system', 'System', 'Follow your device’s appearance'],
  ['light', 'Light', 'Always use the light theme'],
  ['dark', 'Dark', 'Always use the dark theme'],
] as const;

export function SettingsRow({ title, onPress, dark, destructive = false }: {
  title: string; onPress: () => void; dark: boolean; destructive?: boolean;
}) {
  const p = dark ? night : light;
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [
    sheet.row, { borderBottomColor: p.line, backgroundColor: pressed ? p.fill : p.paper },
  ]}>
    <Text numberOfLines={2} style={[sheet.label, { flex: 1, color: destructive ? (dark ? '#ffb4ab' : '#983a33') : p.ink }]}>{title}</Text>
    <Text accessible={false} style={{ color: p.muted, fontSize: 22 }}>›</Text>
  </Pressable>;
}

export function AppearancePanel({ dark, mode, onChange }: { dark: boolean; mode: Mode; onChange: (mode: Mode) => void }) {
  const p = dark ? night : light;
  return <View style={sheet.stack}>
    <Text style={{ fontSize: 15, color: p.muted }}>Choose how ZIVIPLUS looks on your device.</Text>
    <View style={[sheet.group, { backgroundColor: p.paper, borderColor: p.line }]}>
      {choices.map(([value, title, hint]) => <Pressable key={value} accessibilityRole="radio"
        accessibilityState={{ checked: mode === value }} onPress={() => onChange(value)}
        style={[sheet.row, { borderBottomColor: p.line, backgroundColor: mode === value ? p.fill : p.paper }]}>
        <View style={sheet.copy}><Text style={[sheet.label, { color: p.ink }]}>{title}</Text><Text style={{ color: p.muted }}>{hint}</Text></View>
        <Text style={{ fontSize: 20, color: p.accent }}>{mode === value ? '◉' : '○'}</Text>
      </Pressable>)}
    </View>
    <Text style={[sheet.label, { color: p.ink }]}>Preview</Text>
    <View style={[sheet.preview, { backgroundColor: p.fill, borderColor: p.line }]}>
      <Text style={[sheet.wordmark, { color: p.accent }]}>ZIVIPLUS</Text>
      <Text style={[sheet.label, { color: p.ink }]}>Delivery task</Text>
      <Text style={{ color: p.muted }}>Pickup and drop-off</Text>
    </View>
  </View>;
}

export function StopDiagram({ dark }: { dark: boolean }) {
  const p = dark ? night : light;
  return <View accessible accessibilityLabel="Route from pharmacy pickup to customer drop-off"
    style={[sheet.route, { backgroundColor: p.fill, borderColor: p.line }]}>
    <Text style={[sheet.stop, { color: p.accent }]}>①  Pharmacy</Text>
    <View style={[sheet.rail, { borderColor: p.accent }]} />
    <Text style={[sheet.stop, { color: p.accent }]}>②  Customer</Text>
  </View>;
}

export function DeliveryProgress({ dark, status, accepted }: { dark: boolean; status: string; accepted: boolean }) {
  const p = dark ? night : light;
  const steps = ['Accepted', 'Picked up', 'En route', 'Delivered'];
  const current = status === 'DELIVERED' ? 3
    : ['OUT_FOR_DELIVERY', 'IN_DELIVERY', 'FAILED_DELIVERY'].includes(status) ? 2
      : status === 'PICKED_UP' ? 1 : accepted ? 0 : -1;
  return <View accessible accessibilityLabel={`Delivery progress: ${current < 0 ? 'Offer available' : steps[current]}`}
    style={[sheet.progressCard, { backgroundColor: p.paper, borderColor: p.line }]}>
    <View style={sheet.progressHeading}>
      <Text style={[sheet.progressTitle, { color: p.ink }]}>Delivery progress</Text>
      <Text style={[sheet.progressStep, { color: p.accent }]}>{current < 0 ? 'Offer' : `${current + 1} of ${steps.length}`}</Text>
    </View>
    <View style={sheet.progressTrack}>
      {steps.map((step, index) => <React.Fragment key={step}>
        {index > 0 && <View style={[sheet.progressLine, { backgroundColor: index <= current ? p.accent : p.line }]} />}
        <View style={[sheet.progressDot, { borderColor: index <= current ? p.accent : p.line, backgroundColor: index <= current ? p.accent : p.paper }]} />
      </React.Fragment>)}
    </View>
    <View style={sheet.progressLabels}>{steps.map((step, index) => <Text key={step} style={[sheet.progressLabel, { color: index <= current ? p.ink : p.muted }]}>{step}</Text>)}</View>
  </View>;
}

const sheet = StyleSheet.create({
  stack: { gap: 14 },
  group: { borderWidth: 1, borderRadius: 16, overflow: 'hidden' },
  row: { minHeight: 54, paddingHorizontal: 15, paddingVertical: 11, gap: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: StyleSheet.hairlineWidth },
  label: { fontSize: 16, lineHeight: 22, fontWeight: '600', flexShrink: 1 },
  copy: { flex: 1, gap: 3 },
  preview: { padding: 18, gap: 6, borderWidth: 1, borderRadius: 16 },
  wordmark: { fontSize: 21, fontWeight: '800', marginBottom: 8 },
  route: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14, borderWidth: 1, borderRadius: 14 },
  stop: { fontSize: 14, fontWeight: '700', flexShrink: 1 },
  rail: { flex: 1, borderTopWidth: 2, borderStyle: 'dashed' },
  progressCard: { gap: 15, padding: 16, borderWidth: 1, borderRadius: 18 },
  progressHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  progressTitle: { fontSize: 16, fontWeight: '700' },
  progressStep: { fontSize: 12, fontWeight: '700' },
  progressTrack: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 5 },
  progressLine: { flex: 1, height: 3, borderRadius: 2 },
  progressDot: { width: 14, height: 14, borderWidth: 2, borderRadius: 7 },
  progressLabels: { flexDirection: 'row', justifyContent: 'space-between', gap: 2 },
  progressLabel: { width: '24%', fontSize: 10, fontWeight: '600', textAlign: 'center' },
});
