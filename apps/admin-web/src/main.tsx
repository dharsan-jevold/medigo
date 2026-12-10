import { AppErrorBoundary, NetworkStatus } from "../../shared-assets/WebState";
import { StrictMode } from 'react';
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

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <NetworkStatus />
    <AppErrorBoundary>
      <DashboardApp application="ADMIN" />
    </AppErrorBoundary>
  </StrictMode>
);
