import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { audit } from './audit.js';
import { config } from './config.js';
import { Admin, Session } from './models.js';

const COOKIE = 'ie_admin', HOURS = 12, COST = 12;
const cookieOptions = { httpOnly: true, sameSite: 'strict', secure: config.production, path: '/api' };
const dummyHash = bcrypt.hashSync('not-a-real-password', COST);

export async function login(req, res) {
  const email = String(req.body?.email ?? '').trim().toLowerCase();
  const password = String(req.body?.password ?? '');
  const admin = await Admin.findOne({ email });
  // Always compare, so timing does not reveal which emails exist.
  const ok = await bcrypt.compare(password, admin?.passwordHash ?? dummyHash);
  if (!admin || !ok) {
    await audit(req, 'login.failed', admin ? 'Wrong password' : 'Unknown email', admin?.email ?? ''); // never what was typed
    return res.status(401).json({ error: 'That username and password do not match.' });
  }
  const jti = crypto.randomUUID(), life = HOURS * 3600 * 1000;
  await Session.create({ _id: jti, admin: admin._id, expiresAt: new Date(Date.now() + life) });
  await audit(req, 'login.ok', '', email);
  const token = jwt.sign({ sub: admin.id, jti }, config.jwtSecret, { algorithm: 'HS256', expiresIn: `${HOURS}h` });
  res.cookie(COOKIE, token, { ...cookieOptions, maxAge: life }).json({ email });
}

// The signed cookie is not enough: its session and its admin must still exist
async function whoIs(req) {
  let t; try { t = jwt.verify(req.cookies[COOKIE] ?? '', config.jwtSecret, { algorithms: ['HS256'] }); } catch { return null; }
  const s = typeof t.jti === 'string' && (await Session.findOne({ _id: t.jti, expiresAt: { $gt: new Date() } }).lean()), a = s && String(s.admin) === t.sub && (await Admin.findById(s.admin).lean());
  return a ? { id: String(a._id), email: a.email, session: s._id } : null;
}

export async function logout(req, res) {
  req.admin = await whoIs(req);
  if (req.admin) { await Session.deleteOne({ _id: req.admin.session }); await audit(req, 'logout'); }
  res.clearCookie(COOKIE, cookieOptions).json({ ok: true });
}

export async function requireAdmin(req, res, next) {
  req.admin = await whoIs(req);
  if (!req.admin) return res.status(401).json({ error: 'Sign in to continue.' });
  next();
}

export async function changePassword(req, res) {
  const admin = await Admin.findById(req.admin.id);
  if (!admin || !(await bcrypt.compare(req.data.current, admin.passwordHash))) {
    await audit(req, 'password.failed');
    return res.status(400).json({ error: 'Your current password is not right.' });
  }
  admin.passwordHash = await bcrypt.hash(req.data.next, COST); await admin.save();
  await Session.deleteMany({ admin: admin._id, _id: { $ne: req.admin.session } }); // every other device has to sign in again
  await audit(req, 'password.change');
  res.json({ ok: true });
}

export async function ensureAdmin() {
  if (await Admin.countDocuments()) return;
  if (!config.adminEmail || !config.adminPassword) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD in server/.env');
  await Admin.create({ email: config.adminEmail, passwordHash: await bcrypt.hash(config.adminPassword, COST) });
}
