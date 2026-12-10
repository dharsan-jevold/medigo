import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DarkMode, Text, View } from './Appearance';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import type { Order, TrackingRoute } from '../App';

type Props = {
  order: Order;
  mapsConfigured: boolean;
  onRequestRoute: (orderId: string) => Promise<TrackingRoute>;
};

type Coordinate = { latitude: number; longitude: number };

function coordinate(latitude?: string | number | null, longitude?: string | number | null): Coordinate | null {
  const lat = Number(latitude);
  const lng = Number(longitude);
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180
    ? { latitude: lat, longitude: lng }
    : null;
}

function formatDistance(meters: number): string {
  return meters >= 1000 ? `${(meters / 1000).toFixed(1)} km` : `${Math.round(meters)} m`;
}

function formatDuration(seconds: number): string {
  const minutes = Math.max(1, Math.round(seconds / 60));
  return `${minutes} min${minutes === 1 ? '' : 's'}`;
}

export function CustomerTrackingMap({ order, mapsConfigured, onRequestRoute }: Props) {
  const dark = React.useContext(DarkMode);
  const map = useRef<MapView>(null);
  const requestRoute = useRef(onRequestRoute);
  const [route, setRoute] = useState<TrackingRoute | null>(null);
  const [routeError, setRouteError] = useState('');
  const [routeLoading, setRouteLoading] = useState(false);

  const deliveryLocation = order.deliveryAssignments?.[0]?.locations?.[0];
  const riderCoordinate = coordinate(deliveryLocation?.latitude, deliveryLocation?.longitude);
  const destinationCoordinate = coordinate(order.address?.latitude, order.address?.longitude);
  const locationKey = deliveryLocation
    ? `${deliveryLocation.recordedAt}:${deliveryLocation.latitude}:${deliveryLocation.longitude}`
    : 'no-location';

  useEffect(() => {
    requestRoute.current = onRequestRoute;
  }, [onRequestRoute]);

  useEffect(() => {
    if (!order.id || order.isSample || ['DELIVERED', 'FAILED_DELIVERY', 'CANCELLED'].includes(order.status)) {
      setRoute(null);
      setRouteError('');
      setRouteLoading(false);
      return;
    }

    let active = true;
    setRoute(null);
    setRouteError('');
    setRouteLoading(true);
    void requestRoute.current(order.id)
      .then((result) => {
        if (active) setRoute(result);
      })
      .catch((error: unknown) => {
        if (active) setRouteError(error instanceof Error ? error.message : 'Road route and ETA are temporarily unavailable.');
      })
      .finally(() => {
        if (active) setRouteLoading(false);
      });

    return () => {
      active = false;
    };
  }, [order.id, order.isSample, order.status, locationKey]);

  const origin = route?.origin || riderCoordinate;
  const destination = route?.destination || destinationCoordinate;
  const showMap = Boolean(mapsConfigured && !order.isSample && (riderCoordinate || destinationCoordinate || route?.origin || route?.destination));
  const routeCoordinates = useMemo(
    () => route?.path.map((point) => ({ latitude: point.latitude, longitude: point.longitude })) || [],
    [route?.path],
  );

  useEffect(() => {
    if (!mapsConfigured) return;
    const points = [
      ...(riderCoordinate ? [riderCoordinate] : []),
      ...(origin && route?.originType === 'PHARMACY' ? [origin] : []),
      ...(destination ? [destination] : []),
    ];
    if (points.length > 1) {
      map.current?.fitToCoordinates(points, {
        edgePadding: { top: 52, right: 42, bottom: 52, left: 42 },
        animated: true,
      });
    } else if (points.length === 1) {
      map.current?.animateToRegion({ ...points[0], latitudeDelta: 0.02, longitudeDelta: 0.02 }, 350);
    }
  }, [destination?.latitude, destination?.longitude, mapsConfigured, origin?.latitude, origin?.longitude, riderCoordinate?.latitude, riderCoordinate?.longitude, route?.originType]);

  const recordedAt = deliveryLocation?.recordedAt ? new Date(deliveryLocation.recordedAt) : null;
  const locationAgeMs = recordedAt ? Date.now() - recordedAt.getTime() : null;
  const hasRecentLocation = locationAgeMs !== null && locationAgeMs >= 0 && locationAgeMs < 120000;
  const routeIsCourierBased =
    route?.originType === 'DELIVERY_PARTNER' &&
    hasRecentLocation &&
    ['IN_DELIVERY', 'OUT_FOR_DELIVERY', 'PICKED_UP'].includes(order.status);

  return (
    <View style={{ backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: 1, borderColor: '#E2E8F0', overflow: 'hidden' }}>
      <View style={{ minHeight: 52, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <Text style={{ flex: 1, fontSize: 12, fontWeight: '700', color: hasRecentLocation ? '#146C43' : '#64748B' }}>
          {!deliveryLocation
            ? 'Waiting for delivery partner GPS'
            : hasRecentLocation
              ? `GPS updated ${Math.max(1, Math.floor((locationAgeMs || 0) / 1000))} sec ago`
              : `Last GPS update ${recordedAt?.toLocaleTimeString() || ''}`}
        </Text>
        {route ? (
          <Text style={{ fontSize: 12, fontWeight: '800', color: '#0F172A' }}>
            {formatDistance(route.distanceMeters)}{routeIsCourierBased ? ` · ${formatDuration(route.durationSeconds)} ETA` : ''}
          </Text>
        ) : null}
      </View>

      {showMap ? (
        <MapView
          userInterfaceStyle={dark ? 'dark' : 'light'}
          ref={map}
          provider={PROVIDER_GOOGLE}
          style={{ height: 300, width: '100%' }}
          initialRegion={{ latitude: 0, longitude: 0, latitudeDelta: 80, longitudeDelta: 80 }}
          mapType="standard"
          showsCompass
          showsScale
          toolbarEnabled={false}
          loadingEnabled
          moveOnMarkerPress={false}
        >
          {routeCoordinates.length > 1 ? (
            <Polyline coordinates={routeCoordinates} strokeColor="#146C43" strokeWidth={5} />
          ) : null}
          {origin && route?.originType === 'PHARMACY' ? (
            <Marker coordinate={origin} title="Partner pharmacy" pinColor="#146C43" />
          ) : null}
          {riderCoordinate ? (
            <Marker coordinate={riderCoordinate} title="Latest delivery partner location" pinColor="#146C43" />
          ) : origin && route?.originType === 'DELIVERY_PARTNER' ? (
            <Marker coordinate={origin} title="Last known delivery partner location" pinColor="#146C43" />
          ) : null}
          {destination ? <Marker coordinate={destination} title="Delivery address" pinColor="#DC2626" /> : null}
        </MapView>
      ) : (
        <View style={{ height: 220, padding: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F1F5F9' }}>
          <Text style={{ textAlign: 'center', color: '#475569', fontSize: 13, lineHeight: 20 }}>
            {!mapsConfigured
              ? 'Google Maps is not configured. Add platform-restricted Android and iOS Maps SDK keys to enable the live map.'
              : order.isSample
                ? 'Sample orders do not include live courier coordinates.'
                : 'Waiting for GPS coordinates before loading the map.'}
          </Text>
        </View>
      )}

      <View style={{ paddingHorizontal: 14, paddingVertical: 12, gap: 4 }}>
        <Text style={{ color: '#475569', fontSize: 12, lineHeight: 18 }}>
          {routeLoading
            ? 'Updating road route…'
            : routeIsCourierBased
              ? 'Route and ETA use the latest delivery partner GPS.'
              : order.status === 'DELIVERED'
                ? 'Delivery completed; courier live updates have stopped.'
                : route?.originType === 'PHARMACY' && !deliveryLocation
                  ? 'Showing the route from the pharmacy; courier GPS has not been shared yet.'
                  : deliveryLocation && !hasRecentLocation
                    ? 'Showing the last courier GPS fix; waiting for a recent update.'
                    : deliveryLocation
                      ? 'Courier GPS is available. ETA appears once delivery is under way.'
                      : order.isSample
                        ? 'Sample order; live courier GPS is not available.'
                        : route ? 'Courier GPS has not been shared yet.' : 'Road route and ETA are not available yet.'}
        </Text>
        {routeError ? <Text accessibilityRole="alert" style={{ color: '#B91C1C', fontSize: 12 }}>{routeError}</Text> : null}
      </View>
    </View>
  );
}
