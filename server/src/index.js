import { createApp } from './app.js';
import { ensureAdmin } from './auth.js';
import { config } from './config.js';
import { connect, disconnect } from './db.js';
import { startMail } from './mail.js';
import { Settings, Trip } from './models.js';
import { seed } from './seed.js';

await connect();
await ensureAdmin();
// A brand new database gets the sample trips and contact details
if (!(await Trip.countDocuments()) && !(await Settings.countDocuments())) console.log(`Added ${await seed()} sample trips`);
const server = createApp().listen(config.port, process.env.HOST || (config.production ? undefined : 'localhost'), () => console.log(`API ready on http://localhost:${config.port}`));
startMail();

for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, async () => { server.close(); await disconnect(); process.exit(0); });
