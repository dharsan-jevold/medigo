import React, { useEffect, useRef } from 'react';
import {
  Dimensions,
  Image,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, {
  Circle,
  Defs,
  G,
  LinearGradient,
  Path,
  Polygon,
  Rect,
  Stop,
} from 'react-native-svg';

const scooterBodyImg = require('../../assets/splash/scooter-body.png');
const mascotTorsoImg = require('../../assets/splash/mascot-torso.png');
const mascotLeftEyeImg = require('../../assets/splash/mascot-left-eye.png');
const mascotRightEyeImg = require('../../assets/splash/mascot-right-eye.png');
const mascotMouthImg = require('../../assets/splash/mascot-mouth.png');

export function preloadSplashAssets() {
  try {
    Image.resolveAssetSource(scooterBodyImg);
    Image.resolveAssetSource(mascotTorsoImg);
    Image.resolveAssetSource(mascotLeftEyeImg);
    Image.resolveAssetSource(mascotRightEyeImg);
    Image.resolveAssetSource(mascotMouthImg);
  } catch {
    // Local require assets already bundled inline in release mode.
  }
}

export interface SplashScreenProps {
  onFinish: () => void;
}

// Coordinate space derived from Customer Web's viewBox="95 205 875 705" over 1021x1024 layered assets
const VB_X = 95;
const VB_Y = 205;
const VB_W = 875;
const VB_H = 705;
const BRAND_DARK_GREEN = '#1A5D3A';

// Tight-cropped layer boxes inside the 1021x1024 asset space (all within positive view bounds)
const SCOOTER_BODY_BOX = { x: 150, y: 468, w: 810, h: 378 };
const MASCOT_TORSO_BOX = { x: 468, y: 214, w: 302, h: 414 };
const LEFT_EYE_BOX = { x: 616, y: 328, w: 39, h: 31 };
const RIGHT_EYE_BOX = { x: 678, y: 348, w: 39, h: 33 };
const MOUTH_BOX = { x: 618, y: 376, w: 71, h: 47 };
// Rider hip pivot inside 1021x1024 space for independent forward lean
const HIP_PIVOT = { x: 572, y: 608 };
// Scooter frame pivot for braking nose-dive and suspension settle
const FRAME_PIVOT = { x: 635, y: 805 };

const TAGLINE_TEXT = 'Your Health, Delivered with Care.';
const TOTAL_SPLASH_DURATION_MS = 3500;

interface SpeedLineSpec {
  id: string;
  x1: number;
  w: number;
  y: number;
  h: number;
  travel: number;
  phaseOffset: number;
}

const SPEED_LINES: SpeedLineSpec[] = [
  { id: 'sp-1', x1: 315, w: 185, y: 322, h: 7, travel: 54, phaseOffset: 0.0 },
  { id: 'sp-2', x1: 245, w: 225, y: 382, h: 7, travel: 68, phaseOffset: 0.28 },
  { id: 'sp-3', x1: 310, w: 138, y: 448, h: 6, travel: 48, phaseOffset: 0.56 },
  { id: 'sp-4', x1: 122, w: 138, y: 690, h: 6, travel: 44, phaseOffset: 0.14 },
  { id: 'sp-5', x1: 162, w: 98, y: 745, h: 6, travel: 40, phaseOffset: 0.72 },
];

interface SmokePuffSpec {
  id: string;
  size: number;
  dx: number;
  dy: number;
  phaseOffset: number;
  tint: string;
}

const SMOKE_PUFFS: SmokePuffSpec[] = [
  { id: 'sm-1', size: 22, dx: -38, dy: -8, phaseOffset: 0.0, tint: '#B3BAC3' },
  { id: 'sm-2', size: 17, dx: -52, dy: -18, phaseOffset: 0.32, tint: '#C2C8D0' },
  { id: 'sm-3', size: 25, dx: -64, dy: -5, phaseOffset: 0.64, tint: '#A6AEB8' },
  { id: 'sm-4', size: 14, dx: -28, dy: -22, phaseOffset: 0.84, tint: '#CDD3DA' },
];

interface SparkleSpec {
  id: string;
  xRatio: number;
  yRatio: number;
  size: number;
  phaseOffset: number;
  color: string;
}

const SPARKLES: SparkleSpec[] = [
  { id: 'sk-1', xRatio: 0.50, yRatio: -0.02, size: 14, phaseOffset: 0.0, color: '#F59E0B' },
  { id: 'sk-2', xRatio: 0.81, yRatio: 0.05, size: 18, phaseOffset: 0.22, color: '#FBBF24' },
  { id: 'sk-3', xRatio: 0.15, yRatio: 0.18, size: 16, phaseOffset: 0.48, color: '#F59E0B' },
  { id: 'sk-4', xRatio: 0.94, yRatio: 0.34, size: 17, phaseOffset: 0.65, color: '#FBBF24' },
  { id: 'sk-5', xRatio: 1.07, yRatio: 0.48, size: 12, phaseOffset: 0.12, color: '#F59E0B' },
  { id: 'sk-6', xRatio: 0.01, yRatio: 0.88, size: 13, phaseOffset: 0.38, color: '#FBBF24' },
  { id: 'sk-7', xRatio: 0.84, yRatio: 1.15, size: 15, phaseOffset: 0.78, color: '#F59E0B' },
  { id: 'sk-8', xRatio: 0.16, yRatio: 1.24, size: 12, phaseOffset: 0.54, color: '#FBBF24' },
];

const SKYLINE_BUILDINGS: ReadonlyArray<{ x: number; w: number; h: number; spire?: boolean }> = [
  { x: 0.0, w: 0.055, h: 48 },
  { x: 0.055, w: 0.06, h: 72 },
  { x: 0.115, w: 0.045, h: 52 },
  { x: 0.16, w: 0.075, h: 92, spire: true },
  { x: 0.235, w: 0.05, h: 64 },
  { x: 0.285, w: 0.065, h: 78 },
  { x: 0.35, w: 0.045, h: 56 },
  { x: 0.395, w: 0.055, h: 46 },
  { x: 0.45, w: 0.06, h: 62 },
  { x: 0.51, w: 0.05, h: 48 },
  { x: 0.56, w: 0.07, h: 86 },
  { x: 0.63, w: 0.045, h: 58 },
  { x: 0.675, w: 0.06, h: 102, spire: true },
  { x: 0.735, w: 0.055, h: 70 },
  { x: 0.79, w: 0.05, h: 54 },
  { x: 0.84, w: 0.065, h: 80 },
  { x: 0.905, w: 0.05, h: 60 },
  { x: 0.955, w: 0.045, h: 48 },
];

function cubicOut(u: number): number {
  'worklet';
  const clamped = Math.max(0, Math.min(1, u));
  const inv = 1 - clamped;
  return 1 - inv * inv * inv;
}

function easeInOutQuad(u: number): number {
  'worklet';
  const c = Math.max(0, Math.min(1, u));
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

function WheelLayer({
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
  timelineMs,
}: {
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
  timelineMs: SharedValue<number>;
}) {
  const outerD = rOuter * 2 * scale;
  const rOut = rOuter * scale;
  const rIn = rInner * scale;
  const rHb = rHub * scale;
  const sLen = spokeLen * scale;
  const sThk = spokeThick * scale;
  const bOff = boltOffset * scale;
  const bRad = boltRadius * scale;

  const spinStyle = useAnimatedStyle(() => {
    const t = timelineMs.value;
    // Rotate continuously during 0..1240ms entry, stopping cleanly as braking finishes
    const u = Math.max(0, Math.min(1, t / 1240));
    const eased = cubicOut(u);
    const deg = eased * 1080;
    return {
      transform: [{ rotate: `${deg}deg` }],
    };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          left: (cx - rOuter - VB_X) * scale,
          top: (cy - rOuter - VB_Y) * scale,
          width: outerD,
          height: outerD,
        },
        spinStyle,
      ]}
    >
      <Svg width={outerD} height={outerD} viewBox={`0 0 ${outerD} ${outerD}`}>
        <Circle cx={rOut} cy={rOut} r={rOut} fill={BRAND_DARK_GREEN} />
        <Circle cx={rOut} cy={rOut} r={rIn} fill="#FFFFFF" />
        <Rect
          x={rOut - sThk / 2}
          y={rOut - sLen / 2}
          width={sThk}
          height={sLen}
          rx={sThk / 3}
          fill={BRAND_DARK_GREEN}
        />
        <Rect
          x={rOut - sLen / 2}
          y={rOut - sThk / 2}
          width={sLen}
          height={sThk}
          rx={sThk / 3}
          fill={BRAND_DARK_GREEN}
        />
        <Circle cx={rOut} cy={rOut - bOff} r={bRad} fill="#FFFFFF" />
        <Circle cx={rOut} cy={rOut + bOff} r={bRad} fill="#FFFFFF" />
        <Circle cx={rOut - bOff} cy={rOut} r={bRad} fill="#FFFFFF" />
        <Circle cx={rOut + bOff} cy={rOut} r={bRad} fill="#FFFFFF" />
        <Circle cx={rOut} cy={rOut} r={rHb} fill={BRAND_DARK_GREEN} />
      </Svg>
    </Animated.View>
  );
}

