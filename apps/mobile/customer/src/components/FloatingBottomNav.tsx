import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  LayoutChangeEvent,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Reanimated, {
  Easing as ReanimatedEasing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  ClipPath,
  Defs,
  Ellipse,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';

export type FloatingNavKey = 'dashboard' | 'pharmacies' | 'upload-rx' | 'orders' | 'profile';

export const FLOATING_NAV_HEIGHT = 64;
const PILL_INSET = 5;
const ACTIVE_PILL_HEIGHT = FLOATING_NAV_HEIGHT - PILL_INSET * 2;

export function getFloatingNavBottom(bottomSafeInset: number) {
  return Math.max(20, bottomSafeInset);
}

export interface FloatingBottomNavProps {
  activeNav: string;
  dark: boolean;
  isCompactScreen: boolean;
  bottomSafeInset: number;
  translateY: Animated.Value;
  quotationReadyCount?: number;
  onSelectTab: (tab: FloatingNavKey) => void;
}

const TABS: ReadonlyArray<{ nav: FloatingNavKey; label: string; shortLabel: string }> = [
  { nav: 'dashboard', label: 'Home', shortLabel: 'Home' },
  { nav: 'pharmacies', label: 'Partner Pharmacies', shortLabel: 'Pharmacy' },
  { nav: 'upload-rx', label: 'Upload Prescription', shortLabel: 'Rx' },
  { nav: 'orders', label: 'Orders', shortLabel: 'Orders' },
  { nav: 'profile', label: 'Profile', shortLabel: 'Profile' },
];

const NAV_COLORS = {
  light: {
    inactive: '#5B646D',
    active: '#11161A',
    badgeBorder: '#FFFFFF',
    boxShadow: '0px 10px 26px rgba(15, 23, 42, 0.14), 0px 2px 6px rgba(15, 23, 42, 0.05)',
    glassTop: '#FFFFFF',
    glassMid: '#E8EDF2',
    glassBottom: '#F5F7FA',
    glassOpacityTop: 0.78,
    glassOpacityMid: 0.62,
    glassOpacityBottom: 0.74,
    outerEdge: '#0F172A',
    outerEdgeOp: 0.12,
    rimColor: '#FFFFFF',
    rimTopOp: 0.9,
    rimMidOp: 0.35,
    rimBottomOp: 0.78,
    capGlowOp: 0.32,
    topBandOp: 0.38,
    causticOp: 0.22,
    activeTop: '#D4DCE4',
    activeBottom: '#FFFFFF',
    activeTopOp: 0.56,
    activeBottomOp: 0.48,
    activeOuter: '#0F172A',
    activeOuterOp: 0.08,
    activeRimColor: '#FFFFFF',
    activeRimTopOp: 0.85,
    activeRimBottomOp: 0.42,
    activeSheenOp: 0.36,
  },
  dark: {
    inactive: '#A8B0BA',
    active: '#FFFFFF',
    badgeBorder: '#23272D',
    boxShadow: '0px 12px 28px rgba(0, 0, 0, 0.55), 0px 2px 8px rgba(0, 0, 0, 0.28)',
    glassTop: '#2D3238',
    glassMid: '#1C2025',
    glassBottom: '#252930',
    glassOpacityTop: 0.84,
    glassOpacityMid: 0.74,
    glassOpacityBottom: 0.82,
    outerEdge: '#000000',
    outerEdgeOp: 0.45,
    rimColor: '#FFFFFF',
    rimTopOp: 0.26,
    rimMidOp: 0.08,
    rimBottomOp: 0.15,
    capGlowOp: 0.1,
    topBandOp: 0.12,
    causticOp: 0.06,
    activeTop: '#0B0D10',
    activeBottom: '#14171C',
    activeTopOp: 0.8,
    activeBottomOp: 0.68,
    activeOuter: '#000000',
    activeOuterOp: 0.32,
    activeRimColor: '#FFFFFF',
    activeRimTopOp: 0.14,
    activeRimBottomOp: 0.04,
    activeSheenOp: 0.08,
  },
} as const;

function isTabActive(activeNav: string, tabNav: FloatingNavKey): boolean {
  if (activeNav === tabNav) return true;
  if (
    tabNav === 'orders' &&
    (activeNav === 'order-tracking' ||
      activeNav === 'requests' ||
      activeNav === 'estimate-review' ||
      activeNav === 'checkout')
  ) {
    return true;
  }
  if (tabNav === 'pharmacies' && activeNav === 'pharmacy-detail') return true;
  if (tabNav === 'upload-rx' && activeNav === 'request-review') return true;
  return false;
}

function getActiveTabIndex(activeNav: string): number {
  const idx = TABS.findIndex((tab) => isTabActive(activeNav, tab.nav));
  return idx >= 0 ? idx : 0;
}

function SolidTabIcon({ tab, color, size = 22 }: { tab: FloatingNavKey; color: string; size?: number }) {
  if (tab === 'dashboard') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Path
          d="M12 2.5a1.5 1.5 0 0 1 .96.35l8.1 6.75a1.5 1.5 0 0 1 .54 1.15V19a3 3 0 0 1-3 3h-3.6a1 1 0 0 1-1-1v-4.5a2 2 0 1 0-4 0V21a1 1 0 0 1-1 1H5.4a3 3 0 0 1-3-3v-8.25c0-.44.2-.86.54-1.15l8.1-6.75c.27-.23.61-.35.96-.35Z"
          fill={color}
        />
      </Svg>
    );
  }
  if (tab === 'pharmacies') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Path
          d="M4.4 3h15.2a1.3 1.3 0 0 1 1.24.92l1.2 3.88a1.3 1.3 0 0 1-1.24 1.7H3.2a1.3 1.3 0 0 1-1.24-1.7l1.2-3.88A1.3 1.3 0 0 1 4.4 3Z"
          fill={color}
        />
        <Path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M4 11h16v8.5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V11Zm6.85 2h2.3v2.05h2.05v2.3h-2.05v2.05h-2.3v-2.05H8.8v-2.3h2.05V13Z"
          fill={color}
        />
      </Svg>
    );
  }
  if (tab === 'orders') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Path
          d="M12 2.7 19.6 6.85 12 11 4.4 6.85 12 2.7Z"
          fill={color}
          stroke={color}
          strokeWidth={0.8}
          strokeLinejoin="round"
        />
        <Path
          d="M3.7 8.4 11 12.4v8.45l-7.3-4V8.4Z"
          fill={color}
          stroke={color}
          strokeWidth={0.8}
          strokeLinejoin="round"
        />
        <Path
          d="M20.3 8.4 13 12.4v8.45l7.3-4V8.4Z"
          fill={color}
          stroke={color}
          strokeWidth={0.8}
          strokeLinejoin="round"
        />
      </Svg>
    );
  }
  if (tab === 'upload-rx') {
    return (
      <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M6.2 2.2h6.8c.55 0 1.08.22 1.47.61l4.52 4.52c.39.39.61.92.61 1.47v10.7a2.3 2.3 0 0 1-2.3 2.3H6.2a2.3 2.3 0 0 1-2.3-2.3v-15a2.3 2.3 0 0 1 2.3-2.3ZM12 9.4l4.1 4.1a.95.95 0 0 1-.67 1.62h-2.1v2.9a1.05 1.05 0 0 1-1.05 1.05h-.56a1.05 1.05 0 0 1-1.05-1.05v-2.9h-2.1a.95.95 0 0 1-.67-1.62L12 9.4Z"
          fill={color}
        />
      </Svg>
    );
  }
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="7.6" r="4.3" fill={color} />
      <Path
        d="M4.2 19.8c0-3.7 3.5-6.2 7.8-6.2s7.8 2.5 7.8 6.2a2.2 2.2 0 0 1-2.2 2.2H6.4a2.2 2.2 0 0 1-2.2-2.2Z"
        fill={color}
      />
    </Svg>
  );
}

