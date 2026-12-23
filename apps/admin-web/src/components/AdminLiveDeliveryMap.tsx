import { useEffect, useRef, useState } from 'react';
import { importLibrary, setOptions } from '@googlemaps/js-api-loader';

type Coordinate = { latitude: number; longitude: number };
type TrackingRoute = {
  origin: Coordinate;
  destination: Coordinate;
  path: Coordinate[];
  distanceMeters: number;
  durationSeconds: number;
  originType: 'DELIVERY_PARTNER' | 'PHARMACY';
};

type Props = {
  orderId: string;
  locationKey: string;
  apiKey: string;
  courier?: Coordinate | null;
  courierLabel?: string;
  destination?: Coordinate | null;
  dark?: boolean;
  onRequestRoute: (orderId: string) => Promise<TrackingRoute>;
};

let googleMapsReady: Promise<void> | null = null;

function loadGoogleMaps(apiKey: string): Promise<void> {
  if (!googleMapsReady) {
    setOptions({ key: apiKey, v: 'weekly' });
    googleMapsReady = Promise.all([importLibrary('maps'), importLibrary('marker')])
      .then(() => undefined)
      .catch((error: unknown) => {
        googleMapsReady = null;
        throw error;
      });
  }
  return googleMapsReady;
}

function isCoordinate(value?: Coordinate | null): value is Coordinate {
  return value !== undefined
    && value !== null
    && Number.isFinite(value.latitude)
    && Number.isFinite(value.longitude)
    && value.latitude >= -90
    && value.latitude <= 90
    && value.longitude >= -180
    && value.longitude <= 180;
}

function formatRoute(route: TrackingRoute): string {
  const distance = route.distanceMeters >= 1000
    ? `${(route.distanceMeters / 1000).toFixed(1)} km`
    : `${Math.round(route.distanceMeters)} m`;
  const minutes = Math.max(1, Math.round(route.durationSeconds / 60));
  return `${distance} · ${minutes} min ETA`;
}

export type { TrackingRoute };

