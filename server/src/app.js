import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import cookieParser from 'cookie-parser';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import multer from 'multer';
import { audit } from './audit.js';
import { changePassword, login, logout, requireAdmin } from './auth.js';
import { config, root } from './config.js';
import { sendWaiting } from './mail.js';
import { AuditLog, CATEGORIES, Enquiry, Settings, Trip } from './models.js';
import { enquiryEditSchema, enquirySchema, passwordSchema, priceSchema, settingsSchema, tripSchema } from './schemas.js';

const slugify = (s) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const str = (v) => (typeof v === 'string' ? v : '');

const parse = (schema) => (req, res, next) => {
  const r = schema.safeParse(req.body);
  if (!r.success) {
    const i = r.error.issues[0];
    return res.status(400).json({ error: i.message, field: i.path.join('.') });
  }
  req.data = r.data;
  next();
};

// Check the real file signature instead of trusting the name or type sent by the browser.
function imageType(b) {
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  if (/^ftypavi[fs]$/.test(b.toString('latin1', 4, 12))) return 'avif';
  return null;
}

async function freeSlug(wanted, id) {
  const base = slugify(wanted) || 'trip';
  for (let n = 1; ; n++) {
    const slug = n === 1 ? base : `${base}-${n}`;
    if (!(await Trip.exists({ slug, _id: { $ne: id } }))) return slug;
  }
}

