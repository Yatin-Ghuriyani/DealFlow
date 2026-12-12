import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import helmet from 'helmet';
import compression from 'compression';
import morgan from 'morgan';
import { config } from './config.js';
import { connectDB } from './db.js';
import { ensureSeededOnBoot } from './data/seed.js';
import companiesRouter from './routes/companies.js';
import intakeRouter from './routes/intake.js';
import matchesRouter from './routes/matches.js';
import requestsRouter from './routes/requests.js';
import metaRouter from './routes/meta.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, '../public');
const LEAFLET_DIR = path.resolve(__dirname, '../node_modules/leaflet/dist');

export function createApp() {
  const app = express();

  app.use(
    helmet({
      referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
          imgSrc: ["'self'", 'data:', 'https://tile.openstreetmap.org', 'https://*.tile.openstreetmap.org', 'https://*.basemaps.cartocdn.com'],
          connectSrc: ["'self'"]
        }
      }
    })
  );
  app.use(compression());
  app.use(express.json({ limit: '1mb' }));
  if (config.nodeEnv !== 'test') {
    app.use(morgan('tiny'));
  }

  app.use('/api/companies', companiesRouter);
  app.use('/api/intake', intakeRouter);
  app.use('/api/matches', matchesRouter);
  app.use('/api/requests', requestsRouter);
  app.use('/api', metaRouter);

  // Unknown API endpoints return structured 404 JSON
  app.use('/api', (req, res) => {
    res.status(404).json({
      error: { code: 'NOT_FOUND', message: `API route ${req.method} ${req.originalUrl} not found.` }
    });
  });

  // Static files + Leaflet assets + SPA History API fallback
  app.use('/vendor/leaflet', express.static(LEAFLET_DIR));
  app.use(express.static(PUBLIC_DIR, { index: false }));
  app.get('*', (req, res) => {
    res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
  });

  // Central error handler
  app.use((err, req, res, _next) => {
    console.error(err);
    const status = err.status || 500;
    res.status(status).json({
      error: {
        code: err.code || 'INTERNAL_ERROR',
        message: err.message || 'An unexpected server error occurred.'
      }
    });
  });

  return app;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  (async () => {
    try {
      await connectDB();
      await ensureSeededOnBoot();
    } catch (err) {
      console.warn('MongoDB unavailable; running seamlessly on in-memory fallback store:', err.message);
    }
    const app = createApp();
    app.listen(config.port, '0.0.0.0', () => {
      console.log(`DealFlow server listening on http://localhost:${config.port} (accessible on LAN via 0.0.0.0:${config.port})`);
    });
  })();
}
