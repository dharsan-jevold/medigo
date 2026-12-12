import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  OnModuleInit,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
import * as nodemailer from 'nodemailer';
import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { PrismaService } from './prisma.service';
import { renderZiviPlusEmailTemplate } from './customer-email-template';

export type EmailDetailRow = {
  label: string;
  value: string;
};

export interface BrandedEmailTemplateInput {
  preheader: string;
  badgeText?: string;
  title: string;
  greeting: string;
  paragraphs: string[];
  highlightLabel?: string;
  highlightValue?: string;
  details?: EmailDetailRow[];
  ctaLabel?: string;
  ctaUrl?: string;
  secondaryNotice?: string;
}

export interface SentEmailSummary {
  sent: boolean;
  deduped?: boolean;
  messageId?: string;
  error?: string;
}

const DEFAULT_SENDER = 'ZiviPlus <noreply@ziviplus.com>';
const DEFAULT_REPLY_TO = 'support@ziviplus.com';
const SUPPORT_EMAIL = 'support@ziviplus.com';

export function escapeEmailHtml(value: string): string {
  return String(value).replace(/[&<>"']/g, (character) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character] || character);
}

export function formatEmailDateTime(dateInput?: Date | string | number | null): string {
  const date = dateInput ? new Date(dateInput) : new Date();
  if (Number.isNaN(date.getTime())) {
    return new Date().toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      timeZone: 'Asia/Kolkata',
    }) + ' IST';
  }
  return (
    date.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      timeZone: 'Asia/Kolkata',
    }) + ' IST'
  );
}

export function formatInrAmount(amount: unknown): string {
  const numeric = Number(amount ?? 0);
  if (!Number.isFinite(numeric)) return '₹0.00';
  return `₹${numeric.toFixed(2)}`;
}

export { renderZiviPlusEmailTemplate };

@Injectable()
export class TransactionalEmailService implements OnModuleInit {
  private readonly logger = new Logger(TransactionalEmailService.name);
  private readonly inFlightKeys = new Set<string>();

  constructor(private readonly db: PrismaService) {}

  onModuleInit() {
    if (!this.isSmtpConfigured()) {
      this.logger.warn('SMTP is not fully configured; customer transactional emails will not be delivered until SMTP_* env vars are set.');
      return;
    }
    this.logger.log(`Transactional email service ready (from=${this.getSenderAddress()}, replyTo=${this.getReplyToAddress()})`);
  }

  isSmtpConfigured(): boolean {
    return Boolean(
      process.env.SMTP_HOST?.trim() &&
        process.env.SMTP_PORT?.trim() &&
        process.env.SMTP_USER?.trim() &&
        process.env.SMTP_PASSWORD?.length,
    );
  }

  getCustomerAppUrl(): string {
    const configured = process.env.CUSTOMER_WEB_URL?.trim() || process.env.PUBLIC_BASE_URL?.trim();
    const raw = !process.env.CUSTOMER_WEB_URL?.trim() && configured === 'http://localhost:5173'
      ? 'http://localhost:5176'
      : configured || (process.env.NODE_ENV === 'production' ? 'https://ziviplus.com' : 'http://localhost:5176');
    return raw.replace(/\/+$/, '');
  }

  getSenderAddress(): string {
    return process.env.SMTP_FROM?.trim() || DEFAULT_SENDER;
  }

  getReplyToAddress(): string {
    return process.env.SMTP_REPLY_TO?.trim() || DEFAULT_REPLY_TO;
  }

  async sendWelcomeEmail(input: { userId: string; email: string; name: string }): Promise<SentEmailSummary> {
    const appUrl = this.getCustomerAppUrl();
    const { html, text } = renderZiviPlusEmailTemplate({
      preheader: 'Welcome to ZiviPlus. Your customer account is ready.',
      badgeText: 'Welcome',
      title: 'Welcome to ZiviPlus',
      greeting: `Hello ${input.name},`,
      paragraphs: [
        'Your account is ready. Request medicines, review quotes and track deliveries from your dashboard.',
      ],
      details: [
        { label: 'Your account', value: input.email.trim().toLowerCase() },
        { label: 'Status', value: 'Ready to use' },
      ],
      ctaLabel: 'Get Started',
      ctaUrl: `${appUrl}/dashboard`,
    });

    return this.sendWithDedup({
      dedupeKey: `welcome:${input.userId}`,
      template: 'WELCOME',
      to: input.email,
      subject: 'Welcome to ZiviPlus',
      html,
      text,
      actorId: input.userId,
      resourceId: input.userId,
    });
  }

