import { registerAs } from '@nestjs/config';

export default registerAs('auth', () => ({
  otp: {
    secret: process.env.OTP_SECRET!,
    length: Number(process.env.OTP_LENGTH ?? 6),
    expirySeconds: Number(
      process.env.OTP_EXPIRY_SECONDS ?? 120,
    ),
    maxAttempts: Number(
      process.env.OTP_MAX_ATTEMPTS ?? 5,
    ),
    resendSeconds: Number(
      process.env.OTP_RESEND_SECONDS ?? 60,
    ),
  },

  session: {
    expirySeconds: Number(
      process.env.SESSION_EXPIRY_SECONDS ?? 2592000,
    ),
  },

  trustedDevice: {
    expiryDays: Number(
      process.env.TRUSTED_DEVICE_EXPIRY_DAYS ?? 90,
    ),
  },

  stepUp: {
    expirySeconds: Number(
      process.env.STEP_UP_EXPIRY_SECONDS ?? 600,
    ),
  },
}));