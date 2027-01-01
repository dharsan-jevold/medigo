import React, { createContext, useContext } from 'react';
import * as RN from 'react-native';
import { mobileDesignTokens } from '../../../../shared-assets/mobile-design-tokens';

export const DarkMode = createContext(false);
type Role = 'surface' | 'ink' | 'border';
export const CUSTOMER_GREEN = '#40AA20';

function isCustomerGreen(value: unknown) {
  if (typeof value !== 'string') return false;
  const match = value.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!match) return false;
  const hex = match[1].length === 3 ? match[1].split('').map(c => c + c).join('') : match[1];
  const [r, g, b] = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16));
  // Must be genuinely green: green channel is significant and distinctly higher than red and blue
  return g >= 80 && g > r * 1.2 && g > b * 1.15 && (g - Math.max(r, b) >= 20);
}

function nightColor(value: unknown, role: Role) {
  if (typeof value !== 'string' || !/^#[0-9a-f]{3}([0-9a-f]{3})?$/i.test(value)) return value;
  const hex = value.length === 4 ? value.slice(1).split('').map(c => c + c).join('') : value.slice(1);
  const [r, g, b] = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16));
  const low = Math.min(r, g, b);
  const high = Math.max(r, g, b);
  const isGreen = (g - Math.max(r, b)) >= 16 && g > r * 1.12 && g > b * 1.08;
  const isOrange = r > g * 1.6 && g > b * 1.4;
  if (isGreen || isOrange) {
    if (role === 'surface' && isGreen && low >= 180) {
      return '#2B2B2B';
    }
    if (role === 'border' && isGreen && low >= 180) {
      return '#303030';
    }
    return CUSTOMER_GREEN;
  }
  if (role === 'border') return low > 140 ? '#303030' : value;
  if (role === 'surface') {
    if (hex.toUpperCase() === 'F6F8FA' || hex.toUpperCase() === 'F8FAFC' || hex.toUpperCase() === 'F3FAF4' || hex.toUpperCase() === 'F2F8F3') return '#181818';
    if (low > 155) return '#212121';
    return value;
  }
  if (low > 180) return value;
  if (high - low < 66) return high < 95 ? '#F5F5F5' : '#A3A3A3';
  return 'rgb(' + [r, g, b].map(n => Math.round(150 + n * 0.4)).join(',') + ')';
}

export function useIconColor(color: string) {
  const dark = useContext(DarkMode);
  return isCustomerGreen(color) ? CUSTOMER_GREEN : dark ? nightColor(color, 'ink') as string : color;
}

function themedStyle<T extends RN.ViewStyle>(style: RN.StyleProp<T>, dark: boolean): RN.StyleProp<T> {
  if (!style) return style;
  const flat = RN.StyleSheet.flatten(style);
  if (!flat) return style;
  const overrides: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(flat)) {
    const role = key === 'backgroundColor' ? 'surface' : key === 'color' ? 'ink' : /^border.*Color$/.test(key) ? 'border' : null;
    if (role) {
      if (dark) {
        const color = nightColor(value, role);
        if (color !== value) overrides[key] = color;
      } else if (role !== 'ink' && isCustomerGreen(value)) {
        // In light/white mode, never force text (ink) to customer green; keep text crisp black/dark
        if (CUSTOMER_GREEN !== value) overrides[key] = CUSTOMER_GREEN;
      }
    }
  }
  return [style, overrides as T];
}

export function View(props: RN.ViewProps) {
  return <RN.View {...props} style={themedStyle(props.style, useContext(DarkMode))} />;
}
export interface ThemedTextProps extends RN.TextProps {
  isNavTitle?: boolean;
}

export function Text({ style, isNavTitle, ...props }: ThemedTextProps) {
  const dark = useContext(DarkMode);
  const flat = RN.StyleSheet.flatten(style);
  const isNav = Boolean(
    isNavTitle ||
    (flat as any)?.isNavTitle ||
    (flat?.letterSpacing === 0.8 && flat?.fontSize === 14 && flat?.fontWeight === '900')
  );
  const colorStr = typeof flat?.color === 'string' ? flat.color.toUpperCase() : '';

  if (dark) {
    const isHighlightGreen =
      isNav ||
      colorStr === '#1EA65B' ||
      colorStr === '#22C55E' ||
      colorStr === '#16A34A' ||
      colorStr === '#4BB66A' ||
      colorStr === '#4AB66A';
    const isMutedGray =
      colorStr === '#64748B' || colorStr === '#6B7280' || colorStr === '#9CA3AF' || colorStr === '#4B5563' || colorStr === '#66716B';
    const darkTextColor = isHighlightGreen ? CUSTOMER_GREEN : isMutedGray ? '#9CA3AF' : '#FFFFFF';
    return <RN.Text {...props} style={[themedStyle(style, true), { color: darkTextColor }]} />;
  }

  // White mode: Use ONLY black colour for text; leave the title in nav in green, rest black
  const isWhiteButtonText = colorStr === '#FFFFFF' || colorStr === '#FFF' || colorStr === 'WHITE';

  // Title in nav remains green (#4AB66A); white button text on solid buttons remains white; everything else is strictly BLACK (#000000)
  const textColor = isNav ? CUSTOMER_GREEN : isWhiteButtonText ? '#FFFFFF' : '#000000';

  return (
    <RN.Text
      {...props}
      style={[
        themedStyle(style, false),
        { color: textColor },
      ]}
    />
  );
}

export function TextInput(props: RN.TextInputProps) {
  const dark = useContext(DarkMode);
  return (
    <RN.TextInput
      {...props}
      keyboardAppearance={dark ? 'dark' : props.keyboardAppearance}
      placeholderTextColor={dark ? '#FFFFFF' : '#6B7280'}
      style={[
        themedStyle(props.style, dark),
        { color: dark ? '#FFFFFF' : '#000000' },
      ]}
    />
  );
}
export function Pressable({style, ...props}: RN.PressableProps) {
  const dark = useContext(DarkMode);
  return <RN.Pressable {...props} style={typeof style === 'function' ? state => themedStyle(style(state), dark) : themedStyle(style, dark)} />;
}
export function ScrollView(props: RN.ScrollViewProps) {
  const dark = useContext(DarkMode);
  return <RN.ScrollView {...props} style={themedStyle(props.style, dark)} contentContainerStyle={themedStyle(props.contentContainerStyle, dark)} />;
}
export function AnimatedView(props: React.ComponentProps<typeof RN.Animated.View>) {
  const dark = useContext(DarkMode);
  return <RN.Animated.View {...props} style={themedStyle(props.style as RN.StyleProp<RN.ViewStyle>, dark)} />;
}
export function StatusBar(props: RN.StatusBarProps) {
  return <RN.StatusBar {...props} barStyle={useContext(DarkMode) ? 'light-content' : props.barStyle} />;
}