function AnimatedSpeedStreak({
  spec,
  scale,
  timelineMs,
  loopPhase,
}: {
  spec: SpeedLineSpec;
  scale: number;
  timelineMs: SharedValue<number>;
  loopPhase: SharedValue<number>;
}) {
  const lineW = spec.w * scale;
  const lineH = Math.max(2, spec.h * scale);

  const lineStyle = useAnimatedStyle(() => {
    const t = timelineMs.value;
    // Active during fast entry 0..1200ms, smoothly dissolving over 1100..1500ms
    const fadeEnv = interpolate(t, [0, 120, 1080, 1500], [0, 1, 1, 0], Extrapolation.CLAMP);
    const phase = (loopPhase.value + spec.phaseOffset) % 1;
    const localOp = interpolate(phase, [0, 0.35, 1], [0.85, 0.55, 0]);
    return {
      opacity: fadeEnv * localOp,
      transform: [{ translateX: -phase * spec.travel * scale }],
    };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          left: (spec.x1 - VB_X) * scale,
          top: (spec.y - VB_Y) * scale,
          width: lineW,
          height: lineH,
        },
        lineStyle,
      ]}
    >
      <Svg width={lineW} height={lineH} viewBox={`0 0 ${lineW} ${lineH}`}>
        <Rect x={0} y={0} width={lineW} height={lineH} rx={lineH / 2} fill="#3E915F" />
      </Svg>
    </Animated.View>
  );
}

