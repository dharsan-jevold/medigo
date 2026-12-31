import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Animated, Image, Pressable, ScrollView, StyleSheet, Text as NativeText, TextInput, View, useWindowDimensions, type TextProps, type ViewStyle, type StyleProp } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { DarkMode } from './Appearance';
import { ArrowRight, Bell, Check, ChevronRight, Package, Pill, Search } from './Icons';

export const customerColors = {
  green: '#40AA20',
  darkGreen: '#195B2B',
  background: '#F2F8F3',
  surface: '#FFFFFF',
  ink: '#101828',
  muted: '#667085',
  border: '#E4EAE5',
};

const darkColors = {
  ...customerColors,
  green: '#4EB562',
  background: '#0B0F0C',
  surface: '#191B1A',
  darkGreen: '#7CCB88',
  ink: '#F5F7F5',
  muted: '#A0A8A3',
  border: '#2C302D',
};

export function useCustomerColors() {
  return useContext(DarkMode) ? darkColors : customerColors;
}

const useColors = useCustomerColors;

export const CustomerFontLoaded = createContext(false);

export function CustomerText({ style, ...props }: TextProps) {
  const loaded = useContext(CustomerFontLoaded);
  const weight = StyleSheet.flatten(style)?.fontWeight;
  const fontFamily = Number(weight) >= 700 || weight === 'bold'
    ? 'CustomerInterBold'
    : Number(weight) >= 600 ? 'CustomerInterSemibold' : 'CustomerInter';
  return <NativeText {...props} style={[style, loaded && { fontFamily, fontWeight: 'normal' }]} />;
}

const Text = CustomerText;

export const CUSTOMER_HEADER_HEIGHT = 66;

export function CustomerHeader({ padding, unread, onMenu, onNotifications, brandStyle }: {
  padding: number;
  unread: number;
  onMenu: () => void;
  onNotifications: () => void;
  brandStyle?: StyleProp<Animated.WithAnimatedValue<ViewStyle>>;
}) {
  const colors = useColors();
  const dark = useContext(DarkMode);
  const buttonSurface = dark ? '#232624' : colors.surface;
  const buttonBorder = dark ? '#323634' : colors.border;
  return (
    <View pointerEvents="box-none" style={[styles.header, { paddingHorizontal: padding }]}>
      <View style={styles.headerSide}>
        <Pressable style={[styles.menuButton, { backgroundColor: buttonSurface, borderColor: buttonBorder }]} onPress={onMenu} accessibilityLabel="Open navigation menu" accessibilityRole="button">
          <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
            <Path d="M4 9h16M4 15h16" stroke={colors.ink} strokeWidth={2.2} strokeLinecap="round" />
          </Svg>
        </Pressable>
      </View>
      <Animated.View pointerEvents="none" style={[styles.brand, brandStyle]} accessibilityLabel="ZIVIPLUS Healthcare and Pharmacy">
        <Text style={[styles.brandName, { color: colors.green }]}>ZIVIPLUS</Text>
        <Text numberOfLines={1} style={[styles.brandSubtitle, { color: colors.ink }]}>HEALTHCARE &amp; PHARMACY</Text>
      </Animated.View>
      <View style={[styles.headerSide, { alignItems: 'flex-end' }]}>
        <Pressable style={[styles.notificationButton, { backgroundColor: buttonSurface, borderColor: buttonBorder }]} onPress={onNotifications} accessibilityLabel={`Notifications${unread ? `, ${unread} unread` : ''}`} accessibilityRole="button">
          <Bell size={21} color={colors.ink} />
          {unread > 0 && <View style={[styles.notificationDot, { borderColor: buttonSurface, backgroundColor: colors.green }]} />}
        </Pressable>
      </View>
    </View>
  );
}

