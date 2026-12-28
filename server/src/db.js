import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import mongoose from 'mongoose';
import { config, root } from './config.js';

let local;

export async function connect() {
  let uri = config.mongoUri;
  if (!uri) {
    if (config.production) throw new Error('Set MONGODB_URI before running in production.');
    // Development: a real mongod whose files persist in server/.data
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    const dbPath = path.join(root, '.data');
    fs.mkdirSync(dbPath, { recursive: true });
    local = await MongoMemoryServer.create({
      binary: { downloadDir: path.join(os.homedir(), '.cache', 'mongodb-binaries') },
      instance: { dbPath, storageEngine: 'wiredTiger', dbName: 'infinite-exped' },
    });
    uri = local.getUri('infinite-exped');
  }
  // Confirm a write only once it is on disk, so stopping the server never loses a save.
  await mongoose.connect(uri, { writeConcern: { w: 'majority', journal: true } });
}

export async function disconnect() {
  await mongoose.disconnect();
  if (local) await local.stop({ doCleanup: false });
}
