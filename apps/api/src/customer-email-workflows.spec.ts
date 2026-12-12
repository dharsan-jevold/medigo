import { AppController } from './app.controller';

describe('customer welcome email workflows', () => {
  const request = { ip: '127.0.0.1', headers: {}, user: { sub: 'user-1' } };

  function controllerWith(db: any, email: any) {
    const messaging = { consumeEmailVerification: jest.fn().mockResolvedValue(undefined) };
    const controller = new AppController(db, {} as any, {} as any, {} as any, {} as any, messaging as any);
    (controller as any).transactionalEmail = email;
    (controller as any).issueSessionToken = jest.fn().mockResolvedValue('session-token');
    (controller as any).issueGoogleSession = jest.fn().mockResolvedValue({ accessToken: 'google-session', user: { id: 'user-1', email: 'test@example.com' } });
    return { controller, messaging };
  }

  it('queues one welcome email after verified normal signup without blocking access on delivery failure', async () => {
    const db: any = {
      user: { findUnique: jest.fn().mockResolvedValue(null), create: jest.fn().mockResolvedValue({ id: 'user-1', email: 'test@example.com', role: 'CUSTOMER', customerId: 'customer-1', passwordHash: 'hash' }) },
      customer: { findUnique: jest.fn().mockResolvedValue(null), create: jest.fn().mockResolvedValue({ id: 'customer-1' }) },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
      $transaction: jest.fn(async (callback: any) => callback(db)),
    };
    const email = { sendWelcomeEmail: jest.fn().mockRejectedValue(new Error('SMTP temporarily unavailable')) };
    const { controller, messaging } = controllerWith(db, email);
    const result = await controller.signup({ email: 'TEST@example.com', name: 'Test Customer', phone: '9876543210', password: 'safe-password', emailVerificationToken: 'verified-token' } as any, request as any);
    expect(result).toMatchObject({ pendingApproval: false, accessToken: 'session-token' });
    expect(messaging.consumeEmailVerification).toHaveBeenCalledWith('verified-token', 'test@example.com', 'PUBLIC_REGISTRATION', db);
    expect(email.sendWelcomeEmail).toHaveBeenCalledTimes(1);
    expect(email.sendWelcomeEmail).toHaveBeenCalledWith({ userId: 'user-1', email: 'test@example.com', name: 'Test Customer' });
  });

  it('queues welcome only for a new Google customer, not subsequent Google login', async () => {
    const user = { id: 'user-1', email: 'test@example.com', role: 'CUSTOMER', active: true, passwordHash: 'hash', customerId: 'customer-1', avatarUrl: null };
    const db: any = {
      user: { findUnique: jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(null).mockResolvedValue(user), create: jest.fn().mockResolvedValue(user) },
      customer: { create: jest.fn().mockResolvedValue({ id: 'customer-1' }), findUnique: jest.fn().mockResolvedValue({ name: 'Test Customer', phone: null }) },
      address: { count: jest.fn().mockResolvedValue(0) },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
      $transaction: jest.fn(async (callback: any) => callback(db)),
    };
    const email = { sendWelcomeEmail: jest.fn().mockResolvedValue({ sent: true }) };
    const { controller } = controllerWith(db, email);
    (controller as any).verifyGoogleIdentity = jest.fn().mockResolvedValue({ sub: 'google-1', email: 'test@example.com', name: 'Test Customer', authoritative: true });
    await expect(controller.googleLogin({ idToken: 'test-token' } as any, request as any)).resolves.toMatchObject({ accessToken: 'google-session' });
    await expect(controller.googleLogin({ idToken: 'test-token' } as any, request as any)).resolves.toMatchObject({ accessToken: 'google-session' });
    expect(email.sendWelcomeEmail).toHaveBeenCalledTimes(1);
    expect(email.sendWelcomeEmail).toHaveBeenCalledWith({ userId: 'user-1', email: 'test@example.com', name: 'Test Customer' });
  });

  it('does not queue welcome when Google signs in and links an existing customer', async () => {
    const user = { id: 'user-1', email: 'test@example.com', role: 'CUSTOMER', active: true, passwordHash: 'hash', customerId: 'customer-1', avatarUrl: null, googleSub: null };
    const db: any = {
      user: { findUnique: jest.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(user), update: jest.fn().mockResolvedValue(user) },
      customer: { findUnique: jest.fn().mockResolvedValue({ name: 'Test Customer', phone: null }) },
      address: { count: jest.fn().mockResolvedValue(1) },
      auditLog: { create: jest.fn().mockResolvedValue({}) },
      $transaction: jest.fn(async (callback: any) => callback(db)),
    };
    const email = { sendWelcomeEmail: jest.fn() };
    const { controller } = controllerWith(db, email);
    (controller as any).verifyGoogleIdentity = jest.fn().mockResolvedValue({ sub: 'google-1', email: 'test@example.com', name: 'Test Customer', authoritative: true });
    await controller.googleLogin({ idToken: 'test-token' } as any, request as any);
    expect(db.user.update).toHaveBeenCalledTimes(1);
    expect(email.sendWelcomeEmail).not.toHaveBeenCalled();
  });
});
