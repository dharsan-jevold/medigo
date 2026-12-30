import { HttpException, HttpStatus, Injectable, Logger, OnModuleInit, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma, PrismaClient } from '@prisma/client';
import * as nodemailer from 'nodemailer';
import { createHash, createHmac, randomInt, randomUUID } from 'crypto';
import { PrismaService } from './prisma.service';
import { formatEmailDateTime, renderZiviPlusEmailTemplate } from './transactional-email.service';

export type VerificationPurpose = 'PUBLIC_REGISTRATION' | 'ADMIN_PROFILE' | 'ADMIN_PASSWORD_RESET';

// MediGo Partner Messaging & SMTP Service
type MessageResult = {
  email: 'sent' | 'failed';
  errors?: string[];
};

type SentMailInfo = {
  messageId?: string;
  accepted?: Array<string | { address?: string }>;
  rejected?: Array<string | { address?: string }>;
  rejectedErrors?: Array<{ code?: unknown; responseCode?: unknown; response?: unknown; message?: unknown }>;
  pending?: Array<string | { address?: string }>;
  response?: string;
};

@Injectable()
export class PartnerMessagingService implements OnModuleInit {
  private readonly logger = new Logger(PartnerMessagingService.name);

  constructor(
    private readonly db: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  onModuleInit() {
    if (!this.isSmtpConfigured()) {
      this.logger.warn('SMTP is not fully configured; outbound verification emails will fail until SMTP_* variables are set.');
      return;
    }
    const { host, port, secure, user, from } = this.getSmtpConfigSummary();
    this.logger.log(
      `SMTP configured (host=${host}, port=${port}, secure=${secure}, user=${user}, from=${from}, passwordConfigured=true)`,
    );
  }

  isSmtpConfigured(): boolean {
    return Boolean(
      process.env.SMTP_HOST?.trim() &&
      process.env.SMTP_PORT?.trim() &&
      process.env.SMTP_USER?.trim() &&
      process.env.SMTP_PASSWORD?.length &&
      process.env.SMTP_FROM?.trim()
    );
  }

  async sendEmailOtp(email: string, purpose: VerificationPurpose) {
    const normalizedEmail = email.trim().toLowerCase();
    const otp = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const otpExpiresAt = new Date(Date.now() + 5 * 60_000);
    await this.db.$transaction(async (tx) => {
      await tx.$queryRaw(Prisma.sql`SELECT pg_advisory_xact_lock(hashtext(${normalizedEmail}), hashtext(${purpose}))::text`);
      const rows = await tx.$queryRaw<Array<{ count: bigint }>>(Prisma.sql`
        SELECT COUNT(*)::bigint AS count FROM "EmailVerification"
        WHERE "email" = ${normalizedEmail} AND "purpose" = ${purpose}
          AND "createdAt" > NOW() - INTERVAL '15 minutes'
      `);
      if (Number(rows[0]?.count || 0) >= 3) {
        throw new HttpException('Too many verification emails were requested. Try again in 15 minutes.', HttpStatus.TOO_MANY_REQUESTS);
      }
      await tx.$executeRaw(Prisma.sql`
        DELETE FROM "EmailVerification"
        WHERE "expiresAt" < NOW() - INTERVAL '1 day'
          OR ("usedAt" IS NOT NULL AND "usedAt" < NOW() - INTERVAL '1 day')
      `);
      await tx.$executeRaw(Prisma.sql`
        UPDATE "EmailVerification" SET "usedAt" = NOW()
        WHERE "email" = ${normalizedEmail} AND "purpose" = ${purpose} AND "usedAt" IS NULL
      `);
      await tx.$executeRaw(Prisma.sql`
        INSERT INTO "EmailVerification" ("id", "email", "purpose", "tokenHash", "expiresAt")
        VALUES (${randomUUID()}, ${normalizedEmail}, ${purpose}, ${this.hashOtp(otp)}, ${otpExpiresAt})
      `);
    });

    if (!this.isSmtpConfigured()) {
      await this.deletePendingOtp(normalizedEmail, purpose, otp);
      this.logger.error(`Email OTP delivery aborted for ${normalizedEmail} (${purpose}): SMTP service is not configured`);
      throw new ServiceUnavailableException('SMTP service is not configured');
    }

    const expiryText = formatEmailDateTime(otpExpiresAt);
    const { html, text } = renderZiviPlusEmailTemplate({
      preheader: `Your ZiviPlus verification code is ${otp}.`,
      badgeText: 'Verification Code',
      title: 'Verify Your Email Address',
      greeting: 'Hello,',
      paragraphs: [
        'Use the verification code below to verify your email address with ZiviPlus.',
        `This code is valid for 5 minutes (expires at ${expiryText}).`,
      ],
      highlightLabel: 'Your One-Time Code',
      highlightValue: otp,
      details: [
        { label: 'Valid For', value: '5 minutes' },
        { label: 'Expires At', value: expiryText },
      ],
      secondaryNotice: 'If you did not request this code, you can safely ignore this email.',
    });

    try {
      const info = await this.sendAndVerifyMail(
        {
          from: this.required('SMTP_FROM').trim(),
          replyTo: process.env.SMTP_REPLY_TO?.trim() || 'support@ziviplus.com',
          to: normalizedEmail,
          subject: 'Your ZIVIPLUS verification code',
          text,
          html,
        },
        `OTP:${purpose}`,
      );
      return {
        messageId: info?.messageId,
        accepted: this.formatAddressList(info?.accepted),
        rejected: this.formatAddressList(info?.rejected),
        response: info?.response,
      };
    } catch (error) {
      await this.deletePendingOtp(normalizedEmail, purpose, otp);
      const failure = error as {
        code?: unknown;
        command?: unknown;
        responseCode?: unknown;
        response?: unknown;
        rejected?: unknown;
      };
      const code = typeof failure?.code === 'string' ? failure.code : 'UNKNOWN';
      const command = typeof failure?.command === 'string' ? failure.command : 'UNKNOWN';
      const responseCode = typeof failure?.responseCode === 'number' ? failure.responseCode : undefined;
      const smtpResponse = typeof failure?.response === 'string' ? failure.response : 'none';
      const rejected = Array.isArray(failure?.rejected) ? failure.rejected.map(String).join(',') : 'none';
      const safeMessage = error instanceof Error ? error.message : String(error);

      this.logger.error(
        `Email OTP delivery failed for ${normalizedEmail} (${purpose}) via ${process.env.SMTP_HOST?.trim() || 'unknown'}:${process.env.SMTP_PORT?.trim() || '?'} [code=${code}, command=${command}, responseCode=${responseCode ?? 'none'}, rejected=${rejected}, response="${smtpResponse}", error="${safeMessage}"]`,
      );

      if (code === 'EAUTH' || responseCode === 535) {
        throw new ServiceUnavailableException('Email delivery authentication failed. Please contact support.');
      }
      if (code === 'EENVELOPE' || responseCode === 550 || responseCode === 553 || rejected !== 'none') {
        throw new ServiceUnavailableException('The email provider rejected this address or sender. Check the address or contact support.');
      }
      throw new ServiceUnavailableException('Email delivery is temporarily unavailable. Please retry shortly or contact support.');
    }
  }

  async verifyEmailOtp(email: string, otp: string, purpose: VerificationPurpose) {
    const normalizedEmail = email.trim().toLowerCase();
    const token = await this.jwt.signAsync(
      { purpose, email: normalizedEmail },
      { expiresIn: '10m', jwtid: randomUUID() },
    );
    const rows = await this.db.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      WITH verified AS (
        UPDATE "EmailVerification"
        SET "tokenHash" = ${createHash('sha256').update(token).digest('hex')},
            "expiresAt" = NOW() + INTERVAL '10 minutes'
        WHERE "email" = ${normalizedEmail}
          AND "purpose" = ${purpose}
          AND "tokenHash" = ${this.hashOtp(otp)}
          AND "usedAt" IS NULL
          AND "expiresAt" > NOW()
        RETURNING "id"
      )
      SELECT "id" FROM verified
    `);
    if (!rows.length) {
      throw new UnauthorizedException('The OTP is invalid or has expired');
    }
    return token;
  }

  async consumeEmailVerification(
    token: string,
    email: string,
    purpose: VerificationPurpose,
    db: PrismaClient | Prisma.TransactionClient = this.db,
  ) {
    const normalizedEmail = email.trim().toLowerCase();
    let claims: { purpose?: string; email?: string };
    try {
      claims = await this.jwt.verifyAsync(token);
    } catch {
      throw new UnauthorizedException('Verify this email address with a new OTP before continuing');
    }
    if (claims.purpose !== purpose || claims.email !== normalizedEmail) {
      throw new UnauthorizedException('The email verification does not match this registration');
    }

    const rows = await db.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      WITH consumed AS (
        UPDATE "EmailVerification"
        SET "usedAt" = NOW()
        WHERE "email" = ${normalizedEmail}
          AND "purpose" = ${purpose}
          AND "tokenHash" = ${createHash('sha256').update(token).digest('hex')}
          AND "usedAt" IS NULL
          AND "expiresAt" > NOW()
        RETURNING "id"
      )
      SELECT "id" FROM consumed
    `);
    if (!rows.length) {
      throw new UnauthorizedException('This email verification has expired or was already used');
    }
  }

