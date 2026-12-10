import React, { useContext } from 'react';
import { DarkMode, useIconColor } from './Appearance';
import { View, Text, StyleSheet } from 'react-native';

interface IconProps {
  size?: number;
  color?: string;
  filled?: boolean;
}

export function House({ size = 18, color: baseColor = '#146C43', filled = false }: IconProps) {
  const color = useIconColor(baseColor);
  const dark = useContext(DarkMode);
  const s = size;
  if (filled) {
    return (
      <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
        {/* Solid Filled Roof */}
        <View
          style={{
            width: 0,
            height: 0,
            borderLeftWidth: s * 0.48,
            borderRightWidth: s * 0.48,
            borderBottomWidth: s * 0.38,
            borderLeftColor: 'transparent',
            borderRightColor: 'transparent',
            borderBottomColor: color,
          }}
        />
        {/* Solid Filled House Body with arched doorway cutout */}
        <View
          style={{
            width: s * 0.72,
            height: s * 0.46,
            backgroundColor: color,
            borderBottomLeftRadius: 3,
            borderBottomRightRadius: 3,
            alignItems: 'center',
            justifyContent: 'flex-end',
          }}
        >
          <View
            style={{
              width: s * 0.24,
              height: s * 0.27,
              backgroundColor: dark ? '#141715' : '#FFFFFF',
              borderTopLeftRadius: s * 0.12,
              borderTopRightRadius: s * 0.12,
            }}
          />
        </View>
      </View>
    );
  }
  return (
    <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
      {/* Roof */}
      <View
        style={{
          width: 0,
          height: 0,
          borderLeftWidth: s * 0.45,
          borderRightWidth: s * 0.45,
          borderBottomWidth: s * 0.35,
          borderLeftColor: 'transparent',
          borderRightColor: 'transparent',
          borderBottomColor: color,
        }}
      />
      {/* House Body */}
      <View
        style={{
          width: s * 0.7,
          height: s * 0.45,
          borderWidth: 1.6,
          borderColor: color,
          borderTopWidth: 0,
          alignItems: 'center',
          justifyContent: 'flex-end',
        }}
      >
        <View style={{ width: s * 0.22, height: s * 0.25, backgroundColor: color }} />
      </View>
    </View>
  );
}

export function Storefront({ size = 22, color: baseColor = '#146C43' }: IconProps) {
  const color = useIconColor(baseColor);
  const s = size;
  return (
    <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
      {/* Awning Top */}
      <View
        style={{
          width: s * 0.84,
          height: s * 0.26,
          borderWidth: 1.6,
          borderColor: color,
          borderTopLeftRadius: 3,
          borderTopRightRadius: 3,
          flexDirection: 'row',
          justifyContent: 'space-evenly',
          alignItems: 'center',
        }}
      >
        <View style={{ width: 1.3, height: '100%', backgroundColor: color }} />
        <View style={{ width: 1.3, height: '100%', backgroundColor: color }} />
      </View>
      {/* Shop Body */}
      <View
        style={{
          width: s * 0.74,
          height: s * 0.5,
          borderWidth: 1.6,
          borderTopWidth: 0,
          borderColor: color,
          borderBottomLeftRadius: 2,
          borderBottomRightRadius: 2,
          alignItems: 'center',
          justifyContent: 'flex-end',
        }}
      >
        <View
          style={{
            width: s * 0.34,
            height: s * 0.26,
            borderWidth: 1.4,
            borderBottomWidth: 0,
            borderColor: color,
            borderTopLeftRadius: 2,
            borderTopRightRadius: 2,
          }}
        />
      </View>
    </View>
  );
}

