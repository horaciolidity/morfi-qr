import React from 'react';
import {
  ArrowRight,
  Camera,
  Check,
  Palette,
  QrCode,
  SlidersHorizontal,
  Smartphone,
} from 'lucide-react';
import {
  BASIC_ANNUAL_RATE_ARS,
  BASIC_MONTHLY_RATE_ARS,
  formatArs,
  GALLERY_PRESETS,
  GRILL_BG_IMAGE,
  HERO_BG_IMAGE,
  PlanTier,
  PlanType,
  PRO_ANNUAL_RATE_ARS,
  PRO_MONTHLY_RATE_ARS,
} from '../types/morfi';
import { DEMO_FLAGSHIP_ITEMS, DEMO_FLAGSHIP_MENU } from '../lib/demoData';
import { MorfiLogo, QrCodeDisplay } from './MorfiLogo';

interface LandingViewProps {
  onOpenDemoMenu: () => void;
  onStartMerchant: (preferredPlan?: PlanType, preferredTier?: PlanTier) => void;
}

export const LandingView: React.FC<LandingViewProps> = ({
  onOpenDemoMenu,
  onStartMerchant,
}) => {
  const demoUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/?menu=${DEMO_FLAGSHIP_MENU.slug}`
      : `/?menu=${DEMO_FLAGSHIP_MENU.slug}`;

  const heroShowcaseItems = [
    DEMO_FLAGSHIP_ITEMS[0],
    DEMO_FLAGSHIP_ITEMS[4] || DEMO_FLAGSHIP_ITEMS[1],
    DEMO_FLAGSHIP_ITEMS[5] || DEMO_FLAGSHIP_ITEMS[2],
  ].filter(Boolean);

  return (
    <div>
      {/* Fast-Food & Traditional Argentine Commercial Hero */}
      <section className="relative bg-[#181412] text-white overflow-hidden">
        <img
          src={HERO_BG_IMAGE}
          alt="Mostrador de hamburguesería y comidas rápidas con cartas digitales"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-50"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#181412]/95 via-[#181412]/80 to-[#181412]/45" />

        <div className="relative max-w-6xl mx-auto px-6 py-16 lg:py-24 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7">
            <p className="text-xs font-semibold text-amber-400 tracking-wide mb-3">
              Para comidas rápidas, rotiserías, parrillas, bodegones y cualquier local de Mendoza
            </p>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-balance leading-[1.06]">
              Tu menú QR con fotos listas y precios al toque.
            </h1>
            <p className="mt-5 text-base sm:text-lg text-neutral-200 max-w-xl leading-relaxed">
              Armás la carta de tu local en minutos usando nuestra galería con {GALLERY_PRESETS.length}{' '}
              fotos de comidas rápidas y platos típicos argentinos, o subí tus propias fotos con
              Plan Pro. Pagás fácil con Mercado Pago.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onStartMerchant('mensual', 'basico')}
                className="inline-flex items-center gap-2.5 px-6 py-3.5 bg-[#D62300] text-white text-sm font-bold rounded-lg hover:bg-[#B91C00] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Crear mi carta ahora</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onOpenDemoMenu}
                className="inline-flex items-center gap-2 px-5 py-3.5 border border-white/30 text-white text-sm font-semibold rounded-lg hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <QrCode className="w-4 h-4" />
                <span>Probar menú de ejemplo</span>
              </button>
            </div>

            <div className="mt-10 pt-8 border-t border-white/15 grid grid-cols-3 gap-6 max-w-xl">
              <div>
                <p className="font-mono text-xl font-bold tabular-nums text-amber-400">
                  $ 10.000
                </p>
                <p className="text-xs text-neutral-300 mt-1">
                  Plan Básico/mes ({GALLERY_PRESETS.length} fotos incluidas)
                </p>
              </div>
              <div>
                <p className="font-mono text-xl font-bold tabular-nums text-white">$ 20.000</p>
                <p className="text-xs text-neutral-300 mt-1">
                  Plan Pro/mes (subís tus propias fotos)
                </p>
              </div>
              <div>
                <p className="font-mono text-xl font-bold tabular-nums text-emerald-400">
                  12 × 10
                </p>
                <p className="text-xs text-neutral-300 mt-1">
                  Pagando 12 meses juntos pagás solo 10
                </p>
              </div>
            </div>
          </div>

          {/* Live QR Demo Card */}
          <div className="lg:col-span-5 flex justify-center lg:justify-end">
            <div className="bg-white dark:bg-[#1E1B19] text-[#181412] dark:text-white rounded-2xl p-6 sm:p-7 max-w-sm w-full border border-neutral-200 dark:border-white/15 shadow-2xl">
              <div className="flex items-center justify-between gap-4 pb-4 border-b border-neutral-100 dark:border-white/10">
                <MorfiLogo size="sm" />
                <span className="text-xs font-semibold text-[#D62300] dark:text-amber-400">
                  Escaneá con tu celu
                </span>
              </div>

              <div className="py-5 flex flex-col items-center text-center">
                <QrCodeDisplay url={demoUrl} size={196} />
                <h2 className="font-display text-xl font-extrabold text-neutral-900 dark:text-white mt-4">
                  {DEMO_FLAGSHIP_MENU.businessName}
                </h2>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                  {DEMO_FLAGSHIP_MENU.neighborhood}
                </p>
              </div>

              <button
                type="button"
                onClick={onOpenDemoMenu}
                className="w-full py-3 px-4 bg-[#D62300] text-white text-sm font-bold rounded-lg hover:bg-[#B91C00] transition-colors cursor-pointer"
              >
                Ver menú como cliente
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Fast-Food & Traditional Dishes Showcase */}
      <section id="demo" className="max-w-6xl mx-auto px-6 py-20">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
          <div className="max-w-2xl">
            <p className="text-xs font-bold text-[#D62300] dark:text-amber-400 mb-2">
              Galería pre-cargada incluida en todos los planes
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-neutral-900 dark:text-white text-balance">
              Desde burgers y pizzas hasta milanesas, asado, locro y empanadas.
            </h2>
          </div>
          <button
            type="button"
            onClick={onOpenDemoMenu}
            className="inline-flex items-center gap-2 text-sm font-bold text-[#D62300] dark:text-amber-400 hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Ver toda la carta demo</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
          {heroShowcaseItems.map((dish) => (
            <div
              key={dish.id}
              className="bg-white dark:bg-[#1E1B19] border border-neutral-200 dark:border-white/10 rounded-xl overflow-hidden flex flex-col"
            >
              <div className="aspect-[4/3] bg-neutral-100 dark:bg-[#141211] overflow-hidden">
                <img
                  src={dish.imageUrl}
                  alt={dish.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-5 flex-1 flex flex-col">
                <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 mb-1.5">
                  <span>{dish.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#D62300] dark:text-amber-400 font-semibold">
                    {dish.highlight}
                  </span>
                </div>
                <h3 className="font-display text-lg font-bold text-neutral-900 dark:text-white">
                  {dish.name}
                </h3>
                <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed flex-1">
                  {dish.description}
                </p>
                <div className="mt-4 pt-3 border-t border-neutral-100 dark:border-white/10 flex items-center justify-between">
                  <span className="font-mono text-lg font-bold text-neutral-900 dark:text-white tabular-nums">
                    {formatArs(dish.priceArs)}
                  </span>
                  <span className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                    En stock
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Mini visual strip of included photo variety */}
        <div className="mt-10 pt-8 border-t border-neutral-200 dark:border-white/10">
          <p className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 mb-4">
            Algunas de las {GALLERY_PRESETS.length} fotos listas para usar sin costo extra:
          </p>
          <div className="grid grid-cols-3 sm:grid-cols-6 lg:grid-cols-7 gap-3">
            {GALLERY_PRESETS.slice(0, 7).map((g) => (
              <div
                key={g.url}
                className="rounded-lg overflow-hidden border border-neutral-200 dark:border-white/10 bg-white dark:bg-[#1E1B19]"
              >
                <img
                  src={g.url}
                  alt={g.label}
                  referrerPolicy="no-referrer"
                  className="w-full h-16 object-cover"
                />
                <p className="px-2 py-1 text-[11px] font-medium text-neutral-700 dark:text-neutral-300 truncate">
                  {g.label}
                </p>
              </div>
            ))}
          </div>
        </div>

        {/* 4 Practical Features */}
        <div className="mt-14 pt-12 border-t border-neutral-200 dark:border-white/10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-neutral-900 dark:text-white mb-2">
              <SlidersHorizontal className="w-4 h-4 text-[#D62300] dark:text-amber-400" />
              <span>01. Precios al toque</span>
            </div>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
              Subís un plato o aumentás toda la lista un porcentaje en 1 clic. Sin diseñar PDFs.
            </p>
          </div>
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-neutral-900 dark:text-white mb-2">
              <Palette className="w-4 h-4 text-[#D62300] dark:text-amber-400" />
              <span>02. Elegís tema y fondo</span>
            </div>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
              Cambiás colores, fondos de bodegón o mostrador y ponés el estilo de tu comercio.
            </p>
          </div>
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-neutral-900 dark:text-white mb-2">
              <QrCode className="w-4 h-4 text-[#D62300] dark:text-amber-400" />
              <span>03. Cartel QR listo</span>
            </div>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
              Descargás la lámina PNG con el nombre de tu local para pegar en caja o mesas.
            </p>
          </div>
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-neutral-900 dark:text-white mb-2">
              <Smartphone className="w-4 h-4 text-[#D62300] dark:text-amber-400" />
              <span>04. Sirve para todo</span>
            </div>
            <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">
              Hamburgueserías, rotiserías, parrillas, empanadas, lomos, heladerías y cafés.
            </p>
          </div>
        </div>
      </section>

      {/* Pricing & Subscription Section: Básico vs Pro */}
      <section id="planes" className="relative bg-[#181412] text-white overflow-hidden">
        <img
          src={GRILL_BG_IMAGE}
          alt="Fondo de parrilla y brasas"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-40"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#181412]/90 via-[#181412]/80 to-[#181412]" />

        <div className="relative max-w-6xl mx-auto px-6 py-20">
          <div className="max-w-3xl mb-12">
            <p className="text-xs font-bold text-amber-400 mb-2">
              Planes claros · Pagás con Mercado Pago
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-balance">
              Plan Básico con fotos listas o Plan Pro para subir tus propias fotos.
            </h2>
            <p className="mt-3 text-sm text-neutral-300">
              En cualquier plan, si pagás 12 meses juntos, solo pagás 10 meses (2 meses gratis).
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* PLAN BÁSICO */}
            <div className="bg-white/5 backdrop-blur-sm border border-white/15 rounded-2xl p-8 flex flex-col">
              <p className="text-xs font-semibold text-neutral-300">
                Con {GALLERY_PRESETS.length} fotos pre-cargadas incluidas
              </p>
              <h3 className="font-display text-2xl font-bold mt-1">Plan Básico</h3>

              <div className="mt-5 grid grid-cols-2 gap-4 pb-5 border-b border-white/10">
                <div>
                  <span className="text-xs text-neutral-400 block">Por mes</span>
                  <span className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-amber-400">
                    {formatArs(BASIC_MONTHLY_RATE_ARS)}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-emerald-400 font-semibold block">
                    12 meses (pagás 10)
                  </span>
                  <span className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-white">
                    {formatArs(BASIC_ANNUAL_RATE_ARS)}
                  </span>
                </div>
              </div>

              <ul className="mt-6 space-y-3 text-sm text-neutral-200 flex-1">
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>
                    Acceso completo a las {GALLERY_PRESETS.length} fotos de comidas rápidas y platos
                    típicos + 6 fondos
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>Platos, categorías y cambios de precios ilimitados</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span>Cartel QR descargable y selector de colores</span>
                </li>
              </ul>

              <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => onStartMerchant('mensual', 'basico')}
                  className="w-full py-3 px-4 bg-white text-[#181412] text-sm font-bold rounded-lg hover:bg-neutral-200 transition-colors cursor-pointer"
                >
                  Básico Mensual ($10 mil)
                </button>
                <button
                  type="button"
                  onClick={() => onStartMerchant('anual', 'basico')}
                  className="w-full py-3 px-4 border border-white/30 text-white text-sm font-bold rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
                >
                  Básico 12m ($100 mil)
                </button>
              </div>
            </div>

            {/* PLAN PRO */}
            <div className="bg-white text-[#181412] border border-white rounded-2xl p-8 flex flex-col">
              <div className="flex items-center gap-2 text-xs font-bold text-[#D62300]">
                <Camera className="w-4 h-4" />
                <span>Subí tus propias fotos de platos y fondos</span>
              </div>
              <h3 className="font-display text-2xl font-bold mt-1">Plan Pro</h3>

              <div className="mt-5 grid grid-cols-2 gap-4 pb-5 border-b border-neutral-200">
                <div>
                  <span className="text-xs text-neutral-500 block">Por mes</span>
                  <span className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-[#D62300]">
                    {formatArs(PRO_MONTHLY_RATE_ARS)}
                  </span>
                </div>
                <div>
                  <span className="text-xs text-emerald-700 font-semibold block">
                    12 meses (pagás 10)
                  </span>
                  <span className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-neutral-900">
                    {formatArs(PRO_ANNUAL_RATE_ARS)}
                  </span>
                </div>
              </div>

              <ul className="mt-6 space-y-3 text-sm text-neutral-700 flex-1">
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#D62300] shrink-0 mt-0.5" />
                  <span>
                    <strong>Subida ilimitada de fotos propias</strong> desde tu celular o compu
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#D62300] shrink-0 mt-0.5" />
                  <span>Foto propia de portada o fondo completo en tu menú QR</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check className="w-4 h-4 text-[#D62300] shrink-0 mt-0.5" />
                  <span>Todo el Plan Básico + ahorro de $40.000 pagando 12 meses juntos</span>
                </li>
              </ul>

              <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => onStartMerchant('mensual', 'pro')}
                  className="w-full py-3 px-4 bg-[#D62300] text-white text-sm font-bold rounded-lg hover:bg-[#B91C00] transition-colors cursor-pointer"
                >
                  Pro Mensual ($20 mil)
                </button>
                <button
                  type="button"
                  onClick={() => onStartMerchant('anual', 'pro')}
                  className="w-full py-3 px-4 bg-[#181412] text-white text-sm font-bold rounded-lg hover:bg-neutral-800 transition-colors cursor-pointer"
                >
                  Pro 12m ($200 mil)
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
