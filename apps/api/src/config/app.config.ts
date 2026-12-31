import { registerAs } from '@nestjs/config';

function parseTrustProxy(raw: string | undefined): boolean | number {
  const value = (raw ?? 'false').trim();
  if (value === 'true') return true;
  if (value === 'false' || value === '') return false;
  return Number(value);
}

const DEFAULT_DEV_CORS_ORIGINS = [
  'http://localhost:3000',
  'http://localhost:3001',
  'http://localhost:5173',
];

export default registerAs('app', () => {
  const environment = process.env.NODE_ENV ?? 'development';
  const configuredOrigins = (process.env.CORS_ORIGINS ?? '')
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean);

  return {
    name: 'Noujan Tech',
    environment,
    port: Number(process.env.PORT ?? 3000),
    corsOrigins:
      configuredOrigins.length > 0
        ? configuredOrigins
        : environment === 'development'
          ? DEFAULT_DEV_CORS_ORIGINS
          : [],
    trustProxy: parseTrustProxy(process.env.TRUST_PROXY),
  };
});