export function CloudRx({ size = 22, color: baseColor = '#146C43' }: IconProps) {
  const color = useIconColor(baseColor);
  const dark = useContext(DarkMode);
  const surfaceBg = dark ? '#141715' : '#FFFFFF';
  const s = size;
  return (
    <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
      {/* Cloud Outline Pill Base */}
      <View
        style={{
          width: s * 0.94,
          height: s * 0.64,
          borderRadius: s * 0.32,
          borderWidth: 1.6,
          borderColor: color,
          alignItems: 'center',
          justifyContent: 'center',
          marginTop: s * 0.1,
        }}
      >
        {/* Top Cloud Bump seamlessly covering base border line */}
        <View
          style={{
            position: 'absolute',
            top: -s * 0.18,
            left: s * 0.18,
            width: s * 0.44,
            height: s * 0.26,
            borderTopLeftRadius: s * 0.22,
            borderTopRightRadius: s * 0.22,
            borderWidth: 1.6,
            borderBottomWidth: 0,
            borderColor: color,
            backgroundColor: surfaceBg,
          }}
        />
        <Text style={{ fontSize: s * 0.35, fontWeight: '900', color, letterSpacing: -0.4, lineHeight: s * 0.4 }}>
          Rx
        </Text>
      </View>
    </View>
  );
}

export function Building2({ size = 18, color: baseColor = '#146C43' }: IconProps) {
  const color = useIconColor(baseColor);
  const s = size;
  return (
    <View style={{ width: s, height: s, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 1 }}>
      {/* Main tower */}
      <View
        style={{
          width: s * 0.5,
          height: s * 0.85,
          borderWidth: 1.6,
          borderColor: color,
          borderRadius: 2,
          padding: 1.5,
          gap: 2,
        }}
      >
        <View style={{ height: 2, backgroundColor: color, borderRadius: 1 }} />
        <View style={{ height: 2, backgroundColor: color, borderRadius: 1 }} />
        <View style={{ height: 2, backgroundColor: color, borderRadius: 1 }} />
      </View>
      {/* Side wing */}
      <View
        style={{
          width: s * 0.35,
          height: s * 0.6,
          borderWidth: 1.6,
          borderColor: color,
          borderLeftWidth: 0,
          borderRadius: 2,
          padding: 1.5,
          gap: 2,
        }}
      >
        <View style={{ height: 2, backgroundColor: color, borderRadius: 1 }} />
        <View style={{ height: 2, backgroundColor: color, borderRadius: 1 }} />
      </View>
    </View>
  );
}

export function Pill({ size = 18, color: baseColor = '#146C43' }: IconProps) {
  const color = useIconColor(baseColor);
  const s = size;
  return (
    <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: s * 0.85,
          height: s * 0.45,
          borderRadius: s * 0.25,
          borderWidth: 1.6,
          borderColor: color,
          flexDirection: 'row',
          overflow: 'hidden',
          transform: [{ rotate: '-45deg' }],
        }}
      >
        <View style={{ flex: 1, backgroundColor: color }} />
        <View style={{ flex: 1 }} />
      </View>
    </View>
  );
}

export function Search({ size = 18, color: baseColor = '#146C43' }: IconProps) {
  const color = useIconColor(baseColor);
  const s = size;
  return (
    <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: s * 0.6,
          height: s * 0.6,
          borderRadius: s * 0.3,
          borderWidth: 1.8,
          borderColor: color,
        }}
      />
      <View
        style={{
          position: 'absolute',
          bottom: 2,
          right: 2,
          width: s * 0.3,
          height: 2,
          backgroundColor: color,
          transform: [{ rotate: '45deg' }],
        }}
      />
    </View>
  );
}

export function FileText({ size = 18, color: baseColor = '#146C43' }: IconProps) {
  const color = useIconColor(baseColor);
  const s = size;
  return (
    <View
      style={{
        width: s * 0.7,
        height: s * 0.85,
        borderWidth: 1.6,
        borderColor: color,
        borderRadius: 2,
        padding: 2,
        gap: 2,
        alignSelf: 'center',
      }}
    >
      <View style={{ height: 1.6, backgroundColor: color, width: '60%' }} />
      <View style={{ height: 1.6, backgroundColor: color, width: '80%' }} />
      <View style={{ height: 1.6, backgroundColor: color, width: '50%' }} />
    </View>
  );
}

export function FileUp({ size = 18, color: baseColor = '#146C43' }: IconProps) {
  const color = useIconColor(baseColor);
  const s = size;
  return (
    <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: s * 0.7,
          height: s * 0.85,
          borderWidth: 1.6,
          borderColor: color,
          borderRadius: 2,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={{ fontSize: s * 0.5, fontWeight: '900', color, lineHeight: s * 0.5 }}>↑</Text>
      </View>
    </View>
  );
}

