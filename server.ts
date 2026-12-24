import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { registerRoutes } from './api.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '28mb' }));

  registerRoutes(app);

  const isProduction =
    process.env.NODE_ENV === 'production' || process.argv.includes('--production');

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (!fs.existsSync(distDir)) {
      throw new Error('Folder dist belum ada. Jalankan "npm run build" terlebih dahulu.');
    }
    {
      app.use(express.static(distDir, { index: false }));
      app.use((req: Request, res: Response) => {
        // WhatsApp butuh URL gambar absolut di HTML yang dikirim server.
        const host = req.get('host') ?? '';
        const proto = req.get('x-forwarded-proto')?.split(',')[0] === 'http' ? 'http' : 'https';
        const origin =
          process.env.APP_URL?.replace(/\/+$/, '') ||
          (/^[a-z0-9.-]+(:\d+)?$/i.test(host) ? `${proto}://${host}` : '');
        const html = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8');
        res.type('html').send(html.replaceAll('__ORIGIN__', origin));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MafazaBelajar server running at http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
