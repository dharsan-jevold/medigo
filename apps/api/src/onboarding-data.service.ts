import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

export class OnboardingDataService {
  private readonly key: Buffer;

  constructor(encodedKey = process.env.ONBOARDING_DATA_KEY || '') {
    this.key = Buffer.from(encodedKey, 'base64');
    if (this.key.length !== 32 || this.key.toString('base64') !== encodedKey) {
      throw new Error('Set ONBOARDING_DATA_KEY to a base64-encoded 32-byte key');
    }
  }

  encrypt(value: string): string | null {
    const normalized = value.trim();
    if (!normalized) return null;

    const nonce = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.key, nonce);
    const ciphertext = Buffer.concat([cipher.update(normalized, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `v1.${nonce.toString('base64url')}.${tag.toString('base64url')}.${ciphertext.toString('base64url')}`;
  }

  decrypt(value: string | null): string {
    if (!value) return '';

    const [version, encodedNonce, encodedTag, encodedCiphertext, extra] = value.split('.');
    if (version !== 'v1' || !encodedNonce || !encodedTag || !encodedCiphertext || extra !== undefined) {
      throw new Error('Invalid encrypted onboarding data');
    }

    const nonce = Buffer.from(encodedNonce, 'base64url');
    const tag = Buffer.from(encodedTag, 'base64url');
    if (nonce.length !== 12 || tag.length !== 16) throw new Error('Invalid encrypted onboarding data');

    const decipher = createDecipheriv('aes-256-gcm', this.key, nonce);
    decipher.setAuthTag(tag);
    return Buffer.concat([
      decipher.update(Buffer.from(encodedCiphertext, 'base64url')),
      decipher.final(),
    ]).toString('utf8');
  }
}
