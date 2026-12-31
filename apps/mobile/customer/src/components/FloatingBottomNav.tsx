import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  LayoutChangeEvent,
  PanResponder,
  Platform,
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
  Defs,
  Ellipse,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { customerColors } from './CustomerHome';

export type FloatingNavKey = 'dashboard' | 'pharmacies' | 'upload-rx' | 'orders' | 'profile';

export const FLOATING_NAV_HEIGHT = 64;
const BUBBLE_SIZE = 68;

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

const TABS = [
  { nav: 'dashboard', label: 'Home', shortLabel: 'Home', path: 'm3 10 9-7 9 7v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM9 21v-8h6v8' },
  { nav: 'pharmacies', label: 'Partner Pharmacies', shortLabel: 'Pharmacy', path: 'M3 9l2-5h14l2 5v2a2 2 0 0 1-3 1.7 2 2 0 0 1-3 0 2 2 0 0 1-3 0 2 2 0 0 1-3 0 2 2 0 0 1-3 0A2 2 0 0 1 3 11zM5 13v8h14v-8M10 21v-5h4v5' },
  { nav: 'upload-rx', label: 'Upload Prescription', shortLabel: 'Upload Rx', path: 'M5 4a2 2 0 0 1 2-2h7l5 5v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2zM14 2v5h5M12 17v-6m-3 3 3-3 3 3' },
  { nav: 'orders', label: 'Orders', shortLabel: 'Orders', path: 'm12 3 9 5v8l-9 5-9-5V8zM3 8l9 5 9-5m-9 5v8M7.5 5.5l9 5' },
  { nav: 'profile', label: 'Profile', shortLabel: 'Profile', path: 'M5 21v-2a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v2M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z' },
] as const;

function getActiveTabIndex(activeNav: string): number {
  const idx = TABS.findIndex((tab) => isTabActive(activeNav, tab.nav));
  return idx >= 0 ? idx : 0;
}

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

function CrystalGlassBackdrop({ width, height, dark }: { width: number; height: number; dark: boolean }) {
  if (width <= 0 || height <= 0) return null;
  const r = height / 2;
  return (
    <Svg width={width} height={height} style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <LinearGradient id="glassTint" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%" stopColor={dark ? '#1C1F1D' : '#40AA20'} stopOpacity={dark ? 0.72 : 0.28} />
          <Stop offset="50%" stopColor={dark ? '#131614' : '#359419'} stopOpacity={dark ? 0.62 : 0.22} />
          <Stop offset="100%" stopColor={dark ? '#1C1F1D' : '#40AA20'} stopOpacity={dark ? 0.72 : 0.30} />
        </LinearGradient>
        <LinearGradient id="glassTopSheen" x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={0.55} />
          <Stop offset="35%" stopColor="#FFFFFF" stopOpacity={0.14} />
          <Stop offset="100%" stopColor="#FFFFFF" stopOpacity={0.04} />
        </LinearGradient>
        <LinearGradient id="glassBorderGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={0.88} />
          <Stop offset="50%" stopColor="#FFFFFF" stopOpacity={0.32} />
          <Stop offset="100%" stopColor="#FFFFFF" stopOpacity={0.72} />
        </LinearGradient>
      </Defs>

      {/* Translucent green-tinted crystal glass body */}
      <Rect x={0.75} y={0.75} width={width - 1.5} height={height - 1.5} rx={r} ry={r} fill="url(#glassTint)" />
      {/* Top internal glass refraction sheen */}
      <Rect x={1} y={1} width={width - 2} height={height - 2} rx={r} ry={r} fill="url(#glassTopSheen)" />
      {/* Left & right curved specular corner highlights */}
      <Ellipse cx={26} cy={13} rx={18} ry={6.5} fill="#FFFFFF" fillOpacity={0.32} />
      <Ellipse cx={width - 26} cy={13} rx={18} ry={6.5} fill="#FFFFFF" fillOpacity={0.28} />
      {/* Crisp glass rim border */}
      <Rect
        x={0.75}
        y={0.75}
        width={width - 1.5}
        height={height - 1.5}
        rx={r}
        ry={r}
        fill="none"
        stroke="url(#glassBorderGrad)"
        strokeWidth={1.35}
      />
    </Svg>
  );
}

