import { UnauthorizedException } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { PartnerMessagingService } from './partner-messaging.service';

jest.mock('nodemailer', () => ({ createTransport: jest.fn() }));

describe('partner email verification', () => {
  const email = 'owner@example.test';
  const originalJwtSecret = process.env.JWT_SECRET;

  beforeAll(() => {
    process.env.JWT_SECRET ||= 'email-verification-test-secret';
  });

  afterAll(() => {
    if (originalJwtSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalJwtSecret;
  });

  function createOtpDatabaseMock() {
    const transaction = {
      $queryRaw: jest.fn().mockResolvedValueOnce([]).mockResolvedValueOnce([{ count: 0n }]),
      $executeRaw: jest.fn().mockResolvedValue(1),
    };
    const db = {
      $transaction: jest.fn((callback: (tx: typeof transaction) => Promise<unknown>) => callback(transaction)),
      $executeRaw: jest.fn().mockResolvedValue(1),
    };
    return { db, transaction };
  }

  it('consumes a valid one-time verification token', async () => {
    const db = { $queryRaw: jest.fn().mockResolvedValue([{ id: 'verification-1' }]) };
    const jwt = { verifyAsync: jest.fn().mockResolvedValue({ email, purpose: 'PUBLIC_REGISTRATION' }) };
    const service = new PartnerMessagingService(db as any, jwt as any);

    await expect(service.consumeEmailVerification('signed-token', email, 'PUBLIC_REGISTRATION')).resolves.toBeUndefined();
    expect(db.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it('normalizes email addresses before comparing their verification tokens', async () => {
    const db = { $queryRaw: jest.fn().mockResolvedValue([{ id: 'verification-1' }]) };
    const jwt = { verifyAsync: jest.fn().mockResolvedValue({ email, purpose: 'PUBLIC_REGISTRATION' }) };
    const service = new PartnerMessagingService(db as any, jwt as any);

    await expect(service.consumeEmailVerification('signed-token', ' OWNER@EXAMPLE.TEST ', 'PUBLIC_REGISTRATION')).resolves.toBeUndefined();
    expect(db.$queryRaw).toHaveBeenCalledTimes(1);
  });

  it('rejects tokens issued for a different email or registration path', async () => {
    const db = { $queryRaw: jest.fn() };
    const jwt = { verifyAsync: jest.fn().mockResolvedValue({ email: 'other@example.test', purpose: 'ADMIN_PROFILE' }) };
    const service = new PartnerMessagingService(db as any, jwt as any);

    await expect(service.consumeEmailVerification('signed-token', email, 'PUBLIC_REGISTRATION')).rejects.toThrow(
      'The email verification does not match this registration',
    );
    expect(db.$queryRaw).not.toHaveBeenCalled();
  });

  it('rejects expired, replayed, or unknown verification tokens', async () => {
    const db = { $queryRaw: jest.fn().mockResolvedValue([]) };
    const jwt = { verifyAsync: jest.fn().mockResolvedValue({ email, purpose: 'PUBLIC_REGISTRATION' }) };
    const service = new PartnerMessagingService(db as any, jwt as any);

    await expect(service.consumeEmailVerification('used-token', email, 'PUBLIC_REGISTRATION')).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects invalid or expired signed verification tokens', async () => {
    const db = { $queryRaw: jest.fn() };
    const jwt = { verifyAsync: jest.fn().mockRejectedValue(new Error('expired')) };
    const service = new PartnerMessagingService(db as any, jwt as any);

    await expect(service.consumeEmailVerification('expired-token', email, 'PUBLIC_REGISTRATION')).rejects.toThrow(
      'Verify this email address with a new OTP before continuing',
    );
    expect(db.$queryRaw).not.toHaveBeenCalled();
  });

  it('accepts a valid OTP and issues a bound verification token', async () => {
    const db = { $queryRaw: jest.fn().mockResolvedValue([{ id: 'verification-1' }]) };
    const jwt = { signAsync: jest.fn().mockResolvedValue('verification-token') };
    const service = new PartnerMessagingService(db as any, jwt as any);

    await expect(service.verifyEmailOtp(' OWNER@EXAMPLE.TEST ', '123456', 'PUBLIC_REGISTRATION')).resolves.toBe('verification-token');
    expect(jwt.signAsync).toHaveBeenCalledWith(
      { purpose: 'PUBLIC_REGISTRATION', email },
      expect.objectContaining({ expiresIn: '10m' }),
    );
  });

  it('rejects an OTP that is expired, already used, or does not match', async () => {
    const db = { $queryRaw: jest.fn().mockResolvedValue([]) };
    const jwt = { signAsync: jest.fn().mockResolvedValue('verification-token') };
    const service = new PartnerMessagingService(db as any, jwt as any);

    await expect(service.verifyEmailOtp(email, '000000', 'PUBLIC_REGISTRATION')).rejects.toThrow('The OTP is invalid or has expired');
  });

  it('emails a short-lived OTP through the configured SMTP transport', async () => {
    const { db, transaction } = createOtpDatabaseMock();
    const jwt = {};
    const sendMail = jest.fn().mockResolvedValue({
      messageId: '<test-msg-id@ziviplus.com>',
      accepted: [email],
      rejected: [],
      response: '250 2.0.0 OK',
    });
    const transportMock = jest.mocked(nodemailer.createTransport);
    transportMock.mockReturnValue({ sendMail } as never);
    const environment = {
      JWT_SECRET: process.env.JWT_SECRET,
      SMTP_HOST: process.env.SMTP_HOST,
      SMTP_PORT: process.env.SMTP_PORT,
      SMTP_SECURE: process.env.SMTP_SECURE,
      SMTP_USER: process.env.SMTP_USER,
      SMTP_PASSWORD: process.env.SMTP_PASSWORD,
      SMTP_FROM: process.env.SMTP_FROM,
    };
    process.env.JWT_SECRET = 'email-otp-test-secret';
    process.env.SMTP_HOST = 'smtpout.secureserver.net';
    process.env.SMTP_PORT = '465';
    process.env.SMTP_SECURE = 'true';
    process.env.SMTP_USER = 'admin@ziviplus.com';
    process.env.SMTP_PASSWORD = 'test-smtp-password';
    process.env.SMTP_FROM = 'admin@ziviplus.com';
    const service = new PartnerMessagingService(db as any, jwt as any);

    try {
      await expect(service.sendEmailOtp(' OWNER@EXAMPLE.TEST ', 'PUBLIC_REGISTRATION')).resolves.toEqual({
        messageId: '<test-msg-id@ziviplus.com>',
        accepted: [email],
        rejected: [],
        response: '250 2.0.0 OK',
      });
      expect(transaction.$queryRaw.mock.calls[0][0].sql).toContain('::text');
      expect(transportMock).toHaveBeenCalledWith(expect.objectContaining({
        host: 'smtpout.secureserver.net',
        port: 465,
        secure: true,
        auth: {
          user: 'admin@ziviplus.com',
          pass: 'test-smtp-password',
        },
      }));
      expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({
        to: email,
        from: 'admin@ziviplus.com',
        subject: 'Your ZIVIPLUS verification code',
        text: expect.stringMatching(/verification code/i),
      }));
      expect(transaction.$executeRaw).toHaveBeenCalledTimes(3);
      expect(db.$executeRaw).not.toHaveBeenCalled();
    } finally {
      transportMock.mockReset();
      Object.entries(environment).forEach(([key, value]) => {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      });
    }
  });

  it('rejects sending OTP when SMTP is unconfigured in development without logging OTPs', async () => {
    const { db, transaction } = createOtpDatabaseMock();
    const jwt = {};
    const environment = {
      NODE_ENV: process.env.NODE_ENV,
      SMTP_HOST: process.env.SMTP_HOST,
      SMTP_PORT: process.env.SMTP_PORT,
      SMTP_USER: process.env.SMTP_USER,
      SMTP_PASSWORD: process.env.SMTP_PASSWORD,
      SMTP_FROM: process.env.SMTP_FROM,
    };
    process.env.NODE_ENV = 'development';
    delete process.env.SMTP_HOST;
    delete process.env.SMTP_PORT;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASSWORD;
    delete process.env.SMTP_FROM;
    const service = new PartnerMessagingService(db as any, jwt as any);
    const logSpy = jest.spyOn((service as any).logger, 'log').mockImplementation(() => undefined);
    const errSpy = jest.spyOn((service as any).logger, 'error').mockImplementation(() => undefined);

    try {
      await expect(service.sendEmailOtp(email, 'PUBLIC_REGISTRATION')).rejects.toThrow(
        'SMTP service is not configured',
      );
      expect(transaction.$executeRaw).toHaveBeenCalledTimes(3);
      expect(db.$executeRaw).toHaveBeenCalledTimes(1);
      expect(logSpy).not.toHaveBeenCalled();
      expect(errSpy).toHaveBeenCalled();
    } finally {
      logSpy.mockRestore();
      errSpy.mockRestore();
      Object.entries(environment).forEach(([key, value]) => {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      });
    }
  });

  it('rejects sending OTP when SMTP is unconfigured in production', async () => {
    const { db, transaction } = createOtpDatabaseMock();
    const jwt = {};
    const environment = {
      NODE_ENV: process.env.NODE_ENV,
      SMTP_HOST: process.env.SMTP_HOST,
      SMTP_PORT: process.env.SMTP_PORT,
      SMTP_USER: process.env.SMTP_USER,
      SMTP_PASSWORD: process.env.SMTP_PASSWORD,
      SMTP_FROM: process.env.SMTP_FROM,
    };
    process.env.NODE_ENV = 'production';
    delete process.env.SMTP_HOST;
    delete process.env.SMTP_PORT;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASSWORD;
    delete process.env.SMTP_FROM;
    const service = new PartnerMessagingService(db as any, jwt as any);
    const errSpy = jest.spyOn((service as any).logger, 'error').mockImplementation(() => undefined);

    try {
      await expect(service.sendEmailOtp(email, 'PUBLIC_REGISTRATION')).rejects.toThrow(
        'SMTP service is not configured',
      );
      expect(transaction.$executeRaw).toHaveBeenCalledTimes(3);
      expect(db.$executeRaw).toHaveBeenCalledTimes(1);
    } finally {
      errSpy.mockRestore();
      Object.entries(environment).forEach(([key, value]) => {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      });
    }
  });

  it('deletes OTP and throws ServiceUnavailableException if SMTP fails in development', async () => {
    const { db, transaction } = createOtpDatabaseMock();
    const jwt = {};
    const sendMail = jest.fn().mockRejectedValue(new Error('Connection timed out'));
    const transportMock = jest.mocked(nodemailer.createTransport);
    transportMock.mockReturnValue({ sendMail } as never);
    const environment = {
      NODE_ENV: process.env.NODE_ENV,
      SMTP_HOST: process.env.SMTP_HOST,
      SMTP_PORT: process.env.SMTP_PORT,
      SMTP_SECURE: process.env.SMTP_SECURE,
      SMTP_USER: process.env.SMTP_USER,
      SMTP_PASSWORD: process.env.SMTP_PASSWORD,
      SMTP_FROM: process.env.SMTP_FROM,
    };
    process.env.NODE_ENV = 'development';
    process.env.SMTP_HOST = 'smtpout.secureserver.net';
    process.env.SMTP_PORT = '465';
    process.env.SMTP_SECURE = 'true';
    process.env.SMTP_USER = 'admin@ziviplus.com';
    process.env.SMTP_PASSWORD = 'super-secret-smtp-password';
    process.env.SMTP_FROM = 'admin@ziviplus.com';
    const service = new PartnerMessagingService(db as any, jwt as any);
    const warnSpy = jest.spyOn((service as any).logger, 'warn').mockImplementation(() => undefined);
    const errSpy = jest.spyOn((service as any).logger, 'error').mockImplementation(() => undefined);

    try {
      await expect(service.sendEmailOtp(email, 'PUBLIC_REGISTRATION')).rejects.toThrow(
        'Email delivery is temporarily unavailable',
      );
      expect(transaction.$executeRaw).toHaveBeenCalledTimes(3);
      expect(db.$executeRaw).toHaveBeenCalledTimes(1);
      expect(warnSpy).not.toHaveBeenCalled();
      expect(errSpy).toHaveBeenCalled();
      const loggedError = String(errSpy.mock.calls[0]?.[0] || '');
      expect(loggedError).not.toContain('super-secret-smtp-password');
    } finally {
      warnSpy.mockRestore();
      errSpy.mockRestore();
      transportMock.mockReset();
      Object.entries(environment).forEach(([key, value]) => {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      });
    }
  });

  it('deletes OTP and throws when SMTP rejects recipients in sendMail response', async () => {
    const { db, transaction } = createOtpDatabaseMock();
    const jwt = {};
    const sendMail = jest.fn().mockResolvedValue({
      accepted: [],
      rejected: [email],
      rejectedErrors: [{ code: 'EENVELOPE', responseCode: 550, message: '550 5.1.1 User unknown' }],
      response: '550 5.1.1 User unknown',
    });
    const transportMock = jest.mocked(nodemailer.createTransport);
    transportMock.mockReturnValue({ sendMail } as never);
    const environment = {
      NODE_ENV: process.env.NODE_ENV,
      SMTP_HOST: process.env.SMTP_HOST,
      SMTP_PORT: process.env.SMTP_PORT,
      SMTP_SECURE: process.env.SMTP_SECURE,
      SMTP_USER: process.env.SMTP_USER,
      SMTP_PASSWORD: process.env.SMTP_PASSWORD,
      SMTP_FROM: process.env.SMTP_FROM,
    };
    process.env.NODE_ENV = 'development';
    process.env.SMTP_HOST = 'smtpout.secureserver.net';
    process.env.SMTP_PORT = '465';
    process.env.SMTP_SECURE = 'true';
    process.env.SMTP_USER = 'admin@ziviplus.com';
    process.env.SMTP_PASSWORD = 'test-password';
    process.env.SMTP_FROM = 'admin@ziviplus.com';
    const service = new PartnerMessagingService(db as any, jwt as any);
    const errSpy = jest.spyOn((service as any).logger, 'error').mockImplementation(() => undefined);

    try {
      await expect(service.sendEmailOtp(email, 'PUBLIC_REGISTRATION')).rejects.toThrow(
        'The email provider rejected this address or sender',
      );
      expect(transaction.$executeRaw).toHaveBeenCalledTimes(3);
      expect(db.$executeRaw).toHaveBeenCalledTimes(1);
      expect(errSpy).toHaveBeenCalled();
    } finally {
      errSpy.mockRestore();
      transportMock.mockReset();
      Object.entries(environment).forEach(([key, value]) => {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      });
    }
  });

  it('deletes OTP and throws ServiceUnavailableException if SMTP fails in production', async () => {
    const { db, transaction } = createOtpDatabaseMock();
    const jwt = {};
    const sendMail = jest.fn().mockRejectedValue(new Error('Connection timed out'));
    const transportMock = jest.mocked(nodemailer.createTransport);
    transportMock.mockReturnValue({ sendMail } as never);
    const environment = {
      NODE_ENV: process.env.NODE_ENV,
      SMTP_HOST: process.env.SMTP_HOST,
      SMTP_PORT: process.env.SMTP_PORT,
      SMTP_SECURE: process.env.SMTP_SECURE,
      SMTP_USER: process.env.SMTP_USER,
      SMTP_PASSWORD: process.env.SMTP_PASSWORD,
      SMTP_FROM: process.env.SMTP_FROM,
    };
    process.env.NODE_ENV = 'production';
    process.env.SMTP_HOST = 'smtpout.secureserver.net';
    process.env.SMTP_PORT = '465';
    process.env.SMTP_SECURE = 'true';
    process.env.SMTP_USER = 'admin@ziviplus.com';
    process.env.SMTP_PASSWORD = 'password';
    process.env.SMTP_FROM = 'admin@ziviplus.com';
    const service = new PartnerMessagingService(db as any, jwt as any);
    const errSpy = jest.spyOn((service as any).logger, 'error').mockImplementation(() => undefined);

    try {
      await expect(service.sendEmailOtp(email, 'PUBLIC_REGISTRATION')).rejects.toThrow(
        'Email delivery is temporarily unavailable',
      );
      expect(transaction.$executeRaw).toHaveBeenCalledTimes(3);
      expect(db.$executeRaw).toHaveBeenCalledTimes(1);
    } finally {
      errSpy.mockRestore();
      transportMock.mockReset();
      Object.entries(environment).forEach(([key, value]) => {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      });
    }
  });

  it('emails delivery partners when registration is rejected', async () => {
    const sendMail = jest.fn().mockResolvedValue({
      messageId: '<reject-msg-id@ziviplus.com>',
      accepted: [email],
      rejected: [],
      response: '250 2.0.0 OK',
    });
    const transportMock = jest.mocked(nodemailer.createTransport);
    transportMock.mockReturnValue({ sendMail } as never);
    const environment = {
      SMTP_HOST: process.env.SMTP_HOST,
      SMTP_PORT: process.env.SMTP_PORT,
      SMTP_SECURE: process.env.SMTP_SECURE,
      SMTP_USER: process.env.SMTP_USER,
      SMTP_PASSWORD: process.env.SMTP_PASSWORD,
      SMTP_FROM: process.env.SMTP_FROM,
    };
    process.env.SMTP_HOST = 'smtpout.secureserver.net';
    process.env.SMTP_PORT = '465';
    process.env.SMTP_SECURE = 'true';
    process.env.SMTP_USER = 'admin@ziviplus.com';
    process.env.SMTP_PASSWORD = 'test-app-password';
    process.env.SMTP_FROM = 'admin@ziviplus.com';
    const service = new PartnerMessagingService({} as any, {} as any);

    try {
      await expect(service.sendRegistrationRejected({ name: 'Mira Patel', email })).resolves.toEqual({ email: 'sent' });
      expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({
        to: email,
        from: 'admin@ziviplus.com',
        subject: 'Your ZIVIPLUS delivery partner application was declined',
        text: expect.stringContaining('was not approved'),
      }));
    } finally {
      transportMock.mockReset();
      Object.entries(environment).forEach(([key, value]) => {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      });
    }
  });
});