export function ClipboardList({ size = 18, color: baseColor = '#146C43' }: IconProps) {
  const color = useIconColor(baseColor);
  const s = size;
  return (
    <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: s * 0.4, height: 3, backgroundColor: color, borderTopLeftRadius: 2, borderTopRightRadius: 2 }} />
      <View
        style={{
          width: s * 0.72,
          height: s * 0.75,
          borderWidth: 1.6,
          borderColor: color,
          borderRadius: 2,
          padding: 2,
          gap: 2,
        }}
      >
        <View style={{ height: 1.5, backgroundColor: color, width: '70%' }} />
        <View style={{ height: 1.5, backgroundColor: color, width: '85%' }} />
        <View style={{ height: 1.5, backgroundColor: color, width: '60%' }} />
      </View>
    </View>
  );
}

export function Package({ size = 18, color: baseColor = '#146C43' }: IconProps) {
  const color = useIconColor(baseColor);
  const s = size;
  return (
    <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: s * 0.8,
          height: s * 0.75,
          borderWidth: 1.6,
          borderColor: color,
          borderRadius: 3,
          alignItems: 'center',
        }}
      >
        <View style={{ width: '100%', height: 1.6, backgroundColor: color, marginTop: s * 0.25 }} />
        <View style={{ width: 1.6, height: s * 0.25, backgroundColor: color }} />
      </View>
    </View>
  );
}

export function MapPin({ size = 18, color: baseColor = '#146C43' }: IconProps) {
  const color = useIconColor(baseColor);
  const s = size;
  return (
    <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: s * 0.55,
          height: s * 0.55,
          borderRadius: s * 0.3,
          borderWidth: 1.8,
          borderColor: color,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View style={{ width: 3, height: 3, borderRadius: 1.5, backgroundColor: color }} />
      </View>
      <View
        style={{
          width: 0,
          height: 0,
          borderLeftWidth: 3,
          borderRightWidth: 3,
          borderTopWidth: 4,
          borderLeftColor: 'transparent',
          borderRightColor: 'transparent',
          borderTopColor: color,
          marginTop: -1,
        }}
      />
    </View>
  );
}

export function CreditCard({ size = 18, color: baseColor = '#146C43' }: IconProps) {
  const color = useIconColor(baseColor);
  const s = size;
  return (
    <View
      style={{
        width: s * 0.85,
        height: s * 0.6,
        borderWidth: 1.6,
        borderColor: color,
        borderRadius: 3,
        alignSelf: 'center',
        justifyContent: 'flex-start',
        overflow: 'hidden',
      }}
    >
      <View style={{ width: '100%', height: 3, backgroundColor: color, marginTop: 2 }} />
      <View style={{ width: 4, height: 2, backgroundColor: color, marginTop: 2, marginLeft: 2 }} />
    </View>
  );
}

export function Bell({ size = 18, color: baseColor = '#146C43' }: IconProps) {
  const color = useIconColor(baseColor);
  const s = size;
  return (
    <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: s * 0.55,
          height: s * 0.5,
          borderTopLeftRadius: s * 0.3,
          borderTopRightRadius: s * 0.3,
          borderWidth: 1.8,
          borderColor: color,
          borderBottomWidth: 0,
        }}
      />
      <View style={{ width: s * 0.75, height: 2, backgroundColor: color, borderRadius: 1 }} />
      <View style={{ width: 4, height: 2, backgroundColor: color, borderBottomLeftRadius: 2, borderBottomRightRadius: 2, marginTop: 1 }} />
    </View>
  );
}

export function MessageCircle({ size = 18, color: baseColor = '#146C43' }: IconProps) {
  const color = useIconColor(baseColor);
  const s = size;
  return (
    <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: s * 0.75,
          height: s * 0.65,
          borderRadius: s * 0.3,
          borderWidth: 1.8,
          borderColor: color,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View style={{ width: 3, height: 3, borderRadius: 1.5, backgroundColor: color }} />
      </View>
    </View>
  );
}