function CrystalBubbleVisual({ size }: { size: number }) {
  const half = size / 2;
  return (
    <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} pointerEvents="none">
      <Defs>
        <RadialGradient id="bubbleGlass" cx="38%" cy="30%" r="68%">
          <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={0.82} />
          <Stop offset="55%" stopColor="#FFFFFF" stopOpacity={0.38} />
          <Stop offset="85%" stopColor="#D7F5CD" stopOpacity={0.32} />
          <Stop offset="100%" stopColor="#40AA20" stopOpacity={0.22} />
        </RadialGradient>
        <LinearGradient id="bubbleRim" x1="0%" y1="0%" x2="100%" y2="100%">
          <Stop offset="0%" stopColor="#FFFFFF" stopOpacity={0.96} />
          <Stop offset="50%" stopColor="#FFFFFF" stopOpacity={0.45} />
          <Stop offset="100%" stopColor="#FFFFFF" stopOpacity={0.92} />
        </LinearGradient>
      </Defs>
      {/* Translucent crystal sphere */}
      <Rect x={1.2} y={1.2} width={size - 2.4} height={size - 2.4} rx={half} ry={half} fill="url(#bubbleGlass)" />
      {/* Top specular lens reflection */}
      <Ellipse cx={half - 3} cy={12} rx={15} ry={6.5} fill="#FFFFFF" fillOpacity={0.72} />
      {/* Bottom inner refraction arc */}
      <Ellipse cx={half + 2} cy={size - 9} rx={14} ry={4.2} fill="#FFFFFF" fillOpacity={0.34} />
      {/* Crystal outer rim */}
      <Rect
        x={1.2}
        y={1.2}
        width={size - 2.4}
        height={size - 2.4}
        rx={half}
        ry={half}
        fill="none"
        stroke="url(#bubbleRim)"
        strokeWidth={1.6}
      />
    </Svg>
  );
}

function LiquidTabItem({
  tab: { label, shortLabel, path },
  index,
  bubbleCenterX,
  slotWidth,
  paddingX,
  isCompactScreen,
  active,
  badgeCount,
  onPress,
}: {
  tab: (typeof TABS)[number];
  index: number;
  bubbleCenterX: SharedValue<number>;
  slotWidth: number;
  paddingX: number;
  isCompactScreen: boolean;
  active: boolean;
  badgeCount: number;
  onPress: () => void;
}) {
  const pressScale = useSharedValue(1);

  const tabCenterX = paddingX + (index + 0.5) * slotWidth;

  const activeLayerStyle = useAnimatedStyle(() => {
    const dist = slotWidth > 0 ? Math.abs(bubbleCenterX.value - tabCenterX) / slotWidth : active ? 0 : 1;
    const proximity = interpolate(dist, [0, 0.55], [1, 0], 'clamp');
    return {
      opacity: proximity,
      transform: [{ scale: pressScale.value * interpolate(proximity, [0, 1], [0.96, 1.06]) }],
    };
  }, [slotWidth, tabCenterX, active]);

  const inactiveLayerStyle = useAnimatedStyle(() => {
    const dist = slotWidth > 0 ? Math.abs(bubbleCenterX.value - tabCenterX) / slotWidth : active ? 0 : 1;
    const proximity = interpolate(dist, [0, 0.55], [1, 0], 'clamp');
    return {
      opacity: 1 - proximity,
      transform: [{ scale: pressScale.value }],
    };
  }, [slotWidth, tabCenterX, active]);

  const labelFontSize = isCompactScreen ? 9 : 10;

  return (
    <Pressable
      style={styles.tabButton}
      onPress={onPress}
      onPressIn={() => {
        pressScale.value = withTiming(0.9, { duration: 80 });
      }}
      onPressOut={() => {
        pressScale.value = withSpring(1, { damping: 12, stiffness: 220 });
      }}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
    >
      <View style={styles.tabContent}>
        {/* Inactive crisp white outline icon + label */}
        <Reanimated.View style={[styles.itemLayer, inactiveLayerStyle]}>
          <View style={styles.iconSlot}>
            <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
              <Path d={path} stroke="#FFFFFF" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
          </View>
          <Text
            allowFontScaling={false}
            numberOfLines={1}
            style={[styles.tabLabel, styles.tabLabelInactive, { fontSize: labelFontSize }]}
          >
            {shortLabel}
          </Text>
        </Reanimated.View>

        {/* Active ZiviPlus green icon + label inside the crystal bubble */}
        <Reanimated.View style={[styles.itemLayer, activeLayerStyle]}>
          <View style={styles.iconSlot}>
            <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
              <Path d={path} stroke={customerColors.green} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
          </View>
          <Text
            allowFontScaling={false}
            numberOfLines={1}
            style={[styles.tabLabel, styles.tabLabelActive, { fontSize: labelFontSize }]}
          >
            {shortLabel}
          </Text>
        </Reanimated.View>

        {badgeCount > 0 ? (
          <View style={styles.badge}>
            <Text allowFontScaling={false} style={styles.badgeText}>
              {badgeCount > 9 ? '9+' : badgeCount}
            </Text>
          </View>
        ) : null}
      </View>
    </Pressable>
  );
}

