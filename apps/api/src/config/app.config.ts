import { registerAs } from '@nestjs/config';

function parseTrustProxy(raw: string | undefined): boolean | number {
  const value = (raw ?? 'false').trim();
  if (value === 'true') return true;
  if (value === 'false' || value === '') return false;
  return Number(value);
}

export default registerAs('app', () => ({
  name: 'Noujan Tech',
  environment: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT ?? 3000),
  corsOrigins: (process.env.CORS_ORIGINS ?? '')
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean),
  trustProxy: parseTrustProxy(process.env.TRUST_PROXY),
}));
