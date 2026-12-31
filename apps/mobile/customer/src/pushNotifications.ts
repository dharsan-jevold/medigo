import { isRunningInExpoGo } from 'expo';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';

export const CUSTOMER_BACKGROUND_NOTIFICATION_TASK = 'ZIVIPLUS_CUSTOMER_BACKGROUND_PUSH_TASK';
export const ANDROID_CHANNEL_UPDATES = 'ziviplus-updates';
export const ANDROID_CHANNEL_URGENT = 'ziviplus-urgent';

export interface CustomerPushNavigationTarget {
  orderId?: string;
  notificationId?: string;
  eventType?: string;
  targetNav?: string;
  status?: string;
}

let handlerInstalled = false;
let taskRegistered = false;

export function isCustomerRemotePushSupported(): boolean {
  if (Platform.OS === 'web') return false;
  if (Platform.OS === 'android' && (isRunningInExpoGo() || Constants.executionEnvironment === 'storeClient')) {
    return false;
  }
  return true;
}

function getApiBase(): string {
  const extra = Constants.expoConfig?.extra as { apiUrl?: string } | undefined;
  return (extra?.apiUrl || 'http://10.0.2.2:3000/api').replace(/\/$/, '');
}

function asString(value: unknown): string | undefined {
  if (typeof value === 'string' && value.trim()) return value.trim();
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return undefined;
}

function extractRecord(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return {};
  return input as Record<string, unknown>;
}

function normalizeRemoteData(rawTaskData: unknown): Record<string, string> {
  const top = extractRecord(rawTaskData);
  const nestedNotification = extractRecord(top.notification);
  const nestedRequest = extractRecord(nestedNotification.request);
  const nestedContent = extractRecord(nestedRequest.content);
  const nestedData = extractRecord(top.data ?? nestedContent.data);

  const merged: Record<string, unknown> = {
    ...top,
    ...nestedData,
  };

  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(merged)) {
    const str = asString(value);
    if (str !== undefined) result[key] = str;
  }
  return result;
}

export function installCustomerForegroundNotificationHandler(): void {
  if (Platform.OS === 'web' || handlerInstalled) return;
  handlerInstalled = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: true,
      priority: Notifications.AndroidNotificationPriority.MAX,
    }),
  });
}

export async function ensureCustomerAndroidNotificationChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Promise.all([
    Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_UPDATES, {
      name: 'Order & Estimate Updates',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 200, 120, 200],
      lightColor: '#4BA00C',
      sound: 'default',
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    }),
    Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_URGENT, {
      name: 'Urgent Order & Delivery Alerts',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 300, 150, 300],
      lightColor: '#4BA00C',
      sound: 'default',
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      enableVibrate: true,
    }),
  ]);
}

if (isCustomerRemotePushSupported() && !TaskManager.isTaskDefined(CUSTOMER_BACKGROUND_NOTIFICATION_TASK)) {
  TaskManager.defineTask(CUSTOMER_BACKGROUND_NOTIFICATION_TASK, async ({ data, error }) => {
    if (error || !data) return;
    try {
      const normalized = normalizeRemoteData(data);
      const title = asString(normalized.title);
      const body = asString(normalized.body);
      if (!title && !body) return;

      const channelId = asString(normalized.channelId) || ANDROID_CHANNEL_UPDATES;
      await Notifications.scheduleNotificationAsync({
        content: {
          title: title || 'ZIVIPLUS',
          body: body || 'Open ZIVIPLUS to view the latest order update.',
          data: normalized,
          sound: 'default',
          priority:
            channelId === ANDROID_CHANNEL_URGENT
              ? Notifications.AndroidNotificationPriority.MAX
              : Notifications.AndroidNotificationPriority.HIGH,
        },
        trigger: Platform.OS === 'android' ? { channelId } : null,
      });
    } catch {
      // Background task must fail silently
    }
  });
}