function AnimatedSmokeParticle({
  spec,
  scale,
  timelineMs,
  loopPhase,
}: {
  spec: SmokePuffSpec;
  scale: number;
  timelineMs: SharedValue<number>;
  loopPhase: SharedValue<number>;
}) {
  const puffSize = spec.size;

  const puffStyle = useAnimatedStyle(() => {
    const t = timelineMs.value;
    const envelope = interpolate(t, [0, 120, 1080, 1520], [0, 1, 1, 0], Extrapolation.CLAMP);
    const p = (loopPhase.value + spec.phaseOffset) % 1;
    const tx = p * spec.dx;
    const ty = p * spec.dy;
    const puffScale = 0.45 + p * 0.85;
    const localOp = interpolate(p, [0, 0.25, 1], [0, 0.8, 0]);
    return {
      opacity: envelope * localOp,
      transform: [{ translateX: tx }, { translateY: ty }, { scale: puffScale }],
    };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          left: (335 - VB_X) * scale - puffSize / 2,
          top: (838 - VB_Y) * scale - puffSize / 2,
          width: puffSize,
          height: puffSize,
        },
        puffStyle,
      ]}
    >
      <Svg width={puffSize} height={puffSize} viewBox="0 0 24 24">
        <Circle cx="10" cy="14" r="7" fill={spec.tint} />
        <Circle cx="15" cy="11" r="6" fill={spec.tint} />
        <Circle cx="12" cy="9" r="5" fill="#D5DBE1" />
      </Svg>
    </Animated.View>
  );
}

