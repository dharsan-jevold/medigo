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
        customerId: null,
        platform: 'expo',
      },
    });
  });

  it('prevents duplicate pushes within the dedupe window', async () => {
    process.env.PUSH_NOTIFICATION_PROVIDER = 'expo';
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: true,
      json: async () => ({ data: { status: 'ok', id: 'expo-1' } }),
    } as any);
    const db: any = {
      pushSubscription: {
        findMany: jest.fn().mockResolvedValue([{ token: 'ExponentPushToken[abc123456]' }]),
      },
    };
    const service = new PushNotificationService(db);

    const first = await service.sendToCustomer('cust-1', 'Order Confirmed', 'Preparing', { orderId: 'ord-1' }, { dedupeKey: 'ord-1:ORDER_PREPARING' });
    const second = await service.sendToCustomer('cust-1', 'Order Confirmed', 'Preparing', { orderId: 'ord-1' }, { dedupeKey: 'ord-1:ORDER_PREPARING' });

    expect(first[0].success).toBe(true);
    expect(second[0].providerId).toBe('deduped');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    fetchMock.mockRestore();
  });

  it('removes invalid FCM tokens when FCM v1 returns UNREGISTERED', async () => {
    process.env.FIREBASE_PROJECT_ID = 'ziviplus-cde9d';
    process.env.FIREBASE_CLIENT_EMAIL = 'firebase-adminsdk@ziviplus-cde9d.iam.gserviceaccount.com';
    process.env.FIREBASE_PRIVATE_KEY = '-----BEGIN PRIVATE KEY-----\nTEST\n-----END PRIVATE KEY-----\n';

    const db: any = {
      pushSubscription: {
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const service = new PushNotificationService(db);
    (service as any).auth = {
      getClient: jest.fn().mockResolvedValue({
        getAccessToken: jest.fn().mockResolvedValue({ token: 'mock-oauth-token' }),
      }),
    };
    (service as any).cachedAuthKey = 'ziviplus-cde9d:firebase-adminsdk@ziviplus-cde9d.iam.gserviceaccount.com';

    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue({
      ok: false,
      status: 404,
      text: async () => JSON.stringify({ error: { status: 'NOT_FOUND', details: [{ errorCode: 'UNREGISTERED' }] } }),
    } as any);

    const result = await service.sendPush({
      to: 'fcm-stale-token-123',
      title: 'Order Delivered',
      body: 'Delivered',
    });

    expect(result.provider).toBe('FCM');
    expect(result.success).toBe(false);
    expect(db.pushSubscription.deleteMany).toHaveBeenCalledWith({
      where: { token: 'fcm-stale-token-123' },
    });
    fetchMock.mockRestore();
  });
});

