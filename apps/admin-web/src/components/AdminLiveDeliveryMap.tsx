import { useEffect, useRef, useState } from 'react';
import type { CircleMarker, LatLngBounds, LatLngExpression, Map as LeafletMap, Polyline } from 'leaflet';
import 'leaflet/dist/leaflet.css';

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
  courier?: Coordinate | null;
  courierLabel?: string;
  destination?: Coordinate | null;
  route?: TrackingRoute | null;
  dark?: boolean;
};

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

export type { TrackingRoute };

export function AdminLiveDeliveryMap({ courier, courierLabel, destination, route, dark = false }: Props) {
  const element = useRef<HTMLDivElement>(null);
  const leaflet = useRef<typeof import('leaflet') | null>(null);
  const map = useRef<LeafletMap | null>(null);
  const markers = useRef<CircleMarker[]>([]);
  const routeLine = useRef<Polyline | null>(null);
  const [ready, setReady] = useState(false);
  const [mapError, setMapError] = useState('');

  useEffect(() => {
    if (!element.current) return;
    const initial = isCoordinate(courier) ? courier : isCoordinate(destination) ? destination : route?.destination;
    if (!initial) return;
    let active = true;

    void import('leaflet')
      .then(({ default: L }) => {
        if (!active || !element.current) return;
        leaflet.current = L;
        map.current = L.map(element.current, { scrollWheelZoom: true }).setView(
          [initial.latitude, initial.longitude],
          13,
        );
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; OpenStreetMap contributors',
          maxZoom: 19,
        }).addTo(map.current);
        setReady(true);
      })
      .catch(() => {
        if (active) setMapError('The delivery map could not be loaded.');
      });

    return () => {
      active = false;
      map.current?.remove();
      map.current = null;
      leaflet.current = null;
      setReady(false);
    };
  }, []);

  useEffect(() => {
    const L = leaflet.current;
    if (!ready || !map.current || !L) return;
    const activeMap = map.current;
    markers.current.forEach((marker) => marker.remove());
    markers.current = [];
    routeLine.current?.remove();
    routeLine.current = null;

    const bounds: LatLngBounds = L.latLngBounds([]);
    const addMarker = (coordinate: Coordinate, title: string, color: string) => {
      const position: LatLngExpression = [coordinate.latitude, coordinate.longitude];
      const marker = L.circleMarker(position, {
        radius: 9,
        color: '#ffffff',
        weight: 3,
        fillColor: color,
        fillOpacity: 1,
      }).bindTooltip(title, { permanent: true, direction: 'top', offset: [0, -8] })
        .addTo(activeMap);
      markers.current.push(marker);
      bounds.extend(position);
    };

    if (isCoordinate(courier)) addMarker(courier, courierLabel || 'Delivery partner', '#15803d');
    const dropLocation = isCoordinate(destination) ? destination : route?.destination;
    if (isCoordinate(dropLocation)) addMarker(dropLocation, 'Customer drop-off', '#dc2626');
    if (route?.originType === 'PHARMACY') addMarker(route.origin, 'Route starts at pharmacy', '#2563eb');

    if (route?.path.length) {
      const path = route.path.map((point) => [point.latitude, point.longitude] as LatLngExpression);
      routeLine.current = L.polyline(path, { color: '#146c43', weight: 5, opacity: 0.85 }).addTo(activeMap);
      path.forEach((point) => bounds.extend(point));
    }

    if (bounds.isValid() && bounds.getNorthEast().equals(bounds.getSouthWest())) activeMap.setView(bounds.getCenter(), 15);
    else if (bounds.isValid()) activeMap.fitBounds(bounds, { padding: [40, 40], maxZoom: 16 });
    activeMap.invalidateSize();
  }, [courier, courierLabel, destination, ready, route]);

  return <>
    <div
      ref={element}
      className={`admin-live-delivery-map${dark ? ' map-dark' : ''}`}
      role="region"
      tabIndex={0}
      aria-label="Map showing the delivery partner, customer drop-off, and road route"
    />
    {mapError && <p className="admin-live-delivery-map-error" role="alert">{mapError}</p>}
  </>;
}