function FrostedGlassSurface({ width, height, dark }: { width: number; height: number; dark: boolean }) {
  if (width <= 0 || height <= 0) return null;
  const r = height / 2;
  const p = dark ? NAV_COLORS.dark : NAV_COLORS.light;

  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <ClipPath id="navBarClip">
          <Rect x={0} y={0} width={width} height={height} rx={r} ry={r} />
        </ClipPath>
        <LinearGradient id="navBarTint" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%" stopColor={p.glassTop} stopOpacity={p.glassOpacityTop} />
          <Stop offset="48%" stopColor={p.glassMid} stopOpacity={p.glassOpacityMid} />
          <Stop offset="100%" stopColor={p.glassBottom} stopOpacity={p.glassOpacityBottom} />
        </LinearGradient>
        <LinearGradient id="navBarTopBand" x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={p.topBandOp} />
          <Stop offset="45%" stopColor="#FFFFFF" stopOpacity={p.topBandOp * 0.18} />
          <Stop offset="100%" stopColor="#FFFFFF" stopOpacity={0} />
        </LinearGradient>
        <RadialGradient id="navBarLeftArc" cx="50%" cy="25%" r="75%">
          <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={p.capGlowOp} />
          <Stop offset="60%" stopColor="#FFFFFF" stopOpacity={p.capGlowOp * 0.22} />
          <Stop offset="100%" stopColor="#FFFFFF" stopOpacity={0} />
        </RadialGradient>
        <RadialGradient id="navBarRightArc" cx="50%" cy="30%" r="70%">
          <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={p.capGlowOp * 0.7} />
          <Stop offset="100%" stopColor="#FFFFFF" stopOpacity={0} />
        </RadialGradient>
        <LinearGradient id="navBarCaustic" x1="0%" y1="100%" x2="0%" y2="0%">
          <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={p.causticOp} />
          <Stop offset="100%" stopColor="#FFFFFF" stopOpacity={0} />
        </LinearGradient>
        <LinearGradient id="navBarRim" x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%" stopColor={p.rimColor} stopOpacity={p.rimTopOp} />
          <Stop offset="48%" stopColor={p.rimColor} stopOpacity={p.rimMidOp} />
          <Stop offset="100%" stopColor={p.rimColor} stopOpacity={p.rimBottomOp} />
        </LinearGradient>
      </Defs>

      {/* Clipped translucent liquid-glass layers */}
      <Rect x={0} y={0} width={width} height={height} rx={r} ry={r} fill="url(#navBarTint)" />
      <Rect x={0} y={0} width={width} height={height * 0.54} clipPath="url(#navBarClip)" fill="url(#navBarTopBand)" />
      <Ellipse cx={26} cy={14} rx={36} ry={20} clipPath="url(#navBarClip)" fill="url(#navBarLeftArc)" />
      <Ellipse cx={width - 24} cy={16} rx={32} ry={18} clipPath="url(#navBarClip)" fill="url(#navBarRightArc)" />
      <Rect x={0} y={height * 0.68} width={width} height={height * 0.32} clipPath="url(#navBarClip)" fill="url(#navBarCaustic)" />

      {/* Outer subtle hairline + inner thin specular glass bevel */}
      <Rect
        x={0.5}
        y={0.5}
        width={width - 1}
        height={height - 1}
        rx={r - 0.5}
        ry={r - 0.5}
        fill="none"
        stroke={p.outerEdge}
        strokeOpacity={p.outerEdgeOp}
        strokeWidth={1}
      />
      <Rect
        x={1.25}
        y={1.25}
        width={width - 2.5}
        height={height - 2.5}
        rx={r - 1.25}
        ry={r - 1.25}
        fill="none"
        stroke="url(#navBarRim)"
        strokeWidth={1}
      />
    </Svg>
  );
}

