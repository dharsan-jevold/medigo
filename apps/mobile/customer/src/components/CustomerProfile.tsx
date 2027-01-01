import React, { useContext, useState, type ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Switch, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { DarkMode } from './Appearance';
import { CustomerText as Text, customerCard, customerColors, useCustomerColors } from './CustomerHome';

function ProfileSvg({ size = 20, color, children }: { size?: number; color: string; children: ReactNode }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.85} strokeLinecap="round" strokeLinejoin="round">
      {children}
    </Svg>
  );
}

function Chevron({ color }: { color: string }) {
  return (
    <ProfileSvg size={16} color={color}>
      <Path d="m9 6 6 6-6 6" />
    </ProfileSvg>
  );
}

export function ProfileIconUser({ color, size = 20 }: { color: string; size?: number }) {
  return (
    <ProfileSvg size={size} color={color}>
      <Circle cx="12" cy="12" r="9.5" />
      <Circle cx="12" cy="10" r="3" />
      <Path d="M6.8 18.8c1.1-2.3 3-3.5 5.2-3.5s4.1 1.2 5.2 3.5" />
    </ProfileSvg>
  );
}

export function ProfileIconBell({ color, size = 20 }: { color: string; size?: number }) {
  return (
    <ProfileSvg size={size} color={color}>
      <Path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <Path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
    </ProfileSvg>
  );
}

export function ProfileIconMoon({ color, size = 20 }: { color: string; size?: number }) {
  return (
    <ProfileSvg size={size} color={color}>
      <Path d="M12 3a6.5 6.5 0 0 0 9 9 9 9 0 1 1-9-9Z" />
    </ProfileSvg>
  );
}

export function ProfileIconPin({ color, size = 20 }: { color: string; size?: number }) {
  return (
    <ProfileSvg size={size} color={color}>
      <Path d="M20 10c0 5-8 12-8 12s-8-7-8-12a8 8 0 0 1 16 0Z" />
      <Circle cx="12" cy="10" r="3" />
    </ProfileSvg>
  );
}

export function ProfileIconBox({ color, size = 20 }: { color: string; size?: number }) {
  return (
    <ProfileSvg size={size} color={color}>
      <Path d="m12 3 9 5v8l-9 5-9-5V8l9-5Z" />
      <Path d="m3 8 9 5 9-5M12 13v8M7.5 5.5l9 5" />
    </ProfileSvg>
  );
}

export function ProfileIconCard({ color, size = 20 }: { color: string; size?: number }) {
  return (
    <ProfileSvg size={size} color={color}>
      <Rect width="20" height="14" x="2" y="5" rx="2.5" />
      <Path d="M2 10h20M6 15h4" />
    </ProfileSvg>
  );
}

export function ProfileIconHeadset({ color, size = 20 }: { color: string; size?: number }) {
  return (
    <ProfileSvg size={size} color={color}>
      <Path d="M3 11h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5a9 9 0 0 1 18 0v5a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3" />
      <Path d="M21 16v2a4 4 0 0 1-4 4h-4" />
    </ProfileSvg>
  );
}

export function ProfileIconPower({ color, size = 20 }: { color: string; size?: number }) {
  return (
    <ProfileSvg size={size} color={color}>
      <Path d="M12 2v9" />
      <Path d="M18.4 6.6a9 9 0 1 1-12.77.04" />
    </ProfileSvg>
  );
}

export function ProfileIconCamera({ color = '#FFFFFF', size = 14 }: { color?: string; size?: number }) {
  return (
    <ProfileSvg size={size} color={color}>
      <Path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3Z" />
      <Circle cx="12" cy="13" r="3" />
    </ProfileSvg>
  );
}

export function ProfileIconPencil({ color = '#FFFFFF', size = 15 }: { color?: string; size?: number }) {
  return (
    <ProfileSvg size={size} color={color}>
      <Path d="M17 3a2.85 2.85 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
      <Path d="m15 5 4 4" />
    </ProfileSvg>
  );
}

