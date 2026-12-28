import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Settings, Trip } from './models.js';
import { trips } from './seed-data.js';

const photosFile = fileURLToPath(new URL('./photos.json', import.meta.url));

// Shown on the site until changed under Admin, Contact details
export const CONTACT = { phone: '+977 981-6918744', phone2: '+977 982-7740746', email: 'infinite.exped@gmail.com' };
const SOCIAL = { facebook: 'https://www.facebook.com/profile.php?id=100086410749728', instagram: 'https://www.instagram.com/infinite_exped/', linkedin: 'https://www.linkedin.com/company/infinite-exped/' };
async function addContact() {
  await Settings.updateOne({ key: 'site' }, { $setOnInsert: { key: 'site', ...CONTACT } }, { upsert: true });
  // Fill a social link only if it was never set, so links changed or cleared in the admin panel stay that way
  for (const [k, v] of Object.entries(SOCIAL)) await Settings.updateOne({ key: 'site', [k]: { $exists: false } }, { $set: { [k]: v } });
}

function samples() {
  const photos = JSON.parse(fs.readFileSync(photosFile, 'utf8'));
  return trips.map(({ photo, ...t }) => ({
    ...t,
    slug: t.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
    cover: photos[photo]?.[0],
    gallery: photos[photo]?.slice(1) ?? [],
    published: true,
  }));
}

export async function seed() {
  const list = samples();
  await Trip.insertMany(list);
  await addContact();
  return list.length;
}

// Adds new sample trips and refreshes old ones, but leaves alone any trip edited in the admin panel.
export async function updateSamples() {
  const done = { added: 0, refreshed: 0, kept: 0 };
  await addContact();
  for (const t of samples()) {
    const old = await Trip.findOne({ slug: t.slug }).lean();
    if (!old) { await Trip.create(t); done.added++; }
    else if (+old.createdAt === +old.updatedAt) { await Trip.updateOne({ _id: old._id }, { $set: t }, { timestamps: false }); done.refreshed++; }
    else done.kept++;
  }
  return done;
}

// `npm run seed` never overwrites your edits. It does bring back a sample trip you deleted.
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const { connect, disconnect } = await import('./db.js');
  await connect();
  console.log(await updateSamples());
  await disconnect();
}