function AnimatedSparkle({
  spec,
  mascotW,
  mascotH,
  timelineMs,
  twinklePhase,
}: {
  spec: SparkleSpec;
  mascotW: number;
  mascotH: number;
  timelineMs: SharedValue<number>;
  twinklePhase: SharedValue<number>;
}) {
  const s = spec.size;

  const sparkleStyle = useAnimatedStyle(() => {
    const t = timelineMs.value;
    // Active during 2200..3000ms and softly fading in transition 3000..3450ms
    const env = interpolate(t, [2180, 2380, 3000, 3420], [0, 1, 1, 0], Extrapolation.CLAMP);
    const p = (twinklePhase.value + spec.phaseOffset) % 1;
    const wave = 0.5 + 0.5 * Math.sin(p * Math.PI * 2);
    const sc = 0.45 + wave * 0.72;
    const op = env * (0.25 + wave * 0.75);
    const rot = (wave - 0.5) * 14;
    return {
      opacity: op,
      transform: [{ scale: sc }, { rotate: `${rot}deg` }],
    };
  });

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        {
          position: 'absolute',
          left: spec.xRatio * mascotW - s / 2,
          top: spec.yRatio * mascotH - s / 2,
          width: s,
          height: s,
        },
        sparkleStyle,
      ]}
    >
      <Svg width={s} height={s} viewBox="0 0 24 24">
        <Path
          d="M12 1 L14.4 9.6 L23 12 L14.4 14.4 L12 23 L9.6 14.4 L1 12 L9.6 9.6 Z"
          fill={spec.color}
        />
        <Circle cx="12" cy="12" r="2.2" fill="#FEF9C3" />
      </Svg>
    </Animated.View>
  );
}

