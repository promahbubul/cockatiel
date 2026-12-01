import dotenv from 'dotenv';

dotenv.config();

function required(name: string): string {
  const value = process.env[name];
  if (!value || !value.trim()) {
    throw new Error(`Missing required environment variable: ${name}. Copy .env.example to .env and fill it in.`);
  }
  return value.trim();
}

function optional(name: string): string | undefined {
  const value = process.env[name];
  return value && value.trim() ? value.trim() : undefined;
}

const jwtSecret = required('JWT_SECRET');
if (jwtSecret.length < 32) {
  throw new Error('JWT_SECRET must be at least 32 characters long.');
}

export const env = {
  /** Enables developer conveniences: verification codes are printed to the console and auth rate limits are relaxed. Never enable in production. */
  devMode: process.env.DEV_MODE === 'true',
  port: Number(process.env.PORT) || 5000,
  /** Public address of this server; emails load the logo from here, so it must be reachable from the internet. */
  publicUrl: (optional('PUBLIC_URL') || 'https://cockatiel.mahbubsoft.com').replace(/\/+$/, ''),
  mongoUri: optional('MONGODB_URI') || 'mongodb://localhost:27017/cockatiel',
  jwtSecret,
  jwtExpiresIn: optional('JWT_EXPIRES_IN') || '30d',
  cloudinary: {
    cloudName: required('CLOUDINARY_CLOUD_NAME'),
    apiKey: required('CLOUDINARY_API_KEY'),
    apiSecret: required('CLOUDINARY_API_SECRET'),
  },
  agora: {
    appId: required('AGORA_APP_ID'),
    appCertificate: required('AGORA_APP_CERTIFICATE'),
  },
  smtp: {
    host: optional('SMTP_HOST'),
    port: Number(process.env.SMTP_PORT) || 587,
    user: optional('SMTP_USER'),
    pass: optional('SMTP_PASS'),
    from: optional('SMTP_FROM'),
  },
};