interface RowProps {
  icon: ReactNode;
  label: string;
  subtitle?: string;
  badge?: number;
  badgeTone?: 'red' | 'green';
  onPress?: () => void;
  rightSlot?: ReactNode;
  showDivider?: boolean;
  danger?: boolean;
}

function ProfileGroupRow({
  icon,
  label,
  subtitle,
  badge,
  badgeTone = 'green',
  onPress,
  rightSlot,
  showDivider,
  danger,
}: RowProps) {
  const colors = useCustomerColors();
  const dark = useContext(DarkMode);
  const badgeBg = badgeTone === 'red' ? '#E5484D' : dark ? '#2B2B2B' : '#DCF0D7';
  const badgeInk = badgeTone === 'red' ? '#FFFFFF' : colors.darkGreen;
  const content = (
    <View style={[styles.row, showDivider && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }]}>
      <View style={styles.rowIcon}>{icon}</View>
      <View style={styles.rowCopy}>
        <Text numberOfLines={1} style={[styles.rowLabel, { color: danger ? (dark ? '#F5A5A8' : '#C62828') : colors.ink }]}>
          {label}
        </Text>
        {subtitle ? (
          <Text numberOfLines={1} style={[styles.rowSub, { color: colors.muted }]}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {badge && badge > 0 ? (
        <View style={[styles.badge, { backgroundColor: badgeBg }]}>
          <Text style={[styles.badgeText, { color: badgeInk }]}>{badge > 99 ? '99+' : badge}</Text>
        </View>
      ) : null}
      {rightSlot ?? <Chevron color={danger ? (dark ? '#D9868A' : '#E59C9F') : colors.muted} />}
    </View>
  );

  if (!onPress) return content;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [pressed && { opacity: 0.85 }]}
    >
      {content}
    </Pressable>
  );
}

export interface CustomerProfileViewProps {
  name: string;
  phone?: string;
  email: string;
  avatarUri: string;
  locationLabel: string;
  addressSubtitle: string;
  ordersCount: number;
  unreadNotifCount: number;
  pendingActionCount: number;
  dark: boolean;
  padding: number;
  maxWidth?: number;
  onDarkChange: (value: boolean) => void;
  onChangeAvatar: () => void;
  onEditProfile: () => void;
  onNotifications: () => void;
  onAddresses: () => void;
  onOrders: () => void;
  onPayments: () => void;
  onSupport: () => void;
  onSignOut: () => void;
}