export const SplashScreen = React.memo(function SplashScreen({ onFinish }: SplashScreenProps) {
  const { width: windowWidth, height: windowHeight } = Dimensions.get('window');
  const mascotW = Math.min(198, Math.max(168, Math.round(windowWidth * 0.47)));
  const mascotH = Math.round((mascotW * VB_H) / VB_W);
  const scale = mascotW / VB_W;
  const taglineClipWidth = Math.min(290, windowWidth - 32);

  const offscreenStartX = -(windowWidth * 0.54 + mascotW * 0.58);
  const frameOx = (FRAME_PIVOT.x - VB_X) * scale - mascotW / 2;
  const frameOy = (FRAME_PIVOT.y - VB_Y) * scale - mascotH / 2;
  const hipOx = (HIP_PIVOT.x - VB_X) * scale - mascotW / 2;
  const hipOy = (HIP_PIVOT.y - VB_Y) * scale - mascotH / 2;

  const onFinishRef = useRef(onFinish);
  onFinishRef.current = onFinish;

  const timelineMs = useSharedValue(0);
  const motionLoop = useSharedValue(0);
  const twinkleLoop = useSharedValue(0);

  useEffect(() => {
    StatusBar.setBarStyle('dark-content');

    let done = false;
    const triggerDone = () => {
      if (done) return;
      done = true;
      onFinishRef.current();
    };

    const safetyTimer = setTimeout(triggerDone, TOTAL_SPLASH_DURATION_MS + 250);

    // Wheel & smoke loops active across 0..1600ms entry+braking
    motionLoop.value = withRepeat(withTiming(1, { duration: 400, easing: Easing.linear }), 4, false);
    // Twinkle loop active across 2150..3500ms
    twinkleLoop.value = withDelay(
      2150,
      withRepeat(withTiming(1, { duration: 750, easing: Easing.linear }), 2, false),
    );

    timelineMs.value = withTiming(
      TOTAL_SPLASH_DURATION_MS,
      { duration: TOTAL_SPLASH_DURATION_MS, easing: Easing.linear },
      (finished) => {
        if (finished) {
          runOnJS(triggerDone)();
        }
      },
    );

    return () => {
      clearTimeout(safetyTimer);
      cancelAnimation(timelineMs);
      cancelAnimation(motionLoop);
      cancelAnimation(twinkleLoop);
    };
  }, [motionLoop, timelineMs, twinkleLoop]);

  // Smooth transition to Home or Login across 3000..3500ms
  const rootFadeStyle = useAnimatedStyle(() => {
    const op = interpolate(timelineMs.value, [3050, 3500], [1, 0], Extrapolation.CLAMP);
    return { opacity: op };
  });

  // Gentle cloud drift immediately from frame 0 across 0..3500ms
  const cloudDriftStyle = useAnimatedStyle(() => {
    const x = interpolate(timelineMs.value, [0, 3500], [-8, 12], Extrapolation.CLAMP);
    return { transform: [{ translateX: x }] };
  });

  // Gentle breeze sway on bottom-right corner decorative leaves
  const leafSwayStyle = useAnimatedStyle(() => {
    const angle = Math.sin((timelineMs.value / 3500) * Math.PI * 2.5) * 2.0;
    return {
      transform: [{ translateY: 20 }, { rotate: `${angle}deg` }, { translateY: -20 }],
    };
  });

  // 0..1200ms scooter entry from outside left edge to exact horizontal center (0)
  const scooterDriveStyle = useAnimatedStyle(() => {
    const t = timelineMs.value;
    const u = Math.max(0, Math.min(1, t / 1200));
    const decel = cubicOut(u);
    return {
      transform: [{ translateX: offscreenStartX * (1 - decel) }],
    };
  });

  // 1200..1600ms scooter braking nose-dive & suspension settling (stationary afterwards)
  const chassisPitchStyle = useAnimatedStyle(() => {
    const t = timelineMs.value;
    const dropY = interpolate(
      t,
      [0, 1080, 1260, 1440, 1600],
      [0, 0, 2.8 * scale * 4.5, -0.9 * scale * 4.5, 0],
      Extrapolation.CLAMP,
    );
    const pitchDeg = interpolate(
      t,
      [0, 1080, 1260, 1440, 1600],
      [0, 0, 2.5, -0.7, 0],
      Extrapolation.CLAMP,
    );
    return {
      transform: [
        { translateY: dropY },
        { translateX: frameOx },
        { translateY: frameOy },
        { rotate: `${pitchDeg}deg` },
        { translateX: -frameOx },
        { translateY: -frameOy },
      ],
    };
  });

  // Independent mascot rider forward lean during 0..1200ms drive and inertia settle 1200..1600ms
  const mascotLeanStyle = useAnimatedStyle(() => {
    const t = timelineMs.value;
    const leanDeg = interpolate(
      t,
      [0, 220, 1080, 1260, 1450, 1600],
      [2.5, 4.4, 4.4, 6.2, -1.2, 0],
      Extrapolation.CLAMP,
    );
    return {
      transform: [
        { translateX: hipOx },
        { translateY: hipOy },
        { rotate: `${leanDeg}deg` },
        { translateX: -hipOx },
        { translateY: -hipOy },
      ],
    };
  });

  // Natural blinking in 2200..3000ms final showcase
  const eyesBlinkStyle = useAnimatedStyle(() => {
    const t = timelineMs.value;
    const blink = interpolate(t, [2380, 2450, 2530, 2610], [1, 0.14, 0.14, 1], Extrapolation.CLAMP);
    return {
      transform: [{ scaleY: blink }],
    };
  });

  // Subtle cheerful smiling swell during 2200..3000ms
  const mouthSmileStyle = useAnimatedStyle(() => {
    const t = timelineMs.value;
    const pulse = interpolate(t, [2220, 2520, 2850, 3000], [1, 1.09, 1.04, 1], Extrapolation.CLAMP);
    return {
      transform: [
        { scaleX: pulse },
        { scaleY: 1 + (pulse - 1) * 0.85 },
        { translateY: -(pulse - 1) * 4 },
      ],
    };
  });

  // 1600..1980ms MEDIGO brand wordmark reveal with upward settle
  const brandRevealStyle = useAnimatedStyle(() => {
    const u = cubicOut((timelineMs.value - 1600) / 380);
    return {
      opacity: u,
      transform: [
        { translateY: (1 - u) * 14 },
        { scale: 0.95 + u * 0.05 },
      ],
    };
  });

  // 1780..2200ms left-to-right wipe reveal of tagline directly under MEDIGO
  const taglineWipeStyle = useAnimatedStyle(() => {
    const u = easeInOutQuad((timelineMs.value - 1780) / 420);
    return {
      width: u * taglineClipWidth,
      opacity: u > 0.01 ? 1 : 0,
    };
  });

  // 2200..3000ms soft golden conical headlight beam extending rightward
  const beamW = Math.round(windowWidth * 0.38);
  const beamH = Math.round(mascotH * 0.42);
  const beamLeft = (824 - VB_X) * scale - 4;
  const beamTop = (540 - VB_Y) * scale - beamH / 2;

  const headlightBeamStyle = useAnimatedStyle(() => {
    const t = timelineMs.value;
    const extend = easeInOutQuad((t - 2200) / 360);
    const fadeOut = interpolate(t, [3000, 3420], [1, 0], Extrapolation.CLAMP);
    const pulse = t >= 2560 ? 0.92 + 0.08 * Math.sin(((t - 2560) / 420) * Math.PI * 2) : 1;
    const sx = 0.15 + 0.85 * extend;
    return {
      opacity: extend * fadeOut * pulse,
      transform: [
        { translateX: -beamW / 2 },
        { scaleX: sx },
        { translateX: beamW / 2 },
      ],
    };
  });

  // Center entire group vertically and align city skyline + hillside beneath tires
  const skylineHeight = Math.round(windowHeight * 0.19);
  const valleyHeight = Math.round(windowHeight * 0.34);
  const landscapeTop = Math.round(windowHeight * 0.5) - skylineHeight + Math.round(28 * scale);

  return (
    <Animated.View style={[styles.container, rootFadeStyle]}>
      <StatusBar barStyle="dark-content" />

      {/* Full-screen pale mint-white vertical wash backdrop */}
      <View pointerEvents="none" style={StyleSheet.absoluteFill}>
        <Svg width={windowWidth} height={windowHeight}>
          <Defs>
            <LinearGradient id="skyWash" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#F4FBF6" stopOpacity="1" />
              <Stop offset="0.52" stopColor="#ECF7EE" stopOpacity="1" />
              <Stop offset="1" stopColor="#F5FBF6" stopOpacity="1" />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={0} width={windowWidth} height={windowHeight} fill="url(#skyWash)" />
        </Svg>
      </View>

      {/* Light-green upper sky clouds */}
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: 'absolute',
            top: Math.round(windowHeight * 0.14),
            left: -20,
            right: -20,
            height: 110,
          },
          cloudDriftStyle,
        ]}
      >
        <Svg width={windowWidth + 40} height={110}>
          <G transform={`translate(${Math.round(windowWidth * 0.08)}, 26)`}>
            <Path
              d="M12 30 H88 C95 30 98 20 89 17 C87 7 75 2 65 8 C58 -3 40 -2 34 10 C22 8 11 16 14 25 C8 26 8 30 12 30 Z"
              fill="#DFEFE4"
              opacity={0.92}
            />
          </G>
          <G transform={`translate(${Math.round(windowWidth * 0.68)}, 6)`}>
            <Path
              d="M10 26 H82 C88 26 91 18 83 15 C81 6 69 2 60 8 C53 -1 38 0 33 10 C23 9 14 16 16 22 C10 23 7 26 10 26 Z"
              fill="#E2F1E6"
              opacity={0.85}
            />
          </G>
        </Svg>
      </Animated.View>

      {/* Faded full-width city skyline & curved green landscape */}
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: landscapeTop,
          height: skylineHeight + valleyHeight,
        }}
      >
        <Svg width={windowWidth} height={skylineHeight}>
          {SKYLINE_BUILDINGS.map((b, idx) => {
            const bx = b.x * windowWidth;
            const bw = b.w * windowWidth + 1;
            const by = skylineHeight - b.h;
            return (
              <G key={`bld-${idx}`}>
                <Rect x={bx} y={by} width={bw} height={b.h} fill="#DCEEE1" opacity={0.78} />
                {b.spire ? (
                  <Rect
                    x={bx + bw * 0.47}
                    y={Math.max(4, by - 18)}
                    width={2}
                    height={18}
                    fill="#DCEEE1"
                    opacity={0.78}
                  />
                ) : null}
              </G>
            );
          })}
        </Svg>

        <View style={{ marginTop: -24 }}>
          <Svg width={windowWidth} height={valleyHeight}>
            <Defs>
              <LinearGradient id="curvedHill" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#CCE6D4" stopOpacity="0.9" />
                <Stop offset="0.52" stopColor="#E1F2E6" stopOpacity="0.65" />
                <Stop offset="1" stopColor="#F5FBF6" stopOpacity="0" />
              </LinearGradient>
            </Defs>
            <Path
              d={`M0 16 Q${windowWidth * 0.34} 58 ${windowWidth * 0.72} 22 Q${windowWidth * 0.88} 8 ${windowWidth} 24 L${windowWidth} ${valleyHeight} L0 ${valleyHeight} Z`}
              fill="url(#curvedHill)"
            />
          </Svg>
        </View>
      </View>

      {/* Bottom-right decorative hillock & botanical leaf sprig */}
      <Animated.View
        pointerEvents="none"
        style={[
          {
            position: 'absolute',
            right: -6,
            bottom: -6,
            width: 140,
            height: 150,
          },
          leafSwayStyle,
        ]}
      >
        <Svg width={140} height={150} viewBox="0 0 140 150">
          <Path d="M18 150 Q55 96 140 112 L140 150 Z" fill="#A9D6B6" opacity={0.75} />
          <Path d="M64 150 Q98 112 140 124 L140 150 Z" fill="#68B07B" opacity={0.85} />
          <Path
            d="M124 148 Q112 102 96 58"
            stroke="#1A5D3A"
            strokeWidth="3.2"
            strokeLinecap="round"
            fill="none"
          />
          <Path d="M100 66 Q88 46 95 36 Q107 47 100 66 Z" fill="#1F6D45" />
          <Path d="M105 84 Q80 76 74 62 Q94 60 105 84 Z" fill="#2A7C52" />
          <Path d="M108 82 Q126 68 134 55 Q116 58 108 82 Z" fill="#1A5D3A" />
          <Path d="M113 105 Q84 102 74 88 Q96 84 113 105 Z" fill="#1A5D3A" />
          <Path d="M116 104 Q134 90 138 78 Q122 82 116 104 Z" fill="#2E8558" />
          <Path d="M119 125 Q92 126 84 114 Q104 108 119 125 Z" fill="#2A7C52" />
        </Svg>
      </Animated.View>

      {/* Vertically and horizontally centered single group: Scooter + MEDIGO + Tagline */}
      <View style={styles.centerStage}>
        <Animated.View
          style={[
            {
              width: mascotW,
              height: mascotH,
              position: 'relative',
            },
            scooterDriveStyle,
          ]}
        >
          {SMOKE_PUFFS.map((puff) => (
            <AnimatedSmokeParticle
              key={puff.id}
              spec={puff}
              scale={scale}
              timelineMs={timelineMs}
              loopPhase={motionLoop}
            />
          ))}

          {SPEED_LINES.map((line) => (
            <AnimatedSpeedStreak
              key={line.id}
              spec={line}
              scale={scale}
              timelineMs={timelineMs}
              loopPhase={motionLoop}
            />
          ))}

          <Animated.View
            pointerEvents="none"
            style={[
              {
                position: 'absolute',
                left: beamLeft,
                top: beamTop,
                width: beamW,
                height: beamH,
              },
              headlightBeamStyle,
            ]}
          >
            <Svg width={beamW} height={beamH} viewBox={`0 0 ${beamW} ${beamH}`}>
              <Defs>
                <LinearGradient id="headlightCone" x1="0" y1="0.5" x2="1" y2="0.5">
                  <Stop offset="0" stopColor="#FFE169" stopOpacity="0.65" />
                  <Stop offset="0.45" stopColor="#FDE68A" stopOpacity="0.34" />
                  <Stop offset="1" stopColor="#FEF3C7" stopOpacity="0" />
                </LinearGradient>
              </Defs>
              <Polygon
                points={`4,${beamH * 0.42} ${beamW},0 ${beamW},${beamH} 4,${beamH * 0.58}`}
                fill="url(#headlightCone)"
              />
              <Circle cx={8} cy={beamH * 0.5} r={8} fill="#FEF08A" opacity={0.85} />
            </Svg>
          </Animated.View>

          <Animated.View style={[{ width: mascotW, height: mascotH }, chassisPitchStyle]}>
            <WheelLayer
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
              timelineMs={timelineMs}
            />

            <WheelLayer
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
              timelineMs={timelineMs}
            />

            <Image
              source={scooterBodyImg}
              fadeDuration={0}
              style={{
                position: 'absolute',
                left: (SCOOTER_BODY_BOX.x - VB_X) * scale,
                top: (SCOOTER_BODY_BOX.y - VB_Y) * scale,
                width: SCOOTER_BODY_BOX.w * scale,
                height: SCOOTER_BODY_BOX.h * scale,
              }}
              resizeMode="contain"
            />

            <Animated.View style={[{ width: mascotW, height: mascotH }, mascotLeanStyle]}>
              <Image
                source={mascotTorsoImg}
                fadeDuration={0}
                style={{
                  position: 'absolute',
                  left: (MASCOT_TORSO_BOX.x - VB_X) * scale,
                  top: (MASCOT_TORSO_BOX.y - VB_Y) * scale,
                  width: MASCOT_TORSO_BOX.w * scale,
                  height: MASCOT_TORSO_BOX.h * scale,
                }}
                resizeMode="contain"
              />

              <Animated.View
                style={[
                  {
                    position: 'absolute',
                    left: (LEFT_EYE_BOX.x - VB_X) * scale,
                    top: (LEFT_EYE_BOX.y - VB_Y) * scale,
                    width: LEFT_EYE_BOX.w * scale,
                    height: LEFT_EYE_BOX.h * scale,
                  },
                  eyesBlinkStyle,
                ]}
              >
                <Image
                  source={mascotLeftEyeImg}
                  fadeDuration={0}
                  style={{ width: '100%', height: '100%' }}
                  resizeMode="contain"
                />
              </Animated.View>

              <Animated.View
                style={[
                  {
                    position: 'absolute',
                    left: (RIGHT_EYE_BOX.x - VB_X) * scale,
                    top: (RIGHT_EYE_BOX.y - VB_Y) * scale,
                    width: RIGHT_EYE_BOX.w * scale,
                    height: RIGHT_EYE_BOX.h * scale,
                  },
                  eyesBlinkStyle,
                ]}
              >
                <Image
                  source={mascotRightEyeImg}
                  fadeDuration={0}
                  style={{ width: '100%', height: '100%' }}
                  resizeMode="contain"
                />
              </Animated.View>

              <Animated.View
                style={[
                  {
                    position: 'absolute',
                    left: (MOUTH_BOX.x - VB_X) * scale,
                    top: (MOUTH_BOX.y - VB_Y) * scale,
                    width: MOUTH_BOX.w * scale,
                    height: MOUTH_BOX.h * scale,
                  },
                  mouthSmileStyle,
                ]}
              >
                <Image
                  source={mascotMouthImg}
                  fadeDuration={0}
                  style={{ width: '100%', height: '100%' }}
                  resizeMode="contain"
                />
              </Animated.View>
            </Animated.View>
          </Animated.View>

          {SPARKLES.map((sp) => (
            <AnimatedSparkle
              key={sp.id}
              spec={sp}
              mascotW={mascotW}
              mascotH={mascotH}
              timelineMs={timelineMs}
              twinklePhase={twinkleLoop}
            />
          ))}
        </Animated.View>

        <Animated.View style={[styles.brandWrap, brandRevealStyle]}>
          <Text style={styles.brandWordmark}>ZIVIPLUS</Text>
        </Animated.View>

        <View style={[styles.taglineTrack, { width: taglineClipWidth }]}>
          <Animated.View style={[styles.taglineClip, taglineWipeStyle]}>
            <Text numberOfLines={1} style={[styles.splashTagline, { width: taglineClipWidth }]}>
              {TAGLINE_TEXT}
            </Text>
          </Animated.View>
        </View>
      </View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 99999,
    elevation: 999,
    backgroundColor: '#F4FBF6',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  centerStage: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  brandWordmark: {
    fontSize: 34,
    fontWeight: '900',
    color: '#000000',
    letterSpacing: 1.0,
    textAlign: 'center',
  },
  taglineTrack: {
    alignItems: 'center',
    marginTop: 4,
    minHeight: 20,
  },
  taglineClip: {
    alignSelf: 'flex-start',
    overflow: 'hidden',
  },
  splashTagline: {
    textAlign: 'center',
    fontSize: 13.5,
    fontWeight: '500',
    color: '#4B5E53',
    letterSpacing: 0.15,
  },
});
