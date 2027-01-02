import React, { useContext, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { CustomerFontLoaded, CustomerText as Text, customerCard, useCustomerColors } from './CustomerHome';
import { DarkMode } from './Appearance';
import { ArrowRight, RotateCcw, Search, Truck } from './Icons';

export function FlowScreen({ title, subtitle, padding, maxWidth, children }: {
  title: string;
  subtitle?: string;
  padding: number;
  maxWidth?: number;
  children: ReactNode;
}) {
  const colors = useCustomerColors();
  const screenPad = padding <= 20 ? 16 : padding;
  return (
    <View style={[styles.screen, { paddingHorizontal: screenPad, maxWidth }]}>
      <View style={styles.heading}>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>{title}</Text>
        {subtitle ? <Text style={[styles.subtitle, { color: colors.muted }]}>{subtitle}</Text> : null}
      </View>
      {children}
    </View>
  );
}

export function FlowCard({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const colors = useCustomerColors();
  return <View style={[customerCard, styles.card, { backgroundColor: colors.surface }, style]}>{children}</View>;
}

export function FlowButton({ label, onPress, kind = 'primary', icon: Icon, arrow, disabled, busy, singleLine, style, labelStyle }: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'outline' | 'text' | 'soft';
  icon?: typeof Truck;
  arrow?: boolean;
  disabled?: boolean;
  busy?: boolean;
  singleLine?: boolean;
  style?: StyleProp<ViewStyle>;
  labelStyle?: StyleProp<TextStyle>;
}) {
  const colors = useCustomerColors();
  const primary = kind === 'primary';
  const ink = primary ? '#FFFFFF' : kind === 'secondary' ? colors.ink : kind === 'outline' ? colors.darkGreen : colors.green;
  const border = kind === 'secondary' || kind === 'outline';
  const iconColor = kind === 'secondary' ? colors.muted : ink;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled, busy }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.button,
        {
          backgroundColor: primary ? colors.green : kind === 'soft' ? colors.background : kind === 'text' ? 'transparent' : colors.surface,
          borderWidth: border ? 1 : 0,
          borderColor: colors.border,
        },
        disabled && styles.disabled,
        style,
      ]}
    >
      {Icon && <Icon size={14} color={Icon === RotateCcw && kind === 'secondary' ? colors.green : iconColor} />}
      <Text numberOfLines={singleLine ? 1 : undefined} style={[styles.buttonLabel, { color: ink }, !primary && styles.buttonLabelSecondary, labelStyle]}>{label}</Text>
      {arrow && <ArrowRight size={14} color={ink} />}
    </Pressable>
  );
}

export function FlowInput({ style, ...props }: TextInputProps) {
  const colors = useCustomerColors();
  const loaded = useContext(CustomerFontLoaded);
  return <TextInput {...props} placeholderTextColor="#8997AB" style={[styles.input, { color: colors.ink }, loaded && { fontFamily: 'CustomerInter' }, style]} />;
}

