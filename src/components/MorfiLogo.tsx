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
      {/* QR Corner Finder Brackets */}
      <path
        d="M5 13V7C5 5.89543 5.89543 5 7 5H13"
        stroke={frameStroke}
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path
        d="M27 5H33C34.1046 5 35 5.89543 35 7V13"
        stroke={frameStroke}
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path
        d="M35 27V33C35 34.1046 34.1046 35 33 35H27"
        stroke={frameStroke}
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      <path
        d="M13 35H7C5.89543 35 5 34.1046 5 33V27"
        stroke={frameStroke}
        strokeWidth="2.8"
        strokeLinecap="round"
      />
      {/* Fast-Food Burger Layers inside QR */}
      <path d="M11 17.5C11 13.5 15 11 20 11C25 11 29 13.5 29 17.5H11Z" fill={bunColor} />
      <rect x="10" y="19.5" width="20" height="4" rx="2" fill={pattyColor} />
      <path d="M11 25.5H29V26.5C29 28.433 27.433 30 25.5 30H14.5C12.567 30 11 28.433 11 26.5V25.5Z" fill={bunColor} />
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
    size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';
  const markSize =
    size === 'sm' ? 'w-6 h-6' : size === 'lg' ? 'w-9 h-9' : 'w-7 h-7';

  return (
    <span className={`inline-flex items-center gap-2 whitespace-nowrap shrink-0 select-none ${textColor}`}>
      <MorfiMark className={markSize} variant={variant} />
      <span className={`font-display font-extrabold tracking-tight ${sizeClasses}`}>Morfi</span>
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

  ctx.fillStyle = '#181412';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, canvas.width, 28);

  ctx.fillStyle = '#F59E0B';
  ctx.font = 'bold 46px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Morfi', canvas.width / 2, 108);

  ctx.fillStyle = '#D4D4D8';
  ctx.font = '600 22px system-ui, sans-serif';
  ctx.fillText('ESCANEÁ EL MENÚ Y PEDÍ AL TOQUE', canvas.width / 2, 148);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText(opts.businessName.slice(0, 32), canvas.width / 2, 232);

  ctx.fillStyle = '#A1A1AA';
  ctx.font = '500 24px system-ui, sans-serif';
  ctx.fillText(opts.neighborhood.slice(0, 48), canvas.width / 2, 276);

  const frameX = 150;
  const frameY = 330;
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
  ctx.font = '500 24px system-ui, sans-serif';
  ctx.fillText('Precios, combos y fotos actualizados', canvas.width / 2, 1068);

  ctx.fillStyle = '#A1A1AA';
  ctx.font = '600 22px monospace';
  ctx.fillText(`morfi · /?menu=${opts.slug}`, canvas.width / 2, 1155);

  const link = document.createElement('a');
  link.download = `qr-morfi-${opts.slug}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}
