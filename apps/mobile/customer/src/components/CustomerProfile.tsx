import React, { useContext, type ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Switch, View } from 'react-native';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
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
  const badgeBg = badgeTone === 'red' ? '#E5484D' : dark ? '#1C2B1E' : '#DCF0D7';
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
  const displayName = name || (email ? email.split('@')[0] : 'ZIVIPLUS User');
  const displayEmail = email || 'user@ziviplus.app';
  const initial = displayName.charAt(0).toUpperCase() || 'U';
  const iconColor = colors.ink;
  const buttonGreen = dark ? '#3B9E4E' : customerColors.green;

  return (
    <View style={[styles.screen, { paddingHorizontal: padding, maxWidth }]}>
      <Text accessibilityRole="header" style={[styles.pageTitle, { color: colors.ink }]}>
        Profile
      </Text>

      {/* Hero Card */}
      <View style={[customerCard, styles.heroCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Change profile photo"
          onPress={onChangeAvatar}
          style={styles.avatarWrap}
        >
          {avatarUri ? (
            <Image source={{ uri: avatarUri }} style={[styles.avatarImg, { borderColor: dark ? '#D4DBD6' : '#E4EAE5' }]} />
          ) : (
            <View style={[styles.avatarFallback, { backgroundColor: dark ? '#1C2B1E' : '#EAF6E7', borderColor: dark ? '#345138' : '#CFE9CA' }]}>
              <Text style={[styles.avatarInitial, { color: colors.darkGreen }]}>{initial}</Text>
            </View>
          )}
          <View style={[styles.cameraBadge, { backgroundColor: buttonGreen, borderColor: colors.surface }]}>
            <ProfileIconCamera size={13} color="#FFFFFF" />
          </View>
        </Pressable>

        <Text numberOfLines={1} style={[styles.heroName, { color: colors.ink }]}>
          {displayName}
        </Text>
        <Text numberOfLines={1} style={[styles.heroEmail, { color: colors.muted }]}>
          {displayEmail}
        </Text>

        <View style={styles.metaRow}>
          <Text style={[styles.metaText, { color: colors.muted }]}>ZIVIPLUS User</Text>
          <Text style={[styles.metaDot, { color: colors.muted }]}>·</Text>
          <ProfileIconPin size={13} color={colors.green} />
          <Text numberOfLines={1} style={[styles.metaText, { color: colors.muted }]}>
            {locationLabel}
          </Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Edit profile"
          onPress={onEditProfile}
          style={({ pressed }) => [
            styles.editButton,
            { backgroundColor: buttonGreen },
            pressed && { opacity: 0.9 },
          ]}
        >
          <ProfileIconPencil size={14} color="#FFFFFF" />
          <Text style={styles.editButtonLabel}>Edit Profile</Text>
        </Pressable>
      </View>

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
                trackColor={{ false: dark ? '#343835' : '#D5DDD7', true: buttonGreen }}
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
    gap: 18,
  },
  pageTitle: {
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '800',
    letterSpacing: -0.6,
    includeFontPadding: false,
  },
  heroCard: {
    borderRadius: 24,
    borderWidth: 1,
    paddingVertical: 24,
    paddingHorizontal: 20,
    alignItems: 'center',
    gap: 5,
  },
  avatarWrap: {
    position: 'relative',
    marginBottom: 8,
  },
  avatarImg: {
    width: 92,
    height: 92,
    borderRadius: 46,
    borderWidth: 2.5,
  },
  avatarFallback: {
    width: 92,
    height: 92,
    borderRadius: 46,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 34,
    fontWeight: '800',
  },
  cameraBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroName: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  heroEmail: {
    fontSize: 13.5,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 2,
    maxWidth: '100%',
  },
  metaText: {
    fontSize: 13,
    flexShrink: 1,
  },
  metaDot: {
    fontSize: 14,
  },
  editButton: {
    marginTop: 14,
    minHeight: 42,
    paddingHorizontal: 26,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  editButtonLabel: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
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

