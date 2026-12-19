import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { Download, Printer, Smartphone, Sparkles, X } from 'lucide-react';
import heroFoodUrl from '../assets/images/flyer_gastronomia_hero_1797637832652.jpg';
import { SUPPORT_WHATSAPP_DISPLAY } from '../types/morfi';

interface PromoFlyerKitProps {
  onClose?: () => void;
}

const DEFAULT_URL = 'https://morfi-qr.vercel.app';
const DEFAULT_PRINT_TITLE = 'TU MENÚ DIGITAL EN SEGUNDOS';
const DEFAULT_STORY_TITLE = '¿SEGUÍS IMPRIMIENDO CARTAS?';
const DEFAULT_SUBTITLE = 'Actualizá precios y platos al instante sin volver a imprimir.';
const DEFAULT_PRICE_LINE = 'Desde $10.000/mes · Sin comisiones';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
) {
  const imgRatio = img.width / img.height;
  const boxRatio = dw / dh;
  let sx = 0;
  let sy = 0;
  let sw = img.width;
  let sh = img.height;

  if (imgRatio > boxRatio) {
    sw = img.height * boxRatio;
    sx = (img.width - sw) / 2;
  } else {
    sh = img.width / boxRatio;
    sy = (img.height - sh) / 2;
  }
  ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
}

function wrapCenteredText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines = 3,
): number {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
      if (lines.length === maxLines - 1) break;
    } else {
      line = test;
    }
  }
  const usedWords = lines.join(' ').split(/\s+/).filter(Boolean).length;
  const rest = words.slice(usedWords).join(' ');
  if (rest) lines.push(rest);
  else if (line) lines.push(line);

  lines.slice(0, maxLines).forEach((ln, idx) => {
    ctx.fillText(ln, cx, y + idx * lineHeight);
  });
  return y + lines.slice(0, maxLines).length * lineHeight;
}

function formatDisplayDomain(raw: string): string {
  const clean = raw.trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  return clean || 'morfi-qr.vercel.app';
}

function normalizeHttpsUrl(raw: string): string {
  const clean = raw.trim();
  if (!clean) return DEFAULT_URL;
  if (/^https?:\/\//i.test(clean)) return clean;
  return `https://${clean}`;
}

function drawCheckItem(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  label: string,
) {
  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.arc(x + 16, y - 10, 18, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#181412';
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x + 8, y - 10);
  ctx.lineTo(x + 14, y - 4);
  ctx.lineTo(x + 25, y - 17);
  ctx.stroke();

  ctx.fillStyle = '#F5F5F4';
  ctx.font = '700 32px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 52, y);
}

function drawWhatsAppIcon(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  ctx.save();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(3, r * 0.14);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.72, 0.2 * Math.PI, 0.8 * Math.PI, true);
  ctx.lineTo(cx - r * 0.68, cy + r * 0.72);
  ctx.closePath();
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(cx - r * 0.18, cy - r * 0.12, r * 0.13, 0, Math.PI * 2);
  ctx.arc(cx + r * 0.18, cy + r * 0.16, r * 0.13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(3, r * 0.15);
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.18, cy - r * 0.12);
  ctx.quadraticCurveTo(cx - r * 0.12, cy + r * 0.15, cx + r * 0.18, cy + r * 0.16);
  ctx.stroke();
  ctx.restore();
}