export function Settings({ size = 18, color: baseColor = '#146C43' }: IconProps) {
  const color = useIconColor(baseColor);
  const s = size;
  return (
    <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: s * 0.7,
          height: s * 0.7,
          borderRadius: s * 0.35,
          borderWidth: 2,
          borderColor: color,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: color }} />
      </View>
    </View>
  );
}

export function UserRound({ size = 18, color: baseColor = '#146C43' }: IconProps) {
  const color = useIconColor(baseColor);
  const s = size;
  return (
    <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: s * 0.38, height: s * 0.38, borderRadius: s * 0.19, borderWidth: 1.6, borderColor: color }} />
      <View
        style={{
          width: s * 0.7,
          height: s * 0.35,
          borderTopLeftRadius: s * 0.35,
          borderTopRightRadius: s * 0.35,
          borderWidth: 1.6,
          borderColor: color,
          borderBottomWidth: 0,
          marginTop: 1,
        }}
      />
    </View>
  );
}

export function AlertTriangle({ size = 18, color: baseColor = '#B7791F' }: IconProps) {
  const color = useIconColor(baseColor);
  const s = size;
  return (
    <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: 0,
          height: 0,
          borderLeftWidth: s * 0.45,
          borderRightWidth: s * 0.45,
          borderBottomWidth: s * 0.75,
          borderLeftColor: 'transparent',
          borderRightColor: 'transparent',
          borderBottomColor: color,
          alignItems: 'center',
        }}
      />
      <View style={{ position: 'absolute', top: s * 0.35, alignItems: 'center' }}>
        <View style={{ width: 2, height: s * 0.22, backgroundColor: '#FFFFFF', borderRadius: 1 }} />
        <View style={{ width: 2, height: 2, backgroundColor: '#FFFFFF', borderRadius: 1, marginTop: 1.5 }} />
      </View>
    </View>
  );
}

export function CheckCircle2({ size = 18, color: baseColor = '#146C43' }: IconProps) {
  const color = useIconColor(baseColor);
  const s = size;
  return (
    <View
      style={{
        width: s,
        height: s,
        borderRadius: s * 0.5,
        borderWidth: 1.8,
        borderColor: color,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <View style={{ width: s * 0.42, height: s * 0.22, borderLeftWidth: 1.8, borderBottomWidth: 1.8, borderColor: color, transform: [{ rotate: '-45deg' }], marginTop: -s * 0.06 }} />
    </View>
  );
}

export function Check({ size = 18, color: baseColor = '#146C43' }: IconProps) {
  const color = useIconColor(baseColor);
  return <View style={{ width: size * 0.52, height: size * 0.28, borderLeftWidth: 2, borderBottomWidth: 2, borderColor: color, transform: [{ rotate: '-45deg' }], marginTop: -size * 0.08 }} />;
}

export function Truck({ size = 18, color: baseColor = '#146C43' }: IconProps) {
  const color = useIconColor(baseColor);
  const s = size;
  return (
    <View style={{ width: s, height: s, justifyContent: 'center', alignItems: 'center' }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
        {/* Cargo */}
        <View style={{ width: s * 0.55, height: s * 0.45, borderWidth: 1.6, borderColor: color, borderRadius: 2 }} />
        {/* Cabin */}
        <View
          style={{
            width: s * 0.3,
            height: s * 0.35,
            borderWidth: 1.6,
            borderColor: color,
            borderLeftWidth: 0,
            borderTopRightRadius: 4,
          }}
        />
      </View>
      {/* Wheels */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', width: s * 0.7, marginTop: 1 }}>
        <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: color }} />
        <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: color }} />
      </View>
    </View>
  );
}