  async sendQuotationReadyEmail(orderId: string, estimateVersion?: number): Promise<SentEmailSummary> {
    const ctx = await this.loadOrderEmailContext(orderId);
    if (!ctx) return { sent: false, error: 'Customer email not found' };

    const version = estimateVersion || ctx.latestEstimateVersion || 1;
    const total = formatInrAmount(ctx.finalTotal ?? ctx.estimateTotal ?? 0);
    const appUrl = this.getCustomerAppUrl();
    const { html, text } = renderZiviPlusEmailTemplate({
      preheader: `Your final quotation for order ${ctx.publicId} is ready.`,
      badgeText: 'Quotation Ready',
      title: 'Your Medicine Quotation Is Ready',
      greeting: `Hello ${ctx.customerName},`,
      paragraphs: [
        `Our team has published the final price quotation for your order ${ctx.publicId}.`,
        'Review the total and choose how you would like to proceed.',
      ],
      details: [
        { label: 'Order ID', value: ctx.publicId },
        { label: 'Total Payable', value: total },
        { label: 'Published On', value: formatEmailDateTime(new Date()) },
      ],
      ctaLabel: 'Review Quote',
      ctaUrl: `${appUrl}/orders/${encodeURIComponent(ctx.publicId)}/quote`,
    });

    return this.sendWithDedup({
      dedupeKey: `quotation-ready:${ctx.orderId}:v${version}:${total}`,
      template: 'QUOTATION_READY',
      to: ctx.customerEmail,
      subject: `Quotation Ready for Order ${ctx.publicId}`,
      html,
      text,
      resourceId: ctx.orderId,
    });
  }

  async sendOrderConfirmationEmail(orderId: string): Promise<SentEmailSummary> {
    const ctx = await this.loadOrderEmailContext(orderId);
    if (!ctx) return { sent: false, error: 'Customer email not found' };

    const isCod = ctx.paymentMethod === 'COD' || ctx.paymentStatus === 'COD_PENDING';
    const paymentLabel = isCod ? 'Cash on Delivery (Pay upon delivery)' : 'Online Payment (Paid)';
    const appUrl = this.getCustomerAppUrl();
    const { html, text } = renderZiviPlusEmailTemplate({
      preheader: `Order ${ctx.publicId} has been confirmed.`,
      badgeText: 'Order Confirmed',
      title: 'Your Order Is Confirmed',
      greeting: `Hello ${ctx.customerName},`,
      paragraphs: [
        `Thank you for confirming your order ${ctx.publicId}. The pharmacy has been notified to begin preparing your medicines.`,
      ],
      details: [
        { label: 'Order ID', value: ctx.publicId },
        { label: 'Order Total', value: formatInrAmount(ctx.finalTotal ?? ctx.estimateTotal ?? 0) },
        { label: 'Payment Method', value: paymentLabel },
        { label: 'Confirmed On', value: formatEmailDateTime(new Date()) },
      ],
      ctaLabel: 'Track Your Order',
      ctaUrl: `${appUrl}/orders/${encodeURIComponent(ctx.publicId)}/tracking`,
    });

    return this.sendWithDedup({
      dedupeKey: `order-confirmed:${ctx.orderId}`,
      template: 'ORDER_CONFIRMATION',
      to: ctx.customerEmail,
      subject: `Order Confirmed — ${ctx.publicId}`,
      html,
      text,
      resourceId: ctx.orderId,
    });
  }

