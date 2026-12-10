import React, { useEffect, useMemo, useRef } from 'react';
import {
  Animated,
  Easing,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { mobileDesignTokens } from '../../../../shared-assets/mobile-design-tokens';

export type FloatingNavKey = 'dashboard' | 'pharmacies' | 'upload-rx' | 'orders' | 'profile';

export interface FloatingBottomNavProps {
  activeNav: string;
  dark: boolean;
  isCompactScreen: boolean;
  bottomSafeInset: number;
  translateY: Animated.Value;
  quotationReadyCount?: number;
  onSelectTab: (tab: FloatingNavKey) => void;
}

const ACCENT_GREEN_LIGHT = '#1EC14E';
const ACCENT_GREEN_DARK = '#4AB66A';

const TABS: ReadonlyArray<{ nav: FloatingNavKey; label: string }> = [
  { nav: 'dashboard', label: 'Home' },
  { nav: 'pharmacies', label: 'Pharmacy' },
  { nav: 'upload-rx', label: 'Upload Rx' },
  { nav: 'orders', label: 'Orders' },
  { nav: 'profile', label: 'Profile' },
];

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

function NavTabSvgIcon({
  tab,
  active,
  accentColor,
  surfaceBg,
}: {
  tab: FloatingNavKey;
  active: boolean;
  accentColor: string;
  surfaceBg: string;
}) {
  if (tab === 'dashboard') {
    if (active) {
      return (
        <Svg width={27} height={27} viewBox="0 0 28 28" fill="none">
          <Path
            d="M3.2 12.6L14 3.5L24.8 12.6C25.3 13 25.1 13.8 24.4 13.8H21.8V22.5C21.8 23.6 20.9 24.5 19.8 24.5H8.2C7.1 24.5 6.2 23.6 6.2 22.5V13.8H3.6C2.9 13.8 2.7 13 3.2 12.6Z"
            fill={accentColor}
          />
          {/* Leaf cutout inside active Home icon */}
          <Path
            d="M14 20.8C11.1 19.9 10 17.5 10.6 15.1C11.3 12.5 14 10.9 17.5 10.6C17.8 14.3 16.9 17.4 14 20.8Z"
            fill={surfaceBg}
          />
          <Path
            d="M12.2 19.2C13.3 17.2 14.6 15.2 16.2 13.2"
            stroke={accentColor}
            strokeWidth={1.6}
            strokeLinecap="round"
          />
        </Svg>
      );
    }
    return (
      <Svg width={27} height={27} viewBox="0 0 28 28" fill="none">
        <Path
          d="M3.5 12.6L14 3.8L24.5 12.6"
          stroke={accentColor}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d="M6.8 10.2V22.3C6.8 23.3 7.6 24.1 8.6 24.1H19.4C20.4 24.1 21.2 23.3 21.2 22.3V10.2"
          stroke={accentColor}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Leaf inside house */}
        <Path
          d="M13.6 20.4C11.2 19.6 10.4 17.5 10.9 15.4C11.5 13.1 13.9 11.7 17 11.4C17.2 14.6 16.4 17.3 13.6 20.4Z"
          stroke={accentColor}
          strokeWidth={1.7}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d="M11.6 19.8C12.9 17.8 14.2 15.8 15.6 13.8"
          stroke={accentColor}
          strokeWidth={1.5}
          strokeLinecap="round"
        />
      </Svg>
    );
  }

  if (tab === 'pharmacies') {
    if (active) {
      return (
        <Svg width={27} height={27} viewBox="0 0 28 28" fill="none">
          <Path
            d="M5.4 4.2H22.6L24.2 8.4C24.2 9.9 23.1 11 21.7 11C20.6 11 19.7 10.3 19.4 9.3C19 10.3 18.1 11 17 11C15.9 11 15 10.3 14.7 9.3C14.3 10.3 13.4 11 12.3 11C11.2 11 10.3 10.3 10 9.3C9.6 10.3 8.7 11 7.6 11C6.2 11 5.1 9.9 5.1 8.4L5.4 4.2Z"
            fill={accentColor}
          />
          <Path
            d="M6.2 11.6H21.8V23.4H6.2V11.6Z"
            fill={accentColor}
          />
          <Path d="M3.5 23.6H24.5" stroke={accentColor} strokeWidth={2.2} strokeLinecap="round" />
          {/* Left Cross cutout */}
          <Path
            d="M9.6 13.8V18.8M7.1 16.3H12.1"
            stroke={surfaceBg}
            strokeWidth={2}
            strokeLinecap="round"
          />
          {/* Right Mortar & Pestle cutout */}
          <Path
            d="M14.2 17.3H20.6C20.5 19.7 19.1 21.3 17.4 21.3C15.7 21.3 14.3 19.7 14.2 17.3Z"
            fill={surfaceBg}
          />
          <Path
            d="M18.3 16.8L20.1 13.6"
            stroke={surfaceBg}
            strokeWidth={1.8}
            strokeLinecap="round"
          />
        </Svg>
      );
    }
    return (
      <Svg width={27} height={27} viewBox="0 0 28 28" fill="none">
        {/* Striped Storefront Awning */}
        <Path
          d="M5.5 4.2H22.5L24.2 8.2C24.2 9.6 23.1 10.7 21.7 10.7C20.5 10.7 19.5 9.8 19.4 8.6C19.2 9.8 18.2 10.7 17 10.7C15.8 10.7 14.8 9.8 14.6 8.6C14.4 9.8 13.4 10.7 12.2 10.7C11 10.7 10 9.8 9.8 8.6C9.6 9.8 8.6 10.7 7.4 10.7C6 10.7 4.9 9.6 4.9 8.2L5.5 4.2Z"
          stroke={accentColor}
          strokeWidth={1.75}
          strokeLinejoin="round"
        />
        <Path
          d="M10.2 4.5V8.6M14.6 4.5V8.6M19 4.5V8.6"
          stroke={accentColor}
          strokeWidth={1.4}
        />
        {/* Store Walls & Ground */}
        <Path
          d="M6.4 10.8V23.4M21.6 10.8V23.4M3.8 23.4H24.2"
          stroke={accentColor}
          strokeWidth={1.8}
          strokeLinecap="round"
        />
        {/* Medical Cross on left */}
        <Path
          d="M10.4 13.4V18M8.1 15.7H12.7"
          stroke={accentColor}
          strokeWidth={1.9}
          strokeLinecap="round"
        />
        {/* Mortar & Pestle on right */}
        <Path
          d="M13.8 17.5H20.4C20.2 19.9 18.8 21.5 17.1 21.5C15.4 21.5 14 19.9 13.8 17.5Z"
          stroke={accentColor}
          strokeWidth={1.65}
          strokeLinejoin="round"
        />
        <Path
          d="M18.1 17.2L19.9 13.8"
          stroke={accentColor}
          strokeWidth={1.7}
          strokeLinecap="round"
        />
      </Svg>
    );
  }

  if (tab === 'upload-rx') {
    if (active) {
      return (
        <Svg width={29} height={27} viewBox="0 0 30 28" fill="none">
          <Path
            d="M8.5 19.2H21.2C23.7 19.2 25.5 17.4 25.5 15.1C25.5 13 24 11.3 21.9 11C21.3 7.5 18.4 5 14.8 5C11.1 5 8.1 7.7 7.6 11.2C5.2 11.6 3.5 13.5 3.5 15.8C3.5 17.7 5.7 19.2 8.5 19.2Z"
            fill={accentColor}
          />
          {/* Arrow stem & head */}
          <Path
            d="M12.2 22.8V11.2M9.2 14.2L12.2 11L15.2 14.2"
            stroke={surfaceBg}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Path
            d="M12.2 23.2V19.2"
            stroke={accentColor}
            strokeWidth={2.2}
            strokeLinecap="round"
          />
          {/* Rx Sheet filled overlapping bottom-right */}
          <Rect
            x={16.2}
            y={12.4}
            width={10.2}
            height={12.4}
            rx={1.8}
            fill={accentColor}
            stroke={surfaceBg}
            strokeWidth={1.6}
          />
          {/* Rx vector glyphs */}
          <Path
            d="M18.6 20.6V15.4H20.4C21.2 15.4 21.7 15.9 21.7 16.6C21.7 17.3 21.2 17.8 20.4 17.8H18.6M20.3 17.9L21.9 20.6M22.8 18.2L24.7 20.8M24.7 18.2L22.8 20.8"
            stroke={surfaceBg}
            strokeWidth={1.45}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </Svg>
      );
    }
    return (
      <Svg width={29} height={27} viewBox="0 0 30 28" fill="none">
        {/* Cloud Outline */}
        <Path
          d="M9.6 19.2H7.8C5.4 19.2 3.6 17.4 3.6 15.1C3.6 12.9 5.3 11.2 7.5 11C8.1 7.6 11.1 5 14.7 5C18.3 5 21.3 7.5 21.9 10.9C23.5 11.2 24.8 12.2 25.3 13.7"
          stroke={accentColor}
          strokeWidth={1.9}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Upload Arrow rising into cloud */}
        <Path
          d="M12.2 23V11M9.1 14L12.2 10.8L15.3 14"
          stroke={accentColor}
          strokeWidth={1.95}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {/* Rx Document Page on bottom-right */}
        <Path
          d="M16.8 12.6H23.2L26 15.4V23.8C26 24.3 25.6 24.7 25.1 24.7H16.8C16.3 24.7 15.9 24.3 15.9 23.8V13.5C15.9 13 16.3 12.6 16.8 12.6Z"
          fill={surfaceBg}
          stroke={accentColor}
          strokeWidth={1.75}
          strokeLinejoin="round"
        />
        {/* Rx vector glyphs */}
        <Path
          d="M18.2 21V15.8H19.9C20.7 15.8 21.2 16.3 21.2 17C21.2 17.7 20.7 18.2 19.9 18.2H18.2M19.8 18.3L21.4 21M22.3 18.5L24.2 21.2M24.2 18.5L22.3 21.2"
          stroke={accentColor}
          strokeWidth={1.45}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </Svg>
    );
  }

  if (tab === 'orders') {
    if (active) {
      return (
        <Svg width={27} height={27} viewBox="0 0 28 28" fill="none">
          {/* Clipboard rising from open box */}
          <Rect x={9.2} y={4.4} width={9.6} height={11} rx={1.6} fill={accentColor} />
          <Rect x={11.8} y={3.1} width={4.4} height={2.2} rx={1.1} fill={surfaceBg} stroke={accentColor} strokeWidth={1.4} />
          <Path d="M11.6 8.4H16.4M11.6 10.9H15.4" stroke={surfaceBg} strokeWidth={1.5} strokeLinecap="round" />
          {/* Filled Open Delivery Box */}
          <Path
            d="M5.6 12.2L14 15.8L22.4 12.2V20.6L14 24.6L5.6 20.6V12.2Z"
            fill={accentColor}
          />
          <Path d="M14 15.8V24.6M5.6 12.2L14 15.8L22.4 12.2" stroke={surfaceBg} strokeWidth={1.6} strokeLinejoin="round" />
          {/* Side open flaps */}
          <Path
            d="M5.6 12.2L3.2 14.3L10.6 17.6L14 15.8M22.4 12.2L24.8 14.3L17.4 17.6L14 15.8"
            stroke={accentColor}
            strokeWidth={1.65}
            strokeLinejoin="round"
          />
        </Svg>
      );
    }
    return (
      <Svg width={27} height={27} viewBox="0 0 28 28" fill="none">
        {/* Clipboard sticking out of box top */}
        <Path
          d="M9.6 12.4V5.6C9.6 4.9 10.1 4.4 10.8 4.4H17.2C17.9 4.4 18.4 4.9 18.4 5.6V12.4"
          stroke={accentColor}
          strokeWidth={1.75}
          strokeLinecap="round"
        />
        <Rect x={12} y={3.2} width={4} height={2.3} rx={1.1} fill={surfaceBg} stroke={accentColor} strokeWidth={1.5} />
        <Path
          d="M11.8 8.3H16.2M11.8 10.7H15.2"
          stroke={accentColor}
          strokeWidth={1.5}
          strokeLinecap="round"
        />
        {/* Open 3D Box Base & Flaps */}
        <Path
          d="M6.4 15.5V20.8L14 24.4L21.6 20.8V15.5M14 15.8V24.4"
          stroke={accentColor}
          strokeWidth={1.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <Path
          d="M14 15.8L6.4 12.4L3.8 14.5L11.2 17.9L14 15.8ZM14 15.8L21.6 12.4L24.2 14.5L16.8 17.9L14 15.8Z"
          fill={surfaceBg}
          stroke={accentColor}
          strokeWidth={1.7}
          strokeLinejoin="round"
        />
      </Svg>
    );
  }

  // Profile (User avatar bust with sculpted hair crown, solid filled green when active)
  if (active) {
    return (
      <Svg width={27} height={27} viewBox="0 0 28 28" fill="none">
        {/* Head hair crown + outlined face matching reference */}
        <Circle cx={14} cy={10.2} r={4.4} fill={surfaceBg} stroke={accentColor} strokeWidth={2} />
        <Path
          d="M9.4 9.7C9.4 6.6 11.4 4.5 14 4.5C16.7 4.5 18.6 6.5 18.6 9.5C17.8 8.2 16.4 7.7 14 7.7C11.7 7.7 10.3 8.4 9.4 9.7Z"
          fill={accentColor}
        />
        {/* Solid Filled Shoulders */}
        <Path
          d="M6.2 23.6C6.2 19 9.5 16.5 14 16.5C18.5 16.5 21.8 19 21.8 23.6C21.8 24.2 21.3 24.6 20.7 24.6H7.3C6.7 24.6 6.2 24.2 6.2 23.6Z"
          fill={accentColor}
        />
      </Svg>
    );
  }
  return (
    <Svg width={27} height={27} viewBox="0 0 28 28" fill="none">
      <Circle cx={14} cy={9.6} r={4.2} stroke={accentColor} strokeWidth={1.9} />
      <Path
        d="M6.6 23.8C6.6 19.3 9.7 16.7 14 16.7C18.3 16.7 21.4 19.3 21.4 23.8"
        stroke={accentColor}
        strokeWidth={1.9}
        strokeLinecap="round"
      />
    </Svg>
  );
}