function ActiveGlassPill({ width, height, dark }: { width: number; height: number; dark: boolean }) {
  if (width <= 0 || height <= 0) return null;
  const r = height / 2;
  const p = dark ? NAV_COLORS.dark : NAV_COLORS.light;

  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <ClipPath id="activePillClip">
          <Rect x={0} y={0} width={width} height={height} rx={r} ry={r} />
        </ClipPath>
        <LinearGradient id="activePillFill" x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%" stopColor={p.activeTop} stopOpacity={p.activeTopOp} />
          <Stop offset="100%" stopColor={p.activeBottom} stopOpacity={p.activeBottomOp} />
        </LinearGradient>
        <LinearGradient id="activePillSheen" x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={p.activeSheenOp} />
          <Stop offset="100%" stopColor="#FFFFFF" stopOpacity={0} />
        </LinearGradient>
        <LinearGradient id="activePillRim" x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%" stopColor={p.activeRimColor} stopOpacity={p.activeRimTopOp} />
          <Stop offset="100%" stopColor={p.activeRimColor} stopOpacity={p.activeRimBottomOp} />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={width} height={height} rx={r} ry={r} fill="url(#activePillFill)" />
      <Ellipse cx={width / 2} cy={6} rx={width * 0.44} ry={12} clipPath="url(#activePillClip)" fill="url(#activePillSheen)" />
      <Rect
        x={0.5}
        y={0.5}
        width={width - 1}
        height={height - 1}
        rx={r - 0.5}
        ry={r - 0.5}
        fill="none"
        stroke={p.activeOuter}
        strokeOpacity={p.activeOuterOp}
        strokeWidth={0.8}
      />
      <Rect
        x={1.25}
        y={1.25}
        width={width - 2.5}
        height={height - 2.5}
        rx={r - 1.25}
        ry={r - 1.25}
        fill="none"
        stroke="url(#activePillRim)"
        strokeWidth={0.9}
      />
    </Svg>
  );
}

