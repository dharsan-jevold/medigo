import { OnboardingDataService } from './onboarding-data.service';

describe('OnboardingDataService', () => {
  const key = Buffer.alloc(32, 7).toString('base64');
  const service = new OnboardingDataService(key);

  it('encrypts sensitive data and decrypts it back', () => {
    const encrypted = service.encrypt('ABCDE1234F');

    expect(encrypted).not.toContain('ABCDE1234F');
    expect(service.decrypt(encrypted)).toBe('ABCDE1234F');
  });

  it('uses a fresh nonce for each encryption', () => {
    expect(service.encrypt('123456789012')).not.toBe(service.encrypt('123456789012'));
  });

  it('rejects data encrypted with a different key or altered ciphertext', () => {
    const encrypted = service.encrypt('123456789012')!;
    const tampered = `${encrypted.slice(0, -1)}${encrypted.endsWith('A') ? 'B' : 'A'}`;

    expect(() => service.decrypt(tampered)).toThrow();
    expect(() => new OnboardingDataService(Buffer.alloc(32, 8).toString('base64')).decrypt(encrypted)).toThrow();
  });

  it('rejects missing or invalid encryption keys', () => {
    expect(() => new OnboardingDataService('')).toThrow('ONBOARDING_DATA_KEY');
  });
});
