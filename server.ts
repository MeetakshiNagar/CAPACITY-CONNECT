import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import fs from 'node:fs';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { createServer as createViteServer } from 'vite';
import { initSchema } from './server/db/database.ts';
import { verifyCsrfOrigin } from './server/middleware/auth.ts';
import authRoutes from './server/routes/auth.ts';
import courseRoutes from './server/routes/courses.ts';
import learningRoutes from './server/routes/learning.ts';
import operationsRoutes from './server/routes/operations.ts';
import governanceRoutes from './server/routes/governance.ts';

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Ensure relational schema tables exist (never runs seed data automatically!)
initSchema();

const app = express();
app.set('trust proxy', 1);

// Security headers (allow iframe embedding for AI Studio preview & allowlisted simulation iframes)
app.use(
  helmet({
    contentSecurityPolicy: false,
    frameguard: false,
    crossOriginEmbedderPolicy: false,
  })
);

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true, limit: '2mb' }));
app.use(cookieParser());
app.use('/api', verifyCsrfOrigin);

// Health endpoint
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'CAPACITY CONNECT' });
});

// Mount modular API routes
app.use('/api/auth', authRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api', learningRoutes);
app.use('/api', operationsRoutes);
app.use('/api', governanceRoutes);

// 404 handler for unknown API routes
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Global error handler (never leaks stack traces or raw SQL details)
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[CAPACITY CONNECT API Error]', err.message);
  res.status(400).json({ error: err.message || 'An unexpected server error occurred.' });
});

async function startServer() {
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(503).send('Build output not found. Run npm run build first.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`CAPACITY CONNECT server running on http://0.0.0.0:${PORT} (${isProduction ? 'production' : 'development'})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