/**
 * Transparent Liquid Glass capsule bottom navigation bar with spring-based
 * crystal droplet bubble that supports both tapping and horizontal dragging.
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
  const paddingX = isCompactScreen ? 8 : 12;
  const [barLayout, setBarLayout] = useState({ width: 0, height: FLOATING_NAV_HEIGHT });
  const slotWidth = barLayout.width > 0 ? (barLayout.width - paddingX * 2) / TABS.length : 0;

  const activeIndex = getActiveTabIndex(activeNav);
  const prevIndexRef = useRef(activeIndex);
  const isDraggingRef = useRef(false);

  const bubbleCenterX = useSharedValue(0);
  const stretchX = useSharedValue(1);
  const stretchY = useSharedValue(1);

  const slotWidthRef = useRef(slotWidth);
  slotWidthRef.current = slotWidth;
  const paddingXRef = useRef(paddingX);
  paddingXRef.current = paddingX;
  const onSelectTabRef = useRef(onSelectTab);
  onSelectTabRef.current = onSelectTab;

  const centerForIndex = (idx: number, sw: number, px: number) => px + (idx + 0.5) * sw;

  useEffect(() => {
    if (slotWidth <= 0 || isDraggingRef.current) return;
    const targetX = centerForIndex(activeIndex, slotWidth, paddingX);

    if (prevIndexRef.current !== activeIndex) {
      const distanceTabs = Math.abs(activeIndex - prevIndexRef.current);
      const peakStretch = Math.min(1.42, 1.24 + distanceTabs * 0.05);
      prevIndexRef.current = activeIndex;

      bubbleCenterX.value = withSpring(targetX, {
        damping: 15,
        stiffness: 185,
        mass: 0.85,
      });
      stretchX.value = withSequence(
        withTiming(peakStretch, { duration: 105, easing: ReanimatedEasing.out(ReanimatedEasing.quad) }),
        withSpring(1, { damping: 12, stiffness: 170, mass: 0.72 }),
      );
      stretchY.value = withSequence(
        withTiming(0.88, { duration: 105, easing: ReanimatedEasing.out(ReanimatedEasing.quad) }),
        withSpring(1, { damping: 12, stiffness: 170, mass: 0.72 }),
      );
    } else if (bubbleCenterX.value === 0) {
      bubbleCenterX.value = targetX;
    } else {
      bubbleCenterX.value = withSpring(targetX, { damping: 18, stiffness: 200 });
    }
  }, [activeIndex, slotWidth, paddingX, bubbleCenterX, stretchX, stretchY]);

  const dragStartCenterXRef = useRef(0);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, gs) => Math.abs(gs.dx) > 8 && Math.abs(gs.dx) > Math.abs(gs.dy),
        onPanResponderGrant: () => {
          isDraggingRef.current = true;
          dragStartCenterXRef.current = bubbleCenterX.value;
        },
        onPanResponderMove: (_, gs) => {
          const sw = slotWidthRef.current;
          const px = paddingXRef.current;
          if (sw <= 0) return;
          const minX = centerForIndex(0, sw, px);
          const maxX = centerForIndex(TABS.length - 1, sw, px);
          const nextX = Math.max(minX, Math.min(maxX, dragStartCenterXRef.current + gs.dx));
          bubbleCenterX.value = nextX;

          const velocityStretch = Math.min(0.36, Math.abs(gs.vx) * 0.16);
          stretchX.value = 1 + velocityStretch;
          stretchY.value = 1 - velocityStretch * 0.34;
        },
        onPanResponderRelease: (_, gs) => {
          isDraggingRef.current = false;
          const sw = slotWidthRef.current;
          const px = paddingXRef.current;
          if (sw <= 0) return;

          const minX = centerForIndex(0, sw, px);
          const maxX = centerForIndex(TABS.length - 1, sw, px);
          const currentX = Math.max(minX, Math.min(maxX, dragStartCenterXRef.current + gs.dx));
          const rawIdx = Math.round((currentX - px) / sw - 0.5);
          const nearestIdx = Math.max(0, Math.min(TABS.length - 1, rawIdx));
          const targetX = centerForIndex(nearestIdx, sw, px);

          prevIndexRef.current = nearestIdx;
          bubbleCenterX.value = withSpring(targetX, { damping: 14, stiffness: 190, mass: 0.8 });
          stretchX.value = withSpring(1, { damping: 12, stiffness: 175, mass: 0.72 });
          stretchY.value = withSpring(1, { damping: 12, stiffness: 175, mass: 0.72 });

          onSelectTabRef.current(TABS[nearestIdx].nav);
        },
        onPanResponderTerminate: () => {
          isDraggingRef.current = false;
          const sw = slotWidthRef.current;
          const px = paddingXRef.current;
          if (sw <= 0) return;
          const targetX = centerForIndex(prevIndexRef.current, sw, px);
          bubbleCenterX.value = withSpring(targetX, { damping: 15, stiffness: 190 });
          stretchX.value = withSpring(1, { damping: 12, stiffness: 175 });
          stretchY.value = withSpring(1, { damping: 12, stiffness: 175 });
        },
      }),
    [bubbleCenterX, stretchX, stretchY],
  );

  const bubbleAnimatedStyle = useAnimatedStyle(() => {
    return {
      transform: [
        { translateX: bubbleCenterX.value - BUBBLE_SIZE / 2 },
        { scaleX: stretchX.value },
        { scaleY: stretchY.value },
      ],
    };
  });

  const handleLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width > 0 && (width !== barLayout.width || height !== barLayout.height)) {
      setBarLayout({ width, height });
    }
  };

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
          { paddingHorizontal: paddingX },
        ]}
      >
        {/* Transparent Crystal Glass Capsule */}
        <View style={styles.glassClip} pointerEvents="none">
          <CrystalGlassBackdrop width={barLayout.width} height={barLayout.height} dark={dark} />
        </View>

        {/* Sliding Liquid Crystal Bubble */}
        {slotWidth > 0 ? (
          <Reanimated.View
            pointerEvents="none"
            style={[
              styles.crystalBubbleWrap,
              bubbleAnimatedStyle,
            ]}
          >
            <CrystalBubbleVisual size={BUBBLE_SIZE} />
          </Reanimated.View>
        ) : null}

        {TABS.map((tab, index) => {
          const active = isTabActive(activeNav, tab.nav);
          const badgeCount = tab.nav === 'orders' ? quotationReadyCount : 0;
          return (
            <LiquidTabItem
              key={tab.nav}
              tab={tab}
              index={index}
              bubbleCenterX={bubbleCenterX}
              slotWidth={slotWidth}
              paddingX={paddingX}
              isCompactScreen={isCompactScreen}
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    overflow: 'visible',
    ...Platform.select({
      ios: {
        shadowColor: '#195B2B',
        shadowOffset: { width: 0, height: 10 },
        shadowOpacity: 0.18,
        shadowRadius: 18,
      },
      android: {
        elevation: 8,
      },
    }),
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
  crystalBubbleWrap: {
    position: 'absolute',
    left: 0,
    top: (FLOATING_NAV_HEIGHT - BUBBLE_SIZE) / 2,
    width: BUBBLE_SIZE,
    height: BUBBLE_SIZE,
    borderRadius: BUBBLE_SIZE / 2,
    ...Platform.select({
      ios: {
        shadowColor: '#40AA20',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.36,
        shadowRadius: 10,
      },
      android: {
        elevation: 10,
      },
    }),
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
    textAlign: 'center',
    includeFontPadding: false,
  },
  tabLabelInactive: {
    color: '#FFFFFF',
    fontWeight: '600',
    textShadowColor: 'rgba(20, 72, 24, 0.42)',
    textShadowOffset: { width: 0, height: 0.5 },
    textShadowRadius: 2,
  },
  tabLabelActive: {
    color: customerColors.darkGreen,
    fontWeight: '700',
  },
  badge: {
    position: 'absolute',
    top: 6,
    right: 8,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#F59E0B',
    borderColor: '#FFFFFF',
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