function GlassTabItem({
  tab,
  index,
  indicatorX,
  slotWidth,
  isCompactScreen,
  dark,
  active,
  badgeCount,
  onPress,
}: {
  tab: (typeof TABS)[number];
  index: number;
  indicatorX: SharedValue<number>;
  slotWidth: number;
  isCompactScreen: boolean;
  dark: boolean;
  active: boolean;
  badgeCount: number;
  onPress: () => void;
}) {
  const pressScale = useSharedValue(1);
  const p = dark ? NAV_COLORS.dark : NAV_COLORS.light;
  const tabCenterX = PILL_INSET + (index + 0.5) * slotWidth;

  const activeLayerStyle = useAnimatedStyle(() => {
    const dist = slotWidth > 0 ? Math.abs(indicatorX.value - tabCenterX) / slotWidth : active ? 0 : 1;
    const proximity = interpolate(dist, [0, 0.5], [1, 0], 'clamp');
    return {
      opacity: proximity,
      transform: [{ scale: pressScale.value }],
    };
  }, [slotWidth, tabCenterX, active]);

  const inactiveLayerStyle = useAnimatedStyle(() => {
    const dist = slotWidth > 0 ? Math.abs(indicatorX.value - tabCenterX) / slotWidth : active ? 0 : 1;
    const proximity = interpolate(dist, [0, 0.5], [1, 0], 'clamp');
    return {
      opacity: 1 - proximity,
      transform: [{ scale: pressScale.value }],
    };
  }, [slotWidth, tabCenterX, active]);

  const labelFontSize = isCompactScreen ? 9.5 : 10.5;

  return (
    <Pressable
      style={styles.tabButton}
      onPress={onPress}
      onPressIn={() => {
        pressScale.value = withTiming(0.92, { duration: 75 });
      }}
      onPressOut={() => {
        pressScale.value = withSpring(1, { damping: 14, stiffness: 240 });
      }}
      accessibilityRole="button"
      accessibilityLabel={tab.label}
      accessibilityState={{ selected: active }}
    >
      <View style={styles.tabContent}>
        <Reanimated.View style={[styles.itemLayer, inactiveLayerStyle]}>
          <View style={styles.iconSlot}>
            <SolidTabIcon tab={tab.nav} color={p.inactive} size={22} />
          </View>
          <Text
            allowFontScaling={false}
            numberOfLines={1}
            style={[styles.tabLabel, { color: p.inactive, fontSize: labelFontSize }]}
          >
            {tab.shortLabel}
          </Text>
        </Reanimated.View>

        <Reanimated.View style={[styles.itemLayer, activeLayerStyle]}>
          <View style={styles.iconSlot}>
            <SolidTabIcon tab={tab.nav} color={p.active} size={22} />
          </View>
          <Text
            allowFontScaling={false}
            numberOfLines={1}
            style={[styles.tabLabel, styles.tabLabelActive, { color: p.active, fontSize: labelFontSize }]}
          >
            {tab.shortLabel}
          </Text>
        </Reanimated.View>

        {badgeCount > 0 ? (
          <View pointerEvents="none" style={styles.badgeAnchor}>
            <View style={styles.iconSlot}>
              <View style={[styles.badge, { borderColor: p.badgeBorder }]}>
                <Text allowFontScaling={false} style={styles.badgeText}>
                  {badgeCount > 9 ? '9+' : badgeCount}
                </Text>
              </View>
            </View>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

/**
 * Neutral frosted Liquid Glass floating bottom navigation bar with all 5 tabs
 * (Rx centered) and an inset sliding active pill indicator.
 */
export function FloatingBottomNav({
  activeNav,
  dark,
  isCompactScreen,
  bottomSafeInset,
  translateY,
  quotationReadyCount = 0,
  onSelectTab,
}: FloatingBottomNavProps) {
  const [barLayout, setBarLayout] = useState({ width: 0, height: FLOATING_NAV_HEIGHT });
  const slotWidth = barLayout.width > 0 ? (barLayout.width - PILL_INSET * 2) / TABS.length : 0;

  const activeIndex = getActiveTabIndex(activeNav);
  const prevIndexRef = useRef(activeIndex);
  const isDraggingRef = useRef(false);

  const indicatorX = useSharedValue(0);
  const stretchX = useSharedValue(1);

  const slotWidthRef = useRef(slotWidth);
  slotWidthRef.current = slotWidth;
  const onSelectTabRef = useRef(onSelectTab);
  onSelectTabRef.current = onSelectTab;

  const centerForIndex = (idx: number, sw: number) => PILL_INSET + (idx + 0.5) * sw;

  useEffect(() => {
    if (slotWidth <= 0 || isDraggingRef.current) return;
    const targetX = centerForIndex(activeIndex, slotWidth);

    if (indicatorX.value === 0) {
      prevIndexRef.current = activeIndex;
      indicatorX.value = targetX;
    } else if (prevIndexRef.current !== activeIndex) {
      prevIndexRef.current = activeIndex;
      indicatorX.value = withSpring(targetX, {
        damping: 18,
        stiffness: 220,
        mass: 0.78,
      });
      stretchX.value = withSequence(
        withTiming(1.12, { duration: 95, easing: ReanimatedEasing.out(ReanimatedEasing.quad) }),
        withSpring(1, { damping: 14, stiffness: 200 }),
      );
    } else {
      indicatorX.value = withSpring(targetX, { damping: 18, stiffness: 220 });
    }
  }, [activeIndex, slotWidth, indicatorX, stretchX]);

  const dragStartXRef = useRef(0);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gs) => Math.abs(gs.dx) > 8 && Math.abs(gs.dx) > Math.abs(gs.dy),
        onPanResponderGrant: () => {
          isDraggingRef.current = true;
          dragStartXRef.current = indicatorX.value || centerForIndex(prevIndexRef.current, slotWidthRef.current);
        },
        onPanResponderMove: (_, gs) => {
          const sw = slotWidthRef.current;
          if (sw <= 0) return;
          const minX = centerForIndex(0, sw);
          const maxX = centerForIndex(TABS.length - 1, sw);
          indicatorX.value = Math.max(minX, Math.min(maxX, dragStartXRef.current + gs.dx));
          stretchX.value = 1 + Math.min(0.16, Math.abs(gs.vx) * 0.08);
        },
        onPanResponderRelease: (_, gs) => {
          isDraggingRef.current = false;
          const sw = slotWidthRef.current;
          if (sw <= 0) return;
          const minX = centerForIndex(0, sw);
          const maxX = centerForIndex(TABS.length - 1, sw);
          const currentX = Math.max(minX, Math.min(maxX, dragStartXRef.current + gs.dx));
          const rawIdx = Math.round((currentX - PILL_INSET) / sw - 0.5);
          const nearestIdx = Math.max(0, Math.min(TABS.length - 1, rawIdx));
          prevIndexRef.current = nearestIdx;
          indicatorX.value = withSpring(centerForIndex(nearestIdx, sw), { damping: 17, stiffness: 220, mass: 0.78 });
          stretchX.value = withSpring(1, { damping: 14, stiffness: 200 });
          onSelectTabRef.current(TABS[nearestIdx].nav);
        },
        onPanResponderTerminate: () => {
          isDraggingRef.current = false;
          const sw = slotWidthRef.current;
          if (sw <= 0) return;
          indicatorX.value = withSpring(centerForIndex(prevIndexRef.current, sw), { damping: 17, stiffness: 220 });
          stretchX.value = withSpring(1, { damping: 14, stiffness: 200 });
        },
      }),
    [indicatorX, stretchX],
  );

  const activePillStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: indicatorX.value - slotWidth / 2 },
      { scaleX: stretchX.value },
    ],
  }), [slotWidth]);

  const handleLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && (width !== barLayout.width || height !== barLayout.height)) {
      setBarLayout({ width, height });
    }
  };

  const p = dark ? NAV_COLORS.dark : NAV_COLORS.light;

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        styles.floatWrap,
        {
          bottom: getFloatingNavBottom(bottomSafeInset),
          transform: [{ translateY }],
        },
      ]}
    >
      <View
        onLayout={handleLayout}
        {...panResponder.panHandlers}
        style={[
          styles.pillBar,
          { boxShadow: p.boxShadow },
        ]}
      >
        <View style={styles.glassClip} pointerEvents="none">
          <FrostedGlassSurface width={barLayout.width} height={barLayout.height} dark={dark} />
        </View>

        {slotWidth > 0 ? (
          <Reanimated.View
            pointerEvents="none"
            style={[
              styles.activePill,
              { width: slotWidth },
              activePillStyle,
            ]}
          >
            <ActiveGlassPill width={slotWidth} height={ACTIVE_PILL_HEIGHT} dark={dark} />
          </Reanimated.View>
        ) : null}

        {TABS.map((tab, index) => {
          const active = isTabActive(activeNav, tab.nav);
          const badgeCount = tab.nav === 'orders' ? quotationReadyCount : 0;
          return (
            <GlassTabItem
              key={tab.nav}
              tab={tab}
              index={index}
              indicatorX={indicatorX}
              slotWidth={slotWidth}
              isCompactScreen={isCompactScreen}
              dark={dark}
              active={active}
              badgeCount={badgeCount}
              onPress={() => onSelectTab(tab.nav)}
            />
          );
        })}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  floatWrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    alignItems: 'center',
    zIndex: 50,
  },
  pillBar: {
    width: '100%',
    maxWidth: 540,
    height: FLOATING_NAV_HEIGHT,
    borderRadius: FLOATING_NAV_HEIGHT / 2,
    backgroundColor: 'transparent',
    paddingHorizontal: PILL_INSET,
    flexDirection: 'row',
    alignItems: 'center',
    overflow: 'hidden',
  },
  glassClip: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    borderRadius: FLOATING_NAV_HEIGHT / 2,
    overflow: 'hidden',
  },
  activePill: {
    position: 'absolute',
    left: 0,
    top: PILL_INSET,
    height: ACTIVE_PILL_HEIGHT,
    borderRadius: ACTIVE_PILL_HEIGHT / 2,
    overflow: 'hidden',
  },
  tabButton: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 2,
  },
  tabContent: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  itemLayer: {
    position: 'absolute',
    left: 2,
    right: 2,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  iconSlot: {
    width: 24,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    lineHeight: 12,
    fontWeight: '600',
    textAlign: 'center',
    includeFontPadding: false,
  },
  tabLabelActive: {
    fontWeight: '700',
  },
  badgeAnchor: {
    position: 'absolute',
    left: 2,
    right: 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 14,
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -9,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#F59E0B',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3.5,
    borderWidth: 1.5,
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '900',
  },
});

export default FloatingBottomNav;
