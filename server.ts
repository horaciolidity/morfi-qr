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

  app.get('/api/mercadopago', (_req, res) => {
    res.json({ configured: Boolean(process.env.MERCADOPAGO_ACCESS_TOKEN?.trim()) });
  });

  app.post('/api/mercadopago', async (req, res) => {
    const token = process.env.MERCADOPAGO_ACCESS_TOKEN?.trim();
    if (!token) {
      res.json({
        configured: false,
        message: 'Usando link o alias directo de Mercado Pago configurado en SuperAdmin.',
      });
      return;
    }

    try {
      const body = (req.body || {}) as {
        planTier?: unknown;
        planType?: unknown;
        slug?: unknown;
        businessName?: unknown;
        payerEmail?: unknown;
      };
      const planTier = body.planTier === 'pro' ? 'pro' : 'basico';
      const planType = body.planType === 'anual' ? 'anual' : 'mensual';
      const slug = typeof body.slug === 'string' ? body.slug.replace(/[^a-z0-9-]/g, '').slice(0, 64) : 'local';
      const businessName =
        typeof body.businessName === 'string' ? body.businessName.trim().slice(0, 80) : 'Comercio MENU QR PRO';
      const payerEmail = typeof body.payerEmail === 'string' ? body.payerEmail.trim().slice(0, 160) : '';

      const rates = {
        basico: {
          mensual: { amount: 10000, title: 'MENU QR PRO Plan Básico · Suscripción Mensual' },
          anual: { amount: 100000, title: 'MENU QR PRO Plan Básico · Pack 12 Meses (pagás 10)' },
        },
        pro: {
          mensual: { amount: 20000, title: 'MENU QR PRO Plan Pro (Fotos Propias) · Suscripción Mensual' },
          anual: { amount: 200000, title: 'MENU QR PRO Plan Pro (Fotos Propias) · Pack 12 Meses (pagás 10)' },
        },
      } as const;
      const plan = rates[planTier][planType];

      let baseUrl = process.env.APP_URL || 'http://localhost:3000';
      const originHeader = req.headers.origin || req.headers.referer;
      if (typeof originHeader === 'string') {
        try {
          baseUrl = new URL(originHeader).origin;
        } catch {
          // keep fallback
        }
      }

      const mpResp = await fetch('https://api.mercadopago.com/checkout/preferences', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          items: [
            {
              id: `menuqrpro-${planTier}-${planType}`,
              title: `${plan.title} — ${businessName}`,
              quantity: 1,
              currency_id: 'ARS',
              unit_price: plan.amount,
            },
          ],
          payer: payerEmail ? { email: payerEmail } : undefined,
          external_reference: `menuqrpro|${slug}|${planTier}|${planType}`,
          back_urls: {
            success: `${baseUrl}/?mp_status=approved`,
            pending: `${baseUrl}/?mp_status=pending`,
            failure: `${baseUrl}/?mp_status=failure`,
          },
          auto_return: 'approved',
        }),
      });

      const data = (await mpResp.json()) as {
        init_point?: string;
        sandbox_init_point?: string;
        message?: string;
      };

      if (!mpResp.ok || !data.init_point) {
        res.status(502).json({
          configured: true,
          error: data.message || 'Mercado Pago rechazó la creación del link de cobro.',
        });
        return;
      }

      res.json({
        configured: true,
        initPoint: data.init_point,
        sandboxInitPoint: data.sandbox_init_point,
        amountArs: plan.amount,
      });
    } catch (err) {
      console.error('Mercado Pago preference error:', err);
      res.status(500).json({ error: 'Error al generar el checkout de Mercado Pago.' });
    }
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
