import type { IncomingMessage, ServerResponse } from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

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

type PlanTier = keyof typeof PLAN_CONFIG;
type PlanType = keyof typeof PLAN_CONFIG.basico;

interface MercadoPagoPaymentItem {
  id?: number | string;
  status?: string;
  status_detail?: string;
  currency_id?: string;
  transaction_amount?: number;
  external_reference?: string;
  date_approved?: string | null;
  date_created?: string | null;
}

function getFirebaseApiKey(): string {
  const fromEnv = process.env.VITE_FIREBASE_API_KEY?.trim();
  if (fromEnv) return fromEnv;
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { apiKey?: string };
      if (parsed?.apiKey) return String(parsed.apiKey).trim();
    }
  } catch {
    // ignore missing config file
  }
  return '';
}

async function verifyFirebaseBearerToken(
  req: IncomingMessage,
): Promise<{ ok: true; uid: string; email: string } | { ok: false; error: string }> {
  const authHeader = req.headers.authorization;
  if (typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return { ok: false, error: 'Falta autorización de usuario.' };
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken || idToken.length > 4096) {
    return { ok: false, error: 'Token de sesión inválido.' };
  }

  const apiKey = getFirebaseApiKey();
  if (!apiKey) {
    return { ok: false, error: 'Falta configuración pública de Firebase Auth.' };
  }

  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      },
    );
    if (!resp.ok) {
      return { ok: false, error: 'Tu sesión expiró. Volvé a ingresar con Google.' };
    }
    const data = (await resp.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user?.localId || !user.emailVerified) {
      return { ok: false, error: 'Necesitás una cuenta verificada con Google.' };
    }
    return { ok: true, uid: user.localId, email: user.email || '' };
  } catch {
    return { ok: false, error: 'No se pudo validar la sesión de usuario.' };
  }
}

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

function resolveSafeBaseUrl(req: IncomingMessage): string {
  const originHeader = req.headers.origin || req.headers.referer;
  if (typeof originHeader === 'string') {
    try {
      const parsed = new URL(originHeader);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.origin;
      }
    } catch {
      // ignore invalid origin
    }
  }
  const appUrl = process.env.APP_URL?.trim();
  if (appUrl) {
    try {
      const parsed = new URL(appUrl);
      if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
        return parsed.origin;
      }
    } catch {
      // ignore invalid APP_URL
    }
  }
  return 'https://menuqrpro.vercel.app';
}

function parseExternalReference(ref: string | undefined): {
  slug: string;
  planTier: PlanTier;
  planType: PlanType;
} | null {
  if (!ref || typeof ref !== 'string') return null;
  const parts = ref.split('|');
  if (parts.length < 4 || parts[0] !== 'menuqrpro') return null;
  const slug = parts[1].replace(/[^a-z0-9-]/g, '');
  if (slug.length < 3) return null;
  const planTier: PlanTier = parts[2] === 'pro' ? 'pro' : 'basico';
  const planType: PlanType = parts[3] === 'anual' ? 'anual' : 'mensual';
  return { slug, planTier, planType };
}