  async sendPaymentSuccessfulEmail(orderId: string, paymentRef?: string | null): Promise<SentEmailSummary> {
    const ctx = await this.loadOrderEmailContext(orderId);
    if (!ctx) return { sent: false, error: 'Customer email not found' };
    if (ctx.paymentStatus !== 'PAID') {
      return { sent: false, error: 'Order payment is not marked PAID' };
    }

    const reference = paymentRef?.trim() || ctx.paymentRef || 'Confirmed Online';
    const appUrl = this.getCustomerAppUrl();
    const { html, text } = renderZiviPlusEmailTemplate({
      preheader: `Payment received for order ${ctx.publicId}.`,
      badgeText: 'Payment Successful',
      title: 'Payment Received',
      greeting: `Hello ${ctx.customerName},`,
      paragraphs: [
        `We have received your online payment for order ${ctx.publicId}. Your receipt is available in your ZiviPlus account.`,
      ],
      details: [
        { label: 'Order ID', value: ctx.publicId },
        { label: 'Paid Amount', value: formatInrAmount(ctx.finalTotal ?? ctx.estimateTotal ?? 0) },
        { label: 'Transaction Reference', value: reference },
        { label: 'Payment Date', value: formatEmailDateTime(new Date()) },
      ],
      ctaLabel: 'View Receipt',
      ctaUrl: `${appUrl}/payments/${encodeURIComponent(ctx.publicId)}`,
    });

    return this.sendWithDedup({
      dedupeKey: `payment-success:${ctx.orderId}:${reference}`,
      template: 'PAYMENT_SUCCESSFUL',
      to: ctx.customerEmail,
      subject: `Payment Successful — ${ctx.publicId}`,
      html,
      text,
      resourceId: ctx.orderId,
    });
  }

  async sendPaymentFailedEmail(orderId: string, attemptKey?: string): Promise<SentEmailSummary> {
    const ctx = await this.loadOrderEmailContext(orderId);
    if (!ctx) return { sent: false, error: 'Customer email not found' };

    const keySuffix = attemptKey || ctx.updatedAt.toISOString();
    const appUrl = this.getCustomerAppUrl();
    const { html, text } = renderZiviPlusEmailTemplate({
      preheader: `Payment could not be completed for order ${ctx.publicId}.`,
      badgeText: 'Payment Failed',
      title: 'Payment Could Not Be Completed',
      greeting: `Hello ${ctx.customerName},`,
      paragraphs: [
        `Your recent payment attempt for order ${ctx.publicId} did not go through.`,
        'Your quotation is still available. Please retry payment to confirm your order.',
      ],
      details: [
        { label: 'Order ID', value: ctx.publicId },
        { label: 'Amount Due', value: formatInrAmount(ctx.finalTotal ?? ctx.estimateTotal ?? 0) },
        { label: 'Attempt Date', value: formatEmailDateTime(new Date()) },
      ],
      ctaLabel: 'Retry Payment',
      ctaUrl: `${appUrl}/orders/${encodeURIComponent(ctx.publicId)}/quote`,
    });

    return this.sendWithDedup({
      dedupeKey: `payment-failed:${ctx.orderId}:${keySuffix}`,
      template: 'PAYMENT_FAILED',
      to: ctx.customerEmail,
      subject: `Payment Failed — Retry Payment for ${ctx.publicId}`,
      html,
      text,
      resourceId: ctx.orderId,
    });
  }

  async sendOrderDeliveredEmail(orderId: string): Promise<SentEmailSummary> {
    const ctx = await this.loadOrderEmailContext(orderId);
    if (!ctx) return { sent: false, error: 'Customer email not found' };

    const appUrl = this.getCustomerAppUrl();
    const { html, text } = renderZiviPlusEmailTemplate({
      preheader: `Order ${ctx.publicId} has been delivered.`,
      badgeText: 'Order Delivered',
      title: 'Your Medicines Have Been Delivered',
      greeting: `Hello ${ctx.customerName},`,
      paragraphs: [
        `Your ZiviPlus order ${ctx.publicId} has been successfully delivered to your delivery address.`,
        'You can view your completed order details and receipt anytime in your account.',
      ],
      details: [
        { label: 'Order ID', value: ctx.publicId },
        { label: 'Delivered On', value: formatEmailDateTime(new Date()) },
      ],
      ctaLabel: 'View Order',
      ctaUrl: `${appUrl}/orders/${encodeURIComponent(ctx.publicId)}`,
    });

    return this.sendWithDedup({
      dedupeKey: `order-delivered:${ctx.orderId}`,
      template: 'ORDER_DELIVERED',
      to: ctx.customerEmail,
      subject: `Order Delivered — ${ctx.publicId}`,
      html,
      text,
      resourceId: ctx.orderId,
    });
  }

