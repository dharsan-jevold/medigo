import { AppErrorBoundary, NetworkStatus } from "../../shared-assets/WebState";
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import DeliveryPortal from './pages/DeliveryPortal';

createRoot(document.getElementById('root')!).render(<StrictMode><NetworkStatus /><AppErrorBoundary><DeliveryPortal /></AppErrorBoundary></StrictMode>);
