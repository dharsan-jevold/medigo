import { OutboundOtpService } from './outbound-otp.service';

describe('OutboundOtpService', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('defaults to authenticated app retrieval fallback', async () => {
    delete process.env.CUSTOMER_OTP_CHANNEL;
    const service = new OutboundOtpService();
    const result = await service.sendCustomerDeliveryOtp('+919876543210', '123456', 'MG-TEST');
    expect(result).toEqual({
      channel: 'APP_FALLBACK',
      delivered: true,
    });
  });

  it('does not fabricate success when SMS credentials are absent', async () => {
    process.env.CUSTOMER_OTP_CHANNEL = 'sms';
    delete process.env.TWILIO_ACCOUNT_SID;
    delete process.env.TWILIO_AUTH_TOKEN;
    delete process.env.TWILIO_FROM_NUMBER;

    const service = new OutboundOtpService();
    const result = await service.sendCustomerDeliveryOtp('+919876543210', '123456', 'MG-TEST');
    expect(result.channel).toBe('SMS');
    expect(result.delivered).toBe(false);
    expect(result.error).toContain('SMS provider credentials are missing');
  });

  it('does not fabricate success when WhatsApp credentials are absent', async () => {
    process.env.CUSTOMER_OTP_CHANNEL = 'whatsapp';
    delete process.env.WHATSAPP_PHONE_NUMBER_ID;
    delete process.env.WHATSAPP_ACCESS_TOKEN;

    const service = new OutboundOtpService();
    const result = await service.sendCustomerDeliveryOtp('+919876543210', '123456', 'MG-TEST');
    expect(result.channel).toBe('WHATSAPP');
    expect(result.delivered).toBe(false);
    expect(result.error).toContain('WhatsApp provider credentials are missing');
  });
});