function FloatingTabItem({
  tab,
  active,
  dark,
  isCompactScreen,
  badgeCount,
  surfaceBg,
  onPress,
}: {
  tab: { nav: FloatingNavKey; label: string };
  active: boolean;
  dark: boolean;
  isCompactScreen: boolean;
  badgeCount: number;
  surfaceBg: string;
  onPress: () => void;
}) {
  const activeScale = useRef(new Animated.Value(active ? 1.06 : 1)).current;
  const pressScale = useRef(new Animated.Value(1)).current;
  const combinedScale = useMemo(
    () => Animated.multiply(activeScale, pressScale),
    [activeScale, pressScale],
  );

  useEffect(() => {
    Animated.spring(activeScale, {
      toValue: active ? 1.06 : 1,
      friction: 6.5,
      tension: 120,
      useNativeDriver: true,
    }).start();
  }, [active, activeScale]);

  const handlePressIn = () => {
    Animated.timing(pressScale, {
      toValue: 0.92,
      duration: 90,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(pressScale, {
      toValue: 1,
      friction: 6,
      tension: 120,
      useNativeDriver: true,
    }).start();
  };

  const accentGreen = dark ? ACCENT_GREEN_DARK : ACCENT_GREEN_LIGHT;
  const labelColor = active ? accentGreen : dark ? '#E2E8F0' : '#252B33';

  return (
    <Pressable
      style={styles.tabButton}
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      accessibilityRole="button"
      accessibilityLabel={tab.label}
      accessibilityState={{ selected: active }}
    >
      <Animated.View
        style={[
          styles.tabInner,
          {
            transform: [{ scale: combinedScale }],
          },
        ]}
      >
        <View style={styles.iconSlot}>
          <NavTabSvgIcon
            tab={tab.nav}
            active={active}
            accentColor={accentGreen}
            surfaceBg={surfaceBg}
          />
          {badgeCount > 0 ? (
            <View
              style={[
                styles.badge,
                {
                  backgroundColor: accentGreen,
                  borderColor: surfaceBg,
                },
              ]}
            >
              <Text allowFontScaling={false} style={styles.badgeText}>
                {badgeCount > 9 ? '9+' : badgeCount}
              </Text>
            </View>
          ) : null}
        </View>
        <Text
          numberOfLines={1}
          maxFontSizeMultiplier={1.15}
          style={[
            styles.tabLabel,
            isCompactScreen && styles.tabLabelCompact,
            {
              color: labelColor,
              fontWeight: active ? '700' : '600',
            },
          ]}
        >
          {tab.label}
        </Text>
      </Animated.View>
    </Pressable>
  );
}

/**
 * Floating pill-shaped customer bottom navigation bar with light/dark surfaces and smooth tab transitions.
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
  const surfaceBg = dark ? '#191D1B' : '#FFFFFF';
  const borderColor = dark ? 'rgba(255, 255, 255, 0.10)' : 'rgba(15, 23, 42, 0.06)';

  return (
    <Animated.View
      pointerEvents="box-none"
      style={[
        styles.floatWrap,
        {
          bottom: Math.max(16, bottomSafeInset + 6),
          transform: [{ translateY }],
        },
      ]}
    >
      <View
        style={[
          styles.pillBar,
          isCompactScreen && styles.pillBarCompact,
          {
            backgroundColor: surfaceBg,
            borderColor,
            shadowColor: dark ? '#000000' : '#0F172A',
            shadowOpacity: dark ? 0.48 : 0.13,
          },
        ]}
      >
        {TABS.map((tab) => {
          const active = isTabActive(activeNav, tab.nav);
          const badgeCount = tab.nav === 'orders' ? quotationReadyCount : 0;
          return (
            <FloatingTabItem
              key={tab.nav}
              tab={tab}
              active={active}
              dark={dark}
              isCompactScreen={isCompactScreen}
              badgeCount={badgeCount}
              surfaceBg={surfaceBg}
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
    left: 14,
    right: 14,
    alignItems: 'center',
    zIndex: 50,
  },
  pillBar: {
    width: '100%',
    maxWidth: 540,
    height: 70,
    borderRadius: 35,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    ...Platform.select({
      ios: {
        shadowOffset: { width: 0, height: 8 },
        shadowRadius: 20,
      },
      android: {
        elevation: 14,
      },
    }),
  },
  pillBarCompact: {
    height: 66,
    borderRadius: 33,
    paddingHorizontal: 6,
  },
  tabButton: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabInner: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: mobileDesignTokens.layout.tabItemGap,
    width: '100%',
  },
  iconSlot: {
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  tabLabel: {
    fontSize: 11.2,
    lineHeight: 14,
    letterSpacing: -0.1,
    textAlign: 'center',
  },
  tabLabelCompact: {
    fontSize: 10.2,
    lineHeight: 13,
  },
  badge: {
    position: 'absolute',
    top: -3,
    right: -10,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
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
