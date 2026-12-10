import { Injectable, Logger } from '@nestjs/common';

export interface OtpDeliveryResult {
  channel: 'WHATSAPP' | 'SMS' | 'APP_FALLBACK';
  delivered: boolean;
  providerMessageId?: string;
  error?: string;
}

export interface SmsOtpProvider {
  sendSms(to: string, message: string): Promise<{ success: boolean; messageId?: string; error?: string }>;
}

export interface WhatsAppOtpProvider {
  sendOtp(to: string, code: string, orderReference: string): Promise<{ success: boolean; messageId?: string; error?: string }>;
}

@Injectable()
export class OutboundOtpService {
  private readonly logger = new Logger(OutboundOtpService.name);

  async sendCustomerDeliveryOtp(
    phone: string,
    code: string,
    orderReference: string,
  ): Promise<OtpDeliveryResult> {
    const channel = (process.env.CUSTOMER_OTP_CHANNEL || 'app_fallback').toLowerCase();
    const cleanPhone = phone.replace(/[^\d+]/g, '');

    if (channel === 'sms') {
      return this.sendViaSms(cleanPhone, code, orderReference);
    }

    if (channel === 'whatsapp') {
      return this.sendViaWhatsApp(cleanPhone, code, orderReference);
    }

    // Default development fallback: authenticated app retrieval
    return {
      channel: 'APP_FALLBACK',
      delivered: true,
    };
  }

  private async sendViaSms(to: string, code: string, orderReference: string): Promise<OtpDeliveryResult> {
    const accountSid = process.env.TWILIO_ACCOUNT_SID;
    const authToken = process.env.TWILIO_AUTH_TOKEN;
    const from = process.env.TWILIO_FROM_NUMBER;

    // Do not fabricate provider delivery success when credentials are absent
    if (!accountSid || !authToken || !from) {
      const error = 'SMS provider credentials are missing (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, or TWILIO_FROM_NUMBER). Outbound SMS was not sent.';
      this.logger.warn(error);
      return {
        channel: 'SMS',
        delivered: false,
        error,
      };
    }

    try {
      const url = `https://api.twilio.com/2010-04-01/Accounts/${accountSid}/Messages.json`;
      const body = new URLSearchParams({
        To: to,
        From: from,
        Body: `Your ZIVIPLUS delivery verification code for order ${orderReference} is ${code}. Share this code only with your delivery partner upon package handover.`,
      });

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Basic ${Buffer.from(`${accountSid}:${authToken}`).toString('base64')}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: body.toString(),
      });

      const data = await response.json() as { sid?: string; message?: string; status?: string };
      if (!response.ok) {
        const error = data.message || `Twilio HTTP error ${response.status}`;
        this.logger.error(`SMS send failed: ${error}`);
        return {
          channel: 'SMS',
          delivered: false,
          error,
        };
      }

      return {
        channel: 'SMS',
        delivered: true,
        providerMessageId: data.sid,
      };
    } catch (cause) {
      const error = cause instanceof Error ? cause.message : String(cause);
      this.logger.error(`SMS delivery error: ${error}`);
      return {
        channel: 'SMS',
        delivered: false,
        error,
      };
    }
  }

  private async sendViaWhatsApp(to: string, code: string, orderReference: string): Promise<OtpDeliveryResult> {
    const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
    const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;

    // Do not fabricate provider delivery success when credentials are absent
    if (!phoneNumberId || !accessToken || accessToken.startsWith('replace-with')) {
      const error = 'WhatsApp provider credentials are missing (WHATSAPP_PHONE_NUMBER_ID or WHATSAPP_ACCESS_TOKEN). Outbound WhatsApp was not sent.';
      this.logger.warn(error);
      return {
        channel: 'WHATSAPP',
        delivered: false,
        error,
      };
    }

    try {
      const url = `https://graph.facebook.com/v18.0/${phoneNumberId}/messages`;
      const templateName = process.env.WHATSAPP_OTP_TEMPLATE || 'medigo_delivery_otp';
      const recipientPhone = to.replace(/^\+/, '');

      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: recipientPhone,
          type: 'template',
          template: {
            name: templateName,
            language: { code: 'en' },
            components: [
              {
                type: 'body',
                parameters: [
                  { type: 'text', text: orderReference },
                  { type: 'text', text: code },
                ],
              },
              {
                type: 'button',
                sub_type: 'url',
                index: '0',
                parameters: [{ type: 'text', text: code }],
              },
            ],
          },
        }),
      });

      const data = await response.json() as { messages?: Array<{ id: string }>; error?: { message: string } };
      if (!response.ok || data.error) {
        const error = data.error?.message || `WhatsApp Cloud API HTTP error ${response.status}`;
        this.logger.error(`WhatsApp send failed: ${error}`);
        return {
          channel: 'WHATSAPP',
          delivered: false,
          error,
        };
      }

      return {
        channel: 'WHATSAPP',
        delivered: true,
        providerMessageId: data.messages?.[0]?.id,
      };
    } catch (cause) {
      const error = cause instanceof Error ? cause.message : String(cause);
      this.logger.error(`WhatsApp delivery error: ${error}`);
      return {
        channel: 'WHATSAPP',
        delivered: false,
        error,
      };
    }
  }
}

