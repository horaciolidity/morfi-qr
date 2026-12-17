import express from 'express';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const UPLOADS_DIR = path.resolve(__dirname, 'uploads');

if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

const ALLOWED_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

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

  app.post('/api/upload', (req, res) => {
    try {
      const body = req.body as { dataUrl?: unknown; filename?: unknown };
      if (!body || typeof body.dataUrl !== 'string') {
        res.status(400).json({ error: 'Falta la imagen para subir.' });
        return;
      }

      const match = body.dataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,([A-Za-z0-9+/=]+)$/);
      if (!match) {
        res.status(400).json({ error: 'Formato de imagen inválido.' });
        return;
      }

      const mime = match[1].toLowerCase();
      const ext = ALLOWED_MIME[mime];
      if (!ext) {
        res.status(400).json({ error: 'Solo se permiten imágenes JPG, PNG o WebP.' });
        return;
      }

      const buffer = Buffer.from(match[2], 'base64');
      if (buffer.length > 4 * 1024 * 1024) {
        res.status(413).json({ error: 'La imagen supera el límite de 4 MB.' });
        return;
      }

      const safeBase = typeof body.filename === 'string'
        ? body.filename.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'plato'
        : 'plato';
      const uniqueName = `${safeBase}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}.${ext}`;
      const targetPath = path.join(UPLOADS_DIR, uniqueName);

      fs.writeFileSync(targetPath, buffer);
      res.json({ url: `/uploads/${uniqueName}` });
    } catch (err) {
      console.error('Upload error:', err);
      res.status(500).json({ error: 'No se pudo guardar la imagen.' });
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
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