function buildVerifiedResult(payment: MercadoPagoPaymentItem, expectedSlug: string) {
  const parsed = parseExternalReference(payment.external_reference);
  if (!parsed || parsed.slug !== expectedSlug) {
    return null;
  }

  const expectedAmount = PLAN_CONFIG[parsed.planTier][parsed.planType].amount;
  const paidAmount = Number(payment.transaction_amount ?? 0);

  if (
    payment.status === 'approved' &&
    payment.currency_id === 'ARS' &&
    paidAmount >= expectedAmount &&
    payment.id !== undefined &&
    payment.id !== null
  ) {
    return {
      verified: true as const,
      paymentId: String(payment.id).replace(/[^0-9]/g, ''),
      status: payment.status,
      amountArs: expectedAmount,
      paidAmountArs: paidAmount,
      planTier: parsed.planTier,
      planType: parsed.planType,
      externalReference: payment.external_reference || '',
      dateApproved: payment.date_approved || payment.date_created || null,
    };
  }

  return {
    verified: false as const,
    status: payment.status || 'pending',
    statusDetail: payment.status_detail || '',
  };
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
      verified: false,
      message: 'Usando link o alias directo de Mercado Pago configurado en SuperAdmin.',
    });
    return;
  }

  try {
    const body = await readJsonBody(req);
    const action = body.action === 'verify_payment' ? 'verify_payment' : 'create_preference';

    if (action === 'verify_payment') {
      const authResult = await verifyFirebaseBearerToken(req);
      if (authResult.ok === false) {
        sendJson(res, 401, { configured: true, verified: false, error: authResult.error });
        return;
      }

      const slug = typeof body.slug === 'string' ? body.slug.replace(/[^a-z0-9-]/g, '').slice(0, 64) : '';
      if (slug.length < 3) {
        sendJson(res, 400, { configured: true, verified: false, error: 'Local inválido para verificar.' });
        return;
      }

      const rawPaymentId =
        typeof body.paymentId === 'string'
          ? body.paymentId.replace(/[^0-9]/g, '').slice(0, 32)
          : '';
      const rawRef =
        typeof body.externalReference === 'string'
          ? body.externalReference.replace(/[^a-zA-Z0-9|_-]/g, '').slice(0, 140)
          : '';

      if (rawPaymentId.length >= 5) {
        const payResp = await fetch(`https://api.mercadopago.com/v1/payments/${rawPaymentId}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (payResp.ok) {
          const payment = (await payResp.json()) as MercadoPagoPaymentItem;
          const result = buildVerifiedResult(payment, slug);
          if (result?.verified) {
            sendJson(res, 200, { configured: true, ...result });
            return;
          }
          if (result) {
            sendJson(res, 200, {
              configured: true,
              verified: false,
              status: result.status,
              message:
                result.status === 'in_process' || result.status === 'pending'
                  ? 'Tu pago sigue pendiente de acreditación en Mercado Pago. Probá verificar en unos segundos.'
                  : 'El pago informado en Mercado Pago no figura aprobado.',
            });
            return;
          }
        }
      }

      if (rawRef.startsWith(`menuqrpro|${slug}|`)) {
        const searchResp = await fetch(
          `https://api.mercadopago.com/v1/payments/search?external_reference=${encodeURIComponent(rawRef)}&sort=date_created&criteria=desc&limit=10`,
          { headers: { Authorization: `Bearer ${token}` } },
        );
        if (searchResp.ok) {
          const searchData = (await searchResp.json()) as { results?: MercadoPagoPaymentItem[] };
          const results = Array.isArray(searchData.results) ? searchData.results : [];
          for (const item of results) {
            const checked = buildVerifiedResult(item, slug);
            if (checked?.verified) {
              sendJson(res, 200, { configured: true, ...checked });
              return;
            }
          }
          if (results[0]) {
            sendJson(res, 200, {
              configured: true,
              verified: false,
              status: results[0].status || 'pending',
              message:
                results[0].status === 'in_process' || results[0].status === 'pending'
                  ? 'Tu pago está pendiente en Mercado Pago. Volvé a tocar "Verificar pago" en unos segundos.'
                  : 'El pago todavía no figura aprobado en Mercado Pago.',
            });
            return;
          }
        }
      }

      // Fallback search across recent payments for this merchant slug (last 48 hours)
      const recentResp = await fetch(
        'https://api.mercadopago.com/v1/payments/search?range=date_created&begin_date=NOW-2DAYS&end_date=NOW&sort=date_created&criteria=desc&limit=30',
        { headers: { Authorization: `Bearer ${token}` } },
      );
      if (recentResp.ok) {
        const recentData = (await recentResp.json()) as { results?: MercadoPagoPaymentItem[] };
        const results = Array.isArray(recentData.results) ? recentData.results : [];
        for (const item of results) {
          const checked = buildVerifiedResult(item, slug);
          if (checked?.verified) {
            sendJson(res, 200, { configured: true, ...checked });
            return;
          }
        }
      }

      sendJson(res, 200, {
        configured: true,
        verified: false,
        status: 'not_found',
        message:
          'Todavía no encontramos un pago aprobado en Mercado Pago para este comercio. Completá el pago y volvé a verificar.',
      });
      return;
    }

    // Default: create_preference
    const authResult = await verifyFirebaseBearerToken(req);
    if (authResult.ok === false) {
      sendJson(res, 401, { configured: true, error: authResult.error });
      return;
    }

    const planTier: PlanTier = body.planTier === 'pro' ? 'pro' : 'basico';
    const planType: PlanType = body.planType === 'anual' ? 'anual' : 'mensual';
    const slug =
      typeof body.slug === 'string' ? body.slug.replace(/[^a-z0-9-]/g, '').slice(0, 64) : '';
    if (slug.length < 3) {
      sendJson(res, 400, { configured: true, error: 'Local inválido para generar el cobro.' });
      return;
    }

    const businessName =
      typeof body.businessName === 'string'
        ? body.businessName.trim().slice(0, 80) || 'Comercio MENU QR PRO'
        : 'Comercio MENU QR PRO';
    const baseUrl = resolveSafeBaseUrl(req);
    const plan = PLAN_CONFIG[planTier][planType];
    const externalReference = `menuqrpro|${slug}|${planTier}|${planType}|${Date.now()}`;

    const preferencePayload: Record<string, unknown> = {
      items: [
        {
          id: `menuqrpro-${planTier}-${planType}`,
          title: `${plan.title} — ${businessName}`,
          quantity: 1,
          currency_id: 'ARS',
          unit_price: plan.amount,
        },
      ],
      external_reference: externalReference,
      metadata: {
        slug,
        plan_tier: planTier,
        plan_type: planType,
        payer_email: authResult.email,
      },
      back_urls: {
        success: `${baseUrl}/?mp_status=approved&mp_ref=${encodeURIComponent(externalReference)}`,
        pending: `${baseUrl}/?mp_status=pending&mp_ref=${encodeURIComponent(externalReference)}`,
        failure: `${baseUrl}/?mp_status=failure&mp_ref=${encodeURIComponent(externalReference)}`,
      },
    };

    if (baseUrl.startsWith('https://')) {
      preferencePayload.auto_return = 'approved';
    }

    const mpResp = await fetch('https://api.mercadopago.com/checkout/preferences', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(preferencePayload),
    });

    const data = (await mpResp.json()) as {
      id?: string;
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
      preferenceId: data.id,
      externalReference,
      initPoint: data.init_point,
      sandboxInitPoint: data.sandbox_init_point,
      amountArs: plan.amount,
    });
  } catch (err) {
    console.error('Mercado Pago checkout error:', err);
    sendJson(res, 500, { error: 'Error al procesar el cobro de Mercado Pago.' });
  }
}
