import { HttpException, UnauthorizedException } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { PartnerMessagingService } from './partner-messaging.service';
import { TransactionalEmailService, renderZiviPlusEmailTemplate } from './transactional-email.service';

jest.mock('nodemailer', () => ({
  createTransport: jest.fn(),
}));

describe('ZiviPlus Transactional Emails (All 11 Notifications)', () => {
  const originalEnv = { ...process.env };
  let sendMailMock: jest.Mock;
  let verifyMock: jest.Mock;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env = {
      ...originalEnv,
      SMTP_HOST: 'smtp.resend.com',
      SMTP_PORT: '465',
      SMTP_SECURE: 'true',
      SMTP_USER: 'resend',
      SMTP_PASSWORD: 'test-smtp-password',
      SMTP_FROM: 'ZiviPlus <noreply@ziviplus.com>',
      SMTP_REPLY_TO: 'support@ziviplus.com',
      CUSTOMER_WEB_URL: 'https://ziviplus.com',
      JWT_SECRET: 'test-jwt-secret-for-unit-tests',
    };
    sendMailMock = jest.fn().mockResolvedValue({
      messageId: '<msg-zivi-1@resend.dev>',
      accepted: ['asha@example.com'],
      rejected: [],
      response: '250 2.0.0 OK',
    });
    verifyMock = jest.fn().mockResolvedValue(true);
    (nodemailer.createTransport as jest.Mock).mockReturnValue({
      sendMail: sendMailMock,
      verify: verifyMock,
    });
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  function createMockDb(overrides: Partial<any> = {}) {
    const sentKeys = new Set<string>();
    const defaultOrder = {
      id: 'ord-1',
      publicId: 'ZV-2026-1001',
      finalTotal: 450,
      paymentMethod: 'ONLINE',
      paymentStatus: 'PAID',
      paymentRef: 'TXN_998877',
      updatedAt: new Date('2026-12-09T10:00:00.000Z'),
      customer: {
        name: 'Asha Sharma',
        users: [{ id: 'user-1', email: 'asha@example.com' }],
      },
      estimates: [{ version: 2, customerTotal: 450, total: 450 }],
    };

    const db: any = {
      order: {
        findUnique: jest.fn().mockResolvedValue(defaultOrder),
      },
      user: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'user-1',
          email: 'asha@example.com',
          customer: { name: 'Asha Sharma' },
        }),
        update: jest.fn().mockResolvedValue({ id: 'user-1' }),
      },
      authSession: {
        updateMany: jest.fn().mockResolvedValue({ count: 2 }),
      },
      auditLog: {
        findFirst: jest.fn().mockImplementation(async ({ where }: any) => {
          return sentKeys.has(where?.resourceId) ? { id: 'existing-log' } : null;
        }),
        create: jest.fn().mockImplementation(async ({ data }: any) => {
          if (data?.action === 'TRANSACTIONAL_EMAIL_SENT' && data?.resourceId) {
            sentKeys.add(data.resourceId);
          }
          return { id: 'audit-1', ...data };
        }),
      },
      $queryRaw: jest.fn(),
      $executeRaw: jest.fn().mockResolvedValue(1),
      $transaction: jest.fn(async (cb: any) => cb(db)),
      ...overrides,
    };

    return db;
  }

  it('escapes customer data and keeps the shared template safe for email clients', () => {
    const { html } = renderZiviPlusEmailTemplate({
      preheader: 'Test', badgeText: 'Payment Failed', title: 'Payment Failed',
      greeting: 'Hello <script>alert(1)</script>,', paragraphs: ['Order details'],
      details: [{ label: 'Order ID', value: 'ORDER-<1>' }],
      ctaLabel: 'Retry Payment', ctaUrl: 'https://ziviplus.com/orders/ORDER-1/quote?x="test"',
    });
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).not.toContain('<script>');
    expect(html).toContain('https://ziviplus.com/medigo-logo.png');
    expect(html).toContain('alt="ZiviPlus scooter mascot"');
    expect(html).toContain('table-layout:fixed');
    expect(html).toContain('width:100%');
    expect(html).toContain('x=&quot;test&quot;');
  });

  it('uses the customer web port for local links when only the shared base URL is configured', () => {
    delete process.env.CUSTOMER_WEB_URL;
    process.env.PUBLIC_BASE_URL = 'http://localhost:5173';
    const service = new TransactionalEmailService(createMockDb());
    expect(service.getCustomerAppUrl()).toBe('http://localhost:5176');
  });

  it('1. sends OTP verification email with actual expiry time, sender, reply-to, and ZiviPlus branding', async () => {
    const db = createMockDb();
    db.$queryRaw
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ count: 0n }]);

    const messaging = new PartnerMessagingService(db, { sign: jest.fn(), verify: jest.fn() } as any);
    await messaging.onModuleInit();

    const result = await messaging.sendEmailOtp('Asha@Example.com', 'PUBLIC_REGISTRATION');

    expect(result.messageId).toBe('<msg-zivi-1@resend.dev>');
    expect(result.accepted).toContain('asha@example.com');
    expect(sendMailMock).toHaveBeenCalledTimes(1);
    const mail = sendMailMock.mock.calls[0][0];
    expect(mail.from).toBe('ZiviPlus <noreply@ziviplus.com>');
    expect(mail.replyTo).toBe('support@ziviplus.com');
    expect(mail.to).toBe('asha@example.com');
    expect(mail.html).toContain('ZIVIPLUS');
    expect(mail.html).toContain('https://ziviplus.com/medigo-logo.png');
    expect(mail.html).toContain('support@ziviplus.com');
    expect(mail.html).toContain('5 minutes');
    expect(mail.text).toMatch(/Expires At:/);
  });

  it('2. sends Welcome email after customer registration and deduplicates repeats', async () => {
    const db = createMockDb();
    const service = new TransactionalEmailService(db);
    await service.onModuleInit();

    const first = await service.sendWelcomeEmail({
      userId: 'user-1',
      email: 'asha@example.com',
      name: 'Asha Sharma',
    });
    const second = await new TransactionalEmailService(db).sendWelcomeEmail({
      userId: 'user-1',
      email: 'asha@example.com',
      name: 'Asha Sharma',
    });

    expect(first.sent).toBe(true);
    expect(second).toEqual({ sent: false, deduped: true });
    expect(sendMailMock).toHaveBeenCalledTimes(1);
    const mail = sendMailMock.mock.calls[0][0];
    expect(mail.subject).toContain('Welcome to ZiviPlus');
    expect(mail.html).toContain('Hello Asha Sharma,');
    expect(mail.html).toContain('Get Started');
    expect(mail.html).toContain('https://ziviplus.com/dashboard');
    expect(mail.html).toContain('https://ziviplus.com/medigo-logo.png');
    expect(mail.html).toContain('ZIVIPLUS');
    expect(mail.html).toContain('support@ziviplus.com');
    expect(db.$queryRaw).toHaveBeenCalled();
    const realNodemailer = jest.requireActual<typeof nodemailer>('nodemailer');
    const raw = await realNodemailer.createTransport({ streamTransport: true, buffer: true }).sendMail(mail);
    const mime = raw.message.toString();
    expect(mime).toContain('Content-Type: multipart/alternative');
    expect(mime).toContain('Content-Type: text/html');
  });

  it('retries a temporary SMTP rejection once and records the successful send', async () => {
    const temporary = Object.assign(new Error('Try again'), { responseCode: 451 });
    sendMailMock.mockRejectedValueOnce(temporary);
    const service = new TransactionalEmailService(createMockDb());
    const result = await service.sendWelcomeEmail({ userId: 'user-retry', email: 'asha@example.com', name: 'Asha' });
    expect(result.sent).toBe(true);
    expect(sendMailMock).toHaveBeenCalledTimes(2);
  });

  it('does not retry an ambiguous SMTP timeout that could have been accepted', async () => {
    sendMailMock.mockRejectedValueOnce(Object.assign(new Error('Timed out'), { code: 'ETIMEDOUT' }));
    const service = new TransactionalEmailService(createMockDb());
    const result = await service.sendWelcomeEmail({ userId: 'user-timeout', email: 'asha@example.com', name: 'Asha' });
    expect(result.sent).toBe(false);
    expect(sendMailMock).toHaveBeenCalledTimes(1);
  });

  it('3. sends Quotation Ready email without exposing prescription images or sensitive medical items', async () => {
    const db = createMockDb();
    const service = new TransactionalEmailService(db);
    await service.onModuleInit();

    const res = await service.sendQuotationReadyEmail('ord-1', 2);

    expect(res.sent).toBe(true);
    const mail = sendMailMock.mock.calls[0][0];
    expect(mail.subject).toContain('Quotation Ready');
    expect(mail.html).toContain('ZV-2026-1001');
    expect(mail.html).toContain('₹450.00');
    expect(mail.html).toContain('Review Quote');
    expect(mail.html).toContain('/orders/ZV-2026-1001/quote');
    expect(mail.html).not.toContain('prescription');
  });

  it('4. sends Order Confirmation email for COD orders without marking them paid', async () => {
    const db = createMockDb({
      order: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'ord-cod',
          publicId: 'ZV-2026-1002',
          finalTotal: 320,
          paymentMethod: 'COD',
          paymentStatus: 'COD_PENDING',
          paymentRef: null,
          updatedAt: new Date('2026-12-09T10:15:00.000Z'),
          customer: {
            name: 'Ramesh Rao',
            users: [{ id: 'user-2', email: 'ramesh@example.com' }],
          },
          estimates: [{ version: 1, customerTotal: 320, total: 320 }],
        }),
      },
    });
    const service = new TransactionalEmailService(db);
    await service.onModuleInit();

    const confirmRes = await service.sendOrderConfirmationEmail('ord-cod');
    const paidGuardRes = await service.sendPaymentSuccessfulEmail('ord-cod');

    expect(confirmRes.sent).toBe(true);
    expect(paidGuardRes.sent).toBe(false);
    expect(paidGuardRes.error).toContain('not marked PAID');
    expect(sendMailMock).toHaveBeenCalledTimes(1);
    const mail = sendMailMock.mock.calls[0][0];
    expect(mail.subject).toContain('Order Confirmed');
    expect(mail.html).toContain('Cash on Delivery (Pay upon delivery)');
    expect(mail.html).toContain('ZV-2026-1002');
    expect(mail.html).toContain('/orders/ZV-2026-1002/tracking');
  });

  it('5. sends Payment Successful email with Order ID, paid amount, and transaction reference', async () => {
    const db = createMockDb();
    const service = new TransactionalEmailService(db);
    await service.onModuleInit();

    const res = await service.sendPaymentSuccessfulEmail('ord-1', 'TXN_998877');

    expect(res.sent).toBe(true);
    const mail = sendMailMock.mock.calls[0][0];
    expect(mail.subject).toContain('Payment Successful');
    expect(mail.html).toContain('ZV-2026-1001');
    expect(mail.html).toContain('₹450.00');
    expect(mail.html).toContain('TXN_998877');
    expect(mail.html).toContain('View Receipt');
    expect(mail.html).toContain('/payments/ZV-2026-1001');
  });

  it('6. sends Payment Failed email with Order ID and Retry Payment button', async () => {
    const db = createMockDb();
    const service = new TransactionalEmailService(db);
    await service.onModuleInit();

    const res = await service.sendPaymentFailedEmail('ord-1', 'attempt-1');

    expect(res.sent).toBe(true);
    const mail = sendMailMock.mock.calls[0][0];
    expect(mail.subject).toContain('Payment Failed');
    expect(mail.html).toContain('ZV-2026-1001');
    expect(mail.html).toContain('Retry Payment');
    expect(mail.html).toContain('/orders/ZV-2026-1001/quote');
  });

  it('7. sends Order Delivered email with Order ID and completion details', async () => {
    const db = createMockDb();
    const service = new TransactionalEmailService(db);
    await service.onModuleInit();

    const res = await service.sendOrderDeliveredEmail('ord-1');

    expect(res.sent).toBe(true);
    const mail = sendMailMock.mock.calls[0][0];
    expect(mail.subject).toContain('Order Delivered');
    expect(mail.html).toContain('ZV-2026-1001');
    expect(mail.html).toContain('successfully delivered');
    expect(mail.html).toContain('/orders/ZV-2026-1001');
  });

  it('8. sends Order Cancelled email with Order ID and cancellation confirmation', async () => {
    const db = createMockDb();
    const service = new TransactionalEmailService(db);
    await service.onModuleInit();

    const res = await service.sendOrderCancelledEmail('ord-1', 'Requested by customer');

    expect(res.sent).toBe(true);
    const mail = sendMailMock.mock.calls[0][0];
    expect(mail.subject).toContain('Order Cancelled');
    expect(mail.html).toContain('ZV-2026-1001');
    expect(mail.html).toContain('Requested by customer');
    expect(mail.html).toContain('View Cancellation');
  });

  it('9. sends Refund Completed email with refunded amount and refund reference', async () => {
    const db = createMockDb();
    const service = new TransactionalEmailService(db);
    await service.onModuleInit();

    const res = await service.sendRefundCompletedEmail('ord-1', 450, 'RFND_445566');

    expect(res.sent).toBe(true);
    const mail = sendMailMock.mock.calls[0][0];
    expect(mail.subject).toContain('Refund Completed');
    expect(mail.html).toContain('ZV-2026-1001');
    expect(mail.html).toContain('₹450.00');
    expect(mail.html).toContain('RFND_445566');
    expect(mail.html).toContain('/payments/ZV-2026-1001');
  });

  it('10. sends Forgot Password email with single-use expiry link, prevents account enumeration, and enforces rate limit', async () => {
    const db = createMockDb();
    const service = new TransactionalEmailService(db);
    await service.onModuleInit();

    // Unknown email returns the exact same generic response without sending mail
    db.user.findFirst.mockResolvedValueOnce(null);
    const unknownRes = await service.requestCustomerPasswordReset('unknown@example.com');
    expect(unknownRes.accepted).toBe(true);
    expect(sendMailMock).not.toHaveBeenCalled();

    // Active customer receives reset link with expiry time
    const expiresAt = new Date(Date.now() + 15 * 60_000);
    db.$queryRaw
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ count: 0n }])
      .mockResolvedValueOnce([{ expiresAt }]);
    const knownRes = await service.requestCustomerPasswordReset('asha@example.com');
    expect(knownRes).toEqual(unknownRes);
    expect(sendMailMock).toHaveBeenCalledTimes(1);
    const mail = sendMailMock.mock.calls[0][0];
    expect(mail.subject).toContain('Reset your ZiviPlus password');
    expect(mail.html).toContain('?resetToken=');
    expect(mail.html).toContain('https://ziviplus.com/login?resetToken=');
    expect(mail.html).toContain('15 minutes');

    // Rate limit (3 requests in 15 minutes) throws 429
    db.$queryRaw
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ count: 3n }]);
    await expect(service.requestCustomerPasswordReset('asha@example.com')).rejects.toThrow(HttpException);
  });

  it('11. completes password reset, invalidates tokens and existing sessions, and sends security notification without password', async () => {
    const db = createMockDb();
    const service = new TransactionalEmailService(db);
    await service.onModuleInit();

    db.$queryRaw.mockResolvedValueOnce([{ id: 'ver-1', email: 'asha@example.com' }]);

    const res = await service.completeCustomerPasswordReset({
      token: 'valid-single-use-reset-token-123456',
      password: 'NewStrongPassword!99',
    });

    expect(res.updated).toBe(true);
    expect(db.user.update).toHaveBeenCalledTimes(1);
    expect(db.authSession.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { userId: 'user-1', revokedAt: null },
      }),
    );
    expect(db.$executeRaw).toHaveBeenCalled();
    expect(sendMailMock).toHaveBeenCalledTimes(1);
    const mail = sendMailMock.mock.calls[0][0];
    expect(mail.subject).toContain('Your ZiviPlus password was changed');
    expect(mail.html).toContain('support@ziviplus.com');
    expect(mail.html).toContain('https://ziviplus.com/login');
    expect(mail.html).not.toContain('NewStrongPassword!99');
    expect(mail.text).not.toContain('NewStrongPassword!99');

    // Reusing / invalid token is rejected
    db.$queryRaw.mockResolvedValueOnce([]);
    await expect(
      service.completeCustomerPasswordReset({
        token: 'valid-single-use-reset-token-123456',
        password: 'AnotherPassword!99',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });
});

