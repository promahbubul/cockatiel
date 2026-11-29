import crypto from 'node:crypto';

export const OTP_TTL_MS = 15 * 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;

export interface StoredOtp {
  code: string; // sha256 hash of the 6-digit code
  expiresAt: Date;
  attempts?: number;
}

export function hashOtp(code: string): string {
  return crypto.createHash('sha256').update(code).digest('hex');
}

/** Generates a random 6-digit code and the record to store (only the hash is stored). */
export function createOtp(): { code: string; record: StoredOtp } {
  const code = crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
  return {
    code,
    record: { code: hashOtp(code), expiresAt: new Date(Date.now() + OTP_TTL_MS), attempts: 0 },
  };
}

export type OtpCheck = 'valid' | 'invalid' | 'expired' | 'too_many_attempts';

/** Compares a submitted code against the stored record. Increments attempts on the record (caller must save). */
export function checkOtp(stored: StoredOtp | undefined | null, submitted: string): OtpCheck {
  if (!stored || !stored.code || !stored.expiresAt) return 'invalid';
  if (new Date(stored.expiresAt).getTime() <= Date.now()) return 'expired';
  if ((stored.attempts || 0) >= OTP_MAX_ATTEMPTS) return 'too_many_attempts';

  const a = Buffer.from(stored.code, 'hex');
  const b = Buffer.from(hashOtp(submitted), 'hex');
  if (a.length === b.length && crypto.timingSafeEqual(a, b)) return 'valid';

  stored.attempts = (stored.attempts || 0) + 1;
  return 'invalid';
}

export const OTP_ERROR_MESSAGES: Record<Exclude<OtpCheck, 'valid'>, string> = {
  invalid: 'Invalid verification code',
  expired: 'This code has expired. Please request a new one.',
  too_many_attempts: 'Too many incorrect attempts. Please request a new code.',
};
