import { PushNotificationService } from './push-notification.service';

describe('PushNotificationService', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('returns disabled provider status when push notifications are unconfigured', async () => {
    delete process.env.PUSH_NOTIFICATION_PROVIDER;
    const db: any = {};
    const service = new PushNotificationService(db);
    const result = await service.sendPush({
      to: 'ExpoPushToken[xxxxxxxxxxxxxxxxxxxxxx]',
      title: 'Order update',
      body: 'Your medicine is on the way',
    });
    expect(result.provider).toBe('DISABLED');
    expect(result.success).toBe(false);
  });

  it('rejects invalid Expo token format without sending request', async () => {
    process.env.PUSH_NOTIFICATION_PROVIDER = 'expo';
    const db: any = {};
    const service = new PushNotificationService(db);
    const result = await service.sendPush({
      to: 'invalid-token-123',
      title: 'Test',
      body: 'Body',
    });
    expect(result.provider).toBe('EXPO');
    expect(result.success).toBe(false);
    expect(result.error).toContain('Invalid Expo push token format');
  });

  it('does not fabricate FCM delivery success when server key is absent', async () => {
    process.env.PUSH_NOTIFICATION_PROVIDER = 'fcm';
    delete process.env.FCM_SERVER_KEY;
    const db: any = {};
    const service = new PushNotificationService(db);
    const result = await service.sendPush({
      to: 'fcm-device-token',
      title: 'Test',
      body: 'Body',
    });
    expect(result.provider).toBe('FCM');
    expect(result.success).toBe(false);
    expect(result.error).toContain('FCM_SERVER_KEY is missing');
  });

  it('persists and updates push subscriptions in database', async () => {
    const db: any = {
      pushSubscription: {
        upsert: jest.fn().mockResolvedValue({ id: 'sub-1', token: 'token-abc' }),
      },
    };
    const service = new PushNotificationService(db);
    const sub = await service.registerToken({
      partnerId: 'partner-1',
      token: 'ExponentPushToken[abc123456]',
      platform: 'expo',
    });
    expect(sub).toEqual({ id: 'sub-1', token: 'token-abc' });
    expect(db.pushSubscription.upsert).toHaveBeenCalledWith({
      where: { token: 'ExponentPushToken[abc123456]' },
      create: {
        token: 'ExponentPushToken[abc123456]',
        userId: null,
        partnerId: 'partner-1',
        customerId: null,
        platform: 'expo',
      },
      update: {
        userId: undefined,
        partnerId: 'partner-1',
        customerId: undefined,
        platform: 'expo',
      },
    });
  });
});

