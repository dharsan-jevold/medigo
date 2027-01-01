import { useEffect, useRef, useState } from 'react';

export type Point = { latitude: number; longitude: number };
type Input = { latitude?: number | string | null; longitude?: number | string | null };
type Route = {
  origin: Point;
  destination: Point;
  path: Point[];
  originType: 'DELIVERY_PARTNER' | 'PHARMACY';
  locationRecordedAt: string | null;
  distanceMeters: number;
  durationSeconds: number;
};
type Order = {
  id: string;
  status: string;
  isSample?: boolean;
  address?: Input | null;
  deliveryAssignments?: { locations?: (Input & { recordedAt: string })[] }[];
};

function point(p?: Input | null): Point | undefined {
  if (!String(p?.latitude ?? '').trim() || !String(p?.longitude ?? '').trim()) return;
  const latitude = Number(p?.latitude),
    longitude = Number(p?.longitude);
  if (Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180) return { latitude, longitude };
}

export const green = '#16B85C';
export const mapStyle = [
  { stylers: [{ saturation: -100 }, { lightness: 25 }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
  { featureType: 'transit', stylers: [{ visibility: 'off' }] },
  { featureType: 'water', stylers: [{ color: '#d3dadd' }] },
  { featureType: 'road', elementType: 'geometry.fill', stylers: [{ color: '#ffffff' }] },
];
// Shared 40-unit marker artwork. The scooter faces north at zero bearing.
export const icons = {
  home: 'M8 18L20 8L32 18V31H24V22H16V31H8Z',
  pharmacy: 'M16 8H24V16H32V24H24V32H16V24H8V16H16Z',
  scooter:
    'M18 4H22V9H18Z M7 10H33V13H26L28 19H24V16H16V19H12L14 13H7Z M13 20Q20 17 27 20V25H13Z M11 26H29V33H11Z M18 34H22V37H18Z',
  center:
    'M18 4H22V8A12 12 0 0 1 32 18H36V22H32A12 12 0 0 1 22 32V36H18V32A12 12 0 0 1 8 22H4V18H8A12 12 0 0 1 18 8ZM20 11A9 9 0 1 0 20 29A9 9 0 1 0 20 11ZM20 15A5 5 0 1 0 20 25A5 5 0 1 0 20 15Z',
};
const empty: Point[] = [];

export function useTracking(order: Order, request: (id: string) => Promise<Route>) {
  const [route, setRoute] = useState<Route>();
  const [failed, setFailed] = useState(false);
  const [now, setNow] = useState(Date.now);
  const fetchRoute = useRef(request);
  fetchRoute.current = request;
  const { status, id, isSample } = order;
  const ended = ['DELIVERED', 'FAILED_DELIVERY', 'CANCELLED', 'REFUNDED', 'REFUND_PENDING'].includes(status);
  const moving = ['IN_DELIVERY', 'PICKED_UP', 'OUT_FOR_DELIVERY'].includes(status);
  const fix = moving && !isSample ? order.deliveryAssignments?.[0]?.locations?.[0] : undefined;

  useEffect(() => {
    if (ended || isSample || !id) return;
    let active = true;
    let retry: ReturnType<typeof setTimeout>;
    async function refresh() {
      try {
        const result = await fetchRoute.current(id);
        if (active) {
          setRoute(result);
          setFailed(false);
          setNow(Date.now());
        }
      } catch {
        if (active) {
          setFailed(true);
          retry = setTimeout(refresh, 15000);
        }
      }
    }
    void refresh();
    return () => {
      active = false;
      clearTimeout(retry);
    };
  }, [id, ended, isSample, status, fix?.recordedAt, fix?.latitude, fix?.longitude]);

  useEffect(() => {
    if (!moving || isSample) return;
    const timer = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(timer);
  }, [moving, isSample]);

  const fromPartner = route?.originType === 'DELIVERY_PARTNER';
  const rider = moving ? (point(fix) ?? (fromPartner ? point(route?.origin) : undefined)) : undefined;
  const recorded = Date.parse(fix?.recordedAt || route?.locationRecordedAt || '');
  const age = Math.max(now, Date.now()) - recorded;
  const live = !!rider && age >= 0 && age < 120000;
  const preview = route?.originType === 'PHARMACY' && !rider;
  const eta =
    live &&
    fromPartner &&
    !failed &&
    Math.abs(recorded - Date.parse(route.locationRecordedAt || '')) < 120000;
  const home = point(route?.destination) ?? point(order.address);
  const pharmacy = preview ? point(route.origin) : undefined;
  const path = route && (preview || eta) ? route.path : empty;
  const label = status
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/^./, (s) => s.toUpperCase());
  const badge = isSample
    ? 'Sample order'
    : live
      ? 'Live tracking'
      : rider
        ? Number.isFinite(recorded)
          ? 'Updated ' + new Date(recorded).toLocaleString([], {
              ...(new Date(recorded).toDateString() === new Date().toDateString() ? {} : { day: 'numeric', month: 'short' }),
              hour: '2-digit', minute: '2-digit',
            })
          : 'Last known location'
        : moving
          ? 'On the way'
          : 'Delivery address';
  const headline = eta
    ? 'Arriving in ' + Math.max(1, Math.round(route.durationSeconds / 60)) + ' min'
    : label;
  const detail =
    eta || preview
      ? (route.distanceMeters / 1000).toFixed(2) + ' km ' + (eta ? 'left' : 'from pharmacy')
      : ended
        ? 'Tracking ended'
        : isSample
          ? 'Sample order'
          : moving
            ? 'Arrival time will appear when available'
            : 'Track your delivery after pickup';
  return {
    rider,
    home,
    pharmacy,
    path,
    live,
    badge,
    headline,
    detail,
    label,
    ended,
    eta,
    loading: !route && !failed && !isSample && !ended,
  };
}

export function useMotion(target: Point) {
  const [pose, setPose] = useState({ ...target, angle: 0 });
  const last = useRef(pose);
  const { latitude, longitude } = target;
  useEffect(() => {
    const start = last.current;
    const dy = latitude - start.latitude,
      dx = longitude - start.longitude;
    if (!dx && !dy) return;
    const east = dx * Math.cos((latitude * Math.PI) / 180);
    const heading = (Math.atan2(east, dy) * 180) / Math.PI;
    const turn = ((((heading - start.angle) % 360) + 540) % 360) - 180;
    const jump = Math.hypot(east, dy) > 0.005;
    const began = Date.now();
    let frame: number;
    function tick() {
      const t = jump ? 1 : Math.min(1, (Date.now() - began) / 1300);
      last.current = {
        latitude: start.latitude + dy * t,
        longitude: start.longitude + dx * t,
        angle: start.angle + turn * Math.min(1, t * 3),
      };
      setPose(last.current);
      if (t < 1) frame = requestAnimationFrame(tick);
    }
    tick();
    return () => cancelAnimationFrame(frame);
  }, [latitude, longitude]);
  return pose;
}