export function Clock({ size = 18, color: baseColor = '#66716B' }: IconProps) {
  const color = useIconColor(baseColor);
  const s = size;
  return (
    <View
      style={{
        width: s,
        height: s,
        borderRadius: s * 0.5,
        borderWidth: 1.6,
        borderColor: color,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <View style={{ width: 1.5, height: s * 0.3, backgroundColor: color, position: 'absolute', top: s * 0.15 }} />
      <View style={{ width: s * 0.25, height: 1.5, backgroundColor: color, position: 'absolute', right: s * 0.2 }} />
    </View>
  );
}

export function ArrowRight({ size = 16, color: baseColor = '#146C43' }: IconProps) {
  const color = useIconColor(baseColor);
  return <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
    <View style={{ width: size * 0.62, height: 1.8, backgroundColor: color, borderRadius: 1 }} />
    <View style={{ position: 'absolute', right: size * 0.1, width: size * 0.42, height: size * 0.42, borderTopWidth: 1.8, borderRightWidth: 1.8, borderColor: color, transform: [{ rotate: '45deg' }] }} />
  </View>;
}

export function ChevronRight({ size = 16, color: baseColor = '#66716B' }: IconProps) {
  const color = useIconColor(baseColor);
  return <Text style={{ fontSize: size, fontWeight: '700', color, lineHeight: size }}>›</Text>;
}

export function ChevronDown({ size = 14, color: baseColor = '#66716B' }: IconProps) {
  const color = useIconColor(baseColor);
  return <Text style={{ fontSize: size * 0.85, fontWeight: '800', color, lineHeight: size }}>▼</Text>;
}

export function Plus({ size = 16, color: baseColor = '#146C43' }: IconProps) {
  const color = useIconColor(baseColor);
  return <Text style={{ fontSize: size, fontWeight: '800', color, lineHeight: size }}>+</Text>;
}

export function Minus({ size = 16, color: baseColor = '#146C43' }: IconProps) {
  const color = useIconColor(baseColor);
  return <Text style={{ fontSize: size, fontWeight: '800', color, lineHeight: size }}>−</Text>;
}

export function X({ size = 16, color: baseColor = '#66716B' }: IconProps) {
  const color = useIconColor(baseColor);
  return <View style={{ width: size * 0.65, height: size * 0.65, alignItems: 'center', justifyContent: 'center' }}>
    <View style={{ width: size * 0.85, height: 2, backgroundColor: color, transform: [{ rotate: '45deg' }] }} />
    <View style={{ position: 'absolute', width: size * 0.85, height: 2, backgroundColor: color, transform: [{ rotate: '-45deg' }] }} />
  </View>;
}

export function ShieldCheck({ size = 18, color: baseColor = '#146C43' }: IconProps) {
  const color = useIconColor(baseColor);
  const s = size;
  return (
    <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: s * 0.75,
          height: s * 0.85,
          borderWidth: 1.6,
          borderColor: color,
          borderTopLeftRadius: 4,
          borderTopRightRadius: 4,
          borderBottomLeftRadius: s * 0.35,
          borderBottomRightRadius: s * 0.35,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View style={{ width: s * 0.32, height: s * 0.16, borderLeftWidth: 1.5, borderBottomWidth: 1.5, borderColor: color, transform: [{ rotate: '-45deg' }], marginTop: -s * 0.04 }} />
      </View>
    </View>
  );
}

export function Phone({ size = 18, color: baseColor = '#146C43' }: IconProps) {
  const color = useIconColor(baseColor);
  const s = size;
  return <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
    <View style={{ width: s * 0.34, height: s * 0.82, borderWidth: 1.7, borderColor: color, borderRadius: s * 0.08, transform: [{ rotate: '-35deg' }] }} />
    <View style={{ position: 'absolute', width: s * 0.14, height: s * 0.14, borderRadius: s * 0.07, backgroundColor: color, top: s * 0.28, left: s * 0.24 }} />
    <View style={{ position: 'absolute', width: s * 0.14, height: s * 0.14, borderRadius: s * 0.07, backgroundColor: color, bottom: s * 0.27, right: s * 0.24 }} />
  </View>;
}

export function RotateCcw({ size = 16, color: baseColor = '#146C43' }: IconProps) {
  const color = useIconColor(baseColor);
  return <Text style={{ fontSize: size, fontWeight: '700', color, lineHeight: size }}>↻</Text>;
}

export function Receipt({ size = 18, color: baseColor = '#146C43' }: IconProps) {
  const color = useIconColor(baseColor);
  const s = size;
  return (
    <View
      style={{
        width: s * 0.7,
        height: s * 0.85,
        borderWidth: 1.6,
        borderColor: color,
        borderRadius: 2,
        padding: 2,
        gap: 2,
        alignSelf: 'center',
      }}
    >
      <View style={{ height: 1.5, backgroundColor: color }} />
      <View style={{ height: 1.5, backgroundColor: color, width: '70%' }} />
      <View style={{ height: 1.5, backgroundColor: color, width: '50%' }} />
    </View>
  );
}

export function Menu({ size = 18, color: baseColor = '#146C43' }: IconProps) {
  const color = useIconColor(baseColor);
  const s = size;
  return (
    <View style={{ width: s, height: s, justifyContent: 'space-around', paddingVertical: 2 }}>
      <View style={{ height: 2, backgroundColor: color, borderRadius: 1 }} />
      <View style={{ height: 2, backgroundColor: color, borderRadius: 1 }} />
      <View style={{ height: 2, backgroundColor: color, borderRadius: 1 }} />
    </View>
  );
}

export function MedicalCross({ size = 20, color: baseColor = '#146C43' }: IconProps) {
  const color = useIconColor(baseColor);
  const s = size;
  return (
    <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: s * 0.28, height: s * 0.85, backgroundColor: color, borderRadius: 2 }} />
      <View style={{ width: s * 0.85, height: s * 0.28, backgroundColor: color, borderRadius: 2, position: 'absolute' }} />
    </View>
  );
}