export function AdminLiveDeliveryMap({
  orderId,
  locationKey,
  apiKey,
  courier,
  courierLabel,
  destination,
  dark = false,
  onRequestRoute,
}: Props) {
  const element = useRef<HTMLDivElement>(null);
  const map = useRef<google.maps.Map | null>(null);
  const latestBounds = useRef<google.maps.LatLngBounds | null>(null);
  const framed = useRef('');
  const [canRecenter, setCanRecenter] = useState(false);
  const markers = useRef<google.maps.marker.AdvancedMarkerElement[]>([]);
  const routeLine = useRef<google.maps.Polyline | null>(null);
  const routeRequest = useRef(onRequestRoute);
  const [ready, setReady] = useState(false);
  const [route, setRoute] = useState<TrackingRoute | null>(null);
  const [routeLoading, setRouteLoading] = useState(true);
  const [routeError, setRouteError] = useState('');
  const [mapError, setMapError] = useState('');

  useEffect(() => {
    routeRequest.current = onRequestRoute;
  }, [onRequestRoute]);

  useEffect(() => {
    let active = true;
    setRoute(null);
    setRouteError('');
    setRouteLoading(true);
    void routeRequest.current(orderId)
      .then((result) => {
        if (active) setRoute(result);
      })
      .catch((error: unknown) => {
        if (active) setRouteError(error instanceof Error ? error.message : 'The delivery route is temporarily unavailable.');
      })
      .finally(() => {
        if (active) setRouteLoading(false);
      });
    return () => {
      active = false;
    };
  }, [orderId, locationKey]);

  useEffect(() => {
    if (!apiKey) {
      setMapError('Google Maps is not configured. Add VITE_GOOGLE_MAPS_API_KEY to the admin web environment.');
      return;
    }

    let active = true;
    setMapError('');
    void loadGoogleMaps(apiKey)
      .then(() => {
        if (!active || !element.current) return;
        map.current = new google.maps.Map(element.current, {
          center: { lat: 20.5937, lng: 78.9629 },
          zoom: 5,
          colorScheme: dark ? 'DARK' : 'LIGHT',
          mapId: import.meta.env.VITE_GOOGLE_MAPS_MAP_ID || 'DEMO_MAP_ID',
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: true,
          clickableIcons: false,
          gestureHandling: 'greedy',
        });
        setReady(true);
      })
      .catch(() => {
        if (active) setMapError('Google Maps could not be loaded. Check the browser key and Maps JavaScript API configuration.');
      });

    return () => {
      active = false;
      markers.current.forEach((marker) => { marker.map = null; });
      routeLine.current?.setMap(null);
      map.current = null;
      framed.current = '';
      latestBounds.current = null;
      setCanRecenter(false);
      setReady(false);
    };
  }, [apiKey, dark]);

  useEffect(() => {
    if (!ready || !map.current) return;
    markers.current.forEach((marker) => { marker.map = null; });
    markers.current = [];
    routeLine.current?.setMap(null);
    routeLine.current = null;

    const activeMap = map.current;
    const bounds = new google.maps.LatLngBounds();
    const points: Coordinate[] = [];
    const addMarker = (point: Coordinate, title: string, color: string) => {
      const marker = new google.maps.marker.AdvancedMarkerElement({
        map: activeMap,
        position: { lat: point.latitude, lng: point.longitude },
        title,
      });
      marker.append(new google.maps.marker.PinElement({ background: color, borderColor: '#ffffff', glyphColor: '#ffffff' }));
      markers.current.push(marker);
      points.push(point);
    };

    const rider = isCoordinate(courier) ? courier : route?.originType === 'DELIVERY_PARTNER' ? route.origin : null;
    if (isCoordinate(rider)) addMarker(rider, courierLabel || 'Delivery partner', '#35bd4a');
    const dropLocation = isCoordinate(destination) ? destination : route?.destination;
    if (isCoordinate(dropLocation)) addMarker(dropLocation, 'Customer drop-off', '#ed4264');
    if (!isCoordinate(courier) && route?.originType === 'PHARMACY') {
      addMarker(route.origin, 'Route starts at pharmacy', '#4294ff');
    }

    if (route?.path.length) {
      const path = route.path.map((point) => ({ lat: point.latitude, lng: point.longitude }));
      routeLine.current = new google.maps.Polyline({
        map: activeMap,
        path,
        strokeColor: dark ? '#aa97ff' : '#664be2',
        strokeOpacity: 0.95,
        strokeWeight: 6,
      });
      path.forEach((point) => bounds.extend(point));
    }

    points.forEach((point) => bounds.extend({ lat: point.latitude, lng: point.longitude }));
    latestBounds.current = bounds.isEmpty() ? null : bounds;
    setCanRecenter(!bounds.isEmpty());
    const view = orderId + (route?.path.length ? ':route' : ':points:' + points.length);
    if (!bounds.isEmpty() && framed.current !== view) {
      framed.current = view;
      centerDelivery();
    }
  }, [courier, courierLabel, destination, ready, route, dark, orderId]);

  function centerDelivery() {
    const bounds = latestBounds.current;
    if (!map.current || !bounds) return;
    if (bounds.getNorthEast().equals(bounds.getSouthWest())) {
      map.current.setCenter(bounds.getCenter());
      map.current.setZoom(15);
    } else {
      map.current.fitBounds(bounds, 48);
    }
  }

  return <>
    <div
      ref={element}
      className="admin-live-delivery-map"
      role="application"
      aria-label="Google map showing the delivery partner, customer drop-off, and road route"
    />
    {ready && canRecenter && <button type="button" className="admin-route-recenter" onClick={centerDelivery}>Recenter</button>}
    {mapError && <p className="admin-live-delivery-map-error" role="alert">{mapError}</p>}
    <div className={`admin-live-map-route-status${routeError ? ' has-error' : ''}`} role={routeError ? 'alert' : 'status'}>
      {routeLoading ? 'Calculating delivery route…' : routeError || (route ? formatRoute(route) : 'Route details unavailable')}
    </div>
  </>;
}