  async sendRegistrationApproved(input: {
    name: string;
    role: 'PHARMACY' | 'DELIVERY';
    email: string;
  }): Promise<MessageResult> {
    try {
      await this.sendApprovalEmail(input);
      return { email: 'sent' };
    } catch (error) {
      this.logger.error(
        `Registration approval email failed for ${input.email}: ${error instanceof Error ? error.message : String(error)}`,
      );
      return {
        email: 'failed',
        errors: ['Email delivery failed; check SMTP configuration and delivery status.'],
      };
    }
  }

  async sendRegistrationRejected(input: {
    name: string;
    email: string;
  }): Promise<MessageResult> {
    try {
      if (!this.isSmtpConfigured()) {
        throw new ServiceUnavailableException('SMTP service is not configured');
      }
      await this.sendAndVerifyMail(
        {
          from: this.required('SMTP_FROM').trim(),
          to: input.email.trim().toLowerCase(),
          subject: 'Your ZIVIPLUS delivery partner application was declined',
          text: `Hello ${input.name},\n\nYour ZIVIPLUS delivery partner application was not approved. Please contact ZIVIPLUS support if you need assistance.\n\nZIVIPLUS`,
          html: `<p>Hello ${this.escapeHtml(input.name)},</p><p>Your ZIVIPLUS delivery partner application was not approved. Please contact ZIVIPLUS support if you need assistance.</p><p>ZIVIPLUS</p>`,
        },
        'REGISTRATION_REJECTED',
      );
      return { email: 'sent' };
    } catch (error) {
      this.logger.error(
        `Registration rejection email failed for ${input.email}: ${error instanceof Error ? error.message : String(error)}`,
      );
      return {
        email: 'failed',
        errors: ['Email delivery failed; check SMTP configuration and delivery status.'],
      };
    }
  }

