import { Injectable, Logger } from '@nestjs/common';
import { GoogleAuth } from 'google-auth-library';
import { PrismaService } from './prisma.service';

export interface PushMessage {
  to: string; // Token
  title: string;
  body: string;
  channelId?: string;
  data?: Record<string, unknown>;
}

export interface PushDeliveryResult {
  provider: 'EXPO' | 'FCM' | 'DISABLED';
  success: boolean;
  providerId?: string;
  error?: string;
}

export interface PushNotificationProvider {
  sendPush(message: PushMessage): Promise<PushDeliveryResult>;
}

const FCM_SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';
const DEDUPE_TTL_MS = 30_000;

function normalizePrivateKey(raw?: string): string {
  if (!raw) return '';
  return raw.trim().replace(/^["']|["']$/g, '').replace(/\\n/g, '\n');
}

function stringifyPushData(
  title: string,
  body: string,
  channelId: string,
  data?: Record<string, unknown>,
): Record<string, string> {
  const out: Record<string, string> = {
    title,
    body,
    channelId,
  };
  if (data) {
    for (const [key, value] of Object.entries(data)) {
      if (value === undefined || value === null) continue;
      if (typeof value === 'string') {
        if (value.trim()) out[key] = value.trim();
      } else if (typeof value === 'number' || typeof value === 'boolean') {
        out[key] = String(value);
      } else {
        try {
          out[key] = JSON.stringify(value);
        } catch {
          // skip unserializable values
        }
      }
    }
  }
  return out;
}

@Injectable()
export class PushNotificationService {
  private readonly logger = new Logger(PushNotificationService.name);
  private auth: GoogleAuth | null = null;
  private cachedAuthKey = '';
  private readonly recentDispatchKeys = new Map<string, number>();

  constructor(private readonly db: PrismaService) {}

  private getFirebaseCredentials(): { projectId: string; clientEmail: string; privateKey: string } | null {
    const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
    if (rawJson) {
      try {
        const parsed = JSON.parse(rawJson) as {
          project_id?: string;
          client_email?: string;
          private_key?: string;
        };
        const projectId = parsed.project_id?.trim() || '';
        const clientEmail = parsed.client_email?.trim() || '';
        const privateKey = normalizePrivateKey(parsed.private_key);
        if (projectId && clientEmail && privateKey) {
          return { projectId, clientEmail, privateKey };
        }
      } catch {
        this.logger.warn('FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON.');
      }
    }

    const projectId = process.env.FIREBASE_PROJECT_ID?.trim() || '';
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim() || '';
    const privateKey = normalizePrivateKey(process.env.FIREBASE_PRIVATE_KEY);
    if (projectId && clientEmail && privateKey) {
      return { projectId, clientEmail, privateKey };
    }
    return null;
  }

  isFcmV1Configured(): boolean {
    return Boolean(this.getFirebaseCredentials());
  }

  private isDuplicateDispatch(dedupeKey?: string): boolean {
    if (!dedupeKey) return false;
    const now = Date.now();
    for (const [k, expiresAt] of this.recentDispatchKeys.entries()) {
      if (expiresAt <= now) this.recentDispatchKeys.delete(k);
    }
    const existing = this.recentDispatchKeys.get(dedupeKey);
    if (existing && existing > now) {
      return true;
    }
    this.recentDispatchKeys.set(dedupeKey, now + DEDUPE_TTL_MS);
    return false;
  }

  async registerToken(input: {
    userId?: string;
    partnerId?: string;
    customerId?: string;
    token: string;
    platform?: string;
  }) {
    const cleanToken = input.token.trim();
    if (!cleanToken) return null;

    const hasExplicitRole = Boolean(input.partnerId || input.customerId);
    return this.db.pushSubscription.upsert({
      where: { token: cleanToken },
      create: {
        token: cleanToken,
        userId: input.userId || null,
        partnerId: input.partnerId || null,
        customerId: input.customerId || null,
        platform: input.platform || 'expo',
      },
      update: {
        userId: input.userId || undefined,
        partnerId: input.partnerId ? input.partnerId : hasExplicitRole ? null : undefined,
        customerId: input.customerId ? input.customerId : hasExplicitRole ? null : undefined,
        platform: input.platform || undefined,
      },
    });
  }

  async unregisterToken(input: { userId?: string; token: string }) {
    const cleanToken = input.token.trim();
    if (!cleanToken) return { deleted: 0 };
    const result = await this.db.pushSubscription.deleteMany({
      where: input.userId ? { token: cleanToken, userId: input.userId } : { token: cleanToken },
    });
    return { deleted: result.count };
  }

  private async removeInvalidToken(token: string) {
    try {
      if (this.db?.pushSubscription?.deleteMany) {
        await this.db.pushSubscription.deleteMany({ where: { token } });
      }
    } catch {
      // ignore cleanup failure
    }
  }

  async sendToPartner(
    partnerId: string,
    title: string,
    body: string,
    data?: Record<string, unknown>,
    options?: { channelId?: string; dedupeKey?: string },
  ): Promise<PushDeliveryResult[]> {
    if (!partnerId) return [];
    const dedupeKey = options?.dedupeKey ? `partner:${partnerId}:${options.dedupeKey}` : undefined;
    if (this.isDuplicateDispatch(dedupeKey)) {
      return [{ provider: 'DISABLED', success: true, providerId: 'deduped' }];
    }
    const subs = await this.db.pushSubscription.findMany({ where: { partnerId } });
    if (!subs.length) {
      return [{ provider: 'DISABLED', success: false, error: 'No push tokens registered for this partner' }];
    }
    return Promise.all(
      subs.map((s) =>
        this.sendPush({
          to: s.token,
          title,
          body,
          channelId: options?.channelId || 'delivery-offers',
          data,
        }),
      ),
    );
  }

  async sendToCustomer(
    customerId: string,
    title: string,
    body: string,
    data?: Record<string, unknown>,
    options?: { channelId?: string; dedupeKey?: string },
  ): Promise<PushDeliveryResult[]> {
    if (!customerId) return [];
    const dedupeKey = options?.dedupeKey ? `customer:${customerId}:${options.dedupeKey}` : undefined;
    if (this.isDuplicateDispatch(dedupeKey)) {
      return [{ provider: 'DISABLED', success: true, providerId: 'deduped' }];
    }
    const subs = await this.db.pushSubscription.findMany({ where: { customerId } });
    if (!subs.length) {
      return [{ provider: 'DISABLED', success: false, error: 'No push tokens registered for this customer' }];
    }
    return Promise.all(
      subs.map((s) =>
        this.sendPush({
          to: s.token,
          title,
          body,
          channelId: options?.channelId || 'ziviplus-updates',
          data,
        }),
      ),
    );
  }

  async sendPush(message: PushMessage): Promise<PushDeliveryResult> {
    const token = message.to.trim();
    const isExpoToken = token.startsWith('ExponentPushToken[') || token.startsWith('ExpoPushToken[');
    const provider = (process.env.PUSH_NOTIFICATION_PROVIDER || 'disabled').toLowerCase();

    if (provider === 'expo') {
      return this.sendViaExpo(message);
    }

    if (this.isFcmV1Configured() && !isExpoToken) {
      return this.sendViaFcmV1(message);
    }

    if (provider === 'fcm') {
      return this.isFcmV1Configured() ? this.sendViaFcmV1(message) : this.sendViaLegacyFcm(message);
    }

    return {
      provider: 'DISABLED',
      success: false,
      error: 'Push notifications are disabled (PUSH_NOTIFICATION_PROVIDER is not configured or disabled).',
    };
  }

  private async sendViaFcmV1(message: PushMessage): Promise<PushDeliveryResult> {
    const creds = this.getFirebaseCredentials();
    if (!creds) {
      return {
        provider: 'FCM',
        success: false,
        error: 'Firebase Admin credentials are not configured.',
      };
    }

    const authKey = `${creds.projectId}:${creds.clientEmail}`;
    if (!this.auth || this.cachedAuthKey !== authKey) {
      this.auth = new GoogleAuth({
        credentials: {
          client_email: creds.clientEmail,
          private_key: creds.privateKey,
        },
        scopes: [FCM_SCOPE],
      });
      this.cachedAuthKey = authKey;
    }

    let accessToken: string | null | undefined;
    try {
      const client = await this.auth.getClient();
      const tokenRes = await client.getAccessToken();
      accessToken = typeof tokenRes === 'string' ? tokenRes : tokenRes?.token;
    } catch (cause) {
      const error = cause instanceof Error ? cause.message : String(cause);
      this.logger.warn(`Failed to acquire FCM OAuth token: ${error}`);
      return { provider: 'FCM', success: false, error };
    }
    if (!accessToken) {
      return { provider: 'FCM', success: false, error: 'FCM OAuth access token was empty.' };
    }

    const channelId = message.channelId || 'ziviplus-updates';
    const dataPayload = stringifyPushData(message.title, message.body, channelId, message.data);
    const endpoint = `https://fcm.googleapis.com/v1/projects/${creds.projectId}/messages:send`;

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: {
            token: message.to.trim(),
            data: dataPayload,
            android: {
              priority: 'HIGH',
              ttl: '86400s',
            },
          },
        }),
      });

      const rawText = await response.text();
      if (!response.ok) {
        if (
          rawText.includes('UNREGISTERED')
          || rawText.includes('INVALID_ARGUMENT')
          || rawText.includes('Requested entity was not found')
        ) {
          await this.removeInvalidToken(message.to.trim());
        } else {
          this.logger.warn(`FCM v1 push failed (${response.status}): ${rawText.slice(0, 220)}`);
        }
        return {
          provider: 'FCM',
          success: false,
          error: `FCM v1 HTTP error ${response.status}`,
        };
      }

      let messageName: string | undefined;
      try {
        const parsed = JSON.parse(rawText) as { name?: string };
        messageName = parsed.name;
      } catch {
        // ignore JSON parse failure
      }
      return {
        provider: 'FCM',
        success: true,
        providerId: messageName,
      };
    } catch (cause) {
      const error = cause instanceof Error ? cause.message : String(cause);
      this.logger.error(`FCM v1 push delivery error: ${error}`);
      return {
        provider: 'FCM',
        success: false,
        error,
      };
    }
  }

  private async sendViaExpo(message: PushMessage): Promise<PushDeliveryResult> {
    const token = message.to.trim();
    const isExpoToken = token.startsWith('ExponentPushToken[') || token.startsWith('ExpoPushToken[');
    if (!isExpoToken) {
      return {
        provider: 'EXPO',
        success: false,
        error: `Invalid Expo push token format: ${token}`,
      };
    }

    try {
      const accessToken = process.env.EXPO_ACCESS_TOKEN;
      const headers: Record<string, string> = {
        Accept: 'application/json',
        'Accept-encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      };
      if (accessToken && !accessToken.startsWith('replace-with')) {
        headers.Authorization = `Bearer ${accessToken}`;
      }

      const response = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          to: token,
          title: message.title,
          body: message.body,
          data: message.data,
          sound: 'default',
          channelId: message.channelId,
        }),
      });

      const json = (await response.json()) as { data?: { status: string; id?: string; message?: string; details?: { error?: string } } };
      if (!response.ok || json.data?.status === 'error') {
        const error = json.data?.message || `Expo push HTTP error ${response.status}`;
        if (json.data?.details?.error === 'DeviceNotRegistered') {
          await this.removeInvalidToken(token);
        }
        this.logger.warn(`Expo push failed: ${error}`);
        return {
          provider: 'EXPO',
          success: false,
          error,
        };
      }

      return {
        provider: 'EXPO',
        success: true,
        providerId: json.data?.id,
      };
    } catch (cause) {
      const error = cause instanceof Error ? cause.message : String(cause);
      this.logger.error(`Expo push delivery error: ${error}`);
      return {
        provider: 'EXPO',
        success: false,
        error,
      };
    }
  }

  private async sendViaLegacyFcm(message: PushMessage): Promise<PushDeliveryResult> {
    const serverKey = process.env.FCM_SERVER_KEY;
    if (!serverKey || serverKey.startsWith('replace-with')) {
      const error = 'FCM_SERVER_KEY is missing or unconfigured. Push notification was not sent.';
      this.logger.warn(error);
      return {
        provider: 'FCM',
        success: false,
        error,
      };
    }

    try {
      const response = await fetch('https://fcm.googleapis.com/fcm/send', {
        method: 'POST',
        headers: {
          Authorization: `key=${serverKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          to: message.to,
          notification: {
            title: message.title,
            body: message.body,
          },
          data: message.data,
        }),
      });

      const json = (await response.json()) as { success?: number; results?: Array<{ message_id?: string; error?: string }> };
      if (!response.ok || !json.success) {
        const error = json.results?.[0]?.error || `FCM HTTP error ${response.status}`;
        if (error === 'NotRegistered' || error === 'InvalidRegistration') {
          await this.removeInvalidToken(message.to.trim());
        }
        this.logger.warn(`FCM push failed: ${error}`);
        return {
          provider: 'FCM',
          success: false,
          error,
        };
      }

      return {
        provider: 'FCM',
        success: true,
        providerId: json.results?.[0]?.message_id,
      };
    } catch (cause) {
      const error = cause instanceof Error ? cause.message : String(cause);
      this.logger.error(`FCM push delivery error: ${error}`);
      return {
        provider: 'FCM',
        success: false,
        error,
      };
    }
  }
}
