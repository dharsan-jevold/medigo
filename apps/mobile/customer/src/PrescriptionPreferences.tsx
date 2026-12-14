import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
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

function Choice({ label, checked, onPress }: { label: string; checked: boolean; onPress: () => void }) {
  return <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ checked }}
    style={[styles.choice, checked && styles.active]}>
    <View style={[styles.circle, checked && styles.selected]} />
    <Text style={[styles.label, checked && styles.emphasis]}>{label}</Text>
  </Pressable>;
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
  const matched = shops.find(shop => shop.id === selectedId);
  const unavailable = Boolean(selectedId && !matched);
  const displayName = matched?.name || selectedName;

  return <View style={styles.group}>
    {showSummaryHeader && (
      <View style={styles.selectedBar}>
        <View style={{ flex: 1 }}>
          <Text style={styles.selectedKicker}>FULFILLMENT PHARMACY</Text>
          <Text style={styles.emphasis} numberOfLines={1}>{displayName || 'Any available partner pharmacy'}</Text>
        </View>
        {onChangePharmacy && (
          <Pressable accessibilityRole="button" onPress={onChangePharmacy} style={styles.changeBtn}>
            <Text style={styles.changeBtnText}>Change Pharmacy</Text>
          </Pressable>
        )}
      </View>
    )}
    {unavailable ? (
      <Text style={styles.hint}>
        {displayName ? `${displayName} does not serve this delivery PIN.` : 'Selected pharmacy does not serve this delivery PIN.'}{' '}
        {onChangePharmacy ? 'Tap Change Pharmacy to pick an eligible store.' : ''}
      </Text>
    ) : selectedId ? <>
      <Text style={styles.heading}>If this pharmacy is out of stock</Text>
      <View style={styles.pair}>
        <Choice label="Try other pharmacies" checked={!strict} onPress={() => onStrict(false)} />
        <Choice label="Only this pharmacy" checked={strict} onPress={() => onStrict(true)} />
      </View>
    </> : (
      <Text style={styles.hint}>First available pharmacy will review your Rx.</Text>
    )}
    <Text style={styles.heading}>Medicines</Text>
    <View style={styles.pair}>
      <Choice label="Exact medicines only" checked={!alternatives} onPress={() => onAlternatives(false)} />
      <Choice label="Review alternatives" checked={alternatives} onPress={() => onAlternatives(true)} />
    </View>
    {alternatives && <Text style={styles.hint}>You approve any substitutes before paying.</Text>}
  </View>;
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
  if (!order.pharmacyRouting) return null;
  const shop = order.pharmacyAssignments?.[0]?.pharmacy?.name;
  const policy = order.pharmacyRouting === 'ONLY' ? 'Only this pharmacy' : order.pharmacyRouting === 'PREFERRED' ? 'Try others if unavailable' : 'Any pharmacy';
  return <View style={styles.summary}>
    {!!shop && <Text style={styles.emphasis}>{shop}</Text>}
    {!!order.preferredPharmacy && order.preferredPharmacy !== shop && <Text style={styles.hint}>Preferred · {order.preferredPharmacy}</Text>}
    <Text style={styles.hint}>{policy} · {order.acceptsAlternatives ? 'Alternatives OK' : 'Exact medicines'}</Text>
  </View>;
}

const styles = StyleSheet.create({
  group: { gap: 9 },
  heading: { marginTop: 5, fontSize: 14, fontWeight: '700', color: '#23372e' },
  pair: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  choice: { flexGrow: 1, flexBasis: 'auto', minHeight: 48, padding: 11, borderRadius: 12, borderWidth: 1, borderColor: '#d6e3da', backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', gap: 8 },
  active: { borderColor: '#3FC026', backgroundColor: '#F0FDF4' },
  circle: { width: 16, height: 16, borderRadius: 8, borderColor: '#95a59c', borderWidth: 1 },
  selected: { borderColor: '#3FC026', borderWidth: 5 },
  label: { flexShrink: 1, flexGrow: 1, fontSize: 13, color: '#34463d', fontWeight: '500' },
  emphasis: { color: '#166534', fontWeight: '700', fontSize: 13 },
  hint: { color: '#51655a', fontSize: 13, lineHeight: 19 },
  summary: { gap: 4, borderRadius: 12, padding: 12, marginVertical: 6, backgroundColor: '#F0FDF4' },
  selectedBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, borderRadius: 12, padding: 10, borderWidth: 1, borderColor: '#BBF7D0', backgroundColor: '#F0FDF4' },
  selectedKicker: { fontSize: 10, fontWeight: '700', color: '#166534', letterSpacing: 0.4 },
  changeBtn: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 9, borderWidth: 1, borderColor: '#3FC026', backgroundColor: '#FFFFFF' },
  changeBtnText: { fontSize: 12, fontWeight: '700', color: '#166534' },
});
