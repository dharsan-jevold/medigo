import React, { useEffect, useMemo, useRef, useState } from 'react';
import { importLibrary, setOptions } from '@googlemaps/js-api-loader';
import type { Order, TrackingRoute } from '../types';

type Props = {
  order: Order;
  apiKey: string;
  onRequestRoute: (orderId: string) => Promise<TrackingRoute>;
};

type Coordinate = { lat: number; lng: number };

let googleMapsReady: Promise<void> | null = null;

function loadGoogleMaps(apiKey: string): Promise<void> {
  if (!googleMapsReady) {
    setOptions({ key: apiKey, v: 'weekly' });
    googleMapsReady = Promise.all([importLibrary('maps'), importLibrary('marker')]).then(() => undefined);
  }
  return googleMapsReady;
}

function coordinate(latitude?: string | number | null, longitude?: string | number | null): Coordinate | null {
  const lat = Number(latitude);
  const lng = Number(longitude);
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180
    ? { lat, lng }
    : null;
}

function formatDistance(meters: number): string {
  return meters >= 1000 ? `${(meters / 1000).toFixed(1)} km` : `${Math.round(meters)} m`;
}

function formatDuration(seconds: number): string {
  const minutes = Math.max(1, Math.round(seconds / 60));
  return `${minutes} min${minutes === 1 ? '' : 's'}`;
}

