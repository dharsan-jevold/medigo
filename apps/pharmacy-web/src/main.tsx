import { AppErrorBoundary, NetworkStatus } from "../../shared-assets/WebState";
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Outlet, Route, Routes } from 'react-router-dom';
import DashboardApp from './pages/DashboardApp';

const pharmacyBase = import.meta.env.BASE_URL.replace(/\/+$/, '') || '/';

createRoot(document.getElementById('root')!).render(
	<StrictMode><NetworkStatus /><AppErrorBoundary>
		<BrowserRouter basename={pharmacyBase} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
			<Routes>
				<Route path="/" element={<DashboardApp application="PHARMACY" />}>
					<Route index element={<Outlet />} />
					<Route path="dashboard" element={<Outlet />} />
					<Route path="prescription-requests" element={<Outlet />} />
					<Route path="orders" element={<Outlet />} />
					<Route path="orders/:orderId" element={<Outlet />} />
					<Route path="order-list" element={<Outlet />} />
					<Route path="needs-review" element={<Outlet />} />
					<Route path="order-approval" element={<Outlet />} />
					<Route path="order-picked-up" element={<Outlet />} />
					<Route path="completed" element={<Outlet />} />
					<Route path="financials" element={<Outlet />} />
					<Route path="reports-analytics" element={<Outlet />} />
					<Route path="settings-user-roles" element={<Outlet />} />
					<Route path="*" element={<Outlet />} />
				</Route>
			</Routes>
		</BrowserRouter>
	</AppErrorBoundary></StrictMode>
);