export function CustomerProfileView({
  name,
  phone,
  email,
  avatarUri,
  locationLabel,
  addressSubtitle,
  ordersCount,
  unreadNotifCount,
  pendingActionCount,
  dark,
  padding,
  maxWidth,
  onDarkChange,
  onChangeAvatar,
  onEditProfile,
  onNotifications,
  onAddresses,
  onOrders,
  onPayments,
  onSupport,
  onSignOut,
}: CustomerProfileViewProps) {
  const colors = useCustomerColors();
  const displayName = (name || (email ? email.split('@')[0] : 'ZIVIPLUS User')).trim();
  const displayEmail = email || 'user@ziviplus.app';
  const contactText = phone?.trim() || displayEmail;
  const parts = displayName.split(/\s+/).filter(Boolean);
  const initials = parts.length >= 2
    ? `${parts[0].charAt(0)}${parts[1].charAt(0)}`.toUpperCase()
    : (displayName.charAt(0).toUpperCase() || 'U');
  const iconColor = colors.ink;
  const buttonGreen = customerColors.green;
  const [bannerSize, setBannerSize] = useState({ width: 0, height: 0 });
  const handleBannerLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width > 0 && height > 0 && (width !== bannerSize.width || height !== bannerSize.height)) {
      setBannerSize({ width, height });
    }
  };

  return (
    <View style={[styles.screen, { paddingHorizontal: padding, maxWidth }]}>
      <Text accessibilityRole="header" style={[styles.pageTitle, { color: colors.ink }]}>
        Profile
      </Text>

      {/* Rectangular Profile Banner */}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${displayName}, edit profile`}
        onPress={onEditProfile}
        onLayout={handleBannerLayout}
        style={({ pressed }) => [styles.bannerWrap, pressed && { opacity: 0.94 }]}
      >
        {bannerSize.width > 0 && bannerSize.height > 0 && (
          <Svg
            width={bannerSize.width}
            height={bannerSize.height}
            viewBox={`0 0 ${bannerSize.width} ${bannerSize.height}`}
            style={styles.bannerBg}
            pointerEvents="none"
          >
            <Defs>
              <LinearGradient id="profileBannerGrad" x1="0%" y1="50%" x2="100%" y2="50%">
                <Stop offset="0%" stopColor="#2A8214" />
                <Stop offset="55%" stopColor="#40AA20" />
                <Stop offset="100%" stopColor="#5EC439" />
              </LinearGradient>
            </Defs>
            <Rect x={0} y={0} width={bannerSize.width} height={bannerSize.height} fill="url(#profileBannerGrad)" />
            <Circle
              cx={bannerSize.width - 20}
              cy={bannerSize.height + 12}
              r={76}
              fill="none"
              stroke="#FFFFFF"
              strokeOpacity={0.14}
              strokeWidth={18}
            />
            <Circle
              cx={bannerSize.width - 20}
              cy={bannerSize.height + 12}
              r={38}
              fill="none"
              stroke="#FFFFFF"
              strokeOpacity={0.1}
              strokeWidth={14}
            />
          </Svg>
        )}

        <View style={styles.bannerContent}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Change profile photo"
            onPress={(event) => {
              event.stopPropagation();
              onChangeAvatar();
            }}
            style={styles.avatarWrap}
          >
            {avatarUri ? (
              <Image source={{ uri: avatarUri }} style={styles.avatarImg} />
            ) : (
              <View style={styles.avatarFallback}>
                <Text style={styles.avatarInitial}>{initials}</Text>
              </View>
            )}
            <View style={styles.cameraBadge}>
              <ProfileIconCamera size={11} color="#2A8214" />
            </View>
          </Pressable>

          <View style={styles.bannerDivider} />

          <View style={styles.bannerCopy}>
            <Text numberOfLines={1} style={styles.bannerName}>
              {displayName}
            </Text>
            <View style={styles.bannerContactRow}>
              {phone?.trim() ? (
                <ProfileSvg size={13} color="#FFFFFF">
                  <Path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 2 .7 2.8a2 2 0 0 1-.4 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2Z" />
                </ProfileSvg>
              ) : (
                <ProfileSvg size={13} color="#FFFFFF">
                  <Rect x="3" y="5" width="18" height="14" rx="2" />
                  <Path d="m3 7 9 6 9-6" />
                </ProfileSvg>
              )}
              <Text numberOfLines={1} style={styles.bannerContactText}>
                {contactText}
              </Text>
            </View>
          </View>
        </View>
      </Pressable>

      {/* Account */}
      <View style={styles.section}>
        <Text style={[styles.sectionLabel, { color: colors.muted }]}>Account</Text>
        <View style={[customerCard, styles.groupCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <ProfileGroupRow
            icon={<ProfileIconUser color={iconColor} />}
            label="Manage Profile"
            onPress={onEditProfile}
          />
          <ProfileGroupRow
            icon={<ProfileIconBell color={iconColor} />}
            label="Notifications"
            badge={unreadNotifCount}
            badgeTone="red"
            onPress={onNotifications}
            showDivider
          />
        </View>
      </View>

      {/* Preferences */}
      <View style={styles.section}>
        <Text style={[styles.sectionLabel, { color: colors.muted }]}>Preferences</Text>
        <View style={[customerCard, styles.groupCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <ProfileGroupRow
            icon={<ProfileIconMoon color={iconColor} />}
            label="Dark Mode"
            rightSlot={
              <Switch
                accessibilityLabel="Dark Mode"
                value={dark}
                onValueChange={onDarkChange}
                trackColor={{ false: dark ? '#3A3A3A' : '#D5DDD7', true: buttonGreen }}
                thumbColor="#FFFFFF"
              />
            }
          />
          <ProfileGroupRow
            icon={<ProfileIconPin color={iconColor} />}
            label="Delivery Addresses"
            subtitle={addressSubtitle}
            onPress={onAddresses}
            showDivider
          />
        </View>
      </View>

      {/* Orders & Support */}
      <View style={styles.section}>
        <Text style={[styles.sectionLabel, { color: colors.muted }]}>Orders &amp; Support</Text>
        <View style={[customerCard, styles.groupCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <ProfileGroupRow
            icon={<ProfileIconBox color={iconColor} />}
            label="My Orders"
            subtitle={`${ordersCount} total`}
            badge={pendingActionCount}
            onPress={onOrders}
          />
          <ProfileGroupRow
            icon={<ProfileIconCard color={iconColor} />}
            label="Payments & Receipts"
            onPress={onPayments}
            showDivider
          />
          <ProfileGroupRow
            icon={<ProfileIconHeadset color={iconColor} />}
            label="Help & Support"
            onPress={onSupport}
            showDivider
          />
        </View>
      </View>

      {/* Sign Out */}
      <View style={[customerCard, styles.groupCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <ProfileGroupRow
          icon={<ProfileIconPower color={dark ? '#F08C8F' : '#DC2626'} />}
          label="Sign Out"
          danger
          onPress={onSignOut}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    width: '100%',
    alignSelf: 'center',
    paddingTop: 6,
    gap: 16,
  },
  pageTitle: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '800',
    letterSpacing: -0.6,
    includeFontPadding: false,
  },
  bannerWrap: {
    borderRadius: 20,
    overflow: 'hidden',
    minHeight: 100,
    backgroundColor: '#40AA20',
    position: 'relative',
    boxShadow: '0px 8px 20px rgba(42, 130, 20, 0.22)',
  },
  bannerBg: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  bannerContent: {
    paddingHorizontal: 18,
    paddingVertical: 18,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  avatarWrap: {
    position: 'relative',
    flexShrink: 0,
  },
  avatarImg: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  avatarFallback: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: '#F0F8ED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 23,
    fontWeight: '800',
    color: '#2A8214',
    includeFontPadding: false,
  },
  cameraBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: '#40AA20',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bannerDivider: {
    width: 1,
    height: 46,
    backgroundColor: '#FFFFFF',
    opacity: 0.45,
  },
  bannerCopy: {
    flex: 1,
    minWidth: 0,
    gap: 5,
  },
  bannerName: {
    fontSize: 19,
    lineHeight: 23,
    fontWeight: '800',
    letterSpacing: -0.3,
    color: '#FFFFFF',
    includeFontPadding: false,
  },
  bannerContactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  bannerContactText: {
    flex: 1,
    minWidth: 0,
    fontSize: 13.5,
    lineHeight: 17,
    fontWeight: '500',
    color: '#FFFFFF',
    opacity: 0.94,
    includeFontPadding: false,
  },
  section: {
    gap: 8,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '600',
    paddingHorizontal: 4,
  },
  groupCard: {
    borderRadius: 22,
    borderWidth: 1,
    overflow: 'hidden',
  },
  row: {
    minHeight: 58,
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  rowIcon: {
    width: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowCopy: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  rowLabel: {
    fontSize: 15,
    fontWeight: '600',
  },
  rowSub: {
    fontSize: 12.5,
  },
  badge: {
    minWidth: 26,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
});