async function renderPrintFlyerCanvas(
  canvas: HTMLCanvasElement,
  opts: {
    title: string;
    subtitle: string;
    priceLine: string;
    whatsapp: string;
    siteUrl: string;
  },
) {
  const W = 1240;
  const H = 1754;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const fullUrl = normalizeHttpsUrl(opts.siteUrl);
  const displayDomain = formatDisplayDomain(opts.siteUrl);

  const [foodImg, qrDataUrl] = await Promise.all([
    loadImage(heroFoodUrl),
    QRCode.toDataURL(fullUrl, {
      width: 520,
      margin: 2,
      color: { dark: '#181412', light: '#FFFFFF' },
      errorCorrectionLevel: 'H',
    }),
  ]);
  const qrImg = await loadImage(qrDataUrl);

  // Dark editorial charcoal base
  ctx.fillStyle = '#141110';
  ctx.fillRect(0, 0, W, H);

  // Top crimson stripe
  ctx.fillStyle = '#D62300';
  ctx.fillRect(0, 0, W, 24);

  // Brand header
  ctx.textAlign = 'center';
  ctx.fillStyle = '#F59E0B';
  ctx.font = '800 32px system-ui, -apple-system, sans-serif';
  ctx.fillText('MENÚ DIGITAL PARA COMERCIOS · MENDOZA', W / 2, 86);

  ctx.font = '900 58px system-ui, -apple-system, sans-serif';
  const menuW = ctx.measureText('MENU QR ').width;
  const proW = ctx.measureText('PRO').width;
  const brandStartX = W / 2 - (menuW + proW) / 2;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText('MENU QR ', brandStartX, 154);
  ctx.fillStyle = '#D62300';
  ctx.fillText('PRO', brandStartX + menuW, 154);
  ctx.textAlign = 'center';

  // Hero food photo with warm bottom & top gradient vignette
  const photoY = 186;
  const photoH = 560;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(56, photoY, W - 112, photoH, 32);
  ctx.clip();
  drawCoverImage(ctx, foodImg, 56, photoY, W - 112, photoH);
  const grad = ctx.createLinearGradient(0, photoY + photoH - 220, 0, photoY + photoH);
  grad.addColorStop(0, 'rgba(20,17,16,0)');
  grad.addColorStop(1, 'rgba(20,17,16,0.92)');
  ctx.fillStyle = grad;
  ctx.fillRect(56, photoY, W - 112, photoH);
  ctx.restore();

  // Golden border accent around photo
  ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(56, photoY, W - 112, photoH, 32);
  ctx.stroke();

  // Highlight pill overlapping bottom of photo
  const badgeW = 640;
  const badgeX = (W - badgeW) / 2;
  const badgeY = photoY + photoH - 46;
  ctx.fillStyle = '#D62300';
  ctx.beginPath();
  ctx.roundRect(badgeX, badgeY, badgeW, 74, 37);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 30px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(opts.priceLine.trim() || DEFAULT_PRICE_LINE, W / 2, badgeY + 48);

  // Big headline
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 72px system-ui, -apple-system, sans-serif';
  const afterTitleY = wrapCenteredText(
    ctx,
    (opts.title.trim() || DEFAULT_PRINT_TITLE).toUpperCase(),
    W / 2,
    872,
    W - 140,
    82,
    2,
  );

  // Subtitle
  ctx.fillStyle = '#D6D3D1';
  ctx.font = '500 34px system-ui, -apple-system, sans-serif';
  wrapCenteredText(ctx, opts.subtitle.trim() || DEFAULT_SUBTITLE, W / 2, afterTitleY + 26, W - 180, 44, 2);

  // Benefit checklist
  const listStartY = 1106;
  drawCheckItem(ctx, 130, listStartY, 'Tus clientes escanean y ven el menú sin bajar apps');
  drawCheckItem(ctx, 130, listStartY + 68, 'Cambiá precios y agotados en segundos desde tu celu');
  drawCheckItem(ctx, 130, listStartY + 136, 'Cartel QR listo para imprimir en tus mesas o vidriera');

  // Divider
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(86, 1304);
  ctx.lineTo(W - 86, 1304);
  ctx.stroke();

  // Bottom CTA Card (Cream/Gold light strip with QR + Contact)
  const cardX = 56;
  const cardY = 1336;
  const cardW = W - 112;
  const cardH = 356;
  ctx.fillStyle = '#F8F7F5';
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 32);
  ctx.fill();

  // QR Box on the left
  const qrBoxSize = 278;
  const qrBoxX = cardX + 40;
  const qrBoxY = cardY + (cardH - qrBoxSize) / 2;
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#E5E7EB';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, 22);
  ctx.fill();
  ctx.stroke();
  ctx.drawImage(qrImg, qrBoxX + 18, qrBoxY + 18, qrBoxSize - 36, qrBoxSize - 36);

  // Right side CTA copy
  const rightX = qrBoxX + qrBoxSize + 52;
  ctx.textAlign = 'left';

  ctx.fillStyle = '#D62300';
  ctx.font = '900 28px system-ui, -apple-system, sans-serif';
  ctx.fillText('ESCANEÁ EL QR Y PROBÁ TU MENÚ', rightX, cardY + 72);

  ctx.fillStyle = '#181412';
  ctx.font = '900 46px system-ui, -apple-system, sans-serif';
  ctx.fillText(displayDomain, rightX, cardY + 132);

  ctx.fillStyle = '#57534E';
  ctx.font = '600 26px system-ui, -apple-system, sans-serif';
  ctx.fillText('Pedí tu menú o resolvé dudas por WhatsApp:', rightX, cardY + 188);

  // Green WhatsApp CTA button
  const waW = cardW - (rightX - cardX) - 42;
  const waH = 92;
  const waY = cardY + 216;
  ctx.fillStyle = '#16A34A';
  ctx.beginPath();
  ctx.roundRect(rightX, waY, waW, waH, 20);
  ctx.fill();

  const waText = opts.whatsapp.trim() || SUPPORT_WHATSAPP_DISPLAY;
  ctx.font = '900 42px system-ui, -apple-system, sans-serif';
  const waTextW = ctx.measureText(waText).width;
  const waGroupW = 48 + 20 + waTextW;
  const waStartX = rightX + (waW - waGroupW) / 2;
  drawWhatsAppIcon(ctx, waStartX + 24, waY + waH / 2, 24);
  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'left';
  ctx.fillText(waText, waStartX + 68, waY + 61);

  // Tiny footer line
  ctx.fillStyle = '#A8A29E';
  ctx.font = '600 22px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Restaurantes · Rotiserías · Pizzerías · Hamburgueserías · Food Trucks · Bares', W / 2, 1726);
}

