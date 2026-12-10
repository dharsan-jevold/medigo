import React, { useEffect, useRef } from 'react';
import { Animated, Easing, Image, StyleSheet, View } from 'react-native';

const chassisCleanImg = require('../../assets/medigo-chassis-clean.png');

export interface MedigoAnimatedMascotProps {
  width?: number;
  height?: number;
  speedLineColor?: string;
}

// Customer Web SVG viewBox="95 205 875 705" over 1021x1024 chassis artwork
const VB_X = 95;
const VB_Y = 205;
const VB_W = 875;
const VB_H = 705;
const CHASSIS_W = 1021;
const CHASSIS_H = 1024;
const BRAND_DARK_GREEN = '#1a603e';

interface SpeedStreakSpec {
  id: string;
  x1: number;
  x2: number;
  y: number;
  h: number;
  travelX: number;
  duration: number;
  delay: number;
  midOpacity: number;
  startOpacity: number;
  linear?: boolean;
}

const SPEED_STREAKS: SpeedStreakSpec[] = [
  // Top aerodynamic lines behind capsule helmet & back
  { id: 'line-1', x1: 335, x2: 520, y: 320, h: 8, travelX: -52, duration: 500, delay: 0, startOpacity: 0.9, midOpacity: 0.4 },
  { id: 'line-2', x1: 260, x2: 485, y: 382, h: 8, travelX: -64, duration: 450, delay: 100, startOpacity: 0.85, midOpacity: 0.35 },
  { id: 'line-3', x1: 328, x2: 455, y: 448, h: 7, travelX: -52, duration: 480, delay: 220, startOpacity: 0.9, midOpacity: 0.4 },
  // Mid/lower aerodynamic lines behind delivery box
  { id: 'line-4', x1: 138, x2: 272, y: 693, h: 7, travelX: -44, duration: 520, delay: 50, startOpacity: 0.95, midOpacity: 0.45 },
  { id: 'line-5', x1: 180, x2: 270, y: 748, h: 7, travelX: -44, duration: 460, delay: 180, startOpacity: 0.95, midOpacity: 0.45 },
  // Ground dashes under rear & front wheels
  { id: 'ground-r1', x1: 305, x2: 360, y: 863, h: 5, travelX: -64, duration: 350, delay: 0, startOpacity: 0.85, midOpacity: 0.35, linear: true },
  { id: 'ground-r2', x1: 280, x2: 395, y: 892, h: 6, travelX: -64, duration: 380, delay: 150, startOpacity: 0.85, midOpacity: 0.35, linear: true },
  { id: 'ground-f1', x1: 705, x2: 755, y: 863, h: 5, travelX: -64, duration: 350, delay: 0, startOpacity: 0.85, midOpacity: 0.35, linear: true },
  { id: 'ground-f2', x1: 680, x2: 785, y: 892, h: 6, travelX: -64, duration: 380, delay: 150, startOpacity: 0.85, midOpacity: 0.35, linear: true },
];

interface WheelProps {
  cx: number;
  cy: number;
  rOuter: number;
  rInner: number;
  rHub: number;
  spokeLen: number;
  spokeThick: number;
  boltOffset: number;
  boltRadius: number;
  scale: number;
  spin: Animated.AnimatedInterpolation<string>;
}

function ScooterWheel({
  cx,
  cy,
  rOuter,
  rInner,
  rHub,
  spokeLen,
  spokeThick,
  boltOffset,
  boltRadius,
  scale,
  spin,
}: WheelProps) {
  const outerD = rOuter * 2 * scale;
  const innerD = rInner * 2 * scale;
  const hubD = rHub * 2 * scale;
  const sLen = spokeLen * scale;
  const sThick = Math.max(1.5, spokeThick * scale);
  const boltD = Math.max(2, boltRadius * 2 * scale);
  const bOff = boltOffset * scale;

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: (cx - rOuter - VB_X) * scale,
        top: (cy - rOuter - VB_Y) * scale,
        width: outerD,
        height: outerD,
        borderRadius: outerD / 2,
        backgroundColor: BRAND_DARK_GREEN,
        alignItems: 'center',
        justifyContent: 'center',
        transform: [{ rotate: spin }],
      }}
    >
      {/* Inner Rim Cutout */}
      <View
        style={{
          width: innerD,
          height: innerD,
          borderRadius: innerD / 2,
          backgroundColor: '#FFFFFF',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {/* Cross Spokes */}
        <View
          style={{
            position: 'absolute',
            width: sThick,
            height: sLen,
            borderRadius: sThick / 2,
            backgroundColor: BRAND_DARK_GREEN,
          }}
        />
        <View
          style={{
            position: 'absolute',
            width: sLen,
            height: sThick,
            borderRadius: sThick / 2,
            backgroundColor: BRAND_DARK_GREEN,
          }}
        />
        {/* 4 White Bolt Dots matching SVG */}
        <View
          style={{
            position: 'absolute',
            width: boltD,
            height: boltD,
            borderRadius: boltD / 2,
            backgroundColor: '#FFFFFF',
            transform: [{ translateY: -bOff }],
          }}
        />
        <View
          style={{
            position: 'absolute',
            width: boltD,
            height: boltD,
            borderRadius: boltD / 2,
            backgroundColor: '#FFFFFF',
            transform: [{ translateY: bOff }],
          }}
        />
        <View
          style={{
            position: 'absolute',
            width: boltD,
            height: boltD,
            borderRadius: boltD / 2,
            backgroundColor: '#FFFFFF',
            transform: [{ translateX: -bOff }],
          }}
        />
        <View
          style={{
            position: 'absolute',
            width: boltD,
            height: boltD,
            borderRadius: boltD / 2,
            backgroundColor: '#FFFFFF',
            transform: [{ translateX: bOff }],
          }}
        />
        {/* Center Hub */}
        <View
          style={{
            width: hubD,
            height: hubD,
            borderRadius: hubD / 2,
            backgroundColor: BRAND_DARK_GREEN,
          }}
        />
      </View>
    </Animated.View>
  );
}

