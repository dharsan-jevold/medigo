import { Component, ErrorInfo, ReactNode, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import DashboardApp from './pages/DashboardApp';

const adminBasePath = import.meta.env.BASE_URL.replace(/\/+$/, '');
const currentPath = window.location.pathname.replace(/\/+$/, '');
if (window.location.hash && currentPath === adminBasePath) {
  const [legacyPage = 'dashboard', legacyQuery = ''] = window.location.hash.slice(1).split('?');
  const page = legacyPage === 'overview' ? 'dashboard' : legacyPage || 'dashboard';
  window.history.replaceState(window.history.state, '', `${adminBasePath}/${page}${legacyQuery ? `?${legacyQuery}` : ''}`);
} else if (window.location.hash && currentPath.startsWith(`${adminBasePath}/`)) {
  window.history.replaceState(window.history.state, '', `${window.location.pathname}${window.location.search}`);
}

class ErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean; error: Error | null }> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Admin Web ErrorBoundary caught an error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: 32, fontFamily: 'system-ui, -apple-system, sans-serif', maxWidth: 640, margin: '60px auto', background: '#fff', borderRadius: 12, border: '1px solid #e2e8f0', boxShadow: '0 4px 16px rgba(0,0,0,0.06)' }}>
          <h2 style={{ color: '#b91c1c', marginTop: 0, fontSize: 20 }}>Application Error</h2>
          <p style={{ color: '#475569', fontSize: 14 }}>An error occurred while loading this page:</p>
          <pre style={{ background: '#f8fafc', border: '1px solid #cbd5e1', padding: 14, borderRadius: 8, overflowX: 'auto', fontSize: 13, color: '#0f172a' }}>
            {this.state.error?.message || 'Unknown error'}
          </pre>
          <div style={{ display: 'flex', gap: 12, marginTop: 20 }}>
            <button
              onClick={() => {
                window.location.assign(`${import.meta.env.BASE_URL}dashboard`);
              }}
              style={{ padding: '9px 18px', background: '#0284c7', color: '#fff', border: 'none', borderRadius: 6, cursor: 'pointer', fontWeight: 600, fontSize: 13.5 }}
            >
              Go to Dashboard
            </button>
            <button
              onClick={() => window.location.reload()}
              style={{ padding: '9px 18px', background: '#f1f5f9', color: '#334155', border: '1px solid #cbd5e1', borderRadius: 6, cursor: 'pointer', fontWeight: 600, fontSize: 13.5 }}
            >
              Retry
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <DashboardApp application="ADMIN" />
    </ErrorBoundary>
  </StrictMode>
);
