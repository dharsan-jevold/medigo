import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { Order } from './App';

type Preferences = {
  shops: Array<{ id: string; name: string; area: string }>;
  selectedId: string;
  strict: boolean;
  alternatives: boolean;
  onSelect: (id: string) => void;
  onStrict: (strict: boolean) => void;
  onAlternatives: (allow: boolean) => void;
};

function Choice({ label, checked, onPress }: { label: string; checked: boolean; onPress: () => void }) {
  return <Pressable onPress={onPress} accessibilityRole="radio" accessibilityState={{ checked }}
    style={[styles.choice, checked && styles.active]}>
    <View style={[styles.circle, checked && styles.selected]} />
    <Text style={[styles.label, checked && styles.emphasis]}>{label}</Text>
  </Pressable>;
}

export function PrescriptionPreferences({ shops, selectedId, strict, alternatives, onSelect, onStrict, onAlternatives }: Preferences) {
  const [expanded, setExpanded] = useState(false);
  const [search, setSearch] = useState('');
  const selected = shops.find(shop => shop.id === selectedId);
  const filtered = shops.filter(shop => (shop.name + ' ' + shop.area).toLowerCase().includes(search.trim().toLowerCase()));
  function choose(id: string) {
    onSelect(id);
    setExpanded(false);
    setSearch('');
  }
  return <View style={styles.group}>
    <Text style={styles.heading}>Who should fill your request?</Text>
    <Pressable accessibilityRole="button" accessibilityState={{ expanded }} onPress={() => setExpanded(!expanded)} style={styles.choice}>
      <Text style={styles.label}>{selected ? selected.name + ' · ' + selected.area : selectedId ? 'Choose another pharmacy' : 'Any pharmacy serving my address'}</Text>
      <Text style={styles.emphasis}>{expanded ? 'Close' : 'Change'}</Text>
    </Pressable>
    {expanded && <>
      {shops.length > 5 && <TextInput style={styles.choice} placeholder="Search by pharmacy or area" value={search} onChangeText={setSearch} />}
      <Choice label="Any pharmacy serving my address" checked={!selectedId} onPress={() => choose('')} />
      {filtered.map(shop => <Choice key={shop.id} label={shop.name + ' · ' + shop.area} checked={shop.id === selectedId} onPress={() => choose(shop.id)} />)}
      {!filtered.length && <Text style={styles.hint}>No matching pharmacies for this delivery address.</Text>}
    </>}
    {selected ? <>
      <Text style={styles.heading}>If this pharmacy is out of stock</Text>
      <View style={styles.pair}>
        <Choice label="Try others" checked={!strict} onPress={() => onStrict(false)} />
        <Choice label="Only this pharmacy" checked={strict} onPress={() => onStrict(true)} />
      </View>
    </> : <Text style={styles.hint}>{selectedId ? 'Select a pharmacy serving this address to continue.' : 'The first available pharmacy can accept. If stock runs out, we’ll check with others.'}</Text>}
    <Text style={styles.heading}>Medicines</Text>
    <View style={styles.pair}>
      <Choice label="Exact medicines only" checked={!alternatives} onPress={() => onAlternatives(false)} />
      <Choice label="Review alternatives" checked={alternatives} onPress={() => onAlternatives(true)} />
    </View>
    {alternatives && <Text style={styles.hint}>Review proposed alternatives in the quotation before payment.</Text>}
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
  const policy = order.pharmacyRouting === 'ONLY' ? 'Selected pharmacy only' : order.pharmacyRouting === 'PREFERRED' ? 'Try others if out of stock' : 'Any eligible pharmacy';
  return <View style={styles.summary}>
    {!!shop && <Text style={styles.emphasis}>{shop}</Text>}
    {!!order.preferredPharmacy && order.preferredPharmacy !== shop && <Text style={styles.hint}>First choice · {order.preferredPharmacy}</Text>}
    <Text style={styles.hint}>{policy} · {order.acceptsAlternatives ? 'Alternatives for review' : 'Exact medicines only'}</Text>
  </View>;
}

const styles = StyleSheet.create({
  group: { gap: 9 },
  heading: { marginTop: 5, fontSize: 14, fontWeight: '700', color: '#23372e' },
  pair: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  choice: { flexGrow: 1, flexBasis: 'auto', minHeight: 48, padding: 11, borderRadius: 12, borderWidth: 1, borderColor: '#d6e3da', backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', gap: 8 },
  active: { borderColor: '#198052', backgroundColor: '#effaf4' },
  circle: { width: 16, height: 16, borderRadius: 8, borderColor: '#95a59c', borderWidth: 1 },
  selected: { borderColor: '#14734a', borderWidth: 5 },
  label: { flexShrink: 1, flexGrow: 1, fontSize: 13, color: '#34463d', fontWeight: '500' },
  emphasis: { color: '#12623f', fontWeight: '700', fontSize: 13 },
  hint: { color: '#51655a', fontSize: 13, lineHeight: 19 },
  summary: { gap: 4, borderRadius: 10, padding: 12, marginVertical: 8, backgroundColor: '#eef8f2' },
});