  private async sendApprovalEmail(input: { name: string; role: string; email: string }) {
    if (!this.isSmtpConfigured()) {
      throw new ServiceUnavailableException('SMTP service is not configured');
    }
    const role = input.role === 'PHARMACY' ? 'pharmacy' : 'delivery partner';
    const portalUrl = process.env.PUBLIC_BASE_URL || '';
    await this.sendAndVerifyMail(
      {
        from: this.required('SMTP_FROM').trim(),
        to: input.email.trim().toLowerCase(),
        subject: 'Your ZIVIPLUS registration is approved',
        text: `Hello ${input.name},\n\nYour ZIVIPLUS ${role} registration has been approved. You can now sign in${portalUrl ? ` at ${portalUrl}` : ''}.\n\nZIVIPLUS`,
        html: `<p>Hello ${this.escapeHtml(input.name)},</p><p>Your ZIVIPLUS ${role} registration has been approved. You can now sign in${portalUrl ? ` at <a href="${this.escapeHtml(portalUrl)}">${this.escapeHtml(portalUrl)}</a>` : ''}.</p><p>ZIVIPLUS</p>`,
      },
      'REGISTRATION_APPROVED',
    );
  }

  private async sendAndVerifyMail(
    mailOptions: { from: string; replyTo?: string; to: string; subject: string; text: string; html: string },
    context: string,
  ): Promise<SentMailInfo> {
    let info: SentMailInfo | undefined;
    try {
      info = (await this.createSmtpTransport().sendMail(mailOptions)) as SentMailInfo | undefined;
    } catch (smtpError) {
      const resendInfo = await this.tryResendHttpsFallback(mailOptions, context, smtpError);
      if (resendInfo) return resendInfo;
      throw smtpError;
    }
    const accepted = this.formatAddressList(info?.accepted);
    const rejected = this.formatAddressList(info?.rejected);
    const hasRecipientArrays = Array.isArray(info?.accepted) || Array.isArray(info?.rejected);

    if (rejected.length > 0 || (hasRecipientArrays && accepted.length === 0)) {
      const firstRejection = info?.rejectedErrors?.[0];
      const err = new Error(
        typeof firstRejection?.message === 'string'
          ? firstRejection.message
          : `SMTP server rejected recipient(s): ${rejected.join(', ') || mailOptions.to}`,
      ) as Error & {
        code?: unknown;
        responseCode?: unknown;
        response?: unknown;
        rejected?: string[];
      };
      err.code = firstRejection?.code ?? 'EENVELOPE';
      err.responseCode = firstRejection?.responseCode;
      err.response = firstRejection?.response ?? info?.response;
      err.rejected = rejected.length > 0 ? rejected : [mailOptions.to];
      throw err;
    }

    this.logger.log(
      `Email accepted (${context}) to=${mailOptions.to} messageId=${info?.messageId || 'n/a'} accepted=[${accepted.join(', ') || mailOptions.to}] rejected=[${rejected.join(', ')}] response="${info?.response || 'ok'}"`,
    );
    return info || {};
  }