function Sliders({ color }: { color: string }) {
  return (
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
      <Path d="M3 6h7m4 0h7M10 3v6M3 12h13m4 0h1m-5-3v6M3 18h3m4 0h11M6 15v6" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

export function HomeSearch({ onSearch, onOrders }: { onSearch: (query: string) => void; onOrders: () => void }) {
  const [query, setQuery] = useState('');
  const { width } = useWindowDimensions();
  const colors = useColors();
  const dark = useContext(DarkMode);
  const loaded = useContext(CustomerFontLoaded);
  const searchSurface = dark ? '#232624' : colors.surface;
  return (
    <View style={styles.searchRow}>
      <View style={[styles.search, { backgroundColor: searchSurface }]}>
        <Search size={17} color={dark ? '#A0A8A3' : '#8290A3'} />
        <TextInput
          accessibilityLabel="Search pharmacies or order ID"
          placeholder="Search pharmacies or order ID…"
          placeholderTextColor={colors.muted}
          style={[styles.searchInput, { color: colors.ink, fontSize: width < 375 ? 13 : 14 }, loaded && { fontFamily: 'CustomerInter' }]}
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={() => onSearch(query.trim())}
          returnKeyType="search"
          autoCorrect={false}
        />
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Order filters" style={[styles.searchFilter, { backgroundColor: searchSurface }]} onPress={onOrders}>
        <Sliders color={colors.ink} />
      </Pressable>
    </View>
  );
}

const BANNER_PHOTOS = [
  { source: require('../../assets/banner/banner-1.jpg'), label: 'Partner pharmacy illustration 1' },
  { source: require('../../assets/banner/banner-2.jpg'), label: 'Partner pharmacy illustration 2' },
  { source: require('../../assets/banner/banner-3.jpg'), label: 'Partner pharmacy illustration 3' },
  { source: require('../../assets/banner/banner-4.jpg'), label: 'Partner pharmacy illustration 4' },
];

const HERO_BANNER_BG = require('../../assets/banner/hero-ziviplus-care.jpg');

const HERO_SLIDE = {
  label: 'Rx Delivery',
  title: 'ZIVIPLUS Care',
  description: 'Verified pharmacists &\ndoorstep delivery!',
  action: 'Upload Rx',
};

function PlusBadgeIcon() {
  return (
    <Svg width={12} height={12} viewBox="0 0 24 24" fill="none">
      <Path d="M12 4v16M4 12h16" stroke="#FFFFFF" strokeWidth={3.6} strokeLinecap="round" />
    </Svg>
  );
}

function UploadArrowIcon() {
  return (
    <Svg width={15} height={15} viewBox="0 0 24 24" fill="none">
      <Path d="M5 12h14m-6-6 6 6-6 6" stroke="#0E6A12" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function HomeBanner({ onUpload, onPharmacies }: { onUpload: () => void; onPharmacies: () => void; onOrders?: () => void }) {
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [size, setSize] = useState({ width: 0, height: 196 });
  const [active, setActive] = useState(0);
  const activeRef = useRef(0);
  const draggingRef = useRef(false);
  activeRef.current = active;

  const totalSlides = 1 + BANNER_PHOTOS.length;

  const goToSlide = useCallback((index: number) => {
    if (size.width <= 0) return;
    activeRef.current = index;
    setActive(index);
    scroll.current?.scrollTo({ x: size.width * index, animated: true });
  }, [size.width]);

  useEffect(() => {
    if (size.width <= 0) return;
    const timer = setInterval(() => {
      if (draggingRef.current) return;
      goToSlide((activeRef.current + 1) % totalSlides);
    }, 4500);
    return () => clearInterval(timer);
  }, [active, size.width, totalSlides, goToSlide]);

  const bannerHeight = size.width > 0
    ? Math.round(Math.max(190, Math.min(216, size.width * 0.5625)))
    : 196;

  return (
    <View style={styles.bannerWrap}>
      <View
        onLayout={({ nativeEvent }) => {
          const { width } = nativeEvent.layout;
          if (width <= 0) return;
          const height = Math.round(Math.max(190, Math.min(216, width * 0.5625)));
          setSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
        }}
        style={[styles.banner, { height: bannerHeight }]}
      >
        {size.width > 0 && (
          <ScrollView
            ref={scroll}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onScrollBeginDrag={() => { draggingRef.current = true; }}
            onScrollEndDrag={() => { draggingRef.current = false; }}
            onMomentumScrollEnd={({ nativeEvent }) => {
              draggingRef.current = false;
              const next = Math.max(0, Math.min(totalSlides - 1, Math.round(nativeEvent.contentOffset.x / size.width)));
              setActive(next);
            }}
            onScroll={({ nativeEvent }) => {
              const next = Math.max(0, Math.min(totalSlides - 1, Math.round(nativeEvent.contentOffset.x / size.width)));
              if (next !== activeRef.current) setActive(next);
            }}
            scrollEventThrottle={32}
          >
            <View
              style={[styles.slide, { width: size.width, height: bannerHeight }]}
              importantForAccessibility={active === 0 ? 'auto' : 'no-hide-descendants'}
              accessibilityElementsHidden={active !== 0}
            >
              <Image
                source={HERO_BANNER_BG}
                style={{ position: 'absolute', top: 0, left: 0, width: size.width, height: bannerHeight }}
                resizeMode="cover"
                accessibilityIgnoresInvertColors
              />
              <View style={styles.slideContent}>
                <View style={styles.bannerCopy}>
                  <View style={styles.bannerLabel}>
                    <PlusBadgeIcon />
                    <Text style={styles.bannerLabelText}>{HERO_SLIDE.label}</Text>
                  </View>
                  <Text
                    style={[styles.bannerTitle, size.width < 340 && { fontSize: 22, lineHeight: 26 }]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    accessibilityRole="header"
                  >
                    {HERO_SLIDE.title}
                  </Text>
                  <Text style={styles.bannerDescription}>{HERO_SLIDE.description}</Text>
                  <Pressable
                    accessibilityRole="button"
                    style={({ pressed }) => [styles.bannerAction, pressed && { opacity: 0.92 }]}
                    onPress={onUpload}
                  >
                    <Text style={styles.bannerActionText}>{HERO_SLIDE.action}</Text>
                    <UploadArrowIcon />
                  </Pressable>
                </View>
              </View>
            </View>

            {BANNER_PHOTOS.map((photo, index) => {
              const slideIdx = index + 1;
              return (
                <Pressable
                  key={photo.label}
                  accessibilityRole="button"
                  accessibilityLabel="Browse partner pharmacies"
                  onPress={onPharmacies}
                  style={{ width: size.width, height: bannerHeight }}
                  importantForAccessibility={active === slideIdx ? 'auto' : 'no-hide-descendants'}
                  accessibilityElementsHidden={active !== slideIdx}
                >
                  <Image
                    source={photo.source}
                    style={{ width: size.width, height: bannerHeight }}
                    resizeMode="cover"
                  />
                </Pressable>
              );
            })}
          </ScrollView>
        )}

        <View style={[styles.pagination, active !== 0 && styles.paginationPhotoBackdrop]}>
          {Array.from({ length: totalSlides }).map((_, index) => {
            const isActive = index === active;
            return (
              <Pressable
                key={index}
                accessibilityRole="button"
                accessibilityLabel={`Show banner slide ${index + 1}`}
                accessibilityState={{ selected: isActive }}
                style={styles.dotTarget}
                onPress={() => goToSlide(index)}
              >
                <View style={[
                  styles.dot,
                  isActive ? styles.activeDot : styles.inactiveDot,
                ]} />
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

export function HomeEstimate({ orderId, pharmacy, formattedTotal, onReview }: { orderId: string; pharmacy: string; formattedTotal: string; onReview: () => void }) {
  const colors = useColors();
  const dark = useContext(DarkMode);
  const iconBg = dark ? '#202421' : '#EAF6E7';
  const accent = colors.green;
  const pillBg = dark ? '#1C2B1E' : '#DCF0D7';
  const pillInk = colors.darkGreen;
  const insetBg = dark ? '#232624' : '#F4F8F5';
  const borderColor = dark ? '#2C302D' : '#E6EFE7';

  return (
    <View style={[customerCard, styles.estimate, { backgroundColor: colors.surface, borderColor }]}>
      <View style={styles.estimateHeader}>
        <View style={[styles.estimateIcon, { backgroundColor: iconBg }]}>
          <Svg width={21} height={21} viewBox="0 0 24 24" fill="none">
            <Path
              d="M6 3a1 1 0 0 0-1 1v17l2.5-1.5L10 21l2-1.5L14 21l2.5-1.5L19 21V4a1 1 0 0 0-1-1H6Z"
              stroke={accent}
              strokeWidth={1.9}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <Path d="M8.5 8h7M8.5 11.5h7M8.5 15h4.5" stroke={accent} strokeWidth={1.8} strokeLinecap="round" />
          </Svg>
        </View>
        <View style={styles.estimateCopy}>
          <Text style={[styles.estimateTitle, { color: colors.ink }]} numberOfLines={1}>Estimate Ready</Text>
          <Text style={[styles.estimatePharmacy, { color: colors.muted }]} numberOfLines={1}>{pharmacy}</Text>
        </View>
        <Text style={[styles.estimateId, { backgroundColor: pillBg, color: pillInk }]} numberOfLines={1}>{orderId}</Text>
      </View>

      {formattedTotal ? (
        <View style={[styles.estimateAmountBox, { backgroundColor: insetBg }]}>
          <Text style={[styles.estimateAmountLabel, { color: colors.muted }]}>Total quote</Text>
          <Text style={[styles.estimateAmountValue, { color: colors.ink }]}>{formattedTotal}</Text>
        </View>
      ) : null}

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Review estimate for order ${orderId}`}
        style={({ pressed }) => [styles.primaryButton, pressed && { opacity: 0.92 }]}
        onPress={onReview}
      >
        <Text style={styles.primaryButtonLabel}>Review Estimate</Text>
        <ArrowRight size={15} color="#FFFFFF" />
      </Pressable>
    </View>
  );
}

const deliverySteps = ['Confirmed', 'Packed', 'On Way', 'Delivered'] as const;
const deliveryProgressWidths = ['0%', '33.33%', '66.66%', '100%'] as const;

export function HomeDelivery({ orderId, step, onTrack }: { orderId: string; step: 1 | 2 | 3 | 4; onTrack: () => void }) {
  const colors = useColors();
  const dark = useContext(DarkMode);
  const trackBg = dark ? '#343835' : '#DCE5DE';
  const nodePendingBorder = dark ? '#4B504C' : '#CBD5E1';
  const insetBg = dark ? '#232624' : '#F4F8F5';
  const pillBg = dark ? '#1C2B1E' : '#DCF0D7';
  const iconBg = dark ? '#202421' : '#EAF6E7';
  const completed = step === 4;
  const activeLabel = deliverySteps[step - 1];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Track your delivery, order ${orderId}, ${activeLabel}`}
      onPress={onTrack}
      style={({ pressed }) => [
        customerCard,
        styles.delivery,
        { backgroundColor: colors.surface, borderColor: dark ? '#2C302D' : '#E6EFE7' },
        pressed && { opacity: 0.95 },
      ]}
    >
      <View style={styles.deliveryHeader}>
        <View style={[styles.deliveryIcon, { backgroundColor: iconBg }]}>
          <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={colors.green} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round">
            <Path d="M3.5 7.5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1V12h-6V7.5Z" />
            <Path d="M3 12h6.8l1.6 4.8h3.1" />
            <Path d="M14.5 16.8c0-3 .8-5.2 2-6.8" />
            <Path d="M17.8 14.9 15.8 6h-2.5" />
            <Circle cx="6.2" cy="17.5" r="2.6" />
            <Circle cx="18" cy="17.5" r="2.6" />
          </Svg>
        </View>
        <View style={styles.deliveryCopy}>
          <Text style={[styles.deliveryTitle, { color: colors.ink }]} numberOfLines={1}>Track Your Delivery</Text>
          <Text style={[styles.deliveryOrderId, { color: colors.muted }]} numberOfLines={1}>Order #{orderId}</Text>
        </View>
        <View style={styles.deliveryRight}>
          <Text style={[styles.deliveryBadge, { backgroundColor: pillBg, color: colors.darkGreen }]} numberOfLines={1}>
            {activeLabel}
          </Text>
          <View style={[styles.deliveryArrow, { backgroundColor: insetBg }]}>
            <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
              <Path d="m9 6 6 6-6 6" stroke={colors.darkGreen} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
          </View>
        </View>
      </View>

      <View style={[styles.timelineBox, { backgroundColor: insetBg }]}>
        <View style={styles.timeline}>
          <View style={[styles.timelineTrack, { backgroundColor: trackBg }]}>
            <View
              style={[
                styles.timelineFill,
                { width: deliveryProgressWidths[step - 1], backgroundColor: colors.green },
              ]}
            />
          </View>
          {deliverySteps.map((label, index) => {
            const done = completed || index + 1 < step;
            const current = !completed && index + 1 === step;
            return (
              <View style={styles.timelineStep} key={label}>
                <View
                  style={[
                    styles.timelineNode,
                    { backgroundColor: colors.surface, borderColor: nodePendingBorder },
                    done && { backgroundColor: colors.green, borderColor: colors.green },
                    current && [
                      styles.timelineNodeCurrent,
                      { backgroundColor: colors.surface, borderColor: colors.green },
                    ],
                  ]}
                >
                  {done ? (
                    <Check size={13} color="#FFFFFF" />
                  ) : current ? (
                    <View style={[styles.timelineInnerDot, { backgroundColor: colors.green }]} />
                  ) : null}
                </View>
                <Text
                  numberOfLines={1}
                  style={[
                    styles.timelineText,
                    { color: current ? colors.darkGreen : done ? colors.ink : colors.muted },
                    (current || done) && { fontWeight: '700' },
                  ]}
                >
                  {label}
                </Text>
              </View>
            );
          })}
        </View>
      </View>
    </Pressable>
  );
}

export type HomeRecentOrder = {
  id: string;
  subtitle: string;
  status: string;
  tone: 'green' | 'amber' | 'red';
  delivered: boolean;
  onOpen: () => void;
};

export function HomeRecentOrders({ orders, onViewAll }: { orders: HomeRecentOrder[]; onViewAll: () => void }) {
  const colors = useColors();
  const dark = useContext(DarkMode);
  const tones = dark
    ? { green: ['#1C2B1E', '#7CCB88'], amber: ['#3B2E16', '#F7CC8A'], red: ['#462225', '#F5B7BA'] }
    : { green: ['#E8F4E5', customerColors.darkGreen], amber: ['#FBF6DF', '#A6530D'], red: ['#FCEBEC', '#B42318'] };
  if (orders.length === 0) return null;
  return (
    <View style={styles.recentOrders}>
      <View style={styles.recentHeader}>
        <Text accessibilityRole="header" style={[styles.deliveryTitle, { color: colors.ink, fontSize: 18 }]}>Recent Orders</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="View all orders" onPress={onViewAll} style={styles.viewAll}>
          <Text style={[styles.viewAllLabel, { color: colors.green }]}>View All</Text>
          <ArrowRight size={14} color={colors.green} />
        </Pressable>
      </View>
      {orders.map((order) => {
        const [tint, ink] = tones[order.tone];
        const Icon = order.delivered ? Package : Pill;
        return (
          <Pressable key={order.id} accessibilityRole="button" accessibilityLabel={`${order.id}, ${order.status}`} onPress={order.onOpen} style={[customerCard, styles.recentCard, { backgroundColor: colors.surface }]}>
            <View style={[styles.deliveryIcon, { backgroundColor: dark ? '#202421' : colors.background }]}><Icon size={20} color={colors.green} /></View>
            <View style={styles.deliveryCopy}>
              <Text style={[styles.cardTitle, { color: colors.ink }]} numberOfLines={1}>{order.id}</Text>
              <Text style={[styles.recentSubtitle, { color: colors.muted }]} numberOfLines={1}>{order.subtitle}</Text>
            </View>
            <Text style={[styles.recentStatus, { backgroundColor: tint, color: ink }]} numberOfLines={1}>{order.status}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export const customerCard = {
  borderRadius: 24,
  backgroundColor: customerColors.surface,
  boxShadow: '0px 8px 22px rgba(25, 91, 43, 0.045)',
} as const;

const styles = StyleSheet.create({
  header: { minHeight: CUSTOMER_HEADER_HEIGHT, flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  headerSide: { width: 44 },
  menuButton: { width: 42, height: 42, borderRadius: 21, borderWidth: 1, alignItems: 'center', justifyContent: 'center', boxShadow: '0px 4px 12px rgba(15, 23, 42, 0.08)' },
  brand: { flex: 1, minWidth: 0, alignItems: 'center', gap: 1 },
  brandName: { color: customerColors.green, fontSize: 21, fontWeight: '800', lineHeight: 27, includeFontPadding: false },
  brandSubtitle: { fontSize: 10, fontWeight: '600', letterSpacing: 1.05, lineHeight: 15, includeFontPadding: false },
  notificationButton: { width: 42, height: 42, borderRadius: 21, borderWidth: 1, alignItems: 'center', justifyContent: 'center', boxShadow: '0px 4px 12px rgba(15, 23, 42, 0.08)' },
  notificationDot: { position: 'absolute', top: 8, right: 8, width: 10, height: 10, borderRadius: 5, borderWidth: 1, backgroundColor: customerColors.green },
  searchRow: { flexDirection: 'row', gap: 10 },
  search: { ...customerCard, flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: 10, paddingHorizontal: 16, borderRadius: 999 },
  searchInput: { flex: 1, minWidth: 0, paddingVertical: 8, lineHeight: 20 },
  searchFilter: { ...customerCard, width: 44, minHeight: 44, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  bannerWrap: { position: 'relative' },
  banner: { ...customerCard, overflow: 'hidden', backgroundColor: '#19A815', borderRadius: 24 },
  bannerPhoto: { width: '100%', height: '100%' },
  slide: { position: 'relative', overflow: 'hidden', backgroundColor: '#19A815' },
  slideContent: { flex: 1, justifyContent: 'center', paddingHorizontal: 18, paddingVertical: 18 },
  bannerCopy: { maxWidth: '58%', alignItems: 'flex-start', zIndex: 2 },
  bannerLabel: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(255, 255, 255, 0.24)', paddingHorizontal: 11, paddingVertical: 4, borderRadius: 999 },
  bannerLabelText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700', letterSpacing: 0.1 },
  bannerTitle: { color: '#FFFFFF', marginTop: 10, fontSize: 24, lineHeight: 28, fontWeight: '800', letterSpacing: -0.6 },
  bannerDescription: { color: 'rgba(255, 255, 255, 0.94)', fontSize: 12.5, lineHeight: 17.5, marginTop: 5 },
  bannerAction: { minHeight: 38, marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 17, borderRadius: 999, backgroundColor: '#FFFFFF', boxShadow: '0px 4px 12px rgba(0, 70, 0, 0.14)' },
  bannerActionText: { color: '#0E6A12', fontSize: 14, fontWeight: '700' },
  pagination: { position: 'absolute', right: 12, bottom: 10, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4, paddingVertical: 2, borderRadius: 999, zIndex: 3 },
  paginationPhotoBackdrop: { backgroundColor: 'rgba(0, 0, 0, 0.28)' },
  dotTarget: { height: 18, paddingHorizontal: 3.5, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 7, height: 7, borderRadius: 3.5 },
  activeDot: { backgroundColor: '#FFFFFF' },
  inactiveDot: { backgroundColor: 'rgba(255, 255, 255, 0.48)' },
  estimate: { padding: 18, gap: 13, borderWidth: 1 },
  estimateHeader: { flexDirection: 'row', alignItems: 'center', gap: 11 },
  estimateIcon: { width: 42, height: 42, borderRadius: 15, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  estimateCopy: { flex: 1, minWidth: 0, gap: 2 },
  estimateTitle: { fontSize: 16.5, fontWeight: '800', letterSpacing: -0.35 },
  estimatePharmacy: { fontSize: 12.5, lineHeight: 16 },
  estimateId: { flexShrink: 0, overflow: 'hidden', paddingVertical: 4, paddingHorizontal: 9, borderRadius: 999, fontSize: 11, fontWeight: '700' },
  estimateAmountBox: { borderRadius: 16, paddingHorizontal: 14, paddingVertical: 11, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  estimateAmountLabel: { fontSize: 13, fontWeight: '600' },
  estimateAmountValue: { fontSize: 17.5, fontWeight: '800', letterSpacing: -0.3 },
  cardTitle: { fontSize: 15, lineHeight: 20, fontWeight: '800', letterSpacing: -0.2 },
  cardDescription: { fontSize: 14, lineHeight: 18 },
  primaryButton: { minHeight: 44, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, backgroundColor: customerColors.green, borderRadius: 999 },
  primaryButtonLabel: { color: '#FFFFFF', fontSize: 14.5, fontWeight: '700' },
  delivery: { padding: 16, gap: 14, borderWidth: 1 },
  deliveryHeader: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  deliveryIcon: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  deliveryCopy: { flex: 1, minWidth: 0, gap: 2 },
  deliveryTitle: { fontSize: 15.5, fontWeight: '800', letterSpacing: -0.35 },
  deliveryOrderId: { fontSize: 12.5, lineHeight: 16 },
  deliveryRight: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 },
  deliveryBadge: { fontSize: 11, fontWeight: '700', borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4, overflow: 'hidden' },
  deliveryArrow: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  timelineBox: { borderRadius: 16, paddingVertical: 14, paddingHorizontal: 4 },
  timeline: { flexDirection: 'row', position: 'relative' },
  timelineTrack: { position: 'absolute', top: 11.5, left: '12.5%', right: '12.5%', height: 3, borderRadius: 2, overflow: 'hidden' },
  timelineFill: { height: '100%', borderRadius: 2 },
  timelineStep: { flex: 1, alignItems: 'center', gap: 7 },
  timelineNode: { width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  timelineNodeCurrent: { borderWidth: 2.5, boxShadow: '0px 0px 0px 3px rgba(64, 170, 32, 0.16)' },
  timelineInnerDot: { width: 8, height: 8, borderRadius: 4 },
  timelineText: { fontSize: 11.5, lineHeight: 15, textAlign: 'center', fontWeight: '500' },
  recentOrders: { gap: 10 },
  recentHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2 },
  viewAll: { minHeight: 42, flexDirection: 'row', alignItems: 'center', gap: 4 },
  viewAllLabel: { color: customerColors.green, fontSize: 14, fontWeight: '700' },
  recentCard: { minHeight: 70, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
  recentSubtitle: { fontSize: 12, lineHeight: 16 },
  recentStatus: { maxWidth: '36%', overflow: 'hidden', fontSize: 11, fontWeight: '700', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 5 },
});
