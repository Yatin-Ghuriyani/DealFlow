import { createApp } from '../server/index.js';
import { connectDB, isDBConnected } from '../server/db.js';
import { ensureSeededOnBoot } from '../server/data/seed.js';

const app = createApp();
let initPromise = null;

async function ensureReady() {
  if (isDBConnected()) return;
  if (!initPromise) {
    initPromise = (async () => {
      await connectDB();
      await ensureSeededOnBoot();
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  await initPromise;
}

export default async function handler(req, res) {
  const url = req.url || '';
  const isProbe = url.startsWith('/api/health') || url.startsWith('/api/docs');
  try {
    if (!isProbe) {
      await ensureReady();
    } else if (process.env.MONGODB_URI) {
      await ensureReady().catch(() => {});
    }
  } catch (err) {
    return res.status(503).json({
      error: {
        code: 'DATABASE_UNAVAILABLE',
        message: err.message
      }
    });
  }
  return app(req, res);
}