export function CustomerTrackingMap({ order, apiKey, onRequestRoute }: Props) {
  const mapElement = useRef<HTMLDivElement>(null);
  const map = useRef<google.maps.Map | null>(null);
  const markers = useRef<google.maps.marker.AdvancedMarkerElement[]>([]);
  const routeLine = useRef<google.maps.Polyline | null>(null);
  const requestRoute = useRef(onRequestRoute);
  const [route, setRoute] = useState<TrackingRoute | null>(null);
  const [routeError, setRouteError] = useState('');
  const [routeLoading, setRouteLoading] = useState(false);
  const [mapError, setMapError] = useState('');
  const [mapReady, setMapReady] = useState(false);

  const deliveryLocation = order.deliveryAssignments?.[0]?.locations?.[0];
  const riderCoordinate = coordinate(deliveryLocation?.latitude, deliveryLocation?.longitude);
  const destinationCoordinate = coordinate(order.address?.latitude, order.address?.longitude);
  const locationKey = deliveryLocation
    ? `${deliveryLocation.recordedAt}:${deliveryLocation.latitude}:${deliveryLocation.longitude}`
    : 'no-location';
  const hasCoordinates = Boolean(riderCoordinate || destinationCoordinate || route?.origin || route?.destination);
  const showMap = Boolean(apiKey && !order.isSample && hasCoordinates);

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

  useEffect(() => {
    if (!showMap) return;
    let active = true;
    setMapError('');
    void loadGoogleMaps(apiKey)
      .then(() => {
        if (!active || !mapElement.current) return;
        map.current = new google.maps.Map(mapElement.current, {
          center: { lat: 0, lng: 0 },
          zoom: 2,
          mapId: import.meta.env.VITE_GOOGLE_MAPS_MAP_ID || 'DEMO_MAP_ID',
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: true,
          clickableIcons: false,
          gestureHandling: 'greedy',
        });
        setMapReady(true);
      })
      .catch(() => {
        if (active) setMapError('Google Maps could not be loaded. Check the browser key and Maps JavaScript API configuration.');
      });

    return () => {
      active = false;
      markers.current.forEach((marker) => { marker.map = null; });
      routeLine.current?.setMap(null);
      map.current = null;
      setMapReady(false);
    };
  }, [apiKey, showMap]);

  const mapCoordinates = useMemo(() => ({
    rider: riderCoordinate,
    destination: route ? { lat: route.destination.latitude, lng: route.destination.longitude } : destinationCoordinate,
    origin: route ? { lat: route.origin.latitude, lng: route.origin.longitude } : riderCoordinate,
  }), [destinationCoordinate?.lat, destinationCoordinate?.lng, riderCoordinate?.lat, riderCoordinate?.lng, route]);

  useEffect(() => {
    if (!mapReady || !map.current) return;
    markers.current.forEach((marker) => { marker.map = null; });
    markers.current = [];
    routeLine.current?.setMap(null);
    routeLine.current = null;

    const bounds = new google.maps.LatLngBounds();
    const coordinates: Coordinate[] = [];
    const addMarker = (position: Coordinate, title: string, glyphText: string) => {
      const marker = new google.maps.marker.AdvancedMarkerElement({ map: map.current, position, title });
      marker.append(new google.maps.marker.PinElement({ glyphText }));
      markers.current.push(marker);
    };
    const origin = mapCoordinates.origin;
    const destination = mapCoordinates.destination;

    if (origin && route?.originType === 'PHARMACY') {
      addMarker(origin, 'Partner pharmacy', 'P');
      coordinates.push(origin);
    }
    if (mapCoordinates.rider) {
      addMarker(mapCoordinates.rider, 'Latest delivery partner location', 'R');
      coordinates.push(mapCoordinates.rider);
    } else if (origin && route?.originType === 'DELIVERY_PARTNER') {
      addMarker(origin, 'Last known delivery partner location', 'R');
      coordinates.push(origin);
    }
    if (destination) {
      addMarker(destination, 'Delivery address', 'H');
      coordinates.push(destination);
    }
    if (route?.path.length) {
      routeLine.current = new google.maps.Polyline({
        map: map.current,
        path: route.path.map((point) => ({ lat: point.latitude, lng: point.longitude })),
        strokeColor: '#3FC026',
        strokeOpacity: 0.9,
        strokeWeight: 5,
      });
    }

    coordinates.forEach((point) => bounds.extend(point));
    if (coordinates.length > 1) {
      map.current.fitBounds(bounds, 48);
    } else if (coordinates.length === 1) {
      map.current.setCenter(coordinates[0]);
      map.current.setZoom(15);
    }
  }, [mapReady, mapCoordinates, route]);

  const recordedAt = deliveryLocation?.recordedAt ? new Date(deliveryLocation.recordedAt) : null;
  const locationAgeMs = recordedAt ? Date.now() - recordedAt.getTime() : null;
  const hasRecentLocation = locationAgeMs !== null && locationAgeMs >= 0 && locationAgeMs < 120000;
  const routeIsCourierBased =
    route?.originType === 'DELIVERY_PARTNER' &&
    hasRecentLocation &&
    ['IN_DELIVERY', 'OUT_FOR_DELIVERY', 'PICKED_UP'].includes(order.status);

  return (
    <section className="swiggy-map-card" aria-label="Live delivery route">
      <div className="swiggy-map-hud-top">
        <div className="swiggy-map-badge">
          <span className={`swiggy-radar-dot${hasRecentLocation ? '' : ' swiggy-radar-dot--idle'}`} />
          <span>
            {!deliveryLocation
              ? 'Waiting for delivery partner GPS'
              : hasRecentLocation
                ? `GPS updated ${Math.max(1, Math.floor((locationAgeMs || 0) / 1000))} sec ago`
                : `Last GPS update ${recordedAt?.toLocaleTimeString() || ''}`}
          </span>
        </div>
        {route ? (
          <div className="swiggy-map-badge swiggy-map-badge--distance">
            {formatDistance(route.distanceMeters)}
            {routeIsCourierBased
              ? ` · ${formatDuration(route.durationSeconds)} ETA`
              : route.originType === 'PHARMACY'
                ? ' · route from pharmacy'
                : ' · route from last courier GPS'}
          </div>
        ) : null}
      </div>

      {showMap && !mapError ? (
        <div
          ref={mapElement}
          className="swiggy-map-canvas"
          role="application"
          aria-label="Google map showing the courier's latest location and delivery route"
        />
      ) : (
        <div className="swiggy-map-canvas swiggy-map-fallback">
          {mapError || (!apiKey
            ? 'Google Maps is not configured. Add a browser-restricted VITE_GOOGLE_MAPS_API_KEY to enable the live map.'
            : order.isSample
              ? 'Sample orders do not include live courier coordinates.'
              : 'Waiting for GPS coordinates before loading the map.')}
        </div>
      )}

      <div className="swiggy-map-stats-strip" aria-live="polite">
        <span>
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
        </span>
        {routeError ? <span role="alert">{routeError}</span> : null}
      </div>
    </section>
  );
}
