import { z } from 'zod';
import { CATEGORIES, GRADES, SCENES } from './models.js';

const text = (max = 300) => z.string().trim().max(max).optional().default('');
const num = (max) => z.coerce.number().min(0).max(max).nullish().transform((v) => v ?? undefined);
// Only web links or our own uploads: blocks javascript: and data: URLs.
const link = z.string().trim().max(600).refine((v) => v === '' || /^https?:\/\//i.test(v) || /^\/(uploads|photos)\//.test(v), 'Use a full link starting with https://').optional().default('');
const lines = z.array(z.string().trim().max(300)).max(40).optional().default([]).transform((a) => a.filter(Boolean));

const slots = z.array(z.object({ time: text(40), text: text(400) })).max(30).optional().default([]).transform((a) => a.filter((x) => x.text));

const photo = z.object({ url: link, alt: text(), credit: text(), license: text(), source: link });

export const tripSchema = z.object({
  title: z.string().trim().min(3, 'Give the trip a title').max(120),
  slug: text(140),
  category: z.enum(CATEGORIES),
  region: text(), summary: text(400), overview: text(5000), duration: text(60),
  days: num(120), maxAltitude: num(8849),
  tourType: z.enum(['cultural', 'other']).optional(),
  grade: z.enum(GRADES).optional(),
  season: text(), groupSize: text(60),
  price: num(500000), priceConfirmed: z.boolean().optional().default(false),
  cover: photo.optional(), gallery: z.array(photo).max(30).optional().default([]),
  videoUrl: link,
  highlights: lines, includes: lines, excludes: lines, permits: lines,
  routeNote: text(1000), gettingThere: text(2000), fitness: text(2000),
  dailyRhythm: slots, safety: lines,
  packing: z.array(z.object({ group: text(80), items: lines })).max(15).optional().default([]).transform((a) => a.filter((g) => g.group && g.items.length)),
  faqs: z.array(z.object({ q: text(200), a: text(1000) })).max(20).optional().default([]).transform((a) => a.filter((f) => f.q && f.a)),
  itinerary: z.array(z.object({
    title: text(160), span: z.coerce.number().int().min(1).max(60).optional().default(1), detail: text(2000), altitude: num(8849), high: num(8849),
    time: text(60), stay: text(80), meals: text(80), distance: num(1000), tip: text(500), scene: z.enum(['', ...SCENES]).nullish().transform((v) => v || undefined), schedule: slots,
  })).max(120).optional().default([]),
  featured: z.boolean().optional().default(false),
  published: z.boolean().optional().default(false),
  order: num(9999),
});

export const enquirySchema = z.object({
  name: z.string().trim().min(2, 'Enter your name').max(100),
  email: z.email('Enter a valid email address').max(200),
  phone: text(40), tripTitle: text(140), travelMonth: text(40),
  people: num(200),
  message: text(3000),
  website: z.string().optional(), // honeypot
});

export const settingsSchema = z.object({
  phone: text(60), phone2: text(60), whatsapp: text(60),
  email: z.union([z.literal(''), z.email('Enter a valid email address')]).optional().default(''),
  address: text(), about: text(3000), instagram: link, facebook: link, linkedin: link, youtube: link,
});

export const priceSchema = z.object({ price: num(500000), priceConfirmed: z.boolean().optional().default(false) });
export const enquiryEditSchema = z.object({ status: z.enum(['new', 'replied', 'closed'], 'Unknown status.').optional(), note: z.string().trim().max(2000, 'Keep the note under 2,000 characters').optional() })
  .refine((v) => v.status !== undefined || v.note !== undefined, 'Nothing to change.');
// bcrypt only reads the first 72 bytes, so longer passwords are refused instead of silently cut
export const passwordSchema = z.object({ current: z.string('Enter your current password').min(1, 'Enter your current password').max(200), next: z.string('Enter a new password').min(12, 'Use at least 12 characters for the new password').refine((v) => Buffer.byteLength(v) <= 72, 'That password is too long') })
  .refine((v) => v.current !== v.next, 'Choose a password that is different from the current one');
