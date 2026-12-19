import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface MorfiMarkProps {
  className?: string;
  variant?: 'dark' | 'light' | 'auto';
}

export const MorfiMark: React.FC<MorfiMarkProps> = ({ className = 'w-8 h-8', variant = 'auto' }) => {
  const frameStroke =
    variant === 'light' ? '#FFFFFF' : variant === 'dark' ? '#181412' : 'currentColor';
  const bunColor = '#F59E0B';
  const pattyColor = '#D62300';

  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      {/* Top-Left QR Finder */}
      <rect x="4" y="4" width="9" height="9" rx="1.5" stroke={frameStroke} strokeWidth="2.2" />
      <rect x="7" y="7" width="3" height="3" rx="0.5" fill={frameStroke} />
      {/* Top-Right QR Finder */}
      <rect x="27" y="4" width="9" height="9" rx="1.5" stroke={frameStroke} strokeWidth="2.2" />
      <rect x="30" y="7" width="3" height="3" rx="0.5" fill={frameStroke} />
      {/* Bottom-Left QR Finder */}
      <rect x="4" y="27" width="9" height="9" rx="1.5" stroke={frameStroke} strokeWidth="2.2" />
      <rect x="7" y="30" width="3" height="3" rx="0.5" fill={frameStroke} />
      {/* Bottom-Right QR Bracket */}
      <path d="M36 27.5V36H27.5" stroke={frameStroke} strokeWidth="2.4" strokeLinecap="round" />

      {/* Center Gourmet Cloche + Burger Emblem */}
      <circle cx="20" cy="11.5" r="1.6" fill={pattyColor} />
      <path d="M12.5 19.5C12.5 15.2 15.7 12.2 20 12.2C24.3 12.2 27.5 15.2 27.5 19.5H12.5Z" fill={pattyColor} />
      <path d="M14.5 19C14.9 16.5 16.6 14.7 18.8 14C17.4 15.4 16.8 17 16.8 19H14.5Z" fill={bunColor} />
      <rect x="11" y="19.5" width="18" height="1.8" rx="0.9" fill={pattyColor} />
      <rect x="11.8" y="22.4" width="16.4" height="3.4" rx="1.7" fill={pattyColor} />
      <path d="M18.2 22.4H21.8L20 25L18.2 22.4Z" fill={bunColor} />
      <path d="M12.5 27H27.5V27.8C27.5 29.567 26.067 31 24.3 31H15.7C13.933 31 12.5 29.567 12.5 27.8V27Z" fill={bunColor} />
    </svg>
  );
};

interface MorfiLogoProps {
  variant?: 'dark' | 'light' | 'auto';
  size?: 'sm' | 'md' | 'lg';
}

export const MorfiLogo: React.FC<MorfiLogoProps> = ({ variant = 'auto', size = 'md' }) => {
  const textColor =
    variant === 'light'
      ? 'text-white'
      : variant === 'dark'
        ? 'text-[#181412]'
        : 'text-[#181412] dark:text-white';
  const sizeClasses =
    size === 'sm' ? 'text-base' : size === 'lg' ? 'text-2xl' : 'text-lg sm:text-xl';
  const markSize =
    size === 'sm' ? 'w-6 h-6' : size === 'lg' ? 'w-9 h-9' : 'w-7 h-7';

  return (
    <span className={`inline-flex items-center gap-2 whitespace-nowrap shrink-0 select-none ${textColor}`}>
      <MorfiMark className={markSize} variant={variant} />
      <span className={`font-display font-extrabold tracking-tight ${sizeClasses}`}>
        MENU QR <span className="text-[#D62300] dark:text-amber-400">PRO</span>
      </span>
    </span>
  );
};

interface QrCodeDisplayProps {
  url: string;
  size?: number;
  className?: string;
}

export const QrCodeDisplay: React.FC<QrCodeDisplayProps> = ({ url, size = 220, className = '' }) => {
  const [svgMarkup, setSvgMarkup] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toString(url, {
      type: 'svg',
      width: size,
      margin: 1,
      color: {
        dark: '#181412',
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'M',
    })
      .then((svg) => {
        if (active) setSvgMarkup(svg);
      })
      .catch((err) => console.error('QR generation error:', err));

    return () => {
      active = false;
    };
  }, [url, size]);

  if (!svgMarkup) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`bg-neutral-100 animate-pulse rounded-xl ${className}`}
      />
    );
  }

  return (
    <div
      style={{ width: size, height: size }}
      className={`bg-white p-2 rounded-xl border border-neutral-200 flex items-center justify-center [&>svg]:w-full [&>svg]:h-full ${className}`}
      dangerouslySetInnerHTML={{ __html: svgMarkup }}
    />
  );
};

export async function downloadQrTableCardPng(opts: {
  url: string;
  businessName: string;
  neighborhood: string;
  slug: string;
  accentHex?: string;
  headline?: string;
}): Promise<void> {
  const qrDataUrl = await QRCode.toDataURL(opts.url, {
    width: 640,
    margin: 2,
    color: {
      dark: '#181412',
      light: '#FFFFFF',
    },
    errorCorrectionLevel: 'H',
  });

  const qrImg = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = qrDataUrl;
  });

  const canvas = document.createElement('canvas');
  canvas.width = 900;
  canvas.height = 1240;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const accent = opts.accentHex || '#D62300';
  const headline = (opts.headline || 'ESCANEÁ EL MENÚ').trim().toUpperCase().slice(0, 26);

  ctx.fillStyle = '#181412';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, canvas.width, 28);

  ctx.fillStyle = '#F59E0B';
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MENU QR PRO', canvas.width / 2, 92);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = headline.length > 18 ? '900 58px system-ui, sans-serif' : '900 72px system-ui, sans-serif';
  ctx.fillText(headline, canvas.width / 2, 174);

  ctx.fillStyle = '#F4F4F5';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(opts.businessName.slice(0, 32), canvas.width / 2, 244);

  ctx.fillStyle = '#A1A1AA';
  ctx.font = '500 24px system-ui, sans-serif';
  ctx.fillText(opts.neighborhood.slice(0, 48), canvas.width / 2, 286);

  const frameX = 150;
  const frameY = 328;
  const frameSize = 600;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.roundRect(frameX, frameY, frameSize, frameSize, 28);
  ctx.fill();

  ctx.drawImage(qrImg, frameX + 36, frameY + 36, frameSize - 72, frameSize - 72);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 36px system-ui, sans-serif';
  ctx.fillText('Apuntá con la cámara de tu celu', canvas.width / 2, 1020);

  ctx.fillStyle = '#F59E0B';
  ctx.font = '600 26px system-ui, sans-serif';
  ctx.fillText('Precios, combos y fotos actualizados', canvas.width / 2, 1068);

  ctx.fillStyle = '#A1A1AA';
  ctx.font = '600 22px monospace';
  ctx.fillText(`menuqrpro · /?menu=${opts.slug}`, canvas.width / 2, 1155);

  const link = document.createElement('a');
  link.download = `qr-menuqrpro-${opts.slug}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