async function renderStoryFlyerCanvas(
  canvas: HTMLCanvasElement,
  opts: {
    title: string;
    subtitle: string;
    priceLine: string;
    whatsapp: string;
    siteUrl: string;
  },
) {
  const W = 1080;
  const H = 1920;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const fullUrl = normalizeHttpsUrl(opts.siteUrl);
  const displayDomain = formatDisplayDomain(opts.siteUrl);

  const [foodImg, qrDataUrl] = await Promise.all([
    loadImage(heroFoodUrl),
    QRCode.toDataURL(fullUrl, {
      width: 480,
      margin: 2,
      color: { dark: '#181412', light: '#FFFFFF' },
      errorCorrectionLevel: 'H',
    }),
  ]);
  const qrImg = await loadImage(qrDataUrl);

  ctx.fillStyle = '#141110';
  ctx.fillRect(0, 0, W, H);

  // Top safe margin branding
  ctx.fillStyle = '#D62300';
  ctx.fillRect(0, 0, W, 20);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#F59E0B';
  ctx.font = '800 30px system-ui, -apple-system, sans-serif';
  ctx.fillText('MENU QR PRO', W / 2, 190);

  // Big story hook
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 80px system-ui, -apple-system, sans-serif';
  const afterTitleY = wrapCenteredText(
    ctx,
    (opts.title.trim() || DEFAULT_STORY_TITLE).toUpperCase(),
    W / 2,
    290,
    W - 120,
    92,
    2,
  );

  // Subtitle
  ctx.fillStyle = '#F59E0B';
  ctx.font = '700 36px system-ui, -apple-system, sans-serif';
  wrapCenteredText(ctx, opts.subtitle.trim() || DEFAULT_SUBTITLE, W / 2, afterTitleY + 20, W - 130, 46, 2);

  // Food image card
  const photoY = 580;
  const photoH = 510;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(64, photoY, W - 128, photoH, 36);
  ctx.clip();
  drawCoverImage(ctx, foodImg, 64, photoY, W - 128, photoH);
  const grad = ctx.createLinearGradient(0, photoY + photoH - 180, 0, photoY + photoH);
  grad.addColorStop(0, 'rgba(20,17,16,0)');
  grad.addColorStop(1, 'rgba(20,17,16,0.88)');
  ctx.fillStyle = grad;
  ctx.fillRect(64, photoY, W - 128, photoH);
  ctx.restore();

  // Price pill over bottom of photo
  const pillW = 680;
  const pillX = (W - pillW) / 2;
  const pillY = photoY + photoH - 42;
  ctx.fillStyle = '#D62300';
  ctx.beginPath();
  ctx.roundRect(pillX, pillY, pillW, 82, 41);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.font = '800 34px system-ui, -apple-system, sans-serif';
  ctx.fillText(opts.priceLine.trim() || DEFAULT_PRICE_LINE, W / 2, pillY + 53);

  // Center QR
  const qrSize = 310;
  const qrX = (W - qrSize) / 2;
  const qrY = 1170;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(qrX - 18, qrY - 18, qrSize + 36, qrSize + 36, 28);
  ctx.fill();
  ctx.drawImage(qrImg, qrX, qrY, qrSize, qrSize);

  ctx.fillStyle = '#D6D3D1';
  ctx.font = '700 26px system-ui, -apple-system, sans-serif';
  ctx.fillText('ESCANEÁ O ENTRÁ AL LINK:', W / 2, 1554);

  // Domain CTA Box
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(96, 1580, W - 192, 92, 22);
  ctx.fill();
  ctx.fillStyle = '#181412';
  ctx.font = '900 46px system-ui, -apple-system, sans-serif';
  ctx.fillText(displayDomain, W / 2, 1642);

  // WhatsApp green bar (above IG/WhatsApp bottom reply safe margin)
  const waW = W - 192;
  const waX = 96;
  const waY = 1694;
  ctx.fillStyle = '#16A34A';
  ctx.beginPath();
  ctx.roundRect(waX, waY, waW, 96, 22);
  ctx.fill();
  const storyWaText = opts.whatsapp.trim() || SUPPORT_WHATSAPP_DISPLAY;
  ctx.font = '900 46px system-ui, -apple-system, sans-serif';
  const storyWaTextW = ctx.measureText(storyWaText).width;
  const storyWaGroupW = 50 + 22 + storyWaTextW;
  const storyWaStartX = waX + (waW - storyWaGroupW) / 2;
  drawWhatsAppIcon(ctx, storyWaStartX + 25, waY + 48, 25);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(storyWaText, storyWaStartX + 72, waY + 64);
}

