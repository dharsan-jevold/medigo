import * as Location from 'expo-location';
import * as SecureStore from 'expo-secure-store';
import * as TaskManager from 'expo-task-manager';
import Constants from 'expo-constants';

export const LOCATION_TASK = 'medigo-active-delivery-location';
const apiBase = Constants.expoConfig?.extra?.apiUrl || 'http://10.0.2.2:3000/api';

TaskManager.defineTask(LOCATION_TASK, async ({ data, error }) => {
  if (error || !data) return;
  const orderId = await SecureStore.getItemAsync('active-delivery-id');
  const token = await SecureStore.getItemAsync('medigo-token');
  if (!orderId || !token) return;

  const updates = (data as { locations: Location.LocationObject[] }).locations;
  const saved = await SecureStore.getItemAsync('pending-location-updates');
  const pending: Array<{ latitude: number; longitude: number; timestamp: number }> = saved ? JSON.parse(saved) : [];
  const cutoff = Date.now() - 60 * 60_000;
  const points = [...pending.filter((point) => point.timestamp >= cutoff), ...updates.map(({ coords, timestamp }) => ({ latitude: coords.latitude, longitude: coords.longitude, timestamp }))].slice(-20);
  await SecureStore.setItemAsync('pending-location-updates', JSON.stringify(points));

  try {
    const state = await fetch(`${apiBase}/orders/${orderId}`, { headers: { authorization: `Bearer ${token}` } });
    if (state.status === 401 || state.status === 403 || state.status === 404) {
      await SecureStore.deleteItemAsync('active-delivery-id');
      await SecureStore.deleteItemAsync('pending-location-updates');
      if (await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK)) await Location.stopLocationUpdatesAsync(LOCATION_TASK);
      return;
    }
    if (!state.ok) return;
    if ((await state.json()).status !== 'IN_DELIVERY') {
      await SecureStore.deleteItemAsync('active-delivery-id');
      await SecureStore.deleteItemAsync('pending-location-updates');
      if (await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK)) await Location.stopLocationUpdatesAsync(LOCATION_TASK);
      return;
    }
  } catch { return; }

  const failed: typeof points = [];

  for (const point of points) {
    try {
      const response = await fetch(`${apiBase}/orders/${orderId}/location`, {
        method: 'POST',
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify({ latitude: point.latitude, longitude: point.longitude }),
      });
      if (response.status === 401 || response.status === 403 || response.status === 404) {
        await SecureStore.deleteItemAsync('active-delivery-id');
        await SecureStore.deleteItemAsync('pending-location-updates');
        if (await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK)) await Location.stopLocationUpdatesAsync(LOCATION_TASK);
        return;
      }
      if (!response.ok) throw new Error('Location update rejected');
      await SecureStore.setItemAsync('last-location-at', new Date(point.timestamp).toISOString());
    } catch {
      failed.push(point);
    }
  }

  if (failed.length) await SecureStore.setItemAsync('pending-location-updates', JSON.stringify(failed));
  else await SecureStore.deleteItemAsync('pending-location-updates');
});
