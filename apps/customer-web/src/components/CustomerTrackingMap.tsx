import React, { useEffect, useRef, useState } from 'react';
import { importLibrary, setOptions } from '@googlemaps/js-api-loader';
import { icons, green, mapStyle, useMotion, useTracking, type Point } from '../../../tracking/useTracking';
import './tracking.css';
import scooter from '../assets/dashboard-hero-scooter.webp';
import type { Order, TrackingRoute } from '../types';

type Props = {
  order: Order;
  apiKey: string;
  onRequestRoute: (orderId: string) => Promise<TrackingRoute>;
};

let googleMapsReady: Promise<void> | null = null;

function loadGoogleMaps(apiKey: string): Promise<void> {
  if (!googleMapsReady) {
    setOptions({ key: apiKey, v: 'weekly' });
    googleMapsReady = importLibrary('maps').then(() => undefined);
  }
  return googleMapsReady;
}

const xy = (p: Point) => ({ lat: p.latitude, lng: p.longitude });

function Pin({
  map,
  position,
  kind,
  title,
  angle = 0,
}: {
  map: google.maps.Map;
  position: Point;
  kind: 'home' | 'pharmacy' | 'scooter';
  title: string;
  angle?: number;
}) {
  // A custom overlay supports locally styled maps without a cloud map ID.
  const draw = useRef<(() => void) | null>(null);
  const current = useRef({position, angle});
  current.current = {position, angle};
  useEffect(() => {
    const overlay = new google.maps.OverlayView();
    const icon = document.createElement('div');
    icon.className = 'zt-pin zt-' + kind;
    icon.title = title;
    icon.setAttribute('role', 'img');
    icon.setAttribute('aria-label', title);
    icon.style.position = 'absolute';
    icon.style.zIndex = kind === 'scooter' ? '3' : '1';
    icon.innerHTML = '<svg viewBox="0 0 40 40" fill="currentColor"><path d="' + icons[kind] + '"/></svg>';
    overlay.onAdd = () => overlay.getPanes()?.overlayMouseTarget.append(icon);
    overlay.onRemove = () => icon.remove();
    overlay.draw = () => {
      const pixel = overlay.getProjection()?.fromLatLngToDivPixel(xy(current.current.position));
      if (!pixel) return;
      icon.style.left = pixel.x + 'px';
      icon.style.top = pixel.y + 'px';
      icon.style.transform = 'translate(-50%,-50%) rotate(' + current.current.angle + 'deg)';
    };
    draw.current = overlay.draw;
    overlay.setMap(map);
    return () => overlay.setMap(null);
  }, [map, kind, title]);
  useEffect(() => { draw.current?.(); }, [position, angle]);
  return null;
}

function Rider({ map, target }: { map: google.maps.Map; target: Point }) {
  const pose = useMotion(target);
  return <Pin map={map} position={pose} kind="scooter" title="Delivery partner" angle={pose.angle} />;
}