function downloadCanvasPng(canvas: HTMLCanvasElement, filename: string) {
  const link = document.createElement('a');
  link.download = filename;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

function printCanvasInFrame(canvas: HTMLCanvasElement, title: string) {
  const dataUrl = canvas.toDataURL('image/png');
  const iframe = document.createElement('iframe');
  iframe.style.position = 'fixed';
  iframe.style.right = '0';
  iframe.style.bottom = '0';
  iframe.style.width = '0';
  iframe.style.height = '0';
  iframe.style.border = '0';
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc) {
    document.body.removeChild(iframe);
    return;
  }

  doc.open();
  doc.write(`<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>${title}</title>
  <style>
    @page { size: A4 portrait; margin: 0; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { background: #141110; display: flex; align-items: center; justify-content: center; }
    img { width: 100vw; height: 100vh; object-fit: contain; display: block; }
  </style>
</head>
<body>
  <img src="${dataUrl}" alt="${title}" />
</body>
</html>`);
  doc.close();

  const img = doc.querySelector('img');
  const triggerPrint = () => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();
    setTimeout(() => {
      if (document.body.contains(iframe)) document.body.removeChild(iframe);
    }, 1500);
  };
  if (img && !img.complete) {
    img.onload = triggerPrint;
  } else {
    setTimeout(triggerPrint, 120);
  }
}