export function FlowSearch({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const colors = useCustomerColors();
  return (
    <View style={[styles.search, { backgroundColor: colors.surface }]}>
      <Search size={16} color="#8997AB" />
      <FlowInput
        accessibilityLabel="Search pharmacies"
        placeholder="Search pharmacies…"
        value={value}
        onChangeText={onChange}
        autoCorrect={false}
        returnKeyType="search"
        style={styles.searchInput}
      />
    </View>
  );
}

export function FlowFilters<T extends string>({ options, selected, onChange }: {
  options: readonly { value: T; label: string }[];
  selected: T;
  onChange: (value: T) => void;
}) {
  const colors = useCustomerColors();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.filters}>
      {options.map(({ value, label }) => {
        const active = selected === value;
        return (
          <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: active }} onPress={() => onChange(value)}
            style={[styles.filter, { backgroundColor: active ? colors.green : colors.surface, borderColor: active ? colors.green : colors.border }]}>
            <Text style={[styles.filterLabel, { color: active ? '#FFFFFF' : colors.muted }, active && { fontWeight: '600' }]}>{label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function ContextStrip({ title, subtitle, icon, action, onPress, outlined = false, filledAction = false }: {
  title: string;
  subtitle?: string;
  icon: 'pharmacy' | 'address';
  action: string;
  onPress: () => void;
  outlined?: boolean;
  filledAction?: boolean;
}) {
  const colors = useCustomerColors();
  const dark = useContext(DarkMode);
  const softPillBg = dark ? '#2B2B2B' : '#E7F5E3';
  const outlineBorder = dark ? colors.border : '#CCE1C9';
  return (
    <FlowCard style={[styles.contextStrip, subtitle ? styles.contextWithSubtitle : styles.contextSingle, outlined && { borderWidth: 1, borderColor: colors.border }]}>
      <View style={styles.contextCopy}>
        <Text style={[styles.contextTitle, { color: colors.ink }, !subtitle && styles.contextTitleRegular]} numberOfLines={1}>{title}</Text>
        {!!subtitle && <Text style={[styles.contextSubtitle, { color: colors.muted }]} numberOfLines={1}>{subtitle}</Text>}
      </View>
      <FlowButton
        label={action}
        onPress={onPress}
        kind={icon === 'pharmacy' ? 'outline' : filledAction ? 'soft' : 'text'}
        singleLine
        style={[
          styles.stripAction,
          icon === 'pharmacy' && { borderColor: outlineBorder, minHeight: 32, paddingHorizontal: 10 },
          icon === 'address' && filledAction && { backgroundColor: softPillBg },
          icon === 'address' && !filledAction && { paddingHorizontal: 2 },
        ]}
        labelStyle={[
          styles.stripActionLabel,
          icon === 'pharmacy' && { color: colors.green, fontSize: 11.5 },
          icon === 'address' && { color: filledAction ? colors.darkGreen : colors.green, fontSize: 12 },
        ]}
      />
    </FlowCard>
  );
}

export function AnyPharmacyCard({ onPress }: { onPress: () => void }) {
  const colors = useCustomerColors();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={[customerCard, styles.anyPharmacy, { borderColor: colors.border, backgroundColor: colors.surface }]}>
      <View style={styles.contextCopy}>
        <Text style={[styles.anyTitle, { color: colors.ink }]} numberOfLines={1}>Use Any Available Pharmacy</Text>
        <Text style={[styles.contextSubtitle, { color: colors.muted }]} numberOfLines={1}>First available pharmacy handles your Rx.</Text>
      </View>
      <RadioMark checked={false} size={18} />
    </Pressable>
  );
}

export function PharmacyChoiceCard({ name, location, hours, coverage, onChoose }: {
  name: string;
  location: string;
  hours: string;
  coverage: string;
  onChoose?: () => void;
}) {
  const colors = useCustomerColors();
  const dark = useContext(DarkMode);
  return (
    <FlowCard style={[styles.pharmacyCard, { borderWidth: 1, borderColor: colors.border }]}>
      <View style={styles.pharmacyTopBlock}>
        <View style={styles.pharmacyHeader}>
          <Text numberOfLines={1} style={[styles.pharmacyName, { color: colors.ink }]}>{name}</Text>
          <View style={[styles.verified, { backgroundColor: dark ? '#2B2B2B' : '#E7F5E3' }]}>
            <Text style={[styles.verifiedLabel, { color: colors.darkGreen }]}>Verified</Text>
          </View>
        </View>
        <Text numberOfLines={1} style={[styles.contextSubtitle, { color: colors.muted }]}>{location}</Text>
      </View>
      <View style={styles.pharmacyMeta}>
        <Text numberOfLines={1} style={[styles.metaText, { color: colors.muted }]}>{hours}</Text>
        <Text numberOfLines={1} style={[styles.metaText, styles.coverageText, { color: colors.green }]}>{coverage}</Text>
      </View>
      {!!onChoose && <FlowButton label="Choose Pharmacy" onPress={onChoose} singleLine style={styles.choosePharmacy} />}
    </FlowCard>
  );
}

export function PrescriptionDropzone({ onCamera, onGallery, onPdf }: { onCamera: () => void; onGallery: () => void; onPdf: () => void }) {
  const colors = useCustomerColors();
  const dark = useContext(DarkMode);
  const outlineBorder = dark ? colors.border : '#DDE4DF';
  return (
    <View style={[styles.dropzone, { backgroundColor: dark ? colors.surface : '#ECF7EA', borderColor: dark ? '#404040' : '#7BC171' }]}>
      <View style={styles.uploadCopy}>
        <Text accessibilityRole="header" style={[styles.uploadTitle, { color: colors.ink }]}>Upload Prescription</Text>
        <Text style={[styles.uploadHint, { color: colors.muted }]}>Photo, gallery or PDF</Text>
      </View>
      <View style={[styles.pair, styles.uploadActions]}>
        <FlowButton label="Camera" onPress={onCamera} singleLine style={styles.uploadButton} labelStyle={styles.uploadLabel} />
        <FlowButton label="Gallery" onPress={onGallery} kind="outline" singleLine style={[styles.uploadButton, { borderColor: outlineBorder }]} labelStyle={[styles.uploadLabel, { color: colors.ink }]} />
        <FlowButton label="PDF" onPress={onPdf} kind="outline" singleLine style={[styles.uploadButton, { borderColor: outlineBorder }]} labelStyle={[styles.uploadLabel, { color: colors.ink }]} />
      </View>
    </View>
  );
}

export function RadioMark({ checked, size = 17 }: { checked: boolean; size?: number }) {
  const colors = useCustomerColors();
  return <View style={[styles.radio, { width: size, height: size, borderRadius: size / 2, borderColor: checked ? colors.green : '#C4CDD6' }]}>{checked && <View style={[styles.radioDot, { backgroundColor: colors.green }]} />}</View>;
}

export function FlowChoice({ label, subtitle, checked, onPress, radio = true, style }: {
  label: string;
  subtitle?: string;
  checked: boolean;
  onPress: () => void;
  radio?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = useCustomerColors();
  const dark = useContext(DarkMode);
  const activeBg = dark ? '#2B2B2B' : '#EDF6EB';
  const activeBorder = dark ? '#444444' : '#8DC682';
  const inactiveBorder = dark ? colors.border : '#E6ECE8';
  const labelColor = dark && !radio && checked ? colors.green : colors.ink;
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked }} onPress={onPress}
      style={[
        styles.choice,
        {
          borderColor: checked ? activeBorder : inactiveBorder,
          backgroundColor: checked ? activeBg : colors.surface,
        },
        !radio && styles.center,
        style,
      ]}>
      {radio && <RadioMark checked={checked} />}
      <View style={radio ? styles.contextCopy : undefined}>
        <Text numberOfLines={!radio ? 1 : undefined} style={[styles.choiceLabel, { color: labelColor }, dark && !radio && checked && { fontWeight: '600' }, !radio && styles.centerText]}>{label}</Text>
        {!!subtitle && <Text style={[styles.contextSubtitle, { color: colors.muted }]}>{subtitle}</Text>}
      </View>
    </Pressable>
  );
}

export function PrescriptionOptions({ pharmacy, unavailable, strict, alternatives, onStrict, onAlternatives }: {
  pharmacy: string;
  unavailable: boolean;
  strict: boolean;
  alternatives: boolean;
  onStrict: (strict: boolean) => void;
  onAlternatives: (allow: boolean) => void;
}) {
  const colors = useCustomerColors();
  return (
    <FlowCard style={styles.options}>
      {pharmacy && !unavailable ? (
        <View style={styles.optionGroup} accessibilityRole="radiogroup">
          <Text style={[styles.sectionLabel, { color: colors.ink }]}>If out of stock</Text>
          <FlowChoice label="Try other pharmacies" checked={!strict} onPress={() => onStrict(false)} />
          <FlowChoice label="Only this pharmacy" checked={strict} onPress={() => onStrict(true)} />
        </View>
      ) : (
        <Text style={[styles.contextSubtitle, { color: colors.muted }]}>{unavailable ? 'Selected pharmacy does not serve this PIN.' : 'First available pharmacy will review your Rx.'}</Text>
      )}
      <View style={styles.optionGroup} accessibilityRole="radiogroup">
        <Text style={[styles.sectionLabel, { color: colors.ink }]}>Medicines</Text>
        <View style={styles.pair}>
          <FlowChoice label="Exact medicines" radio={false} checked={!alternatives} onPress={() => onAlternatives(false)} style={styles.alternative} />
          <FlowChoice label="Allow alternatives" radio={false} checked={alternatives} onPress={() => onAlternatives(true)} style={styles.alternative} />
        </View>
      </View>
      {alternatives && <Text style={[styles.contextSubtitle, { color: colors.muted }]}>You approve any substitutes before paying.</Text>}
    </FlowCard>
  );
}

export type FlowTone = 'emerald' | 'amber' | 'rose' | 'gray' | 'blue' | 'purple';

const statusColors: Record<FlowTone, [string, string, string, string]> = {
  emerald: ['#EAF5E7', '#195B2B', '#2B2B2B', '#40AA20'],
  amber: ['#FCF6DF', '#A5510D', '#4D3B1C', '#F6C782'],
  rose: ['#FDF0F0', '#C5272D', '#47272B', '#FFB3B2'],
  gray: ['#F2F4F7', '#475467', '#313638', '#DBE2E4'],
  blue: ['#EAF3FC', '#255D88', '#223949', '#ABCFF0'],
  purple: ['#F2EEFC', '#644B96', '#392D4B', '#DDC6FF'],
};

export const OrderHistoryCard = React.memo(function OrderHistoryCard({ id, date, status, tone, pharmacy, item, primary, onReceipt, onReorder }: {
  id: string;
  date: string;
  status: string;
  tone: FlowTone;
  pharmacy: string;
  preferences?: string;
  item: string;
  quantity?: number;
  primary?: { label: string; onPress: () => void; icon?: typeof Truck };
  onReceipt: () => void;
  onReorder: () => void;
}) {
  const colors = useCustomerColors();
  const dark = useContext(DarkMode);
  const [badgeLight, inkLight, badgeDark, inkDark] = statusColors[tone];
  const insetBg = dark ? '#2B2B2B' : '#F3F5F4';
  return (
    <FlowCard style={[styles.orderCard, { borderWidth: 1, borderColor: colors.border }]}>
      <View style={styles.orderHeader}>
        <View style={styles.orderTopRow}>
          <Text numberOfLines={1} style={[styles.orderId, { color: colors.ink }]}>{id}</Text>
          <View style={[styles.status, { backgroundColor: dark ? badgeDark : badgeLight }]}>
            <Text numberOfLines={1} style={[styles.statusText, { color: dark ? inkDark : inkLight }]}>{status.toUpperCase()}</Text>
          </View>
        </View>
        <Text numberOfLines={1} style={[styles.orderMeta, { color: colors.muted }]}>
          {pharmacy ? `${date} · ${pharmacy}` : date}
        </Text>
      </View>
      <View style={[styles.orderInset, { backgroundColor: insetBg }]}>
        <Text numberOfLines={1} style={[styles.itemText, { color: colors.ink }]}>{item}</Text>
      </View>
      {primary && <FlowButton label={primary.label} onPress={primary.onPress} arrow singleLine style={styles.orderPrimary} labelStyle={styles.orderPrimaryLabel} />}
      <View style={styles.pair}>
        <FlowButton label="Receipt" kind="secondary" onPress={onReceipt} singleLine style={styles.orderSecondary} labelStyle={styles.orderSecondaryLabel} />
        <FlowButton label="Reorder" kind="secondary" onPress={onReorder} singleLine style={styles.orderSecondary} labelStyle={[styles.orderSecondaryLabel, { color: colors.green, fontWeight: '600' }]} />
      </View>
    </FlowCard>
  );
});

export const flowLayout = StyleSheet.create({
  compact: { gap: 10 },
  stack: { gap: 12 },
  row: { flexDirection: 'row', gap: 8 },
});

const styles = StyleSheet.create({
  screen: { width: '100%', alignSelf: 'center', paddingTop: 4, gap: 12 },
  heading: { gap: 2, marginBottom: 0 },
  title: { fontSize: 22, lineHeight: 27, fontWeight: '800', letterSpacing: -0.5, includeFontPadding: false },
  subtitle: { fontSize: 12.5, lineHeight: 17, includeFontPadding: false },
  card: { padding: 14, borderRadius: 20 },
  button: { minHeight: 38, paddingVertical: 7, paddingHorizontal: 11, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6, borderRadius: 999 },
  buttonLabel: { fontSize: 13.5, lineHeight: 17, fontWeight: '700', flexShrink: 1, textAlign: 'center', includeFontPadding: false },
  buttonLabelSecondary: { fontWeight: '500' },
  disabled: { opacity: 0.6 },
  input: { fontSize: 13.5, lineHeight: 19, paddingVertical: 6 },
  search: { ...customerCard, minHeight: 40, borderRadius: 999, flexDirection: 'row', alignItems: 'center', gap: 9, paddingHorizontal: 14 },
  searchInput: { minWidth: 0, flex: 1 },
  filters: { gap: 6, paddingVertical: 1 },
  filter: { minHeight: 32, paddingHorizontal: 13, paddingVertical: 5, justifyContent: 'center', borderWidth: 1, borderRadius: 999 },
  filterLabel: { fontSize: 12.5, lineHeight: 17, fontWeight: '500', includeFontPadding: false },
  contextStrip: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 16, paddingHorizontal: 14 },
  contextWithSubtitle: { minHeight: 56, paddingVertical: 10 },
  contextSingle: { minHeight: 44, paddingVertical: 7 },
  contextCopy: { flex: 1, minWidth: 0, gap: 2 },
  contextTitle: { fontSize: 13.5, lineHeight: 18, fontWeight: '700', includeFontPadding: false },
  contextTitleRegular: { fontSize: 13, fontWeight: '500' },
  contextSubtitle: { fontSize: 11.5, lineHeight: 15.5, includeFontPadding: false },
  stripAction: { minHeight: 30, flexShrink: 0, paddingVertical: 5, paddingHorizontal: 10 },
  stripActionLabel: { fontSize: 12, fontWeight: '600' },
  anyPharmacy: { minHeight: 58, borderWidth: 1, borderRadius: 18, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 15, paddingVertical: 10 },
  anyTitle: { fontSize: 15, lineHeight: 20, fontWeight: '700', includeFontPadding: false, letterSpacing: -0.25 },
  pharmacyCard: { padding: 15, gap: 10, borderRadius: 20 },
  pharmacyTopBlock: { gap: 2 },
  pharmacyHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  pharmacyName: { flex: 1, fontSize: 16.5, lineHeight: 22, fontWeight: '700', letterSpacing: -0.35, includeFontPadding: false },
  verified: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, flexShrink: 0 },
  verifiedLabel: { fontWeight: '600', fontSize: 11.5, lineHeight: 15, includeFontPadding: false },
  pharmacyMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingTop: 2 },
  metaText: { fontSize: 12, lineHeight: 16, includeFontPadding: false, flexShrink: 1 },
  coverageText: { textAlign: 'right', fontWeight: '600' },
  choosePharmacy: { minHeight: 40, borderRadius: 999 },
  dropzone: { borderStyle: 'dashed', borderWidth: 1.5, borderRadius: 20, alignItems: 'center', justifyContent: 'center', minHeight: 140, paddingHorizontal: 15, paddingVertical: 18, gap: 13 },
  uploadCopy: { alignItems: 'center', gap: 3 },
  uploadTitle: { fontSize: 16, lineHeight: 20, fontWeight: '800', letterSpacing: -0.3, includeFontPadding: false, textAlign: 'center' },
  uploadHint: { fontSize: 12, lineHeight: 16, textAlign: 'center', includeFontPadding: false },
  pair: { flexDirection: 'row', alignItems: 'stretch', gap: 8 },
  uploadActions: { width: '100%' },
  uploadButton: { flex: 1, minWidth: 0, minHeight: 36, paddingVertical: 6, paddingHorizontal: 8 },
  uploadLabel: { fontSize: 12, fontWeight: '600' },
  options: { padding: 14, gap: 12, borderRadius: 20 },
  optionGroup: { gap: 7 },
  sectionLabel: { fontSize: 13, lineHeight: 17, fontWeight: '700', includeFontPadding: false },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 40, paddingVertical: 7, paddingHorizontal: 12, borderRadius: 12, borderWidth: 1 },
  choiceLabel: { fontSize: 12.5, lineHeight: 16, fontWeight: '500', includeFontPadding: false },
  center: { justifyContent: 'center', borderRadius: 999 },
  centerText: { textAlign: 'center', fontSize: 12 },
  alternative: { flex: 1, minWidth: 0, paddingHorizontal: 8 },
  radio: { alignItems: 'center', justifyContent: 'center', borderWidth: 1.7 },
  radioDot: { width: '56%', height: '56%', borderRadius: 99 },
  orderCard: { gap: 10, padding: 15, borderRadius: 20 },
  orderHeader: { gap: 2 },
  orderTopRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  orderId: { flex: 1, minWidth: 0, fontSize: 15.5, lineHeight: 20, fontWeight: '800', letterSpacing: -0.35, includeFontPadding: false },
  orderMeta: { fontSize: 12, lineHeight: 16, includeFontPadding: false },
  status: { paddingHorizontal: 9, paddingVertical: 4, borderRadius: 999, maxWidth: '50%', flexShrink: 0 },
  statusText: { fontSize: 10, lineHeight: 13, fontWeight: '700', includeFontPadding: false, textAlign: 'center' },
  orderInset: { borderRadius: 12, paddingHorizontal: 11, paddingVertical: 8 },
  itemText: { fontSize: 12.5, fontWeight: '500', lineHeight: 17, includeFontPadding: false },
  orderPrimary: { minHeight: 39, paddingVertical: 7 },
  orderPrimaryLabel: { fontSize: 13.5, fontWeight: '700' },
  orderSecondary: { flex: 1, minHeight: 35, paddingVertical: 6 },
  orderSecondaryLabel: { fontSize: 12.5, fontWeight: '500' },
});