export function LogOut({ size = 16, color: baseColor = '#66716B' }: IconProps) {
  const color = useIconColor(baseColor);
  return <Text style={{ fontSize: size, color, lineHeight: size }}>⎋</Text>;
}

export function ShoppingBag({ size = 18, color: baseColor = '#146C43' }: IconProps) {
  const color = useIconColor(baseColor);
  const s = size;
  return (
    <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: s * 0.4, height: s * 0.3, borderTopLeftRadius: s * 0.2, borderTopRightRadius: s * 0.2, borderWidth: 1.6, borderColor: color, borderBottomWidth: 0 }} />
      <View style={{ width: s * 0.75, height: s * 0.55, borderWidth: 1.6, borderColor: color, borderRadius: 2 }} />
    </View>
  );
}

export function Thermometer({ size = 18, color: baseColor = '#146C43' }: IconProps) {
  const color = useIconColor(baseColor);
  const s = size;
  return (
    <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: 4, height: s * 0.5, backgroundColor: color, borderTopLeftRadius: 2, borderTopRightRadius: 2 }} />
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color, marginTop: -2 }} />
    </View>
  );
}

export function Wind({ size = 18, color: baseColor = '#146C43' }: IconProps) {
  const color = useIconColor(baseColor);
  const s = size;
  return (
    <View style={{ width: s, height: s, justifyContent: 'center', gap: 3 }}>
      <View style={{ height: 1.8, backgroundColor: color, width: '90%', borderRadius: 1 }} />
      <View style={{ height: 1.8, backgroundColor: color, width: '100%', borderRadius: 1 }} />
      <View style={{ height: 1.8, backgroundColor: color, width: '70%', borderRadius: 1 }} />
    </View>
  );
}

export function Activity({ size = 18, color: baseColor = '#146C43' }: IconProps) {
  const color = useIconColor(baseColor);
  const s = size;
  return (
    <View style={{ width: s, height: s, flexDirection: 'row', alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: s * 0.25, height: 1.8, backgroundColor: color }} />
      <View style={{ width: 1.8, height: s * 0.6, backgroundColor: color }} />
      <View style={{ width: s * 0.2, height: 1.8, backgroundColor: color }} />
      <View style={{ width: 1.8, height: s * 0.35, backgroundColor: color }} />
      <View style={{ width: s * 0.25, height: 1.8, backgroundColor: color }} />
    </View>
  );
}