export const PromoFlyerKit: React.FC<PromoFlyerKitProps> = ({ onClose }) => {
  const printCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const storyCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [printTitle, setPrintTitle] = useState(DEFAULT_PRINT_TITLE);
  const [storyTitle, setStoryTitle] = useState(DEFAULT_STORY_TITLE);
  const [subtitle, setSubtitle] = useState(DEFAULT_SUBTITLE);
  const [priceLine, setPriceLine] = useState(DEFAULT_PRICE_LINE);
  const [whatsapp, setWhatsapp] = useState(SUPPORT_WHATSAPP_DISPLAY);
  const [siteUrl, setSiteUrl] = useState(DEFAULT_URL);
  const [rendering, setRendering] = useState(true);

  useEffect(() => {
    let active = true;
    setRendering(true);
    const timer = setTimeout(async () => {
      try {
        if (printCanvasRef.current) {
          await renderPrintFlyerCanvas(printCanvasRef.current, {
            title: printTitle,
            subtitle,
            priceLine,
            whatsapp,
            siteUrl,
          });
        }
        if (storyCanvasRef.current) {
          await renderStoryFlyerCanvas(storyCanvasRef.current, {
            title: storyTitle,
            subtitle,
            priceLine,
            whatsapp,
            siteUrl,
          });
        }
      } catch (err) {
        console.error('Flyer render error:', err);
      } finally {
        if (active) setRendering(false);
      }
    }, 120);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [printTitle, storyTitle, subtitle, priceLine, whatsapp, siteUrl]);

  return (
    <section className="bg-white dark:bg-[#1E1B19] border border-amber-300/60 dark:border-amber-500/30 rounded-2xl p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-neutral-200 dark:border-white/10">
        <div>
          <h2 className="font-display text-lg font-bold text-neutral-900 dark:text-white flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#D62300] dark:text-amber-400" />
            <span>Kit de Flyers Comerciales (QR real escaneable)</span>
          </h2>
          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
            Descargá el folleto A4 para imprenta o el formato 9:16 para Estados de WhatsApp e Instagram.
          </p>
        </div>
        {onClose ? (
          <button
            type="button"
            onClick={onClose}
            className="self-start sm:self-center p-1 text-neutral-400 hover:text-neutral-700 dark:hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        ) : null}
      </div>

      {/* Editable Copy Fields */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <div>
          <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
            Título Folleto A4
          </label>
          <input
            type="text"
            maxLength={42}
            value={printTitle}
            onChange={(e) => setPrintTitle(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-white dark:bg-[#141211] text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-white/15 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
            Título Estado / Historia
          </label>
          <input
            type="text"
            maxLength={42}
            value={storyTitle}
            onChange={(e) => setStoryTitle(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-white dark:bg-[#141211] text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-white/15 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
            Frase de precio / promo
          </label>
          <input
            type="text"
            maxLength={42}
            value={priceLine}
            onChange={(e) => setPriceLine(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-white dark:bg-[#141211] text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-white/15 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
            Bajada / Beneficio principal
          </label>
          <input
            type="text"
            maxLength={90}
            value={subtitle}
            onChange={(e) => setSubtitle(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-white dark:bg-[#141211] text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-white/15 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
            WhatsApp de ventas
          </label>
          <input
            type="text"
            maxLength={24}
            value={whatsapp}
            onChange={(e) => setWhatsapp(e.target.value)}
            className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-[#141211] text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-white/15 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
            Enlace del QR
          </label>
          <input
            type="text"
            maxLength={80}
            value={siteUrl}
            onChange={(e) => setSiteUrl(e.target.value)}
            className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-[#141211] text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-white/15 rounded-lg"
          />
        </div>
      </div>

      {/* Live Previews + Action Buttons */}
      <div className="grid md:grid-cols-2 gap-6 items-start">
        {/* A4 Print Flyer */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-neutral-900 dark:text-white flex items-center gap-1.5">
              <Printer className="w-4 h-4 text-[#D62300] dark:text-amber-400" />
              <span>Folleto A4 para Imprimir (1240×1754)</span>
            </span>
          </div>
          <div className="rounded-xl overflow-hidden border border-neutral-200 dark:border-white/10 bg-[#141110] shadow-md">
            <canvas
              ref={printCanvasRef}
              className="w-full h-auto block"
              aria-label="Vista previa del folleto A4 imprimible de MENU QR PRO"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={rendering}
              onClick={() =>
                printCanvasRef.current &&
                downloadCanvasPng(printCanvasRef.current, 'flyer-a4-menuqrpro.png')
              }
              className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#D62300] text-white text-xs font-bold rounded-lg hover:bg-[#B91C00] disabled:opacity-50 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Descargar Folleto A4 (PNG)</span>
            </button>
            <button
              type="button"
              disabled={rendering}
              onClick={() =>
                printCanvasRef.current &&
                printCanvasInFrame(printCanvasRef.current, 'Flyer A4 MENU QR PRO')
              }
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 border border-neutral-300 dark:border-white/15 text-neutral-800 dark:text-neutral-100 text-xs font-bold rounded-lg hover:bg-neutral-50 dark:hover:bg-[#2A2522] disabled:opacity-50 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>Imprimir</span>
            </button>
          </div>
        </div>

        {/* 9:16 Status / Story Flyer */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-neutral-900 dark:text-white flex items-center gap-1.5">
              <Smartphone className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Estado WhatsApp / Historia IG (1080×1920)</span>
            </span>
          </div>
          <div className="max-w-[360px] mx-auto rounded-xl overflow-hidden border border-neutral-200 dark:border-white/10 bg-[#141110] shadow-md">
            <canvas
              ref={storyCanvasRef}
              className="w-full h-auto block"
              aria-label="Vista previa del estado de WhatsApp e Instagram de MENU QR PRO"
            />
          </div>
          <div className="max-w-[360px] mx-auto">
            <button
              type="button"
              disabled={rendering}
              onClick={() =>
                storyCanvasRef.current &&
                downloadCanvasPng(storyCanvasRef.current, 'estado-redes-menuqrpro.png')
              }
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-emerald-600 text-white text-xs font-bold rounded-lg hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Descargar Estado 9:16 (PNG)</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
