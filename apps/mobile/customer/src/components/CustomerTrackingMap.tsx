import React, { useContext, useEffect, useRef, useState } from 'react';
import { Linking, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import Svg, { Path } from 'react-native-svg';
import type { Order, TrackingRoute } from '../App';
import { DarkMode } from './Appearance';
import { CustomerText as Text, customerColors, useCustomerColors } from './CustomerHome';
import { green, icons, mapStyle, useMotion, useTracking, type Point } from '../../../../tracking/useTracking';

type Props = {
  order: Order;
  mapsConfigured: boolean;
  onRequestRoute: (id: string) => Promise<TrackingRoute>;
};
function Pin({
  position,
  kind,
  title,
  angle = 0,
}: {
  position: Point;
  kind: 'scooter' | 'home' | 'pharmacy';
  title: string;
  angle?: number;
}) {
  return (
    <Marker
      coordinate={position}
      title={title}
      rotation={angle}
      anchor={{ x: 0.5, y: 0.5 }}
      zIndex={kind === 'scooter' ? 3 : 1}
    >
      <View collapsable={false} style={[s.pin, kind === 'home' && { backgroundColor: '#101411' }]}>
        <Svg width={34} height={34} viewBox="0 0 40 40">
          <Path fill="white" d={icons[kind]} />
        </Svg>
      </View>
    </Marker>
  );
}
function Rider({ target }: { target: Point }) {
  const pose = useMotion(target);
  return <Pin position={pose} angle={pose.angle} title="Delivery partner" kind="scooter" />;
}

export function CustomerTrackingMap({ order, mapsConfigured, onRequestRoute }: Props) {
  const colors = useCustomerColors();
  const dark = useContext(DarkMode);
  const t = useTracking(order, onRequestRoute);
  const partner = order.deliveryAssignments?.[0]?.partner;
  const phone = partner?.phone;
  const map = useRef<MapView>(null);
  const [ready, setReady] = useState(false);
  const exploring = useRef(false);
  const { height, width } = useWindowDimensions();
  const origin = t.home || t.rider || t.pharmacy;
  function fit() {
    exploring.current = false;
    if (!ready || !origin) return;
    const points = [...t.path, t.rider, t.home, t.pharmacy].filter((p): p is Point => !!p);
    if (
      points.some(
        (p) => Math.abs(p.latitude - origin.latitude) + Math.abs(p.longitude - origin.longitude) > 0.001,
      )
    ) {
      map.current?.fitToCoordinates(points, {
        edgePadding: { top: 78, right: 46, bottom: 78, left: 46 },
        animated: true,
      });
    } else map.current?.animateToRegion({ ...origin, latitudeDelta: 0.004, longitudeDelta: 0.004 }, 350);
  }
  useEffect(() => {
    if (!exploring.current) fit();
  }, [ready, width, height, t.path, t.home?.latitude, t.home?.longitude, !!t.rider]);
  const showMap = !t.ended && mapsConfigured && !order.isSample && Boolean(origin);
  return (
    <View style={{ gap: 14 }}>
      {showMap && origin ? (
        <View
          style={[
            s.map,
            { height: Math.min(540, Math.max(280, height * 0.43)) },
          ]}
        >
          <MapView
            ref={map}
            provider={PROVIDER_GOOGLE}
            style={StyleSheet.absoluteFill}
            customMapStyle={mapStyle}
            userInterfaceStyle="light"
            rotateEnabled={false}
            pitchEnabled={false}
            initialRegion={{ ...origin, latitudeDelta: 0.02, longitudeDelta: 0.02 }}
            toolbarEnabled={false}
            loadingEnabled
            moveOnMarkerPress={false}
            onMapReady={() => setReady(true)}
            onPanDrag={() => {
              exploring.current = true;
            }}
            onRegionChangeComplete={(_, details) => {
              if (details?.isGesture) exploring.current = true;
            }}
          >
            {t.path.length > 1 && <Polyline coordinates={t.path} strokeColor={green} strokeWidth={6} />}
            {t.home && <Pin position={t.home} title="Delivery address" kind="home" />}
            {t.pharmacy && <Pin position={t.pharmacy} title="Pharmacy" kind="pharmacy" />}
            {t.rider && <Rider target={t.rider} />}
          </MapView>
          <View style={s.badge}>
            <View style={[s.dot, t.live && { backgroundColor: green }]} />
            <Text style={s.caption}>{t.badge}</Text>
          </View>
          {ready && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Recenter route"
              style={s.center}
              onPress={fit}
            >
              <Svg width={26} height={26} viewBox="0 0 40 40">
                <Path d={icons.center} fillRule="evenodd" fill="#101411" />
              </Svg>
            </Pressable>
          )}
        </View>
      ) : null}
      <View style={[s.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <View style={s.row}>
          <Text style={[s.muted, { color: colors.muted }]}>{t.eta ? t.label : 'Order status'}</Text>
          <Text style={[s.muted, { color: colors.muted }]}>#{order.publicId}</Text>
        </View>
        <View accessibilityLiveRegion="polite">
          <Text style={[s.headline, { color: colors.ink }]}>{t.headline}</Text>
          <Text style={[s.detail, { color: dark ? colors.darkGreen : customerColors.green }]}>{t.detail}</Text>
        </View>
        {partner?.name || phone || !t.ended ? (
          <View style={[s.row, s.partner, { borderTopColor: colors.border }]}>
            <View style={{ flex: 1 }}>
              <Text style={[s.muted, { color: colors.muted }]}>Delivery partner{partner?.vehicle ? ' · ' + partner.vehicle : ''}</Text>
              <Text style={[s.name, { color: colors.ink }]}>{partner?.name || 'Awaiting assignment'}</Text>
            </View>
            {phone ? (
              <Pressable
                style={s.call}
                accessibilityRole="button"
                accessibilityLabel={'Call ' + partner.name}
                onPress={() => Linking.openURL('tel:' + phone)}
              >
                <Svg width={17} height={17} viewBox="0 0 24 24">
                  <Path fill="#FFFFFF" d="M6 3H3a18 18 0 0 0 18 18v-5l-5-2-2 2a15 15 0 0 1-6-6l2-2-2-5Z" />
                </Svg>
                <Text style={s.callLabel}>Call</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </View>
    </View>
  );
}
const s = StyleSheet.create({
  map: {
    overflow: 'hidden',
    borderRadius: 20,
    backgroundColor: '#edf1ee',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pin: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#087442',
    borderColor: 'white',
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    position: 'absolute',
    top: 16,
    left: 16,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    backgroundColor: 'white',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 24,
    elevation: 3,
  },
  dot: { height: 8, width: 8, borderRadius: 4, backgroundColor: '#85928b' },
  caption: { color: '#101411', fontSize: 13, fontWeight: '700' },
  center: {
    position: 'absolute',
    right: 16,
    bottom: 24,
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'white',
    borderRadius: 22,
    elevation: 4,
  },
  card: { padding: 20, gap: 14, borderRadius: 24, borderWidth: 1, boxShadow: '0px 8px 22px rgba(25, 91, 43, 0.045)' },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  muted: { fontSize: 13, fontWeight: '500' },
  headline: { fontSize: 28, fontWeight: '700', letterSpacing: -0.6 },
  detail: { fontSize: 14, fontWeight: '600', marginTop: 4 },
  partner: { paddingTop: 14, borderTopWidth: 1 },
  name: { fontSize: 17, fontWeight: '700', marginTop: 3 },
  call: {
    backgroundColor: customerColors.green,
    paddingHorizontal: 16,
    minHeight: 42,
    borderRadius: 999,
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
  },
  callLabel: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
});
