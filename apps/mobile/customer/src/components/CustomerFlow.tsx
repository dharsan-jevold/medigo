import React, { useContext, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View, type StyleProp, type TextInputProps, type TextStyle, type ViewStyle } from 'react-native';
import Svg, { Path, Rect } from 'react-native-svg';
import { CustomerFontLoaded, CustomerText as Text, customerCard, useCustomerColors } from './CustomerHome';
import { DarkMode } from './Appearance';
import { ArrowRight, Camera, Clock, FileText, MapPin, RotateCcw, Search, ShieldCheck, Storefront, Truck } from './Icons';

export function FlowScreen({ title, subtitle, padding, maxWidth, children }: {
  title: string;
  subtitle?: string;
  padding: number;
  maxWidth?: number;
  children: ReactNode;
}) {
  const colors = useCustomerColors();
  return (
    <View style={[styles.screen, { paddingHorizontal: padding, maxWidth }]}>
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

export function FlowButton({ label, onPress, kind = 'primary', icon: Icon, arrow, disabled, busy, style, labelStyle }: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'outline' | 'text' | 'soft';
  icon?: typeof Truck;
  arrow?: boolean;
  disabled?: boolean;
  busy?: boolean;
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
      <Text style={[styles.buttonLabel, { color: ink }, !primary && styles.buttonLabelSecondary, labelStyle]}>{label}</Text>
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

function FlowIcon({ children, size = 36 }: { children: ReactNode; size?: number }) {
  const colors = useCustomerColors();
  return <View style={[styles.icon, { backgroundColor: colors.background, width: size, height: size, borderRadius: size * 0.39 }]}>{children}</View>;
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
  const Icon = icon === 'pharmacy' ? Storefront : MapPin;
  return (
    <FlowCard style={[styles.contextStrip, subtitle ? styles.contextWithSubtitle : styles.contextSingle, outlined && { borderWidth: 1, borderColor: colors.border }]}>
      <FlowIcon size={subtitle ? 36 : 28}><Icon size={subtitle ? 17 : 15} color={icon === 'pharmacy' ? colors.darkGreen : colors.green} /></FlowIcon>
      <View style={styles.contextCopy}>
        <Text style={[styles.contextTitle, { color: colors.ink }, !subtitle && styles.contextTitleRegular]} numberOfLines={1}>{title}</Text>
        {!!subtitle && <Text style={[styles.contextSubtitle, { color: colors.muted }]} numberOfLines={1}>{subtitle}</Text>}
      </View>
      <FlowButton label={action} onPress={onPress} kind={icon === 'pharmacy' ? 'outline' : filledAction ? 'soft' : 'text'} style={styles.stripAction} labelStyle={styles.stripActionLabel} />
    </FlowCard>
  );
}

export function AnyPharmacyCard({ onPress }: { onPress: () => void }) {
  const colors = useCustomerColors();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={[customerCard, styles.anyPharmacy, { borderColor: colors.border, backgroundColor: colors.surface }]}>
      <FlowIcon size={40}>
        <Svg width={21} height={21} viewBox="0 0 24 24" fill="none" stroke={colors.green} strokeWidth={1.8} strokeLinejoin="round">
          <Path d="m13.6 2-9.4 10h6.2L9.1 22l10.7-12h-6.7L13.6 2Z" />
        </Svg>
      </FlowIcon>
      <View style={styles.contextCopy}>
        <Text style={[styles.anyTitle, { color: colors.ink }]}>Use Any Available Pharmacy</Text>
        <Text style={[styles.contextSubtitle, { color: colors.muted }]}>First available pharmacy handles your Rx.</Text>
      </View>
      <RadioMark checked={false} size={20} />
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
  return (
    <FlowCard style={styles.pharmacyCard}>
      <View style={styles.pharmacyHeader}>
        <FlowIcon size={44}><Storefront size={22} color={colors.darkGreen} /></FlowIcon>
        <View style={styles.contextCopy}>
          <Text numberOfLines={1} style={[styles.pharmacyName, { color: colors.ink }]}>{name}</Text>
          <View style={styles.pharmacyLocation}>
            <View style={[styles.verified, { backgroundColor: colors.background }]}>
              <ShieldCheck size={12} color={colors.green} />
              <Text style={[styles.verifiedLabel, { color: colors.darkGreen }]}>Verified</Text>
            </View>
            <Text numberOfLines={1} style={[styles.contextSubtitle, { flex: 1, color: colors.muted }]}>{location}</Text>
          </View>
        </View>
      </View>
      <View style={[styles.pharmacyMeta, { borderColor: colors.border }]}>
        <View style={styles.metaItem}>
          <Clock size={14} color="#8997AB" />
          <Text style={[styles.metaText, { color: colors.muted }]}>{hours}</Text>
        </View>
        <View style={[styles.metaItem, styles.coverage]}>
          <Truck size={14} color={colors.green} />
          <Text style={[styles.metaText, styles.coverageText, { color: colors.muted }]}>{coverage}</Text>
        </View>
      </View>
      {!!onChoose && <FlowButton label="Choose Pharmacy" onPress={onChoose} style={styles.choosePharmacy} />}
    </FlowCard>
  );
}

function UploadCloud({ color, size = 25 }: { color: string; size?: number }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><Path d="M5.5 17.5a5.5 5.5 0 1 1 8.6-5.9 4.4 4.4 0 1 1 3.7 7.2M12 21v-8m-3 3 3-3 3 3" /></Svg>;
}

function GalleryIcon({ color = '#195B2B', size = 14 }: { color?: string; size?: number }) {
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round"><Rect x="3" y="3" width="18" height="18" rx="2" /><Path d="M3 17l5-5 4 4 4-6 5 6M8 8h.01" /></Svg>;
}

export function PrescriptionDropzone({ onCamera, onGallery, onPdf }: { onCamera: () => void; onGallery: () => void; onPdf: () => void }) {
  const colors = useCustomerColors();
  const dark = useContext(DarkMode);
  return (
    <View style={[styles.dropzone, { backgroundColor: dark ? colors.surface : '#EBF7EE', borderColor: dark ? colors.green : '#8DC67F' }]}>
      <View style={[styles.uploadIcon, { backgroundColor: dark ? colors.background : colors.surface }]}><UploadCloud color={colors.green} /></View>
      <View style={styles.uploadCopy}>
        <Text accessibilityRole="header" style={[styles.uploadTitle, { color: colors.ink }]}>Upload Prescription</Text>
        <Text style={[styles.uploadHint, { color: colors.muted }]}>Photo, gallery or PDF (valid up to 3 months)</Text>
      </View>
      <View style={[styles.pair, styles.uploadActions]}>
        <FlowButton label="Camera" icon={Camera} onPress={onCamera} style={styles.uploadButton} labelStyle={styles.uploadLabel} />
        <FlowButton label="Gallery" icon={GalleryIcon} onPress={onGallery} kind="outline" style={styles.uploadButton} labelStyle={styles.uploadLabel} />
        <FlowButton label="PDF" icon={FileText} onPress={onPdf} kind="outline" style={styles.uploadButton} labelStyle={styles.uploadLabel} />
      </View>
    </View>
  );
}

export function RadioMark({ checked, size = 16 }: { checked: boolean; size?: number }) {
  const colors = useCustomerColors();
  return <View style={[styles.radio, { width: size, height: size, borderRadius: size / 2, borderColor: checked ? colors.green : '#C7D1DA' }]}>{checked && <View style={[styles.radioDot, { backgroundColor: colors.green }]} />}</View>;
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
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked }} onPress={onPress}
      style={[styles.choice, { borderColor: checked ? colors.green : colors.border, backgroundColor: checked ? colors.background : colors.surface }, !radio && styles.center, style]}>
      {radio && <RadioMark checked={checked} />}
      <View style={radio ? styles.contextCopy : undefined}>
        <Text style={[styles.choiceLabel, { color: checked ? colors.darkGreen : colors.muted }, checked && { fontWeight: '600' }, !radio && styles.centerText]}>{label}</Text>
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
  emerald: ['#EAF5E7', '#195B2B', '#283C2B', '#A6D9A3'],
  amber: ['#FCF6DF', '#A5510D', '#4D3B1C', '#F6C782'],
  rose: ['#FDF0F0', '#C5272D', '#47272B', '#FFB3B2'],
  gray: ['#F2F4F7', '#475467', '#313638', '#DBE2E4'],
  blue: ['#EAF3FC', '#255D88', '#223949', '#ABCFF0'],
  purple: ['#F2EEFC', '#644B96', '#392D4B', '#DDC6FF'],
};

export function OrderHistoryCard({ id, date, status, tone, pharmacy, preferences, item, quantity, primary, onReceipt, onReorder }: {
  id: string;
  date: string;
  status: string;
  tone: FlowTone;
  pharmacy: string;
  preferences?: string;
  item: string;
  quantity: number;
  primary?: { label: string; onPress: () => void; icon?: typeof Truck };
  onReceipt: () => void;
  onReorder: () => void;
}) {
  const colors = useCustomerColors();
  const dark = useContext(DarkMode);
  const [badgeLight, inkLight, badgeDark, inkDark] = statusColors[tone];
  return (
    <FlowCard style={[styles.orderCard, tone === 'amber' && { borderWidth: 1, borderColor: dark ? badgeDark : '#F3E7C7' }]}>
      <View style={styles.orderHeader}>
        <View style={styles.contextCopy}>
          <Text numberOfLines={1} style={[styles.orderId, { color: colors.ink }]}>{id}</Text>
          <Text style={[styles.contextSubtitle, { color: colors.muted }]}>Ordered {date}</Text>
        </View>
        <View style={[styles.status, { backgroundColor: dark ? badgeDark : badgeLight }]}>
          <Text numberOfLines={2} style={[styles.statusText, { color: dark ? inkDark : inkLight }]}>{status.toUpperCase()}</Text>
        </View>
      </View>
      <View style={[styles.orderInset, { backgroundColor: colors.background, borderColor: colors.border }]}>
        <Text numberOfLines={1} style={[styles.orderPharmacy, { color: colors.darkGreen }]}>{pharmacy}</Text>
        {!!preferences && <Text style={[styles.contextSubtitle, { color: colors.muted }]}>{preferences}</Text>}
      </View>
      <View style={[styles.orderInset, styles.itemRow, { backgroundColor: dark ? colors.background : '#F6F7F9', borderColor: dark ? colors.border : '#F1F3F5' }]}>
        <Text numberOfLines={1} style={[styles.itemText, { color: colors.ink }]}>{item}</Text>
        <Text style={[styles.quantity, { color: colors.ink, backgroundColor: colors.surface, borderColor: colors.border }]}>Qty: {quantity}</Text>
      </View>
      {primary && <FlowButton label={primary.label} icon={primary.icon} onPress={primary.onPress} arrow />}
      <View style={styles.pair}>
        <FlowButton label="Receipt" kind="secondary" icon={FileText} onPress={onReceipt} style={styles.orderSecondary} />
        <FlowButton label="Reorder" kind="secondary" icon={RotateCcw} onPress={onReorder} style={styles.orderSecondary} />
      </View>
    </FlowCard>
  );
}

export const flowLayout = StyleSheet.create({
  compact: { gap: 12 },
  stack: { gap: 16 },
  row: { flexDirection: 'row', gap: 8 },
});

const styles = StyleSheet.create({
  screen: { width: '100%', alignSelf: 'center', paddingTop: 7, gap: 16 },
  heading: { gap: 2, marginBottom: 1 },
  title: { fontSize: 24, lineHeight: 30, fontWeight: '800', letterSpacing: -0.65, includeFontPadding: false },
  subtitle: { fontSize: 14, lineHeight: 20, includeFontPadding: false },
  card: { padding: 16 },
  button: { minHeight: 40, paddingVertical: 8, paddingHorizontal: 11, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 7, borderRadius: 999 },
  buttonLabel: { fontSize: 14, lineHeight: 18, fontWeight: '700', flexShrink: 1, textAlign: 'center', includeFontPadding: false },
  buttonLabelSecondary: { fontWeight: '500' },
  disabled: { opacity: 0.6 },
  input: { fontSize: 14, lineHeight: 20, paddingVertical: 8 },
  search: { ...customerCard, minHeight: 44, borderRadius: 999, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16 },
  searchInput: { minWidth: 0, flex: 1 },
  filters: { gap: 8, paddingVertical: 1 },
  filter: { minHeight: 35, paddingHorizontal: 16, paddingVertical: 6, justifyContent: 'center', borderWidth: 1, borderRadius: 999 },
  filterLabel: { fontSize: 14, lineHeight: 20, fontWeight: '500', includeFontPadding: false },
  icon: { alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  contextStrip: { flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 17, paddingVertical: 8, paddingHorizontal: 14 },
  contextWithSubtitle: { minHeight: 66, gap: 11 },
  contextSingle: { minHeight: 49 },
  contextCopy: { flex: 1, minWidth: 0, gap: 3 },
  contextTitle: { fontSize: 15, lineHeight: 19, fontWeight: '700', includeFontPadding: false },
  contextTitleRegular: { fontSize: 14, fontWeight: '500' },
  contextSubtitle: { fontSize: 13, lineHeight: 17, includeFontPadding: false },
  stripAction: { minHeight: 32, maxWidth: '44%', paddingVertical: 5, paddingHorizontal: 11 },
  stripActionLabel: { fontSize: 13, fontWeight: '700' },
  anyPharmacy: { minHeight: 79, borderWidth: 1.3, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
  anyTitle: { fontSize: 16, lineHeight: 21, fontWeight: '700', includeFontPadding: false, letterSpacing: -0.3 },
  pharmacyCard: { padding: 20, gap: 17 },
  pharmacyHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  pharmacyName: { fontSize: 18, lineHeight: 24, fontWeight: '700', letterSpacing: -0.45, includeFontPadding: false },
  pharmacyLocation: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'nowrap' },
  verified: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 7, paddingVertical: 3, borderRadius: 999 },
  verifiedLabel: { fontWeight: '600', fontSize: 12, lineHeight: 15, includeFontPadding: false },
  pharmacyMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 7, paddingTop: 13, borderTopWidth: StyleSheet.hairlineWidth },
  metaItem: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 5 },
  metaText: { flexShrink: 1, fontSize: 12, lineHeight: 16, includeFontPadding: false },
  coverage: { justifyContent: 'flex-end' },
  coverageText: { textAlign: 'right' },
  choosePharmacy: { minHeight: 43, marginTop: 1, boxShadow: '0px 4px 8px rgba(64, 170, 32, 0.16)' },
  dropzone: { borderStyle: 'dashed', borderWidth: 1.5, borderRadius: 24, alignItems: 'center', justifyContent: 'center', minHeight: 208, padding: 20, gap: 15 },
  uploadIcon: { width: 48, height: 48, borderRadius: 17, alignItems: 'center', justifyContent: 'center', boxShadow: '0px 2px 5px rgba(25, 91, 43, 0.06)' },
  uploadCopy: { alignItems: 'center', gap: 6 },
  uploadTitle: { fontSize: 18, lineHeight: 24, fontWeight: '700', letterSpacing: -0.45, includeFontPadding: false, textAlign: 'center' },
  uploadHint: { fontSize: 13, lineHeight: 18, textAlign: 'center', includeFontPadding: false },
  pair: { flexDirection: 'row', alignItems: 'stretch', gap: 8 },
  uploadActions: { width: '100%' },
  uploadButton: { flex: 1, minWidth: 0, gap: 4, paddingHorizontal: 4 },
  uploadLabel: { fontSize: 12.5, fontWeight: '700' },
  options: { gap: 15 },
  optionGroup: { gap: 8 },
  sectionLabel: { fontSize: 15, lineHeight: 21, fontWeight: '700', includeFontPadding: false, marginBottom: 2 },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 40, paddingVertical: 7, paddingHorizontal: 14, borderRadius: 17, borderWidth: 1 },
  choiceLabel: { fontSize: 14, lineHeight: 18, fontWeight: '500', includeFontPadding: false },
  center: { justifyContent: 'center', borderRadius: 999 },
  centerText: { textAlign: 'center' },
  alternative: { flex: 1, minWidth: 0, paddingHorizontal: 6 },
  radio: { alignItems: 'center', justifyContent: 'center', borderWidth: 1.6 },
  radioDot: { width: '64%', height: '64%', borderRadius: 99 },
  orderCard: { gap: 9, padding: 16 },
  orderHeader: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, marginBottom: 2 },
  orderId: { fontSize: 17, lineHeight: 22, fontWeight: '800', letterSpacing: -0.4, includeFontPadding: false },
  status: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, maxWidth: '52%' },
  statusText: { fontSize: 11, lineHeight: 15, fontWeight: '700', includeFontPadding: false, textAlign: 'center' },
  orderInset: { borderRadius: 17, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 12, paddingVertical: 9, gap: 4 },
  orderPharmacy: { fontSize: 14, lineHeight: 17, fontWeight: '700', includeFontPadding: false },
  itemRow: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 8 },
  itemText: { flex: 1, fontSize: 14, fontWeight: '500', lineHeight: 18, includeFontPadding: false },
  quantity: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3, fontSize: 11, lineHeight: 15, fontWeight: '700', includeFontPadding: false },
  orderSecondary: { flex: 1, minHeight: 36 },
});
