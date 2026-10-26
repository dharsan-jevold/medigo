import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import DashboardApp from './pages/DashboardApp';

createRoot(document.getElementById('root')!).render(<StrictMode><DashboardApp application="PHARMACY" /></StrictMode>);