/**
 * React Native conversion of Customer Web's MedigoAnimatedMascot.
 * Keeps chassis horizontally stationary with natural vertical suspension bounce,
 * continuously rotating front/rear wheels, and right-to-left horizontal speed streaks
 * over a completely transparent background.
 */
export function MedigoAnimatedMascot({ width = 140, height, speedLineColor = BRAND_DARK_GREEN }: MedigoAnimatedMascotProps) {
  const resolvedHeight = height ?? Math.round((width * VB_H) / VB_W);
  const scale = width / VB_W;

  const wheelProgress = useRef(new Animated.Value(0)).current;
  const chassisProgress = useRef(new Animated.Value(0)).current;
  const streakValues = useRef(SPEED_STREAKS.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    const wheelLoop = Animated.loop(
      Animated.timing(wheelProgress, {
        toValue: 1,
        duration: 420,
        easing: Easing.linear,
        useNativeDriver: true,
      }),
    );

    // Keyframes matching Customer Web: 0% -> 30% (-3.5px) -> 60% (+1px) -> 80% (-1.5px) -> 100% (0px)
    const chassisLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(chassisProgress, {
          toValue: 0.3,
          duration: 165,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(chassisProgress, {
          toValue: 0.6,
          duration: 165,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(chassisProgress, {
          toValue: 0.8,
          duration: 110,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(chassisProgress, {
          toValue: 1,
          duration: 110,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );

    const streakTimers: ReturnType<typeof setTimeout>[] = [];
    const streakLoops: Animated.CompositeAnimation[] = [];

    SPEED_STREAKS.forEach((spec, idx) => {
      const val = streakValues[idx];
      const anim = Animated.loop(
        Animated.timing(val, {
          toValue: 1,
          duration: spec.duration,
          easing: spec.linear ? Easing.linear : Easing.out(Easing.ease),
          useNativeDriver: true,
        }),
      );
      streakLoops.push(anim);
      if (spec.delay > 0) {
        streakTimers.push(setTimeout(() => anim.start(), spec.delay));
      } else {
        anim.start();
      }
    });

    wheelLoop.start();
    chassisLoop.start();

    return () => {
      wheelLoop.stop();
      chassisLoop.stop();
      streakTimers.forEach(clearTimeout);
      streakLoops.forEach((loop) => loop.stop());
    };
  }, [chassisProgress, streakValues, wheelProgress]);

  const wheelSpin = wheelProgress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const chassisTranslateY = chassisProgress.interpolate({
    inputRange: [0, 0.3, 0.6, 0.8, 1],
    outputRange: [0, -3.5 * scale, 1 * scale, -1.5 * scale, 0],
  });

  const chassisRotate = chassisProgress.interpolate({
    inputRange: [0, 0.3, 0.6, 0.8, 1],
    outputRange: ['0deg', '0.4deg', '-0.2deg', '0.2deg', '0deg'],
  });

  return (
    <View
      style={[styles.container, { width, height: resolvedHeight }]}
      pointerEvents="none"
      accessibilityLabel="ZIVIPLUS Express delivery scooter riding forward"
    >
      {/* 1. Animated Aerodynamic Speed Lines trailing behind */}
      {SPEED_STREAKS.map((spec, idx) => {
        const val = streakValues[idx];
        const translateX = val.interpolate({
          inputRange: [0, 0.5, 1],
          outputRange: [0, (spec.travelX / 2) * scale, spec.travelX * scale],
        });
        const opacity = val.interpolate({
          inputRange: [0, 0.5, 1],
          outputRange: [spec.startOpacity, spec.midOpacity, 0],
        });

        const w = (spec.x2 - spec.x1) * scale;
        const h = Math.max(1.5, spec.h * scale);

        return (
          <Animated.View
            key={spec.id}
            style={{
              position: 'absolute',
              left: (spec.x1 - VB_X) * scale,
              top: (spec.y - VB_Y) * scale,
              width: w,
              height: h,
              borderRadius: h / 2,
              backgroundColor: speedLineColor,
              opacity,
              transform: [{ translateX }],
            }}
          />
        );
      })}

      {/* 2. Rotating Rear Wheel */}
      <ScooterWheel
        cx={464}
        cy={818}
        rOuter={82}
        rInner={54}
        rHub={28}
        spokeLen={152}
        spokeThick={12}
        boltOffset={38}
        boltRadius={7}
        scale={scale}
        spin={wheelSpin}
      />

      {/* 3. Rotating Front Wheel */}
      <ScooterWheel
        cx={839}
        cy={808}
        rOuter={86}
        rInner={56}
        rHub={30}
        spokeLen={160}
        spokeThick={12}
        boltOffset={40}
        boltRadius={7.5}
        scale={scale}
        spin={wheelSpin}
      />

      {/* 4. Scooter Chassis & Capsule Rider with natural vertical bounce */}
      <Animated.View
        style={{
          position: 'absolute',
          left: -VB_X * scale,
          top: -VB_Y * scale,
          width: CHASSIS_W * scale,
          height: CHASSIS_H * scale,
          transform: [{ translateY: chassisTranslateY }, { rotate: chassisRotate }],
        }}
      >
        <Image
          source={chassisCleanImg}
          style={{ width: '100%', height: '100%' }}
          resizeMode="contain"
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
    backgroundColor: 'transparent',
    overflow: 'visible',
  },
});