  async sendOrderCancelledEmail(orderId: string, reason?: string | null): Promise<SentEmailSummary> {
    const ctx = await this.loadOrderEmailContext(orderId);
    if (!ctx) return { sent: false, error: 'Customer email not found' };

    const appUrl = this.getCustomerAppUrl();
    const cleanReason = reason?.trim();
    const { html, text } = renderZiviPlusEmailTemplate({
      preheader: `Order ${ctx.publicId} has been cancelled.`,
      badgeText: 'Order Cancelled',
      title: 'Order Cancellation Confirmed',
      greeting: `Hello ${ctx.customerName},`,
      paragraphs: [
        `Your ZiviPlus order ${ctx.publicId} has been cancelled.`,
        ...(cleanReason ? [`Cancellation note: ${cleanReason}`] : []),
        'If an online payment was collected for this order, any eligible refund will be processed separately and you will receive a confirmation email once completed.',
      ],
      details: [
        { label: 'Order ID', value: ctx.publicId },
        { label: 'Status', value: 'Cancelled' },
        { label: 'Cancelled On', value: formatEmailDateTime(new Date()) },
      ],
      ctaLabel: 'View Cancellation',
      ctaUrl: `${appUrl}/orders/${encodeURIComponent(ctx.publicId)}`,
    });

    return this.sendWithDedup({
      dedupeKey: `order-cancelled:${ctx.orderId}`,
      template: 'ORDER_CANCELLED',
      to: ctx.customerEmail,
      subject: `Order Cancelled — ${ctx.publicId}`,
      html,
      text,
      resourceId: ctx.orderId,
    });
  }

  async sendRefundCompletedEmail(
    orderId: string,
    refundAmount: number,
    refundReference: string,
  ): Promise<SentEmailSummary> {
    const ctx = await this.loadOrderEmailContext(orderId);
    if (!ctx) return { sent: false, error: 'Customer email not found' };

    const appUrl = this.getCustomerAppUrl();
    const { html, text } = renderZiviPlusEmailTemplate({
      preheader: `Your refund for order ${ctx.publicId} has been completed.`,
      badgeText: 'Refund Completed',
      title: 'Refund Completed',
      greeting: `Hello ${ctx.customerName},`,
      paragraphs: [
        `Your refund for cancelled order ${ctx.publicId} has been completed.`,
        'Please allow standard bank processing time for the refunded amount to reflect in your account.',
      ],
      details: [
        { label: 'Order ID', value: ctx.publicId },
        { label: 'Refunded Amount', value: formatInrAmount(refundAmount) },
        { label: 'Refund Reference', value: refundReference },
        { label: 'Completed On', value: formatEmailDateTime(new Date()) },
      ],
      ctaLabel: 'View Payments',
      ctaUrl: `${appUrl}/payments/${encodeURIComponent(ctx.publicId)}`,
    });

    return this.sendWithDedup({
      dedupeKey: `refund-completed:${ctx.orderId}:${refundReference}`,
      template: 'REFUND_COMPLETED',
      to: ctx.customerEmail,
      subject: `Refund Completed — ${ctx.publicId}`,
      html,
      text,
      resourceId: ctx.orderId,
    });
  }

