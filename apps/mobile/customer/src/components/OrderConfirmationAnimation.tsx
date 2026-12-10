import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Easing,
  Dimensions,
  Platform,
  StatusBar,
} from 'react-native';

interface OrderConfirmationAnimationProps {
  orderId?: string;
  publicId?: string;
  onComplete: () => void;
}

const { width: SCREEN_WIDTH, height: SCREEN_HEIGHT } = Dimensions.get('window');

// 12 subtle celebration particles bursting outwards
const PARTICLES = Array.from({ length: 12 }, (_, i) => {
  const angle = (i * 360) / 12;
  const rad = (angle * Math.PI) / 180;
  // Outward travel distance: 75 to 95px
  const distance = 80 + (i % 3) * 8;
  const tx = Math.cos(rad) * distance;
  const ty = Math.sin(rad) * distance;
  const size = (i % 2 === 0) ? 7 : 5;
  const color = i % 3 === 0 ? '#FFFFFF' : i % 3 === 1 ? '#A7F3D0' : '#FEF08A';
  return { id: i, tx, ty, size, color };
});

export function OrderConfirmationAnimation({
  orderId,
  publicId,
  onComplete,
}: OrderConfirmationAnimationProps) {
  // Animation values
  const bgFade = useRef(new Animated.Value(0)).current;
  const circleScale = useRef(new Animated.Value(0)).current;
  const ripple1Scale = useRef(new Animated.Value(1)).current;
  const ripple1Opacity = useRef(new Animated.Value(0.5)).current;
  const ripple2Scale = useRef(new Animated.Value(1)).current;
  const ripple2Opacity = useRef(new Animated.Value(0.4)).current;

  // Tick drawing: segment 1 and segment 2
  const tickStem1 = useRef(new Animated.Value(0)).current;
  const tickStem2 = useRef(new Animated.Value(0)).current;

  // Celebration particles
  const particlesProgress = useRef(new Animated.Value(0)).current;

  // Text fade-in & slide-up
  const textFade = useRef(new Animated.Value(0)).current;
  const textTranslateY = useRef(new Animated.Value(18)).current;

  // Guard against multiple callbacks
  const completedRef = useRef(false);

  useEffect(() => {
    // Master Animation Sequence
    Animated.parallel([
      // 1. Background fade-in
      Animated.timing(bgFade, {
        toValue: 1,
        duration: 300,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),

      // 2. White central circle bounce & scale-up
      Animated.spring(circleScale, {
        toValue: 1,
        friction: 5.5,
        tension: 80,
        useNativeDriver: true,
      }),

      // 3. Ripples expanding outwards
      Animated.sequence([
        Animated.delay(180),
        Animated.parallel([
          Animated.timing(ripple1Scale, {
            toValue: 1.85,
            duration: 900,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(ripple1Opacity, {
            toValue: 0,
            duration: 900,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(ripple2Scale, {
            toValue: 1.5,
            duration: 750,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
          Animated.timing(ripple2Opacity, {
            toValue: 0,
            duration: 750,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
      ]),

      // 4. Smooth continuous checkmark stroke drawing
      Animated.sequence([
        Animated.delay(260),
        // Stem 1: short downward stroke (left to vertex)
        Animated.timing(tickStem1, {
          toValue: 1,
          duration: 170,
          easing: Easing.bezier(0.25, 0.1, 0.25, 1),
          useNativeDriver: true,
        }),
        // Stem 2: long upward stroke (vertex to right)
        Animated.timing(tickStem2, {
          toValue: 1,
          duration: 250,
          easing: Easing.bezier(0.25, 0.1, 0.25, 1),
          useNativeDriver: true,
        }),
      ]),

      // 5. Minimal celebration particles burst
      Animated.sequence([
        Animated.delay(420),
        Animated.timing(particlesProgress, {
          toValue: 1,
          duration: 700,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]),

      // 6. "Order Confirmed!" & Order ID fade-in
      Animated.sequence([
        Animated.delay(520),
        Animated.parallel([
          Animated.timing(textFade, {
            toValue: 1,
            duration: 400,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
          Animated.timing(textTranslateY, {
            toValue: 0,
            duration: 400,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          }),
        ]),
      ]),
    ]).start();

    // 3. Exactly 3 seconds (3000ms) total animation before auto-navigating to Order Tracking
    const timer = setTimeout(() => {
      if (!completedRef.current) {
        completedRef.current = true;
        onComplete();
      }
    }, 3000);

    return () => {
      clearTimeout(timer);
    };
  }, [onComplete]);

  const displayId = publicId
    ? `Order #${publicId}`
    : orderId
    ? `Order #${orderId.slice(0, 10).toUpperCase()}`
    : 'Order Confirmed';

  return (
    <Animated.View
      style={[
        styles.fullScreenOverlay,
        { opacity: bgFade },
      ]}
      pointerEvents="auto"
      accessibilityRole="alert"
      accessibilityLabel="Order Confirmed. Your payment was verified and order placed successfully."
    >
      <StatusBar barStyle="light-content" />

      {/* Center Animated Icon Container */}
      <View style={styles.centerStage}>
        {/* Expanding Ripple 1 */}
        <Animated.View
          style={[
            styles.ripple,
            {
              transform: [{ scale: ripple1Scale }],
              opacity: ripple1Opacity,
            },
          ]}
        />

        {/* Expanding Ripple 2 */}
        <Animated.View
          style={[
            styles.ripple,
            styles.rippleInner,
            {
              transform: [{ scale: ripple2Scale }],
              opacity: ripple2Opacity,
            },
          ]}
        />

        {/* Minimal Celebration Particles */}
        {PARTICLES.map((p) => {
          const translateX = particlesProgress.interpolate({
            inputRange: [0, 1],
            outputRange: [0, p.tx],
          });
          const translateY = particlesProgress.interpolate({
            inputRange: [0, 1],
            outputRange: [0, p.ty],
          });
          const scale = particlesProgress.interpolate({
            inputRange: [0, 0.3, 1],
            outputRange: [0.6, 1.2, 0],
          });
          const opacity = particlesProgress.interpolate({
            inputRange: [0, 0.7, 1],
            outputRange: [0.95, 0.75, 0],
          });

          return (
            <Animated.View
              key={p.id}
              style={[
                styles.particle,
                {
                  width: p.size,
                  height: p.size,
                  borderRadius: p.size / 2,
                  backgroundColor: p.color,
                  transform: [{ translateX }, { translateY }, { scale }],
                  opacity,
                },
              ]}
            />
          );
        })}

        {/* Central White Circle */}
        <Animated.View
          style={[
            styles.whiteCircle,
            { transform: [{ scale: circleScale }] },
          ]}
        >
          {/* Continuous Green Checkmark Drawing (L rotated -45deg = exact crisp ✓) */}
          <View style={styles.tickBox}>
            <View style={styles.tickLFrame}>
              <Animated.View
                style={[
                  styles.tickStartCap,
                  {
                    opacity: tickStem1.interpolate({
                      inputRange: [0, 0.08, 1],
                      outputRange: [0, 1, 1],
                    }),
                  },
                ]}
              />
              <View style={styles.tickStem1Mask}>
                <Animated.View
                  style={[
                    styles.tickStem1,
                    {
                      transform: [
                        {
                          translateY: tickStem1.interpolate({
                            inputRange: [0, 1],
                            outputRange: [-16, 0],
                          }),
                        },
                      ],
                    },
                  ]}
                />
              </View>
              <View style={styles.tickStem2Mask}>
                <Animated.View
                  style={[
                    styles.tickStem2,
                    {
                      transform: [
                        {
                          translateX: tickStem2.interpolate({
                            inputRange: [0, 1],
                            outputRange: [-29, 0],
                          }),
                        },
                      ],
                    },
                  ]}
                />
              </View>
            </View>
          </View>
        </Animated.View>
      </View>

      {/* Clean, Premium Typography */}
      <Animated.View
        style={[
          styles.textContainer,
          {
            opacity: textFade,
            transform: [{ translateY: textTranslateY }],
          },
        ]}
      >
        <Text style={styles.titleText}>Order Confirmed!</Text>

        {/* Order Reference Pill Badge */}
        <View style={styles.orderIdBadge}>
          <Text style={styles.orderIdText}>{displayId}</Text>
        </View>

        <Text style={styles.subtitleText}>
          Your order has been verified and sent to the pharmacy for packaging.
        </Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  fullScreenOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: SCREEN_WIDTH,
    height: SCREEN_HEIGHT,
    backgroundColor: '#059669',
    zIndex: 999999,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 28,
  },
  centerStage: {
    width: 130,
    height: 130,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 24,
  },
  ripple: {
    position: 'absolute',
    width: 104,
    height: 104,
    borderRadius: 52,
    borderWidth: 2.5,
    borderColor: '#FFFFFF',
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
  },
  rippleInner: {
    width: 96,
    height: 96,
    borderRadius: 48,
    borderWidth: 1.5,
    borderColor: '#D1FAE5',
  },
  particle: {
    position: 'absolute',
  },
  whiteCircle: {
    width: 92,
    height: 92,
    borderRadius: 46,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.18,
        shadowRadius: 16,
      },
      android: {
        elevation: 10,
      },
    }),
  },
  tickBox: {
    width: 56,
    height: 56,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tickLFrame: {
    width: 29,
    height: 16,
    position: 'relative',
    transform: [{ translateY: -4 }, { rotate: '-45deg' }],
  },
  tickStartCap: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: 5,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#059669',
  },
  tickStem1Mask: {
    position: 'absolute',
    left: 0,
    top: 0,
    width: 5,
    height: 16,
    overflow: 'hidden',
  },
  tickStem1: {
    width: 5,
    height: 16,
    borderRadius: 2.5,
    backgroundColor: '#059669',
  },
  tickStem2Mask: {
    position: 'absolute',
    left: 0,
    bottom: 0,
    width: 29,
    height: 5,
    overflow: 'hidden',
  },
  tickStem2: {
    width: 29,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: '#059669',
  },
  textContainer: {
    alignItems: 'center',
    gap: 10,
    maxWidth: 320,
  },
  titleText: {
    fontSize: 27,
    fontWeight: '900',
    color: '#FFFFFF',
    letterSpacing: -0.4,
    textAlign: 'center',
  },
  orderIdBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.35)',
  },
  orderIdText: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  subtitleText: {
    fontSize: 13.5,
    lineHeight: 20,
    color: '#D1FAE5',
    textAlign: 'center',
    fontWeight: '500',
    marginTop: 2,
  },
});
