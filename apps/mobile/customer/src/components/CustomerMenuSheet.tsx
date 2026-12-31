import React, { useContext, useState } from 'react';
import {
  Image,
  LayoutChangeEvent,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import Svg, {
  Circle,
  Defs,
  LinearGradient,
  Path,
  RadialGradient,
  Rect,
  Stop,
} from 'react-native-svg';
import { DarkMode } from './Appearance';
import { CustomerText, customerColors } from './CustomerHome';

const ziviLogo = require('../../assets/medigo-mascot-transparent.png');

export interface CustomerMenuSheetProps {
  visible: boolean;
  name: string;
  email: string;
  avatarUrl?: string | null;
  resolveAvatarUrl: (url: string) => string;
  pendingActionCount: number;
  showPromoCard: boolean;
  topSafeInset: number;
  bottomSafeInset: number;
  onClose: () => void;
  onDismissPromo: () => void;
  onProfile: () => void;
  onUploadRx: () => void;
  onAddresses: () => void;
  onOrders: () => void;
  onRequests: () => void;
  onPharmacies: () => void;
  onPayments: () => void;
  onSupport: () => void;
  onSignOut: () => void;
}

function MenuIcon({ color, children }: { color: string; children: React.ReactNode }) {
  return (
    <Svg
      width={22}
      height={22}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {children}
    </Svg>
  );
}

function ChevronRightIcon({ color }: { color: string }) {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
      <Path d="m9 18 6-6-6-6" stroke={color} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

export function CustomerMenuSheet({
  visible,
  name,
  email,
  avatarUrl,
  resolveAvatarUrl,
  pendingActionCount,
  showPromoCard,
  topSafeInset,
  bottomSafeInset,
  onClose,
  onDismissPromo,
  onProfile,
  onUploadRx,
  onAddresses,
  onOrders,
  onRequests,
  onPharmacies,
  onPayments,
  onSupport,
  onSignOut,
}: CustomerMenuSheetProps) {
  const dark = useContext(DarkMode);
  const { height: windowHeight } = useWindowDimensions();
  const [promoSize, setPromoSize] = useState({ width: 0, height: 0 });

  const handlePromoLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width > 0 && height > 0 && (width !== promoSize.width || height !== promoSize.height)) {
      setPromoSize({ width, height });
    }
  };

  const surface = dark ? '#1C241E' : '#FFFFFF';
  const headingInk = dark ? '#F3F6F4' : '#0F172A';
  const ink = dark ? '#F3F6F4' : '#101828';
  const muted = dark ? '#A9B8AE' : '#667085';
  const iconColor = dark ? '#D0D8D2' : '#344054';
  const chevronColor = dark ? '#6B7A70' : '#98A2B3';
  const dividerColor = dark ? '#2E3A31' : '#EAECF0';
  const dangerColor = dark ? '#F87171' : '#ED4347';
  const pressedBg = dark ? 'rgba(255,255,255,0.05)' : 'rgba(16,24,40,0.035)';

  const firstName = (name || (email ? email.split('@')[0] : 'User')).trim().split(/\s+/)[0] || 'User';
  const initial = (name?.trim() || email?.trim() || 'U').charAt(0).toUpperCase();
  const maxSheetHeight = Math.max(360, windowHeight - Math.max(topSafeInset + 8, 28));

  const menuItems = [
    {
      key: 'addresses',
      label: 'Delivery addresses',
      color: ink,
      icon: (
        <MenuIcon color={iconColor}>
          <Path d="M20 10c0 5-8 12-8 12s-8-7-8-12a8 8 0 0 1 16 0Z" />
          <Circle cx="12" cy="10" r="3" />
        </MenuIcon>
      ),
      onPress: onAddresses,
    },
    {
      key: 'orders',
      label: 'My orders',
      color: ink,
      badge: pendingActionCount,
      icon: (
        <MenuIcon color={iconColor}>
          <Path d="m7.5 4.27 9 5.15" />
          <Path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
          <Path d="m3.3 7 8.7 5 8.7-5" />
          <Path d="M12 22V12" />
        </MenuIcon>
      ),
      onPress: onOrders,
    },
    {
      key: 'pharmacies',
      label: 'Partner pharmacies',
      color: ink,
      icon: (
        <MenuIcon color={customerColors.green}>
          <Path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7" />
          <Path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" />
          <Path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4" />
          <Path d="M2 7h20" />
          <Path d="M22 7v3a2 2 0 0 1-2 2 2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 16 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 12 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 8 12a2.7 2.7 0 0 1-1.59-.63.7.7 0 0 0-.82 0A2.7 2.7 0 0 1 4 12a2 2 0 0 1-2-2V7" />
        </MenuIcon>
      ),
      onPress: onPharmacies,
    },
    {
      key: 'payments',
      label: 'Payments & receipts',
      color: ink,
      icon: (
        <MenuIcon color={iconColor}>
          <Path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z" />
          <Path d="M9 8.2h6" />
          <Path d="M9 11.4h6" />
          <Path d="M10.4 8.2c2.1 0 2.4 3.2 0 3.2H9l4.4 5.1" />
        </MenuIcon>
      ),
      onPress: onPayments,
    },
    {
      key: 'support',
      label: 'Help & support',
      color: ink,
      icon: (
        <MenuIcon color={iconColor}>
          <Circle cx="12" cy="12" r="10" />
          <Path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
          <Path d="M12 17h.01" />
        </MenuIcon>
      ),
      onPress: onSupport,
    },
    {
      key: 'signout',
      label: 'Sign out',
      color: dangerColor,
      icon: (
        <MenuIcon color={dangerColor}>
          <Path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
          <Path d="m16 17 5-5-5-5" />
          <Path d="M21 12H9" />
        </MenuIcon>
      ),
      onPress: onSignOut,
    },
  ];

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <Pressable
          style={styles.backdrop}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close Menu"
        />

        <View style={[styles.sheet, { backgroundColor: surface, maxHeight: maxSheetHeight }]}>
          <ScrollView
            bounces={false}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={[
              styles.content,
              { paddingBottom: Math.max(bottomSafeInset, 16) },
            ]}
          >
            <CustomerText accessibilityRole="header" style={[styles.heading, { color: headingInk }]}>
              Menu
            </CustomerText>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Hi, ${firstName}. View your profile`}
              onPress={onProfile}
              style={({ pressed }) => [styles.userRow, pressed && { backgroundColor: pressedBg, borderRadius: 14 }]}
            >
              <View style={styles.avatar}>
                {avatarUrl ? (
                  <Image source={{ uri: resolveAvatarUrl(avatarUrl) }} style={styles.avatarImg} />
                ) : (
                  <>
                    <Svg width={52} height={52} viewBox="0 0 52 52" style={StyleSheet.absoluteFill} pointerEvents="none">
                      <Defs>
                        <LinearGradient id="menuAvatarGrad" x1="0" y1="0" x2="1" y2="1">
                          <Stop offset="0" stopColor="#42AD2A" />
                          <Stop offset="1" stopColor="#226E1F" />
                        </LinearGradient>
                      </Defs>
                      <Circle cx={26} cy={26} r={26} fill="url(#menuAvatarGrad)" />
                    </Svg>
                    <CustomerText style={styles.avatarInitial}>{initial}</CustomerText>
                  </>
                )}
              </View>
              <View style={styles.userCopy}>
                <CustomerText numberOfLines={1} style={[styles.userHi, { color: ink }]}>
                  Hi, {firstName}
                </CustomerText>
                <CustomerText style={[styles.userSub, { color: muted }]}>
                  View your profile
                </CustomerText>
              </View>
              <ChevronRightIcon color={chevronColor} />
            </Pressable>

            {showPromoCard ? (
              <View style={styles.promoCard} onLayout={handlePromoLayout}>
                {promoSize.width > 0 && promoSize.height > 0 ? (
                  <View style={StyleSheet.absoluteFill} pointerEvents="none">
                    <Svg
                      width={promoSize.width}
                      height={promoSize.height}
                      viewBox={`0 0 ${promoSize.width} ${promoSize.height}`}
                    >
                      <Defs>
                        <LinearGradient
                          id="menuPromoGrad"
                          x1="0"
                          y1="0"
                          x2={promoSize.width}
                          y2={promoSize.height}
                          gradientUnits="userSpaceOnUse"
                        >
                          <Stop offset="0" stopColor="#195B24" />
                          <Stop offset="0.54" stopColor="#1A5A20" />
                          <Stop offset="1" stopColor="#0E3C16" />
                        </LinearGradient>
                        <RadialGradient
                          id="menuPromoGlow"
                          cx={promoSize.width - 63}
                          cy={promoSize.height - 61}
                          r={68}
                          gradientUnits="userSpaceOnUse"
                        >
                          <Stop offset="0" stopColor="#E4FCE4" stopOpacity="0.24" />
                          <Stop offset="0.58" stopColor="#B8EBB8" stopOpacity="0.08" />
                          <Stop offset="1" stopColor="#B8EBB8" stopOpacity="0" />
                        </RadialGradient>
                      </Defs>
                      <Rect
                        x={0}
                        y={0}
                        width={promoSize.width}
                        height={promoSize.height}
                        rx={22}
                        ry={22}
                        fill="url(#menuPromoGrad)"
                      />
                      <Circle
                        cx={promoSize.width * 0.87}
                        cy={promoSize.height * 0.90}
                        r={promoSize.height * 0.68}
                        fill="#FFFFFF"
                        opacity="0.09"
                      />
                      <Rect
                        x={0}
                        y={0}
                        width={promoSize.width}
                        height={promoSize.height}
                        rx={22}
                        ry={22}
                        fill="url(#menuPromoGlow)"
                      />
                    </Svg>
                  </View>
                ) : null}

                <View style={styles.promoInner}>
                  <View style={styles.promoCopy}>
                    <CustomerText style={styles.promoTitle}>ZIVIPLUS Care</CustomerText>
                    <CustomerText style={styles.promoSub}>
                      Verified pharmacists &amp; doorstep delivery!
                    </CustomerText>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Upload Rx"
                      onPress={onUploadRx}
                      style={({ pressed }) => [styles.promoBtn, pressed && { opacity: 0.9 }]}
                    >
                      <CustomerText style={styles.promoBtnText}>Upload Rx</CustomerText>
                    </Pressable>
                  </View>
                </View>

                <View style={styles.promoLogoWrap} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                  <Image source={ziviLogo} style={styles.promoLogo} resizeMode="contain" />
                </View>

                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Dismiss ZIVIPLUS Care card"
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  onPress={onDismissPromo}
                  style={styles.promoClose}
                >
                  <Svg width={13} height={13} viewBox="0 0 24 24" fill="none">
                    <Path d="M18 6 6 18M6 6l12 12" stroke="#FFFFFF" strokeWidth={2.2} strokeLinecap="round" />
                  </Svg>
                </Pressable>
              </View>
            ) : null}

            <View style={styles.list}>
              {menuItems.map((item, idx) => (
                <Pressable
                  key={item.key}
                  accessibilityRole="button"
                  accessibilityLabel={item.badge ? `${item.label}, ${item.badge} pending` : item.label}
                  onPress={item.onPress}
                  style={({ pressed }) => [
                    styles.row,
                    idx < menuItems.length - 1 && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: dividerColor },
                    pressed && { backgroundColor: pressedBg },
                  ]}
                >
                  <View style={styles.rowIcon}>{item.icon}</View>
                  <CustomerText numberOfLines={1} style={[styles.rowLabel, { color: item.color }]}>
                    {item.label}
                  </CustomerText>
                  {item.badge && item.badge > 0 ? (
                    <View style={styles.badge}>
                      <CustomerText style={styles.badgeText}>
                        {item.badge > 99 ? '99+' : item.badge}
                      </CustomerText>
                    </View>
                  ) : null}
                  <ChevronRightIcon color={chevronColor} />
                </Pressable>
              ))}
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.58)',
    justifyContent: 'flex-end',
  },
  backdrop: {
    flex: 1,
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.16,
    shadowRadius: 18,
    elevation: 18,
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 26,
  },
  heading: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '800',
    letterSpacing: -0.6,
    marginBottom: 18,
  },
  userRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingVertical: 6,
    marginBottom: 20,
  },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: customerColors.green,
  },
  avatarImg: {
    width: 52,
    height: 52,
    borderRadius: 26,
  },
  avatarInitial: {
    color: '#FFFFFF',
    fontSize: 22,
    lineHeight: 26,
    fontWeight: '700',
  },
  userCopy: {
    flex: 1,
    minWidth: 0,
  },
  userHi: {
    fontSize: 17,
    lineHeight: 22,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  userSub: {
    fontSize: 13.5,
    lineHeight: 18,
    marginTop: 2,
  },
  promoCard: {
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: '#165222',
    minHeight: 164,
    marginBottom: 14,
    position: 'relative',
  },
  promoInner: {
    paddingHorizontal: 20,
    paddingVertical: 20,
    minHeight: 164,
    justifyContent: 'center',
  },
  promoClose: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 4,
    elevation: 4,
  },
  promoCopy: {
    maxWidth: '64%',
    alignItems: 'flex-start',
    zIndex: 2,
  },
  promoTitle: {
    fontSize: 19,
    lineHeight: 24,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: -0.3,
  },
  promoSub: {
    fontSize: 13,
    lineHeight: 18.5,
    color: 'rgba(255, 255, 255, 0.9)',
    marginTop: 5,
  },
  promoBtn: {
    marginTop: 16,
    backgroundColor: '#FFFFFF',
    borderRadius: 999,
    paddingHorizontal: 22,
    paddingVertical: 9.5,
  },
  promoBtnText: {
    fontSize: 14,
    lineHeight: 18,
    fontWeight: '700',
    color: '#195B2B',
  },
  promoLogoWrap: {
    position: 'absolute',
    right: 14,
    bottom: 12,
    width: 98,
    height: 98,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  promoLogo: {
    width: '100%',
    height: '100%',
  },
  list: {
    marginTop: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 54,
    paddingVertical: 14,
    gap: 14,
  },
  rowIcon: {
    width: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowLabel: {
    flex: 1,
    minWidth: 0,
    fontSize: 15.5,
    lineHeight: 20,
    fontWeight: '600',
  },
  badge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 6,
    backgroundColor: '#ED4347',
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    lineHeight: 14,
    fontWeight: '700',
  },
});

export default CustomerMenuSheet;