  async requestCustomerPasswordReset(emailInput: string): Promise<{ accepted: true; message: string }> {
    const normalizedEmail = emailInput.trim().toLowerCase();
    const genericResponse = {
      accepted: true as const,
      message: 'If an active customer account matches that email, password recovery instructions have been sent.',
    };

    const user = await this.db.user.findFirst({
      where: { email: normalizedEmail, role: 'CUSTOMER', active: true },
      select: {
        id: true,
        email: true,
        customer: { select: { name: true } },
      },
    });
    if (!user) {
      return genericResponse;
    }

    const rawToken = randomBytes(32).toString('base64url');
    const tokenHash = this.hashRecoveryToken(rawToken);
    let expiresAt = new Date(Date.now() + 15 * 60_000);

    try {
      await this.db.$transaction(async (tx) => {
        await tx.$queryRaw(
          Prisma.sql`SELECT pg_advisory_xact_lock(hashtext(${normalizedEmail}), hashtext('CUSTOMER_PASSWORD_RESET'))::text`,
        );
        const rows = await tx.$queryRaw<Array<{ count: bigint }>>(Prisma.sql`
          SELECT COUNT(*)::bigint AS count FROM "EmailVerification"
          WHERE "email" = ${normalizedEmail} AND "purpose" = 'CUSTOMER_PASSWORD_RESET'
            AND "createdAt" > NOW() - INTERVAL '15 minutes'
        `);
        if (Number(rows[0]?.count || 0) >= 3) {
          throw new HttpException(
            'Too many password recovery requests were made. Please try again in 15 minutes.',
            HttpStatus.TOO_MANY_REQUESTS,
          );
        }

        await tx.$executeRaw(Prisma.sql`
          UPDATE "EmailVerification" SET "usedAt" = NOW()
          WHERE "email" = ${normalizedEmail} AND "purpose" = 'CUSTOMER_PASSWORD_RESET' AND "usedAt" IS NULL
        `);

        const inserted = await tx.$queryRaw<Array<{ expiresAt: Date }>>(Prisma.sql`
          INSERT INTO "EmailVerification" ("id", "email", "purpose", "tokenHash", "expiresAt")
          VALUES (${randomUUID()}, ${normalizedEmail}, 'CUSTOMER_PASSWORD_RESET', ${tokenHash}, NOW() + INTERVAL '15 minutes')
          RETURNING "expiresAt"
        `);
        if (inserted[0]?.expiresAt) {
          expiresAt = new Date(inserted[0].expiresAt);
        }
      });
    } catch (error) {
      if (error instanceof HttpException) throw error;
      this.logger.error(
        `Could not create customer password recovery token for ${normalizedEmail}: ${error instanceof Error ? error.message : String(error)}`,
      );
      return genericResponse;
    }

    const appUrl = this.getCustomerAppUrl();
    const resetUrl = `${appUrl}/login?resetToken=${encodeURIComponent(rawToken)}`;
    const customerName = user.customer?.name || 'Customer';
    const expiryLabel = formatEmailDateTime(expiresAt);

    const { html, text } = renderZiviPlusEmailTemplate({
      preheader: 'Reset your ZiviPlus account password.',
      badgeText: 'Password Recovery',
      title: 'Reset Your ZiviPlus Password',
      greeting: `Hello ${customerName},`,
      paragraphs: [
        'We received a request to reset the password for your ZiviPlus customer account.',
        `Click the button below to choose a new password. For your security, this single-use link expires in 15 minutes (valid until ${expiryLabel}).`,
      ],
      details: [
        { label: 'Link Expires At', value: expiryLabel },
        { label: 'Usage', value: 'Single-use secure reset link' },
      ],
      ctaLabel: 'Reset Password',
      ctaUrl: resetUrl,
      secondaryNotice: `If you did not request a password reset, you can safely ignore this email or contact ${SUPPORT_EMAIL}.`,
    });

    const result = await this.deliverRawEmail({
      template: 'FORGOT_PASSWORD',
      to: normalizedEmail,
      subject: 'Reset your ZiviPlus password',
      html,
      text,
      actorId: user.id,
      resourceId: user.id,
    });

    if (!result.sent) {
      await this.db
        .$executeRaw(Prisma.sql`
          DELETE FROM "EmailVerification"
          WHERE "email" = ${normalizedEmail} AND "purpose" = 'CUSTOMER_PASSWORD_RESET' AND "tokenHash" = ${tokenHash}
        `)
        .catch(() => undefined);
    }

    return genericResponse;
  }