export function CustomerTrackingMap({ order, apiKey, onRequestRoute }: Props) {
  const t = useTracking(order, onRequestRoute);
  const partner = order.deliveryAssignments?.[0]?.partner;
  const element = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<google.maps.Map>();
  const [error, setError] = useState(false);
  const [ready, setReady] = useState(false);
  const address = [order.address?.line1, order.address?.area, order.address?.city].filter(Boolean).join(', ');
  const exploring = useRef(false);
  const visible = !!(!error && apiKey && !order.isSample && !t.ended && (t.home || t.rider || t.pharmacy));
  useEffect(() => {
    if (!visible) return;
    let active = true;
    let drag: google.maps.MapsEventListener | undefined;
    let tiles: google.maps.MapsEventListener | undefined;
    // Billing failures can render a provider error dialog without firing gm_authFailure.
    // Discard the failed map completely and use the order summary instead.
    const container = element.current!;
    const observer = new MutationObserver(() => {
      if (container.querySelector('.gm-err-container, a[href*="g.co/dev/maps-"], button.dismissButton')) {
        setError(true);
      }
    });
    observer.observe(container, { childList: true, subtree: true });
    const timeout = window.setTimeout(() => setError(true), 15000);
    const host = window as Window & { gm_authFailure?: () => void };
    const previous = host.gm_authFailure;
    const onFailure = () => {
      setError(true);
      previous?.();
    };
    host.gm_authFailure = onFailure;
    loadGoogleMaps(apiKey)
      .then(() => {
        if (!active || !element.current) return;
        const instance = new google.maps.Map(element.current, {
          styles: mapStyle,
          disableDefaultUI: true,
          fullscreenControl: true,
          clickableIcons: false,
          gestureHandling: 'cooperative',
          tilt: 0,
          heading: 0,
        });
        drag = instance.addListener('dragstart', () => {
          exploring.current = true;
        });
        tiles = google.maps.event.addListenerOnce(instance, 'tilesloaded', () => {
          window.clearTimeout(timeout);
          setReady(true);
        });
        setMap(instance);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
      if (host.gm_authFailure === onFailure) host.gm_authFailure = previous;
      drag?.remove();
      tiles?.remove();
      observer.disconnect();
      window.clearTimeout(timeout);
      setReady(false);
      setMap(undefined);
    };
  }, [visible, apiKey]);

  function fit() {
    exploring.current = false;
    if (!map) return;
    const bounds = new google.maps.LatLngBounds();
    for (const p of [...t.path, t.rider, t.home, t.pharmacy]) if (p) bounds.extend(xy(p));
    if (bounds.isEmpty()) return;
    const span = bounds.toSpan();
    if (Math.max(span.lat(), span.lng()) < 0.001) {
      map.setCenter(bounds.getCenter());
      map.setZoom(16);
    } else map.fitBounds(bounds, { top: 74, left: 46, right: 46, bottom: 74 });
  }
  useEffect(() => {
    if (!map) return;
    const line = new google.maps.Polyline({ map, path: t.path.map(xy), strokeColor: green, strokeWeight: 6 });
    return () => line.setMap(null);
  }, [map, t.path]);
  useEffect(() => {
    if (!exploring.current) fit();
  }, [map, t.path, t.home?.latitude, t.home?.longitude, !!t.rider]);
  useEffect(() => {
    if (!element.current || !map) return;
    const observer = new ResizeObserver(() => {
      if (!exploring.current) fit();
    });
    observer.observe(element.current);
    return () => observer.disconnect();
  }, [map, t.path, t.home?.latitude, t.home?.longitude, t.rider?.latitude, t.rider?.longitude]);

  return (
    <section className={t.ended ? 'zt' : 'zt zt-active'} aria-label="Order tracking">
      {!t.ended && (
        <div
          className="zt-map"
          onWheel={() => {
            exploring.current = true;
          }}
        >
          {visible && <div ref={element} className="zt-canvas" style={{visibility:ready?'visible':'hidden'}} aria-label="Delivery map" />}
          {(!visible || !ready) && (
            <div className="zt-summary">
              <img src={scooter} alt="" />
              <div>
                <strong>{address ? 'Delivering to ' + (order.address?.label || 'you') : t.label}</strong>
                {address && <p>{address}</p>}
                <small>{visible || (t.loading && apiKey && !error) ? 'Loading map…' : order.isSample ? 'Sample order' : 'Live map temporarily unavailable'}</small>
              </div>
            </div>
          )}
          <span className={'zt-badge' + (t.live ? ' is-live' : '')}>{t.live && !ready ? 'Location updated' : t.badge}</span>
          {visible && map && (
            <>
              {t.home && <Pin map={map} kind="home" position={t.home} title="Delivery address" />}
              {t.pharmacy && <Pin map={map} kind="pharmacy" position={t.pharmacy} title="Pharmacy" />}
              {t.rider && <Rider map={map} target={t.rider} />}
              <button type="button" className="zt-center" aria-label="Recenter route" onClick={fit}>
                <svg viewBox="0 0 40 40" width="26">
                  <path fillRule="evenodd" fill="currentColor" d={icons.center} />
                </svg>
              </button>
            </>
          )}
        </div>
      )}
      <div className="zt-info">
        <div className="zt-row">
          <span>{t.eta ? t.label : 'Order status'}</span>
          <span>#{order.publicId}</span>
        </div>
        <div aria-live="polite" className="zt-main">
          <strong>{t.headline}</strong>
          <span>{t.detail}</span>
        </div>
        {(partner?.name || partner?.phone || !t.ended) && (
          <div className="zt-row zt-partner">
            <div>
              <small>Delivery partner{partner?.vehicle ? ' · ' + partner.vehicle : ''}</small>
              <b>{partner?.name || 'Awaiting assignment'}</b>
            </div>
            {partner?.phone && (
              <a href={'tel:' + partner.phone} aria-label={'Call ' + partner.name}>
                <svg width="18" viewBox="0 0 24 24" fill="currentColor">
                  <path d="M6 3H3a18 18 0 0 0 18 18v-5l-5-2-2 2a15 15 0 0 1-6-6l2-2-2-5Z" />
                </svg>
                Call
              </a>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
