import { AppErrorBoundary, NetworkStatus } from "../../shared-assets/WebState";
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import CustomerPortal from './pages/CustomerPortal';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppErrorBoundary>
      <NetworkStatus />
      <CustomerPortal />
    </AppErrorBoundary>
  </StrictMode>
);
