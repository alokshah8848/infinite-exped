import mongoose from 'mongoose';
const { Schema, model } = mongoose;

export const CATEGORIES = ['expedition', 'trek', 'tour', 'religious', 'seasonal', 'activity'];
export const GRADES = ['Easy', 'Moderate', 'Challenging', 'Strenuous', 'Technical'];

// Which 3D scene a day plays. Empty means the site picks it from the title. Names match SCENES in client/src/three/plan.js
export const SCENES = ['walk', 'bus', 'jeep', 'flight', 'arrive', 'depart', 'stay', 'camp', 'city', 'raft', 'kayak', 'fly', 'climb', 'canyon', 'bungee', 'zip', 'bike', 'film', 'safari', 'temple', 'motorbike', 'cable', 'yoga', 'sketch'];

const Photo = new Schema(
  { url: String, alt: String, credit: String, license: String, source: String },
  { _id: false }
);

const Slot = new Schema({ time: String, text: String }, { _id: false });
const PackGroup = new Schema({ group: String, items: [String] }, { _id: false });
const Faq = new Schema({ q: String, a: String }, { _id: false });

const Day = new Schema(
  { title: String, span: { type: Number, default: 1 }, detail: String, altitude: Number, high: Number, time: String, stay: String, meals: String, distance: Number, tip: String, scene: String, schedule: [Slot] },
  { _id: false }
);

const tripSchema = new Schema(
  {
    title: { type: String, required: true },
    slug: { type: String, required: true, unique: true },
    category: { type: String, enum: CATEGORIES, required: true, index: true },
    region: String,
    summary: String,
    overview: String,
    duration: String,
    days: Number,
    maxAltitude: Number,
    tourType: { type: String, enum: ['cultural', 'other'] }, // only for tours; empty means cultural
    grade: { type: String, enum: GRADES },
    season: String,
    groupSize: String,
    price: Number,
    priceConfirmed: { type: Boolean, default: false },
    cover: Photo,
    gallery: [Photo],
    videoUrl: String,
    highlights: [String],
    includes: [String],
    excludes: [String],
    permits: [String],
    routeNote: String,
    gettingThere: String,
    fitness: String,
    dailyRhythm: [Slot],
    packing: [PackGroup],
    safety: [String],
    faqs: [Faq],
    itinerary: [Day],
    featured: { type: Boolean, default: false },
    published: { type: Boolean, default: false, index: true },
    order: { type: Number, default: 100 },
  },
  { timestamps: true }
);

const enquirySchema = new Schema(
  {
    name: String,
    email: String,
    phone: String,
    tripTitle: String,
    travelMonth: String,
    people: Number,
    message: String,
    status: { type: String, enum: ['new', 'replied', 'closed'], default: 'new' },
    note: String, // private, for the office
    mail: { type: String, enum: ['waiting', 'sent'] },
  },
  { timestamps: true }
);

const settingsSchema = new Schema({
  key: { type: String, default: 'site', unique: true },
  phone: String,
  phone2: String,
  whatsapp: String,
  email: String,
  address: String,
  about: String,
  instagram: String,
  facebook: String,
  linkedin: String,
  youtube: String,
});

const adminSchema = new Schema({ email: { type: String, unique: true }, passwordHash: String });

// One record per signed-in browser, so signing out really ends it
const sessionSchema = new Schema({ _id: String, admin: { type: Schema.Types.ObjectId, required: true }, expiresAt: { type: Date, index: { expireAfterSeconds: 0 } } });
const auditSchema = new Schema({ action: String, target: String, email: String, ip: String, at: { type: Date, default: Date.now, immutable: true, index: { expireAfterSeconds: 365 * 86400 } } }, { versionKey: false });

export const Trip = model('Trip', tripSchema);
export const Enquiry = model('Enquiry', enquirySchema);
export const Settings = model('Settings', settingsSchema);
export const Admin = model('Admin', adminSchema);
export const Session = model('Session', sessionSchema);
export const AuditLog = model('AuditLog', auditSchema);