export function Heart({ size = 18, color: baseColor = '#146C43' }: IconProps) {
  const color = useIconColor(baseColor);
  const s = size;
  return <View style={{ width: s * 0.8, height: s * 0.8, transform: [{ rotate: '45deg' }] }}>
    <View style={{ position: 'absolute', width: s * 0.5, height: s * 0.5, backgroundColor: color, borderTopLeftRadius: s * 0.3, top: s * 0.3, left: 0 }} />
    <View style={{ position: 'absolute', width: s * 0.5, height: s * 0.5, backgroundColor: color, borderTopLeftRadius: s * 0.3, top: 0, left: s * 0.3 }} />
  </View>;
}

export function Bandage({ size = 18, color: baseColor = '#146C43' }: IconProps) {
  const color = useIconColor(baseColor);
  const s = size;
  return (
    <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: s * 0.85,
          height: s * 0.45,
          borderRadius: 4,
          borderWidth: 1.6,
          borderColor: color,
          alignItems: 'center',
          justifyContent: 'center',
          transform: [{ rotate: '-35deg' }],
        }}
      >
        <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: color }} />
      </View>
    </View>
  );
}

export function Sparkles({ size = 18, color: baseColor = '#146C43' }: IconProps) {
  const color = useIconColor(baseColor);
  const s = size;
  return <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
    <View style={{ width: 2, height: s * 0.85, backgroundColor: color, borderRadius: 1 }} />
    <View style={{ position: 'absolute', width: s * 0.85, height: 2, backgroundColor: color, borderRadius: 1 }} />
    <View style={{ position: 'absolute', width: s * 0.28, height: s * 0.28, borderWidth: 1.4, borderColor: color, transform: [{ rotate: '45deg' }], top: 0, right: 0 }} />
  </View>;
}

export function Eye({ size = 18, color: baseColor = '#66716B' }: IconProps) {
  const color = useIconColor(baseColor);
  const s = size;
  return (
    <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: s * 0.85,
          height: s * 0.52,
          borderRadius: s * 0.26,
          borderWidth: 1.6,
          borderColor: color,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View style={{ width: s * 0.22, height: s * 0.22, borderRadius: s * 0.11, backgroundColor: color }} />
      </View>
    </View>
  );
}

export function EyeOff({ size = 18, color: baseColor = '#66716B' }: IconProps) {
  const color = useIconColor(baseColor);
  const s = size;
  return (
    <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
      <View
        style={{
          width: s * 0.85,
          height: s * 0.52,
          borderRadius: s * 0.26,
          borderWidth: 1.6,
          borderColor: color,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <View style={{ width: s * 0.22, height: s * 0.22, borderRadius: s * 0.11, backgroundColor: color }} />
      </View>
      <View
        style={{
          position: 'absolute',
          width: s * 0.9,
          height: 1.6,
          backgroundColor: color,
          transform: [{ rotate: '-45deg' }],
        }}
      />
    </View>
  );
}

export function Navigation({ size = 18, color: baseColor = '#146C43' }: IconProps) {
  const color = useIconColor(baseColor);
  const s = size;
  return (
    <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: s * 0.68, height: s * 0.68, backgroundColor: color, transform: [{ rotate: '45deg' }], alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: s * 0.25, height: s * 0.25, backgroundColor: '#FFFFFF', transform: [{ rotate: '0deg' }] }} />
      </View>
    </View>
  );
}

export function PawPrint({ size = 18, color: baseColor = '#146C43' }: IconProps) {
  const color = useIconColor(baseColor);
  const s = size;
  return <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
    <View style={{ position: 'absolute', width: s * 0.55, height: s * 0.38, borderRadius: s * 0.3, backgroundColor: color, bottom: s * 0.08 }} />
    <View style={{ position: 'absolute', width: s * 0.2, height: s * 0.26, borderRadius: s * 0.1, backgroundColor: color, top: s * 0.08, left: s * 0.08, transform: [{ rotate: '-25deg' }] }} />
    <View style={{ position: 'absolute', width: s * 0.2, height: s * 0.26, borderRadius: s * 0.1, backgroundColor: color, top: 0 }} />
    <View style={{ position: 'absolute', width: s * 0.2, height: s * 0.26, borderRadius: s * 0.1, backgroundColor: color, top: 0, right: s * 0.04 }} />
    <View style={{ position: 'absolute', width: s * 0.2, height: s * 0.26, borderRadius: s * 0.1, backgroundColor: color, top: s * 0.08, right: 0, transform: [{ rotate: '25deg' }] }} />
  </View>;
}

