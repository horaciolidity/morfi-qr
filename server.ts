import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const UPLOADS_DIR = path.resolve(__dirname, 'uploads');

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

async function startServer() {
  const app = express();

  app.use(express.json({ limit: '6mb' }));
  app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.all('/api/mercadopago', async (req, res) => {
    const { default: mpHandler } = await import('./api/mercadopago');
    await mpHandler(req, res);
  });

  app.all('/api/upload', async (req, res) => {
    const { default: uploadHandler } = await import('./api/upload');
    await uploadHandler(req, res);
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    // In Vite 8 middlewareMode with HMR disabled, /@vite/client still opens a
    // WebSocket to port 24678. Turn wsTransport into a silent no-op while keeping
    // transport.connect intact (so callers like vite-plugin-pwa calling
    // import.meta.hot.send never hit SendBeforeConnectError) and keeping
    // updateStyle, removeStyle, and injectQuery intact.
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result) return next();
        const patched = result.code
          .replace(
            'console.debug("[vite] connecting...");',
            '/* HMR WebSocket disabled */'
          )
          .replace(
            /await wsTransport\.connect\(handlers\);/g,
            '/* HMR WebSocket disabled */'
          )
          .replace(
            'await wsTransport.disconnect();',
            '/* HMR WebSocket disabled */'
          )
          .replace(
            'wsTransport.send(data);',
            '/* HMR WebSocket disabled */'
          );
        res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.send(patched);
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MENU QR PRO servidor activo en http://0.0.0.0:${PORT}`);
  });
}

startServer();