  async completeCustomerPasswordReset(input: {
    token: string;
    password: string;
  }): Promise<{ updated: true; message: string }> {
    const rawToken = input.token?.trim();
    if (!rawToken || rawToken.length < 20) {
      throw new BadRequestException('The password reset link is invalid or has expired.');
    }

    const tokenHash = this.hashRecoveryToken(rawToken);
    const passwordHash = await bcrypt.hash(input.password, 12);

    const resetResult = await this.db.$transaction(async (tx) => {
      const consumed = await tx.$queryRaw<Array<{ id: string; email: string }>>(Prisma.sql`
        UPDATE "EmailVerification"
        SET "usedAt" = NOW()
        WHERE "purpose" = 'CUSTOMER_PASSWORD_RESET'
          AND "tokenHash" = ${tokenHash}
          AND "usedAt" IS NULL
          AND "expiresAt" > NOW()
        RETURNING "id", "email"
      `);

      if (!consumed.length) {
        throw new UnauthorizedException('This password reset link is invalid, expired, or was already used.');
      }

      const email = consumed[0].email;
      const user = await tx.user.findFirst({
        where: { email, role: 'CUSTOMER', active: true },
        select: { id: true, email: true, customer: { select: { name: true } } },
      });
      if (!user) {
        throw new UnauthorizedException('This password reset link is invalid or has expired.');
      }

      await tx.user.update({
        where: { id: user.id },
        data: { passwordHash },
      });

      await tx.authSession.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });

      await tx.$executeRaw(Prisma.sql`
        UPDATE "EmailVerification"
        SET "usedAt" = NOW()
        WHERE "email" = ${email} AND "purpose" = 'CUSTOMER_PASSWORD_RESET' AND "usedAt" IS NULL
      `);

      await tx.auditLog.create({
        data: {
          actorId: user.id,
          action: 'CUSTOMER_PASSWORD_RESET',
          resourceType: 'User',
          resourceId: user.id,
        },
      });

      return {
        userId: user.id,
        email: user.email,
        name: user.customer?.name || 'Customer',
        tokenId: consumed[0].id,
      };
    });

    await this.sendPasswordResetSuccessEmail(resetResult);

    return {
      updated: true,
      message: 'Your password has been updated. Please sign in with your new password.',
    };
  }

  async sendPasswordResetSuccessEmail(input: {
    userId: string;
    email: string;
    name: string;
    tokenId?: string;
  }): Promise<SentEmailSummary> {
    const appUrl = this.getCustomerAppUrl();
    const changedAt = formatEmailDateTime(new Date());
    const { html, text } = renderZiviPlusEmailTemplate({
      preheader: 'Your ZiviPlus account password has been changed.',
      badgeText: 'Security Notice',
      title: 'Password Reset Successful',
      greeting: `Hello ${input.name},`,
      paragraphs: [
        'Your ZiviPlus account password was successfully changed, and all previous active sessions have been signed out for your protection.',
      ],
      details: [
        { label: 'Changed On', value: changedAt },
        { label: 'Account Status', value: 'Active (re-sign in required)' },
      ],
      ctaLabel: 'Sign In to ZiviPlus',
      ctaUrl: `${appUrl}/login`,
      secondaryNotice: `Did not request this change? Contact ZiviPlus Support immediately at ${SUPPORT_EMAIL} so we can secure your account.`,
    });

    return this.sendWithDedup({
      dedupeKey: `password-reset-success:${input.userId}:${input.tokenId || changedAt}`,
      template: 'PASSWORD_RESET_SUCCESS',
      to: input.email,
      subject: 'Your ZiviPlus password was changed',
      html,
      text,
      actorId: input.userId,
      resourceId: input.userId,
    });
  }

  private async loadOrderEmailContext(orderId: string) {
    const order = await this.db.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        publicId: true,
        finalTotal: true,
        paymentMethod: true,
        paymentStatus: true,
        paymentRef: true,
        updatedAt: true,
        customer: {
          select: {
            name: true,
            users: {
              where: { active: true },
              take: 1,
              select: { id: true, email: true },
            },
          },
        },
        estimates: {
          orderBy: { version: 'desc' },
          take: 1,
          select: { version: true, customerTotal: true, total: true },
        },
      },
    });
    const customerEmail = order?.customer?.users?.[0]?.email?.trim().toLowerCase();
    if (!order || !customerEmail) return null;

    return {
      orderId: order.id,
      publicId: order.publicId,
      customerName: order.customer?.name || 'Customer',
      customerEmail,
      finalTotal: order.finalTotal ? Number(order.finalTotal) : null,
      estimateTotal: order.estimates?.[0]
        ? Number(order.estimates[0].customerTotal ?? order.estimates[0].total ?? 0)
        : null,
      latestEstimateVersion: order.estimates?.[0]?.version ?? 1,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      paymentRef: order.paymentRef,
      updatedAt: order.updatedAt,
    };
  }

  private async sendWithDedup(params: {
    dedupeKey: string;
    template: string;
    to: string;
    subject: string;
    html: string;
    text: string;
    actorId?: string;
    resourceId?: string;
  }): Promise<SentEmailSummary> {
    if (this.inFlightKeys.has(params.dedupeKey)) {
      return { sent: false, deduped: true };
    }
    this.inFlightKeys.add(params.dedupeKey);
    try {
      // The advisory lock serializes sends for this key across API instances. The
      // committed audit row makes the decision persistent across restarts.
      return await this.db.$transaction(async (tx) => {
        await tx.$queryRaw(Prisma.sql`SELECT pg_advisory_xact_lock(hashtext(${params.dedupeKey}), hashtext('TRANSACTIONAL_EMAIL'))::text`);
        const existing = await tx.auditLog.findFirst({
          where: {
            action: 'TRANSACTIONAL_EMAIL_SENT',
            resourceType: 'TransactionalEmail',
            resourceId: params.dedupeKey,
          },
          select: { id: true },
        });
        if (existing) return { sent: false, deduped: true };

        const result = await this.deliverRawEmail(params);
        await tx.auditLog.create({
          data: {
            actorId: params.actorId || null,
            action: result.sent ? 'TRANSACTIONAL_EMAIL_SENT' : 'TRANSACTIONAL_EMAIL_FAILED',
            resourceType: 'TransactionalEmail',
            resourceId: params.dedupeKey,
            metadata: {
              template: params.template,
              targetId: params.resourceId || null,
              messageId: result.messageId || null,
              error: result.error || null,
            },
          },
        });
        return result;
      }, { maxWait: 10000, timeout: 60000 });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Transactional email processing failed (${params.template}) to=${params.to}: ${message}`);
      return { sent: false, error: message };
    } finally {
      this.inFlightKeys.delete(params.dedupeKey);
    }
  }

  private async deliverRawEmail(params: {
    template: string;
    to: string;
    subject: string;
    html: string;
    text: string;
    actorId?: string;
    resourceId?: string;
  }): Promise<SentEmailSummary> {
    if (!this.isSmtpConfigured()) {
      const msg = `Skipped ${params.template} email to ${params.to}: SMTP service is not configured`;
      this.logger.warn(msg);
      return { sent: false, error: 'SMTP service is not configured' };
    }

    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const transport = this.createSmtpTransport();
        const info = (await transport.sendMail({
          from: this.getSenderAddress(),
          replyTo: this.getReplyToAddress(),
          to: params.to.trim().toLowerCase(),
          subject: params.subject,
          html: params.html,
          text: params.text,
        })) as { messageId?: string; accepted?: string[]; rejected?: string[]; response?: string } | undefined;

        const rejected = Array.isArray(info?.rejected) ? info.rejected : [];
        if (rejected.length > 0) {
          throw new Error(`SMTP rejected recipient(s): ${rejected.join(', ')}`);
        }

        this.logger.log(
          `Transactional email sent (${params.template}) to=${params.to} messageId=${info?.messageId || 'n/a'} response="${info?.response || 'ok'}"`,
        );
        return { sent: true, messageId: info?.messageId };
      } catch (error) {
        const responseCode = (error as { responseCode?: number })?.responseCode;
        // Retry only explicit temporary SMTP rejections. Timeouts may occur after
        // acceptance, so retrying them could deliver a duplicate message.
        if (attempt === 1 && responseCode && responseCode >= 400 && responseCode < 500) {
          this.logger.warn(`Temporary SMTP rejection for ${params.template} to=${params.to}; retrying once`);
          await new Promise((resolve) => setTimeout(resolve, 300));
          continue;
        }
        const message = error instanceof Error ? error.message : String(error);
        this.logger.error(`Transactional email failed (${params.template}) to=${params.to}: ${message}`);
        return { sent: false, error: message };
      }
    }
    return { sent: false, error: 'Email delivery failed' };
  }

  private createSmtpTransport() {
    const host = this.required('SMTP_HOST').trim();
    const port = Number(this.required('SMTP_PORT').trim());
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new ServiceUnavailableException('SMTP_PORT must be a valid TCP port');
    }
    const secureRaw = process.env.SMTP_SECURE?.trim().toLowerCase();
    const secure = secureRaw !== undefined && secureRaw !== '' ? secureRaw === 'true' : port === 465;
    return nodemailer.createTransport({
      host,
      port,
      secure,
      auth: {
        user: this.required('SMTP_USER').trim(),
        pass: this.required('SMTP_PASSWORD'),
      },
      connectionTimeout: 15_000,
      greetingTimeout: 15_000,
      socketTimeout: 20_000,
    });
  }

  private hashRecoveryToken(rawToken: string): string {
    return createHmac('sha256', this.required('JWT_SECRET')).update(rawToken).digest('hex');
  }

  private required(name: string): string {
    const value = process.env[name];
    if (!value) throw new ServiceUnavailableException(`${name} is not configured`);
    return value;
  }
}