export function createApp() {
  const app = express();
  if (process.env.HIDE_FROM_SEARCH) app.use((_req, res, next) => { res.set('X-Robots-Tag', 'noindex, nofollow'); next(); });
  if (config.trustProxy) app.set('trust proxy', config.trustProxy);
  app.use(helmet({
    frameguard: { action: 'deny' },
    contentSecurityPolicy: { directives: {
      'frame-ancestors': ["'none'"],
      'style-src': ["'self'", "'unsafe-inline'"], // React and the 3D labels set positions as inline styles
      'connect-src': ["'self'", 'blob:'], // 3D models unpack their own textures as blobs
      'font-src': ["'self'", 'data:'],
      'img-src': ["'self'", 'data:', 'blob:', 'https:'],
      'frame-src': ['https://www.youtube-nocookie.com', 'https://player.vimeo.com'],
      'upgrade-insecure-requests': null,
    } },
  }));
  // Only a signed-in trip editor needs to send much text
  const small = express.json({ limit: '20kb' }), large = express.json({ limit: '1mb' });
  app.use((req, res, next) => (req.path.startsWith('/api/admin/') ? next() : small(req, res, next)));
  app.use(cookieParser());
  app.use('/uploads', express.static(config.uploadDir, { maxAge: '30d', index: false }));

  const api = express.Router();
  api.use(['/auth', '/admin'], (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  const limit = (max, minutes, error) => rateLimit({ windowMs: minutes * 60000, limit: max, standardHeaders: true, legacyHeaders: false, message: { error } });

  api.get('/health', (_req, res) => res.json({ ok: true }));

  // Public
  api.get('/trips', async (req, res) => {
    const filter = { published: true };
    if (CATEGORIES.includes(str(req.query.category))) filter.category = req.query.category;
    res.json(await Trip.find(filter).select('-itinerary -overview -gallery -includes -excludes -packing -faqs -safety -dailyRhythm -fitness -gettingThere').sort('order title').lean());
  });
  api.get('/trips/:slug', async (req, res) => {
    const trip = await Trip.findOne({ slug: req.params.slug, published: true }).lean();
    if (!trip) return res.status(404).json({ error: 'We could not find that trip.' });
    res.json(trip);
  });
  api.get('/settings', async (_req, res) => {
    res.json((await Settings.findOne({ key: 'site' }).select('-_id -__v -key').lean()) ?? {});
  });
  api.post('/enquiries', limit(8, 15, 'Too many enquiries from this connection. Try again in 15 minutes.'), parse(enquirySchema), async (req, res) => {
    const { website, ...data } = req.data;
    if (!website) { await Enquiry.create({ ...data, mail: 'waiting' }); sendWaiting(); } // sent in the background, so the visitor never waits
    res.status(201).json({ ok: true });
  });

  // Admin
  api.post('/auth/login', limit(10, 15, 'Too many attempts. Try again in 15 minutes.'), login);
  api.post('/auth/logout', logout);
  api.post('/auth/password', limit(10, 15, 'Too many attempts. Try again in 15 minutes.'), requireAdmin, parse(passwordSchema), changePassword);
  api.get('/auth/me', requireAdmin, (req, res) => res.json({ email: req.admin.email }));

  const admin = express.Router();
  admin.use(requireAdmin, large);
  admin.param('id', (req, res, next, id) => (/^[a-f0-9]{24}$/.test(id) ? next() : res.status(404).json({ error: 'Not found.' })));

  admin.get('/trips', async (_req, res) => res.json(await Trip.find().sort('category order title').lean()));
  admin.get('/trips/:id', async (req, res) => {
    const trip = await Trip.findById(req.params.id).lean();
    trip ? res.json(trip) : res.status(404).json({ error: 'That trip no longer exists.' });
  });
  admin.post('/trips', parse(tripSchema), async (req, res) => {
    const slug = await freeSlug(req.data.slug || req.data.title);
    const trip = await Trip.create({ ...req.data, slug });
    await audit(req, 'trip.create', trip.title);
    res.status(201).json(trip);
  });
  admin.put('/trips/:id', parse(tripSchema), async (req, res) => {
    const slug = await freeSlug(req.data.slug || req.data.title, req.params.id);
    const next = { ...req.data, slug };
    const cleared = {};
    for (const k of ['days', 'maxAltitude', 'price', 'grade']) if (next[k] === undefined) { delete next[k]; cleared[k] = 1; }
    if (next.order === undefined) delete next.order;
    const trip = await Trip.findByIdAndUpdate(req.params.id, { $set: next, ...(Object.keys(cleared).length && { $unset: cleared }) }, { returnDocument: 'after', runValidators: true });
    if (trip) await audit(req, 'trip.update', trip.title);
    trip ? res.json(trip) : res.status(404).json({ error: 'That trip no longer exists.' });
  });
  admin.patch('/trips/:id/published', async (req, res) => {
    const trip = await Trip.findByIdAndUpdate(req.params.id, { published: req.body?.published === true }, { returnDocument: 'after' });
    if (trip) await audit(req, trip.published ? 'trip.publish' : 'trip.unpublish', trip.title);
    trip ? res.json(trip) : res.status(404).json({ error: 'That trip no longer exists.' });
  });
  admin.patch('/trips/:id/price', parse(priceSchema), async (req, res) => {
    const { price, priceConfirmed } = req.data;
    const trip = await Trip.findByIdAndUpdate(req.params.id, price === undefined ? { $set: { priceConfirmed: false }, $unset: { price: 1 } } : { $set: { price, priceConfirmed } }, { returnDocument: 'after' });
    if (trip) await audit(req, 'trip.price', `${trip.title}: ${price === undefined ? 'no price' : `US$ ${price}`}`);
    trip ? res.json(trip) : res.status(404).json({ error: 'That trip no longer exists.' });
  });
  admin.post('/trips/:id/copy', async (req, res) => {
    const from = await Trip.findById(req.params.id).lean();
    if (!from) return res.status(404).json({ error: 'That trip no longer exists.' });
    const { _id, __v, createdAt, updatedAt, ...rest } = from, title = `${from.title.slice(0, 112)} (copy)`;
    const trip = await Trip.create({ ...rest, title, slug: await freeSlug(title), published: false, featured: false, priceConfirmed: false });
    await audit(req, 'trip.create', title);
    res.status(201).json(trip);
  });
  admin.delete('/trips/:id', async (req, res) => {
    const gone = await Trip.findByIdAndDelete(req.params.id);
    if (gone) await audit(req, 'trip.delete', gone.title);
    res.json({ ok: true });
  });

  admin.get('/enquiries', async (_req, res) => res.json(await Enquiry.find().sort('-createdAt').limit(500).lean()));
  admin.patch('/enquiries/:id', parse(enquiryEditSchema), async (req, res) => {
    const { status, note } = req.data, set = { ...(status !== undefined && { status }), ...(note !== undefined && { note }) };
    const e = await Enquiry.findByIdAndUpdate(req.params.id, { $set: set }, { returnDocument: 'after' });
    if (e) await audit(req, status ? 'enquiry.status' : 'enquiry.note', status ? `${e.id}: ${status}` : e.id);
    e ? res.json(e) : res.status(404).json({ error: 'That enquiry no longer exists.' });
  });
  admin.delete('/enquiries/:id', async (req, res) => {
    const gone = await Enquiry.findByIdAndDelete(req.params.id);
    if (gone) await audit(req, 'enquiry.delete', gone.id); // no visitor details in the log
    res.json({ ok: true });
  });
  admin.put('/settings', parse(settingsSchema), async (req, res) => {
    const saved = await Settings.findOneAndUpdate({ key: 'site' }, req.data, { upsert: true, returnDocument: 'after' });
    await audit(req, 'settings.update');
    res.json(saved);
  });
  admin.get('/audit', async (_req, res) => res.json(await AuditLog.find().sort('-at').limit(200).lean()));

  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024, files: 1 } });
  admin.post('/uploads', upload.single('image'), async (req, res) => {
    const ext = req.file && imageType(req.file.buffer);
    if (!ext) return res.status(400).json({ error: 'Choose a JPG, PNG, WebP or AVIF image.' });
    const name = `${crypto.randomUUID()}.${ext}`;
    await fs.promises.mkdir(config.uploadDir, { recursive: true });
    await fs.promises.writeFile(path.join(config.uploadDir, name), req.file.buffer);
    await audit(req, 'photo.upload', name);
    res.status(201).json({ url: `/uploads/${name}` });
  });

  api.use('/admin', admin);
  api.use((_req, res) => res.status(404).json({ error: 'Not found.' }));
  app.use('/api', api);

  // Production: serve the built React app from the same origin.
  const dist = path.resolve(root, '../client/dist');
  if (fs.existsSync(dist)) {
    // Built files have a new name whenever they change, so browsers may keep them. 3D models and photos are kept for a week.
    app.use('/assets', express.static(path.join(dist, 'assets'), { maxAge: '1y', immutable: true, fallthrough: false }));
    for (const d of ['world', 'photos', 'brand']) app.use(`/${d}`, express.static(path.join(dist, d), { maxAge: '7d', fallthrough: false }));
    app.use(express.static(dist));
    app.get('/{*path}', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.use((err, _req, res, _next) => {
    if (err.status === 404) return res.status(404).json({ error: 'Not found.' });
    if (err.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ error: 'That image is over 8 MB. Choose a smaller one.' });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'The request was not valid JSON.' });
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'That is too much text. Shorten it and try again.' });
    if (err instanceof multer.MulterError || (err.status >= 400 && err.status < 500)) return res.status(400).json({ error: 'The request was not valid.' });
    console.error(err);
    res.status(500).json({ error: 'Something went wrong on our side. Try again.' });
  });
  return app;
}