export function Star({ size = 18, color: baseColor = '#146C43' }: IconProps) {
  const color = useIconColor(baseColor);
  const s = size;
  return <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
    <View style={{ width: s * 0.62, height: s * 0.62, backgroundColor: color, transform: [{ rotate: '45deg' }] }} />
    <View style={{ position: 'absolute', width: s * 0.18, height: s * 0.9, backgroundColor: color, borderRadius: s * 0.1 }} />
    <View style={{ position: 'absolute', width: s * 0.9, height: s * 0.18, backgroundColor: color, borderRadius: s * 0.1 }} />
  </View>;
}

export function BellOff({ size = 18, color: baseColor = '#146C43' }: IconProps) {
  const color = useIconColor(baseColor);
  const s = size;
  return <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
    <View style={{ width: s * 0.62, height: s * 0.58, borderWidth: 1.6, borderColor: color, borderTopLeftRadius: s * 0.3, borderTopRightRadius: s * 0.3, borderBottomLeftRadius: 2, borderBottomRightRadius: 2 }} />
    <View style={{ position: 'absolute', width: s * 0.9, height: 1.7, backgroundColor: color, transform: [{ rotate: '-45deg' }] }} />
    <View style={{ position: 'absolute', bottom: s * 0.1, width: s * 0.18, height: s * 0.18, borderRadius: s * 0.1, backgroundColor: color }} />
  </View>;
}

export function Trash2({ size = 18, color: baseColor = '#DC2626' }: IconProps) {
  const color = useIconColor(baseColor);
  const s = size;
  return (
    <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: s * 0.75, height: 1.6, backgroundColor: color, borderRadius: 1 }} />
      <View style={{ width: s * 0.35, height: 2.2, borderWidth: 1.2, borderColor: color, borderTopLeftRadius: 2, borderTopRightRadius: 2, borderBottomWidth: 0, position: 'absolute', top: 0 }} />
      <View style={{ width: s * 0.58, height: s * 0.62, borderWidth: 1.4, borderColor: color, borderTopWidth: 0, borderBottomLeftRadius: 3, borderBottomRightRadius: 3, marginTop: 1, flexDirection: 'row', justifyContent: 'space-evenly', alignItems: 'center', paddingVertical: 2 }}>
        <View style={{ width: 1.2, height: s * 0.35, backgroundColor: color }} />
        <View style={{ width: 1.2, height: s * 0.35, backgroundColor: color }} />
      </View>
    </View>
  );
}

export function Camera({ size = 18, color: baseColor = '#FFFFFF' }: IconProps) {
  const color = useIconColor(baseColor);
  const s = size;
  return (
    <View style={{ width: s, height: s, alignItems: 'center', justifyContent: 'center' }}>
      <View style={{ width: s * 0.3, height: 2, backgroundColor: color, borderTopLeftRadius: 1, borderTopRightRadius: 1 }} />
      <View style={{ width: s * 0.85, height: s * 0.6, borderWidth: 1.5, borderColor: color, borderRadius: 3, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: s * 0.3, height: s * 0.3, borderRadius: s * 0.15, borderWidth: 1.4, borderColor: color }} />
      </View>
    </View>
  );
}

export function Mail({ size = 18, color: baseColor = '#146C43' }: IconProps) {
  const color = useIconColor(baseColor);
  const s = size;
  return (
    <View style={{ width: s, height: s * 0.75, borderWidth: 1.5, borderColor: color, borderRadius: 2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
      <View
        style={{
          width: s * 0.65,
          height: s * 0.65,
          borderWidth: 1.4,
          borderColor: color,
          borderTopWidth: 0,
          borderLeftWidth: 0,
          transform: [{ rotate: '45deg' }, { translateY: -s * 0.28 }],
        }}
      />
    </View>
  );
}
