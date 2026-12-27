export function validateEnv(
  config: Record<string, unknown>,
): Record<string, unknown> {
  const errors: string[] = [];

  const nodeEnv = config.NODE_ENV ?? 'development';
  const databaseUrl = config.DATABASE_URL;
  const otpSecret = config.OTP_SECRET;

  function readInteger(
    key: string,
    defaultValue: number,
    min: number,
    max: number,
  ): number {
    const rawValue = config[key] ?? defaultValue;
    const value = typeof rawValue === 'number' || typeof rawValue === 'string' ? Number(rawValue) : Number.NaN;

    if (
      (typeof rawValue === 'string' && rawValue.trim() === '') ||
      !Number.isInteger(value) ||
      value < min ||
      value > max
    ) {
      errors.push(
        `${key} must be an integer between ${min} and ${max}`,
      );
    }

    return value;
  }

  if (
    typeof nodeEnv !== 'string' ||
    !['development', 'production', 'test'].includes(nodeEnv)
  ) {
    errors.push('NODE_ENV is invalid');
  }

  if (
    typeof databaseUrl !== 'string' ||
    !/^postgres(?:ql)?:\/\//.test(databaseUrl)
  ) {
    errors.push('DATABASE_URL is invalid or missing');
  }

  if (
    typeof otpSecret !== 'string' ||
    !/^[a-fA-F0-9]{64}$/.test(otpSecret)
  ) {
    errors.push(
      'OTP_SECRET must be a 64-character hexadecimal string',
    );
  }

  const port = readInteger('PORT', 3000, 1, 65535);

  const otpLength = readInteger(
    'OTP_LENGTH', 6, 6, 8,
  );

  const otpExpiry = readInteger(
    'OTP_EXPIRY_SECONDS', 120, 60, 300,
  );

  const otpMaxAttempts = readInteger(
    'OTP_MAX_ATTEMPTS', 5, 1, 5,
  );

  const otpResend = readInteger(
    'OTP_RESEND_SECONDS', 60, 30, 300,
  );

  const sessionExpiry = readInteger(
    'SESSION_EXPIRY_SECONDS', 2592000, 300, 2592000,
  );

  const trustedDeviceExpiry = readInteger(
    'TRUSTED_DEVICE_EXPIRY_DAYS', 90, 1, 90,
  );

  const stepUpExpiry = readInteger(
    'STEP_UP_EXPIRY_SECONDS', 600, 60, 600,
  );

  if (otpResend > otpExpiry) {
    errors.push(
      'OTP_RESEND_SECONDS must not exceed OTP_EXPIRY_SECONDS',
    );
  }

  const smsEnabled = config.SMS_ENABLED ?? 'false';
const smsProvider = config.SMS_PROVIDER ?? 'mock';
const smsApiKey = config.SMS_API_KEY ?? '';

const smsTimeout = readInteger(
  'SMS_TIMEOUT_MS',
  10000,
  1000,
  30000,
);

if (
  smsEnabled !== 'true' &&
  smsEnabled !== 'false'
) {
  errors.push('SMS_ENABLED must be true or false');
}

if (
  smsProvider !== 'mock' &&
  smsProvider !== 'ippanel'
) {
  errors.push('SMS_PROVIDER is invalid');
}

if (typeof smsApiKey !== 'string') {
  errors.push('SMS_API_KEY must be a string');
}

if (smsEnabled === 'true') {
  if (smsProvider !== 'ippanel') {
    errors.push(
      'Real SMS sending requires IPPanel',
    );
  }

  if (
    typeof smsApiKey !== 'string' ||
    smsApiKey.trim() === ''
  ) {
    errors.push('SMS_API_KEY is required');
  }
}

if (
  nodeEnv === 'production' &&
  smsProvider === 'mock'
) {
  errors.push(
    'Mock SMS provider is not allowed in production',
  );
}

const zibalMerchant = config.ZIBAL_MERCHANT ?? '';
const zibalCallbackUrl = config.ZIBAL_CALLBACK_URL ?? '';
const zibalTimeout = readInteger('ZIBAL_TIMEOUT_MS', 10000, 1000, 30000);
if (typeof zibalMerchant !== 'string' || typeof zibalCallbackUrl !== 'string') errors.push('ZIBAL_MERCHANT and ZIBAL_CALLBACK_URL must be strings');
if (typeof zibalCallbackUrl === 'string' && zibalCallbackUrl && !zibalCallbackUrl.startsWith('https://')) errors.push('ZIBAL_CALLBACK_URL must be an HTTPS URL');

const corsOriginsRaw = config.CORS_ORIGINS ?? '';
if (typeof corsOriginsRaw !== 'string') errors.push('CORS_ORIGINS must be a comma-separated string');
const trustProxyRaw = config.TRUST_PROXY ?? 'false';
if (typeof trustProxyRaw !== 'string' || !/^(?:true|false|\d+)$/.test(trustProxyRaw.trim())) {
  errors.push('TRUST_PROXY must be true, false, or a non-negative integer hop count');
}
const iranIpEnabledRaw = config.IRAN_IP_ENFORCEMENT_ENABLED ?? 'true';
if (iranIpEnabledRaw !== 'true' && iranIpEnabledRaw !== 'false') {
  errors.push('IRAN_IP_ENFORCEMENT_ENABLED must be true or false');
}
const iranIpAllowlistRaw = config.IRAN_IP_ALLOWLIST ?? '';
if (typeof iranIpAllowlistRaw !== 'string') {
  errors.push('IRAN_IP_ALLOWLIST must be a comma-separated string of IPs/CIDRs');
}
const iranIpCidrFileRaw = config.IRAN_IP_CIDR_FILE ?? '';
if (typeof iranIpCidrFileRaw !== 'string') {
  errors.push('IRAN_IP_CIDR_FILE must be a file path string');
}
const allowLocalhostAsIranRaw =
  config.ALLOW_LOCALHOST_AS_IRAN_IP ?? (nodeEnv === 'production' ? 'false' : 'true');
if (allowLocalhostAsIranRaw !== 'true' && allowLocalhostAsIranRaw !== 'false') {
  errors.push('ALLOW_LOCALHOST_AS_IRAN_IP must be true or false');
}

const dbPoolMax = readInteger('DB_POOL_MAX', 10, 1, 100);
const dbPoolIdleTimeoutMs = readInteger('DB_POOL_IDLE_TIMEOUT_MS', 30000, 1000, 300000);
const dbPoolConnectionTimeoutMs = readInteger('DB_POOL_CONNECTION_TIMEOUT_MS', 5000, 1000, 60000);
const pdfMaxConcurrent = readInteger('PDF_MAX_CONCURRENT', 2, 1, 16);
const pdfMaxQueue = readInteger('PDF_MAX_QUEUE', 15, 1, 200);
const mediaSharpConcurrency = readInteger('MEDIA_SHARP_CONCURRENCY', 2, 1, 8);
const mediaImageMaxConcurrent = readInteger('MEDIA_IMAGE_MAX_CONCURRENT', 2, 1, 16);
const mediaVideoMaxConcurrent = readInteger('MEDIA_VIDEO_MAX_CONCURRENT', 1, 1, 4);
const storageMaxUploadMb = readInteger('STORAGE_MAX_UPLOAD_MB', 200, 1, 2048);

  if (errors.length > 0) {
    throw new Error(
      `Environment validation failed:\n${errors.join('\n')}`,
    );
  }

  return {
    ...config,
    NODE_ENV: nodeEnv,
    PORT: port,
    CORS_ORIGINS: typeof corsOriginsRaw === 'string' ? corsOriginsRaw.trim() : '',
    TRUST_PROXY: typeof trustProxyRaw === 'string' ? trustProxyRaw.trim() : 'false',
    IRAN_IP_ENFORCEMENT_ENABLED: iranIpEnabledRaw,
    IRAN_IP_ALLOWLIST: typeof iranIpAllowlistRaw === 'string' ? iranIpAllowlistRaw.trim() : '',
    IRAN_IP_CIDR_FILE: typeof iranIpCidrFileRaw === 'string' ? iranIpCidrFileRaw.trim() : '',
    ALLOW_LOCALHOST_AS_IRAN_IP: allowLocalhostAsIranRaw,
    DB_POOL_MAX: dbPoolMax,
    DB_POOL_IDLE_TIMEOUT_MS: dbPoolIdleTimeoutMs,
    DB_POOL_CONNECTION_TIMEOUT_MS: dbPoolConnectionTimeoutMs,
    PDF_MAX_CONCURRENT: pdfMaxConcurrent,
    PDF_MAX_QUEUE: pdfMaxQueue,
    MEDIA_SHARP_CONCURRENCY: mediaSharpConcurrency,
    MEDIA_IMAGE_MAX_CONCURRENT: mediaImageMaxConcurrent,
    MEDIA_VIDEO_MAX_CONCURRENT: mediaVideoMaxConcurrent,
    STORAGE_MAX_UPLOAD_MB: storageMaxUploadMb,
    DATABASE_URL: databaseUrl,
    OTP_SECRET: otpSecret,
    OTP_LENGTH: otpLength,
    OTP_EXPIRY_SECONDS: otpExpiry,
    OTP_MAX_ATTEMPTS: otpMaxAttempts,
    OTP_RESEND_SECONDS: otpResend,
    SESSION_EXPIRY_SECONDS: sessionExpiry,
    TRUSTED_DEVICE_EXPIRY_DAYS: trustedDeviceExpiry,
    STEP_UP_EXPIRY_SECONDS: stepUpExpiry,
    SMS_ENABLED: smsEnabled,
    SMS_PROVIDER: smsProvider,
    SMS_API_KEY: smsApiKey,
    SMS_TIMEOUT_MS: smsTimeout,
    ZIBAL_MERCHANT: zibalMerchant,
    ZIBAL_CALLBACK_URL: zibalCallbackUrl,
    ZIBAL_TIMEOUT_MS: zibalTimeout,
  };
}
