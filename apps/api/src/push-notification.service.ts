import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from './prisma.service';

export interface PushMessage {
  to: string; // Token
  title: string;
  body: string;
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

@Injectable()
export class PushNotificationService {
  private readonly logger = new Logger(PushNotificationService.name);

  constructor(private readonly db: PrismaService) {}

  async registerToken(input: {
    userId?: string;
    partnerId?: string;
    customerId?: string;
    token: string;
    platform?: string;
  }) {
    const cleanToken = input.token.trim();
    if (!cleanToken) return null;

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
        partnerId: input.partnerId || undefined,
        customerId: input.customerId || undefined,
        platform: input.platform || undefined,
      },
    });
  }

  async sendToPartner(partnerId: string, title: string, body: string, data?: Record<string, unknown>): Promise<PushDeliveryResult[]> {
    const subs = await this.db.pushSubscription.findMany({ where: { partnerId } });
    if (!subs.length) {
      return [{ provider: 'DISABLED', success: false, error: 'No push tokens registered for this partner' }];
    }
    return Promise.all(subs.map((s) => this.sendPush({ to: s.token, title, body, data })));
  }

  async sendToCustomer(customerId: string, title: string, body: string, data?: Record<string, unknown>): Promise<PushDeliveryResult[]> {
    const subs = await this.db.pushSubscription.findMany({ where: { customerId } });
    if (!subs.length) {
      return [{ provider: 'DISABLED', success: false, error: 'No push tokens registered for this customer' }];
    }
    return Promise.all(subs.map((s) => this.sendPush({ to: s.token, title, body, data })));
  }

  async sendPush(message: PushMessage): Promise<PushDeliveryResult> {
    const provider = (process.env.PUSH_NOTIFICATION_PROVIDER || 'disabled').toLowerCase();

    if (provider === 'expo') {
      return this.sendViaExpo(message);
    }

    if (provider === 'fcm') {
      return this.sendViaFcm(message);
    }

    return {
      provider: 'DISABLED',
      success: false,
      error: 'Push notifications are disabled (PUSH_NOTIFICATION_PROVIDER is not configured or disabled).',
    };
  }

  private async sendViaExpo(message: PushMessage): Promise<PushDeliveryResult> {
    const token = message.to.trim();
    // Validate Expo push token format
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
        'Accept': 'application/json',
        'Accept-encoding': 'gzip, deflate',
        'Content-Type': 'application/json',
      };
      if (accessToken && !accessToken.startsWith('replace-with')) {
        headers['Authorization'] = `Bearer ${accessToken}`;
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
        }),
      });

      const json = await response.json() as { data?: { status: string; id?: string; message?: string } };
      if (!response.ok || json.data?.status === 'error') {
        const error = json.data?.message || `Expo push HTTP error ${response.status}`;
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

  private async sendViaFcm(message: PushMessage): Promise<PushDeliveryResult> {
    const serverKey = process.env.FCM_SERVER_KEY;
    // Do not fabricate provider delivery success when credentials are absent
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
          'Authorization': `key=${serverKey}`,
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

      const json = await response.json() as { success?: number; results?: Array<{ message_id?: string; error?: string }> };
      if (!response.ok || !json.success) {
        const error = json.results?.[0]?.error || `FCM HTTP error ${response.status}`;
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

