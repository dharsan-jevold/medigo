import { Injectable, Logger, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma, PrismaClient } from '@prisma/client';
import * as nodemailer from 'nodemailer';
import { createHash, createHmac, randomInt, randomUUID } from 'crypto';
import { PrismaService } from './prisma.service';

export type VerificationPurpose = 'PUBLIC_REGISTRATION' | 'ADMIN_PROFILE' | 'ADMIN_PASSWORD_RESET';

type MessageResult = {
  email: 'sent' | 'failed';
  errors?: string[];
};

@Injectable()
export class PartnerMessagingService {
  private readonly logger = new Logger(PartnerMessagingService.name);

  constructor(
    private readonly db: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async sendEmailOtp(email: string, purpose: VerificationPurpose) {
    const normalizedEmail = email.trim().toLowerCase();
    const otp = randomInt(0, 1_000_000).toString().padStart(6, '0');
    await this.db.$executeRaw(Prisma.sql`
      DELETE FROM "EmailVerification"
      WHERE ("email" = ${normalizedEmail} AND "purpose" = ${purpose})
        OR "expiresAt" < NOW() - INTERVAL '1 day'
        OR ("usedAt" IS NOT NULL AND "usedAt" < NOW() - INTERVAL '1 day')
    `);
    await this.db.$executeRaw(Prisma.sql`
      INSERT INTO "EmailVerification" ("id", "email", "purpose", "tokenHash", "expiresAt")
      VALUES (${randomUUID()}, ${normalizedEmail}, ${purpose}, ${this.hashOtp(otp)}, NOW() + INTERVAL '5 minutes')
    `);
    try {
      await this.createSmtpTransport().sendMail({
        from: this.required('SMTP_FROM'),
        to: normalizedEmail,
        subject: 'Your MediGo verification code',
        text: `Your MediGo verification code is ${otp}. It expires in 5 minutes. If you did not request this code, you can ignore this email.`,
        html: `<p>Your MediGo verification code is:</p><p style="font-size:28px;font-weight:bold;letter-spacing:6px">${otp}</p><p>This code expires in 5 minutes. If you did not request it, you can ignore this email.</p>`,
      });
    } catch (error) {
      await this.db.$executeRaw(Prisma.sql`
        DELETE FROM "EmailVerification"
        WHERE "email" = ${normalizedEmail}
          AND "purpose" = ${purpose}
          AND "tokenHash" = ${this.hashOtp(otp)}
      `);
      const failure = error as { code?: unknown; responseCode?: unknown };
      const code = typeof failure?.code === 'string' ? failure.code : 'UNKNOWN';
      const responseCode = typeof failure?.responseCode === 'number' ? failure.responseCode : undefined;
      this.logger.error(`Email OTP delivery failed (code=${code}, responseCode=${responseCode ?? 'none'})`);
      if (code === 'EAUTH' || responseCode === 535) {
        throw new ServiceUnavailableException('Email delivery authentication failed. Please contact support.');
      }
      if (code === 'EENVELOPE' || responseCode === 550 || responseCode === 553) {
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
    } catch {
      return {
        email: 'failed',
        errors: ['Email delivery failed; check Gmail SMTP configuration and delivery status.'],
      };
    }
  }

  private async sendApprovalEmail(input: { name: string; role: string; email: string }) {
    const role = input.role === 'PHARMACY' ? 'pharmacy' : 'delivery partner';
    const portalUrl = process.env.PUBLIC_BASE_URL || '';
    await this.createSmtpTransport().sendMail({
      from: this.required('SMTP_FROM'),
      to: input.email,
      subject: 'Your MediGo registration is approved',
      text: `Hello ${input.name},\n\nYour MediGo ${role} registration has been approved. You can now sign in${portalUrl ? ` at ${portalUrl}` : ''}.\n\nMediGo`,
      html: `<p>Hello ${this.escapeHtml(input.name)},</p><p>Your MediGo ${role} registration has been approved. You can now sign in${portalUrl ? ` at <a href="${this.escapeHtml(portalUrl)}">${this.escapeHtml(portalUrl)}</a>` : ''}.</p><p>MediGo</p>`,
    });
  }

  private createSmtpTransport() {
    return nodemailer.createTransport({
      host: this.required('SMTP_HOST'),
      port: Number(this.required('SMTP_PORT')),
      secure: process.env.SMTP_SECURE === 'true',
      auth: {
        user: this.required('SMTP_USER'),
        pass: this.required('SMTP_PASSWORD'),
      },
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
