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
    const sendMail = jest.fn().mockResolvedValue({});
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
    process.env.SMTP_HOST = 'smtp.gmail.com';
    process.env.SMTP_PORT = '587';
    process.env.SMTP_SECURE = 'false';
    process.env.SMTP_USER = 'sender@example.test';
    process.env.SMTP_PASSWORD = 'test-app-password';
    process.env.SMTP_FROM = 'sender@example.test';
    const service = new PartnerMessagingService(db as any, jwt as any);

    try {
      await expect(service.sendEmailOtp(' OWNER@EXAMPLE.TEST ', 'PUBLIC_REGISTRATION')).resolves.toBeUndefined();
      expect(transaction.$queryRaw.mock.calls[0][0].sql).toContain('::text');
      expect(transportMock).toHaveBeenCalledWith(expect.objectContaining({
        host: 'smtp.gmail.com',
        port: 587,
        secure: false,
      }));
      expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({
        to: email,
        from: 'sender@example.test',
        subject: 'Your MediGo verification code',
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

  it('stores the OTP and logs it in development when SMTP is unconfigured', async () => {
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

    try {
      await expect(service.sendEmailOtp(email, 'PUBLIC_REGISTRATION')).resolves.toBeUndefined();
      expect(transaction.$executeRaw).toHaveBeenCalledTimes(3);
      expect(db.$executeRaw).not.toHaveBeenCalled();
    } finally {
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

    try {
      await expect(service.sendEmailOtp(email, 'PUBLIC_REGISTRATION')).rejects.toThrow(
        'SMTP service is not configured',
      );
      expect(transaction.$executeRaw).toHaveBeenCalledTimes(3);
      expect(db.$executeRaw).toHaveBeenCalledTimes(1);
    } finally {
      Object.entries(environment).forEach(([key, value]) => {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      });
    }
  });

  it('preserves the OTP and logs a warning if SMTP fails in development', async () => {
    const { db, transaction } = createOtpDatabaseMock();
    const jwt = {};
    const sendMail = jest.fn().mockRejectedValue(new Error('Connection timed out'));
    const transportMock = jest.mocked(nodemailer.createTransport);
    transportMock.mockReturnValue({ sendMail } as never);
    const environment = {
      NODE_ENV: process.env.NODE_ENV,
      SMTP_HOST: process.env.SMTP_HOST,
      SMTP_PORT: process.env.SMTP_PORT,
      SMTP_USER: process.env.SMTP_USER,
      SMTP_PASSWORD: process.env.SMTP_PASSWORD,
      SMTP_FROM: process.env.SMTP_FROM,
    };
    process.env.NODE_ENV = 'development';
    process.env.SMTP_HOST = 'smtp.gmail.com';
    process.env.SMTP_PORT = '587';
    process.env.SMTP_USER = 'sender@example.test';
    process.env.SMTP_PASSWORD = 'password';
    process.env.SMTP_FROM = 'sender@example.test';
    const service = new PartnerMessagingService(db as any, jwt as any);

    try {
      await expect(service.sendEmailOtp(email, 'PUBLIC_REGISTRATION')).resolves.toBeUndefined();
      // Should NOT delete the OTP in dev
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
      SMTP_USER: process.env.SMTP_USER,
      SMTP_PASSWORD: process.env.SMTP_PASSWORD,
      SMTP_FROM: process.env.SMTP_FROM,
    };
    process.env.NODE_ENV = 'production';
    process.env.SMTP_HOST = 'smtp.gmail.com';
    process.env.SMTP_PORT = '587';
    process.env.SMTP_USER = 'sender@example.test';
    process.env.SMTP_PASSWORD = 'password';
    process.env.SMTP_FROM = 'sender@example.test';
    const service = new PartnerMessagingService(db as any, jwt as any);

    try {
      await expect(service.sendEmailOtp(email, 'PUBLIC_REGISTRATION')).rejects.toThrow(
        'Email delivery is temporarily unavailable',
      );
      expect(transaction.$executeRaw).toHaveBeenCalledTimes(3);
      expect(db.$executeRaw).toHaveBeenCalledTimes(1);
    } finally {
      transportMock.mockReset();
      Object.entries(environment).forEach(([key, value]) => {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      });
    }
  });

  it('emails delivery partners when registration is rejected', async () => {
    const sendMail = jest.fn().mockResolvedValue({});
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
    process.env.SMTP_HOST = 'smtp.gmail.com';
    process.env.SMTP_PORT = '587';
    process.env.SMTP_SECURE = 'false';
    process.env.SMTP_USER = 'sender@example.test';
    process.env.SMTP_PASSWORD = 'test-app-password';
    process.env.SMTP_FROM = 'sender@example.test';
    const service = new PartnerMessagingService({} as any, {} as any);

    try {
      await expect(service.sendRegistrationRejected({ name: 'Mira Patel', email })).resolves.toEqual({ email: 'sent' });
      expect(sendMail).toHaveBeenCalledWith(expect.objectContaining({
        to: email,
        from: 'sender@example.test',
        subject: 'Your MediGo delivery partner application was declined',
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