  private async tryResendHttpsFallback(
    mailOptions: { from: string; replyTo?: string; to: string; subject: string; text: string; html: string },
    context: string,
    smtpError: unknown,
  ): Promise<SentMailInfo | null> {
    const host = process.env.SMTP_HOST?.trim().toLowerCase() || '';
    const apiKey = process.env.RESEND_API_KEY?.trim() || (host === 'smtp.resend.com' ? process.env.SMTP_PASSWORD?.trim() : '');
    if (!apiKey || !apiKey.startsWith('re_')) return null;

    const smtpMessage = smtpError instanceof Error ? smtpError.message : String(smtpError);
    this.logger.warn(`SMTP failed for ${context} (${smtpMessage}); falling back to Resend HTTPS API.`);

    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: mailOptions.from,
        to: [mailOptions.to],
        ...(mailOptions.replyTo ? { reply_to: mailOptions.replyTo } : {}),
        subject: mailOptions.subject,
        text: mailOptions.text,
        html: mailOptions.html,
      }),
    });

    if (!response.ok) {
      const errBody = await response.text().catch(() => '');
      this.logger.error(`Resend HTTPS fallback failed (${response.status}): ${errBody}`);
      return null;
    }

    const data = (await response.json().catch(() => ({}))) as { id?: string };
    this.logger.log(`Email accepted via Resend HTTPS fallback (${context}) to=${mailOptions.to} messageId=${data.id || 'n/a'}`);
    return {
      messageId: data.id,
      accepted: [mailOptions.to],
      rejected: [],
      response: '250 OK (Resend HTTPS)',
    };
  }

  private formatAddressList(list?: Array<string | { address?: string }>): string[] {
    if (!Array.isArray(list)) return [];
    return list
      .map((entry) => (typeof entry === 'string' ? entry : entry?.address || ''))
      .map((value) => value.trim())
      .filter(Boolean);
  }

  private async deletePendingOtp(email: string, purpose: VerificationPurpose, otp: string) {
    try {
      await this.db.$executeRaw(Prisma.sql`
        DELETE FROM "EmailVerification"
        WHERE "email" = ${email}
          AND "purpose" = ${purpose}
          AND "tokenHash" = ${this.hashOtp(otp)}
      `);
    } catch (cleanupError) {
      this.logger.warn(
        `Unable to clean up undelivered EmailVerification record for ${email} (${purpose}): ${cleanupError instanceof Error ? cleanupError.message : String(cleanupError)}`,
      );
    }
  }

  private getSmtpConfigSummary() {
    const host = this.required('SMTP_HOST').trim();
    const port = Number(this.required('SMTP_PORT').trim());
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new ServiceUnavailableException('SMTP_PORT must be a valid TCP port');
    }
    const secureRaw = process.env.SMTP_SECURE?.trim().toLowerCase();
    const secure = secureRaw !== undefined && secureRaw !== '' ? secureRaw === 'true' : port === 465;
    return {
      host,
      port,
      secure,
      user: this.required('SMTP_USER').trim(),
      from: this.required('SMTP_FROM').trim(),
    };
  }

  private createSmtpTransport() {
    const { host, port, secure, user } = this.getSmtpConfigSummary();
    return nodemailer.createTransport({
      host,
      port,
      secure,
      auth: {
        user,
        pass: this.required('SMTP_PASSWORD'),
      },
      connectionTimeout: 15_000,
      greetingTimeout: 15_000,
      socketTimeout: 20_000,
    });
  }

  private required(name: string) {
    const value = process.env[name];
    if (!value) throw new ServiceUnavailableException(`${name} is not configured`);
    return value;
  }

  private hashOtp(otp: string) {
    return createHmac('sha256', this.required('JWT_SECRET')).update(otp).digest('hex');
  }

  private escapeHtml(value: string) {
    return value.replace(/[&<>"']/g, (character) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    })[character] || character);
  }
}
