import React, { useContext } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { DarkMode, CUSTOMER_GREEN } from './components/Appearance';
import type { Order } from './App';

type Preferences = {
  shops: Array<{ id: string; name: string; area: string }>;
  selectedId: string;
  selectedName?: string;
  strict: boolean;
  alternatives: boolean;
  onSelect: (id: string) => void;
  onStrict: (strict: boolean) => void;
  onAlternatives: (allow: boolean) => void;
  onChangePharmacy?: () => void;
  showSummaryHeader?: boolean;
};

function Choice({ label, checked, onPress, dark }: { label: string; checked: boolean; onPress: () => void; dark: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ checked }}
      style={[
        styles.choice,
        dark && styles.choiceDark,
        checked && (dark ? styles.activeDark : styles.active),
      ]}
    >
      <View style={[styles.circle, dark && styles.circleDark, checked && styles.selected]} />
      <Text style={[styles.label, dark && styles.labelDark, checked && (dark ? styles.emphasisDark : styles.emphasis)]}>
        {label}
      </Text>
    </Pressable>
  );
}

export function PrescriptionPreferences({
  shops,
  selectedId,
  selectedName,
  strict,
  alternatives,
  onStrict,
  onAlternatives,
  onChangePharmacy,
  showSummaryHeader = false,
}: Preferences) {
  const dark = useContext(DarkMode);
  const matched = shops.find(shop => shop.id === selectedId);
  const unavailable = Boolean(selectedId && !matched);
  const displayName = matched?.name || selectedName;

  return (
    <View style={styles.group}>
      {showSummaryHeader && (
        <View style={[styles.selectedBar, dark && styles.selectedBarDark]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.selectedKicker, dark && { color: CUSTOMER_GREEN }]}>PHARMACY</Text>
            <Text style={[styles.emphasis, dark && styles.emphasisDark]} numberOfLines={1}>
              {displayName || 'Any available pharmacy'}
            </Text>
          </View>
          {onChangePharmacy && (
            <Pressable
              accessibilityRole="button"
              onPress={onChangePharmacy}
              style={[styles.changeBtn, dark && styles.changeBtnDark]}
            >
              <Text style={[styles.changeBtnText, dark && { color: CUSTOMER_GREEN }]}>Change</Text>
            </Pressable>
          )}
        </View>
      )}
      {unavailable ? (
        <Text style={[styles.hint, dark && styles.hintDark]}>
          {displayName ? `${displayName} doesn't serve this PIN.` : 'Selected pharmacy does not serve this PIN.'}
        </Text>
      ) : selectedId ? (
        <>
          <Text style={[styles.heading, dark && styles.headingDark]}>If out of stock</Text>
          <View style={styles.pair}>
            <Choice label="Try other pharmacies" checked={!strict} onPress={() => onStrict(false)} dark={dark} />
            <Choice label="Only this pharmacy" checked={strict} onPress={() => onStrict(true)} dark={dark} />
          </View>
        </>
      ) : (
        <Text style={[styles.hint, dark && styles.hintDark]}>First available pharmacy will review your Rx.</Text>
      )}
      <Text style={[styles.heading, dark && styles.headingDark]}>Medicines</Text>
      <View style={styles.pair}>
        <Choice label="Exact medicines" checked={!alternatives} onPress={() => onAlternatives(false)} dark={dark} />
        <Choice label="Allow alternatives" checked={alternatives} onPress={() => onAlternatives(true)} dark={dark} />
      </View>
      {alternatives && <Text style={[styles.hint, dark && styles.hintDark]}>You approve any substitutes before paying.</Text>}
    </View>
  );
}

export function routingStatus(order: Order) {
  if (!order.pharmacyRouting) return;
  if (['PHARMACY_UNAVAILABLE', 'UNAVAILABLE'].includes(order.status) && order.rejectionReason === 'Out of stock') return 'Out of stock';
  if (!order.pharmacyAssignments?.length && !order.assignedPharmacyId && ['PRESCRIPTION_SUBMITTED', 'NEEDS_DETAILS'].includes(order.status)) {
    const retry = order.pharmacyRouting === 'PREFERRED' || order.statusHistory?.some(event =>
      event.fromStatus && ['PRESCRIPTION_SUBMITTED', 'NEEDS_DETAILS'].includes(event.toStatus));
    return retry ? 'Checking other pharmacies' : 'Finding a pharmacy';
  }
  if (order.status === 'PHARMACY_ASSIGNED') return 'Checking stock';
  if (order.status === 'QUOTATION_RECEIVED') return 'Pricing in review';
}

export function RouteSummary({ order }: { order: Order }) {
  const dark = useContext(DarkMode);
  if (!order.pharmacyRouting) return null;
  const shop = order.pharmacyAssignments?.[0]?.pharmacy?.name;
  const policy = order.pharmacyRouting === 'ONLY' ? 'Only this pharmacy' : order.pharmacyRouting === 'PREFERRED' ? 'Try others' : 'Any pharmacy';
  return (
    <View style={[styles.summary, dark && styles.summaryDark]}>
      {!!shop && <Text style={[styles.emphasis, dark && styles.emphasisDark]} numberOfLines={1}>{shop}</Text>}
      <Text style={[styles.hint, dark && styles.hintDark]} numberOfLines={1}>
        {policy} · {order.acceptsAlternatives ? 'Alternatives OK' : 'Exact medicines'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  group: { gap: 8 },
  heading: { marginTop: 4, fontSize: 13.5, fontWeight: '700', color: '#23372e' },
  headingDark: { color: '#E5E7EB' },
  pair: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  choice: { flexGrow: 1, flexBasis: 'auto', minHeight: 46, padding: 11, borderRadius: 12, borderWidth: 1, borderColor: '#d6e3da', backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', gap: 8 },
  choiceDark: { backgroundColor: '#1C1C1E', borderColor: '#2C2C2E' },
  active: { borderColor: '#3FC026', backgroundColor: '#F0FDF4' },
  activeDark: { borderColor: CUSTOMER_GREEN, backgroundColor: 'rgba(74, 182, 106, 0.16)' },
  circle: { width: 16, height: 16, borderRadius: 8, borderColor: '#95a59c', borderWidth: 1.5 },
  circleDark: { borderColor: '#6B7280' },
  selected: { borderColor: '#3FC026', borderWidth: 5 },
  label: { flexShrink: 1, flexGrow: 1, fontSize: 13, color: '#34463d', fontWeight: '500' },
  labelDark: { color: '#D1D5DB' },
  emphasis: { color: '#166534', fontWeight: '700', fontSize: 13 },
  emphasisDark: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  hint: { color: '#51655a', fontSize: 12.5, lineHeight: 18 },
  hintDark: { color: '#9CA3AF' },
  summary: { gap: 2, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, marginVertical: 4, backgroundColor: '#F0FDF4' },
  summaryDark: { backgroundColor: '#141815', borderWidth: 1, borderColor: '#2C2C2E' },
  selectedBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, borderRadius: 12, padding: 10, borderWidth: 1, borderColor: '#BBF7D0', backgroundColor: '#F0FDF4' },
  selectedBarDark: { backgroundColor: '#1C1C1E', borderColor: '#2C2C2E' },
  selectedKicker: { fontSize: 10, fontWeight: '700', color: '#166534', letterSpacing: 0.4 },
  changeBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 9, borderWidth: 1, borderColor: '#3FC026', backgroundColor: '#FFFFFF' },
  changeBtnDark: { backgroundColor: '#1C1C1E', borderColor: CUSTOMER_GREEN },
  changeBtnText: { fontSize: 12, fontWeight: '700', color: '#166534' },
});
