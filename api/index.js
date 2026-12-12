import { createApp } from '../server/index.js';
import { connectDB, isDBConnected } from '../server/db.js';
import { ensureSeededOnBoot } from '../server/data/seed.js';

const app = createApp();
let initPromise = null;

async function tryConnectMongo() {
  if (isDBConnected() || !process.env.MONGODB_URI) return;
  if (!initPromise) {
    initPromise = (async () => {
      await connectDB(process.env.MONGODB_URI);
      await ensureSeededOnBoot();
    })().catch((err) => {
      console.warn('MongoDB connection unavailable on Vercel; using in-memory fallback:', err.message);
    });
  }
  await initPromise;
}

export default async function handler(req, res) {
  await tryConnectMongo();
  return app(req, res);
}
