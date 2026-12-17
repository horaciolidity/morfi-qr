import type { IncomingMessage, ServerResponse } from 'node:http';

const PLAN_CONFIG = {
  basico: {
    mensual: { amount: 10000, title: 'MENU QR PRO Plan Básico · Suscripción Mensual' },
    anual: { amount: 100000, title: 'MENU QR PRO Plan Básico · Pack 12 Meses (pagás 10)' },
  },
  pro: {
    mensual: { amount: 20000, title: 'MENU QR PRO Plan Pro (Fotos Propias) · Suscripción Mensual' },
    anual: { amount: 200000, title: 'MENU QR PRO Plan Pro (Fotos Propias) · Pack 12 Meses (pagás 10)' },
  },
} as const;

async function readJsonBody(req: IncomingMessage & { body?: unknown }): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return {};
  return JSON.parse(raw) as Record<string, unknown>;
}

function sendJson(res: ServerResponse, status: number, data: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}

export default async function handler(req: IncomingMessage & { body?: unknown }, res: ServerResponse) {
  const token = process.env.MERCADOPAGO_ACCESS_TOKEN?.trim();

  if (req.method === 'GET') {
    sendJson(res, 200, { configured: Boolean(token) });
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Método no permitido' });
    return;
  }

  if (!token) {
    sendJson(res, 200, {
      configured: false,
      message: 'Usando link o alias directo de Mercado Pago configurado en SuperAdmin.',
    });
    return;
  }

  try {
    const body = await readJsonBody(req);
    const planTier = body.planTier === 'pro' ? 'pro' : 'basico';
    const planType = body.planType === 'anual' ? 'anual' : 'mensual';
    const slug = typeof body.slug === 'string' ? body.slug.replace(/[^a-z0-9-]/g, '').slice(0, 64) : 'local';
    const businessName =
      typeof body.businessName === 'string' ? body.businessName.trim().slice(0, 80) : 'Comercio MENU QR PRO';
    const payerEmail = typeof body.payerEmail === 'string' ? body.payerEmail.trim().slice(0, 160) : '';
    const originHeader = req.headers.origin || req.headers.referer;
    let baseUrl = process.env.APP_URL || 'https://menuqrpro.vercel.app';
    if (typeof originHeader === 'string') {
      try {
        baseUrl = new URL(originHeader).origin;
      } catch {
        // keep default baseUrl
      }
    }

    const plan = PLAN_CONFIG[planTier][planType];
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
      sendJson(res, 502, {
        configured: true,
        error: data.message || 'Mercado Pago rechazó la creación del link de cobro.',
      });
      return;
    }

    sendJson(res, 200, {
      configured: true,
      initPoint: data.init_point,
      sandboxInitPoint: data.sandbox_init_point,
      amountArs: plan.amount,
    });
  } catch (err) {
    console.error('Mercado Pago checkout error:', err);
    sendJson(res, 500, { error: 'Error al generar el checkout de Mercado Pago.' });
  }
}
