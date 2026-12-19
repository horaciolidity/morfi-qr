import type { IncomingMessage, ServerResponse } from 'node:http';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const ALLOWED_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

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
    return { ok: false, error: 'Tenés que iniciar sesión con Google para subir fotos.' };
  }
  const idToken = authHeader.slice('Bearer '.length).trim();
  if (!idToken || idToken.length > 4096) {
    return { ok: false, error: 'Token de sesión inválido.' };
  }

  const apiKey = getFirebaseApiKey();
  if (!apiKey) {
    return { ok: false, error: 'Falta configuración de Firebase Auth.' };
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
    return { ok: false, error: 'No se pudo validar tu sesión.' };
  }
}

async function readJsonBody(
  req: IncomingMessage & { body?: unknown },
): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buf.length;
    if (total > 7 * 1024 * 1024) {
      throw new Error('La imagen supera el tamaño máximo permitido.');
    }
    chunks.push(buf);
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

function getCloudinaryConfig() {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim() || '';
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim() || '';
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim() || '';
  const uploadPreset = process.env.CLOUDINARY_UPLOAD_PRESET?.trim() || '';

  const hasSigned = Boolean(cloudName && apiKey && apiSecret);
  const hasUnsigned = Boolean(cloudName && uploadPreset);

  return {
    cloudName,
    apiKey,
    apiSecret,
    uploadPreset,
    hasSigned,
    hasUnsigned,
    configured: hasSigned || hasUnsigned,
  };
}

function optimizeCloudinaryUrl(rawUrl: string): string {
  if (!rawUrl.includes('/image/upload/')) return rawUrl;
  return rawUrl.replace('/image/upload/', '/image/upload/f_auto,q_auto/');
}

export default async function handler(
  req: IncomingMessage & { body?: unknown },
  res: ServerResponse,
) {
  const cfg = getCloudinaryConfig();

  if (req.method === 'GET') {
    sendJson(res, 200, {
      configured: cfg.configured,
      provider: cfg.configured ? 'cloudinary' : process.env.VERCEL ? 'unconfigured' : 'local',
    });
    return;
  }

  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Método no permitido' });
    return;
  }

  const authResult = await verifyFirebaseBearerToken(req);
  if (authResult.ok === false) {
    sendJson(res, 401, { error: authResult.error });
    return;
  }

  try {
    const body = await readJsonBody(req);
    if (!body || typeof body.dataUrl !== 'string') {
      sendJson(res, 400, { error: 'Falta la imagen para subir.' });
      return;
    }

    const match = body.dataUrl.match(/^data:(image\/[a-zA-Z0-9+.-]+);base64,([A-Za-z0-9+/=]+)$/);
    if (!match) {
      sendJson(res, 400, { error: 'Formato de imagen inválido.' });
      return;
    }

    const mime = match[1].toLowerCase();
    const ext = ALLOWED_MIME[mime];
    if (!ext) {
      sendJson(res, 400, { error: 'Solo se permiten imágenes JPG, PNG o WebP.' });
      return;
    }

    const buffer = Buffer.from(match[2], 'base64');
    if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
      sendJson(res, 413, { error: 'La imagen supera el límite de 4 MB.' });
      return;
    }

    const safeBase =
      typeof body.filename === 'string'
        ? body.filename.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'plato'
        : 'plato';
    const safeUid = authResult.uid.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
    const uniqueSuffix = `${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

    if (cfg.configured) {
      const folder = `menuqrpro/${safeUid}`;
      const publicId = `${safeBase}_${uniqueSuffix}`;
      const formData = new FormData();
      formData.append('file', body.dataUrl);
      formData.append('folder', folder);
      formData.append('public_id', publicId);

      if (cfg.hasSigned) {
        const timestamp = String(Math.floor(Date.now() / 1000));
        const paramsToSign = `folder=${folder}&public_id=${publicId}&timestamp=${timestamp}${cfg.apiSecret}`;
        const signature = crypto.createHash('sha1').update(paramsToSign).digest('hex');
        formData.append('api_key', cfg.apiKey);
        formData.append('timestamp', timestamp);
        formData.append('signature', signature);
      } else {
        formData.append('upload_preset', cfg.uploadPreset);
      }

      const cloudResp = await fetch(
        `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/image/upload`,
        {
          method: 'POST',
          body: formData,
        },
      );

      const cloudData = (await cloudResp.json()) as {
        secure_url?: string;
        public_id?: string;
        error?: { message?: string };
      };

      if (!cloudResp.ok || !cloudData.secure_url) {
        sendJson(res, 502, {
          error:
            cloudData.error?.message ||
            'Cloudinary no pudo guardar la foto. Verificá las credenciales en tu servidor.',
        });
        return;
      }

      const optimizedUrl = optimizeCloudinaryUrl(cloudData.secure_url);
      sendJson(res, 200, {
        url: optimizedUrl,
        provider: 'cloudinary',
        publicId: cloudData.public_id || `${folder}/${publicId}`,
      });
      return;
    }

    // In Vercel serverless without Cloudinary keys, fail explicitly so ephemeral disk URLs are never saved
    if (process.env.VERCEL) {
      sendJson(res, 503, {
        error:
          'Falta configurar Cloudinary en Vercel (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY y CLOUDINARY_API_SECRET).',
        configured: false,
      });
      return;
    }

    // Local development fallback when running via Express server.ts without Cloudinary secrets
    const uploadsDir = path.resolve(process.cwd(), 'uploads');
    if (!fs.existsSync(uploadsDir)) {
      fs.mkdirSync(uploadsDir, { recursive: true });
    }
    const uniqueName = `${safeBase}_${uniqueSuffix}.${ext}`;
    const targetPath = path.resolve(uploadsDir, uniqueName);
    if (!targetPath.startsWith(uploadsDir + path.sep)) {
      sendJson(res, 400, { error: 'Nombre de archivo inválido.' });
      return;
    }

    fs.writeFileSync(targetPath, buffer);
    sendJson(res, 200, {
      url: `/uploads/${uniqueName}`,
      provider: 'local',
    });
  } catch (err) {
    console.error('Upload error:', err);
    sendJson(res, 500, { error: 'No se pudo subir la imagen.' });
  }
}
