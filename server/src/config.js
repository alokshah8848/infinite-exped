import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const envFile = path.join(root, '.env');

// `npm start` passes --production, so the live site never runs in development mode by accident
if (process.argv.includes('--production')) process.env.NODE_ENV = 'production';

// First run: write a .env with random secrets so nothing ships with a default password.
if (!fs.existsSync(envFile) && process.env.NODE_ENV !== 'production') {
  const rnd = (n) => crypto.randomBytes(n).toString('base64url');
  fs.writeFileSync(
    envFile,
    [
      '# Created on first run. Keep this file private.',
      '# Leave MONGODB_URI empty to use a local database stored in server/.data',
      'MONGODB_URI=',
      'PORT=5050',
      `JWT_SECRET=${rnd(48)}`,
      'ADMIN_EMAIL=admin@example.com',
      `ADMIN_PASSWORD=${rnd(12)}`,
      '',
    ].join('\n')
  );
  (await import('dotenv')).config({ path: envFile, quiet: true });
} else {
  (await import('dotenv')).config({ path: envFile, quiet: true });
}

export const config = {
  port: Number(process.env.PORT) || 5050,
  mongoUri: process.env.MONGODB_URI || '',
  jwtSecret: process.env.JWT_SECRET,
  adminEmail: (process.env.ADMIN_EMAIL || '').toLowerCase(),
  adminPassword: process.env.ADMIN_PASSWORD,
  production: process.env.NODE_ENV === 'production',
  uploadDir: process.env.UPLOAD_DIR || path.join(root, 'uploads'), // on a host, point this at its permanent disk
  mail: { host: process.env.SMTP_HOST || 'smtp.gmail.com', port: Number(process.env.SMTP_PORT) || 465, user: process.env.SMTP_USER || '', pass: (process.env.SMTP_PASS || '').replace(/\s/g, ''), to: process.env.MAIL_TO || '', cc: process.env.MAIL_CC || '' },
  // How many proxies (Nginx, Cloudflare, the host's load balancer) sit in front, so limits and logs see the real visitor
  trustProxy: Number(process.env.TRUST_PROXY) || 0,
};

if (!config.jwtSecret) throw new Error('JWT_SECRET is missing. Set it in server/.env');
if (config.production) {
  const weak = (v, n) => !v || v.length < n || /^use-a-long/.test(v);
  if (weak(config.jwtSecret, 32)) throw new Error('JWT_SECRET is too weak for a live site. Use at least 32 random characters.');
  if (config.adminPassword && weak(config.adminPassword, 12)) throw new Error('ADMIN_PASSWORD is too weak for a live site. Use at least 12 random characters.');
}
