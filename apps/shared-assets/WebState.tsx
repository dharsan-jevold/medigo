import { Component, useSyncExternalStore } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { hasSlowRequest, subscribeToSlowRequests } from './request-state';

function subscribeToConnection(listener: () => void) {
  window.addEventListener('online', listener);
  window.addEventListener('offline', listener);
  return () => {
    window.removeEventListener('online', listener);
    window.removeEventListener('offline', listener);
  };
}

export function NetworkStatus() {
  const online = useSyncExternalStore(subscribeToConnection, () => navigator.onLine);
  const slow = useSyncExternalStore(subscribeToSlowRequests, hasSlowRequest);
  return <div role="status" aria-live="polite" style={{ position: 'fixed', top: 'env(safe-area-inset-top, 0px)', left: '50%', transform: 'translateX(-50%)', zIndex: 10000, width: 'max-content', maxWidth: 'calc(100% - 24px)', pointerEvents: 'none' }}>
    {(!online || slow) && <p style={{ margin: 0, padding: '8px 14px', border: '1px solid GrayText', borderRadius: '0 0 10px 10px', background: 'Canvas', color: 'CanvasText', fontSize: 13, textAlign: 'center' }}>
      {!online ? 'You’re offline. Reconnect to continue.' : 'This is taking longer than usual.'}
    </p>}
  </div>;
}

export class AppErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() { return { failed: true }; }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Medigo screen failed', error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return <main style={{ maxWidth: 480, margin: '48px auto', padding: 24, color: 'CanvasText', background: 'Canvas' }}>
      <h1>We couldn’t display this page</h1>
      <p role="alert">Try reloading the page to continue.</p>
      <button type="button" onClick={() => window.location.reload()}>Reload page</button>
    </main>;
  }
}
