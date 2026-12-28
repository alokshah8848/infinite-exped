// Forgotten admin password: stop the site, then `npm --prefix server run reset-admin`. Sign in again with ADMIN_EMAIL and ADMIN_PASSWORD from server/.env.
import { ensureAdmin } from './auth.js';
import { config } from './config.js';
import { connect, disconnect } from './db.js';
import { Admin, Session } from './models.js';

if (!config.adminEmail || !config.adminPassword) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD in server/.env first');
await connect();
await Admin.deleteMany(); await Session.deleteMany();
await ensureAdmin();
console.log('Done. Sign in with the email and password in server/.env.');
await disconnect(); process.exit(0);