export async function ensureCustomerBackgroundTaskRegistered(): Promise<void> {
  if (!isCustomerRemotePushSupported() || taskRegistered) return;
  try {
    const registered = await TaskManager.isTaskRegisteredAsync(CUSTOMER_BACKGROUND_NOTIFICATION_TASK);
    if (!registered) {
      await Notifications.registerTaskAsync(CUSTOMER_BACKGROUND_NOTIFICATION_TASK);
    }
    taskRegistered = true;
  } catch {
    // Non-fatal in Expo Go or unsupported runtimes
  }
}

export async function sendCustomerFcmTokenToBackend(authToken: string, fcmToken: string, apiBaseOverride?: string): Promise<boolean> {
  if (!authToken || !fcmToken) return false;
  const base = (apiBaseOverride || getApiBase()).replace(/\/$/, '');
  try {
    const response = await fetch(`${base}/notifications/push-token`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        token: fcmToken,
        platform: Platform.OS,
        appRole: 'CUSTOMER',
      }),
    });
    return response.ok;
  } catch {
    return false;
  }
}

export async function registerCustomerPushDeviceToken(authToken: string, apiBaseOverride?: string): Promise<string | null> {
  if (Platform.OS === 'web' || !authToken) return null;
  try {
    installCustomerForegroundNotificationHandler();
    await ensureCustomerAndroidNotificationChannels();
    if (!isCustomerRemotePushSupported()) return null;
    await ensureCustomerBackgroundTaskRegistered();

    const existingPerm = await Notifications.getPermissionsAsync();
    let finalStatus = existingPerm.status;
    if (finalStatus !== 'granted') {
      const requested = await Notifications.requestPermissionsAsync();
      finalStatus = requested.status;
    }
    if (finalStatus !== 'granted') return null;

    if (Platform.OS !== 'android') return null;
    const deviceToken = await Notifications.getDevicePushTokenAsync();
    const fcmToken = asString(deviceToken.data);
    if (!fcmToken) return null;

    const ok = await sendCustomerFcmTokenToBackend(authToken, fcmToken, apiBaseOverride);
    return ok ? fcmToken : null;
  } catch {
    return null;
  }
}

export async function unregisterCustomerPushDeviceToken(authToken: string, apiBaseOverride?: string): Promise<void> {
  if (!isCustomerRemotePushSupported() || !authToken) return;
  const base = (apiBaseOverride || getApiBase()).replace(/\/$/, '');
  try {
    if (Platform.OS !== 'android') return;
    const deviceToken = await Notifications.getDevicePushTokenAsync();
    const fcmToken = asString(deviceToken.data);
    if (!fcmToken) return;

    await fetch(`${base}/notifications/push-token`, {
      method: 'DELETE',
      headers: {
        Authorization: `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        token: fcmToken,
        platform: Platform.OS,
      }),
    });
  } catch {
    // Best-effort cleanup on logout
  }
}

export async function presentForegroundRemotePushIfNeeded(notification: Notifications.Notification): Promise<void> {
  if (Platform.OS === 'web') return;
  const content = notification.request.content;
  const trigger = notification.request.trigger as { type?: string } | null | undefined;
  if (trigger?.type !== 'push' || content.title) return;

  const data = extractRecord(content.data);
  const title = asString(data.title);
  const body = asString(data.body);
  if (!title && !body) return;

  const channelId = asString(data.channelId) || ANDROID_CHANNEL_UPDATES;
  await Notifications.scheduleNotificationAsync({
    content: {
      title: title || 'ZIVIPLUS',
      body: body || 'You have a new order update.',
      data,
      sound: 'default',
      priority:
        channelId === ANDROID_CHANNEL_URGENT
          ? Notifications.AndroidNotificationPriority.MAX
          : Notifications.AndroidNotificationPriority.HIGH,
    },
    trigger: Platform.OS === 'android' ? { channelId } : null,
  }).catch(() => {});
}

export function extractCustomerPushTarget(response: Notifications.NotificationResponse): CustomerPushNavigationTarget {
  const raw = extractRecord(response.notification.request.content.data);
  return {
    orderId: asString(raw.orderId),
    notificationId: asString(raw.notificationId),
    eventType: asString(raw.eventType),
    targetNav: asString(raw.targetNav),
    status: asString(raw.status),
  };
}

