import { isRunningInExpoGo } from 'expo';
import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { apiBase } from './api';

export const DELIVERY_BACKGROUND_NOTIFICATION_TASK = 'ZIVIPLUS_DELIVERY_BACKGROUND_PUSH_TASK';
export const ANDROID_CHANNEL_DELIVERY_OFFERS = 'delivery-offers';
export const ANDROID_CHANNEL_DELIVERY_UPDATES = 'delivery-updates';

export interface DeliveryPushNavigationTarget {
  orderId?: string;
  notificationId?: string;
  eventType?: string;
  tab?: string;
}

let handlerInstalled = false;
let taskRegistered = false;

export function isDeliveryRemotePushSupported(): boolean {
  if (Platform.OS === 'web') return false;
  if (Platform.OS === 'android' && (isRunningInExpoGo() || Constants.executionEnvironment === 'storeClient')) {
    return false;
  }
  return true;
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

export function installDeliveryForegroundNotificationHandler(): void {
  if (Platform.OS === 'web' || handlerInstalled) return;
  handlerInstalled = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
      priority: Notifications.AndroidNotificationPriority.MAX,
    }),
  });
}

export async function ensureDeliveryAndroidNotificationChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Promise.all([
    Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_DELIVERY_OFFERS, {
      name: 'Delivery Assignments & Offers',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 300, 150, 300],
      lightColor: '#087D83',
      sound: 'default',
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      enableVibrate: true,
    }),
    Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_DELIVERY_UPDATES, {
      name: 'Delivery Updates',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 200, 120, 200],
      lightColor: '#087D83',
      sound: 'default',
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    }),
  ]);
}

if (isDeliveryRemotePushSupported() && !TaskManager.isTaskDefined(DELIVERY_BACKGROUND_NOTIFICATION_TASK)) {
  TaskManager.defineTask(DELIVERY_BACKGROUND_NOTIFICATION_TASK, async ({ data, error }) => {
    if (error || !data) return;
    try {
      const normalized = normalizeRemoteData(data);
      const title = asString(normalized.title);
      const body = asString(normalized.body);
      if (!title && !body) return;

      const channelId = asString(normalized.channelId) || ANDROID_CHANNEL_DELIVERY_OFFERS;
      await Notifications.scheduleNotificationAsync({
        content: {
          title: title || 'ZIVIPLUS Delivery',
          body: body || 'Open ZIVIPLUS Delivery for your latest assignment.',
          data: normalized,
          sound: 'default',
          priority:
            channelId === ANDROID_CHANNEL_DELIVERY_OFFERS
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

export async function ensureDeliveryBackgroundTaskRegistered(): Promise<void> {
  if (!isDeliveryRemotePushSupported() || taskRegistered) return;
  try {
    const registered = await TaskManager.isTaskRegisteredAsync(DELIVERY_BACKGROUND_NOTIFICATION_TASK);
    if (!registered) {
      await Notifications.registerTaskAsync(DELIVERY_BACKGROUND_NOTIFICATION_TASK);
    }
    taskRegistered = true;
  } catch {
    // Non-fatal in unsupported runtimes
  }
}

export async function sendDeliveryFcmTokenToBackend(authToken: string, fcmToken: string): Promise<boolean> {
  if (!authToken || !fcmToken) return false;
  try {
    const response = await fetch(`${apiBase}/notifications/push-token`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${authToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        token: fcmToken,
        platform: Platform.OS,
        appRole: 'DELIVERY',
      }),
    });
    return response.ok;
  } catch {
    return false;
  }
}

export async function registerDeliveryPushDeviceToken(authToken: string): Promise<string | null> {
  if (Platform.OS === 'web' || !authToken) return null;
  try {
    installDeliveryForegroundNotificationHandler();
    await ensureDeliveryAndroidNotificationChannels();
    if (!isDeliveryRemotePushSupported()) return null;
    await ensureDeliveryBackgroundTaskRegistered();

    let permission = await Notifications.getPermissionsAsync();
    if (!permission.granted && permission.canAskAgain) {
      permission = await Notifications.requestPermissionsAsync();
    }
    if (!permission.granted) return null;

    if (Platform.OS !== 'android') return null;
    const deviceToken = await Notifications.getDevicePushTokenAsync();
    const fcmToken = asString(deviceToken.data);
    if (!fcmToken) return null;

    const ok = await sendDeliveryFcmTokenToBackend(authToken, fcmToken);
    return ok ? fcmToken : null;
  } catch {
    return null;
  }
}

export async function unregisterDeliveryPushDeviceToken(authToken: string): Promise<void> {
  if (!isDeliveryRemotePushSupported() || !authToken) return;
  try {
    if (Platform.OS !== 'android') return;
    const deviceToken = await Notifications.getDevicePushTokenAsync();
    const fcmToken = asString(deviceToken.data);
    if (!fcmToken) return;

    await fetch(`${apiBase}/notifications/push-token`, {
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

export async function presentForegroundDeliveryPushIfNeeded(notification: Notifications.Notification): Promise<void> {
  if (Platform.OS === 'web') return;
  const content = notification.request.content;
  const trigger = notification.request.trigger as { type?: string } | null | undefined;
  if (trigger?.type !== 'push' || content.title) return;

  const data = extractRecord(content.data);
  const title = asString(data.title);
  const body = asString(data.body);
  if (!title && !body) return;

  const channelId = asString(data.channelId) || ANDROID_CHANNEL_DELIVERY_OFFERS;
  await Notifications.scheduleNotificationAsync({
    content: {
      title: title || 'ZIVIPLUS Delivery',
      body: body || 'You have a new delivery update.',
      data,
      sound: 'default',
      priority:
        channelId === ANDROID_CHANNEL_DELIVERY_OFFERS
          ? Notifications.AndroidNotificationPriority.MAX
          : Notifications.AndroidNotificationPriority.HIGH,
    },
    trigger: Platform.OS === 'android' ? { channelId } : null,
  }).catch(() => {});
}

export function extractDeliveryPushTarget(response: Notifications.NotificationResponse): DeliveryPushNavigationTarget {
  const raw = extractRecord(response.notification.request.content.data);
  return {
    orderId: asString(raw.orderId) || asString(raw.resourceId),
    notificationId: asString(raw.notificationId),
    eventType: asString(raw.eventType),
    tab: asString(raw.tab),
  };
}

