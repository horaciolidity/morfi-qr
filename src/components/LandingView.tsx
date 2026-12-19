import React from 'react';
import { User } from 'firebase/auth';
import {
  ArrowRight,
  CalendarClock,
  Camera,
  Check,
  CheckCircle2,
  ExternalLink,
  Lock,
  MessageCircle,
  Palette,
  PauseCircle,
  QrCode,
  SlidersHorizontal,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import {
  BASIC_ANNUAL_RATE_ARS,
  BASIC_MONTHLY_RATE_ARS,
  formatArs,
  FREE_TRIAL_SCANS,
  GALLERY_PRESETS,
  getNextPaymentInfo,
  GRILL_BG_IMAGE,
  HERO_BG_IMAGE,
  PlanTier,
  PlanType,
  PRO_ANNUAL_RATE_ARS,
  PRO_MONTHLY_RATE_ARS,
  SUPPORT_WHATSAPP_DISPLAY,
  SUPPORT_WHATSAPP_URL,
} from '../types/morfi';
import { MorfiLogo } from './MorfiLogo';
import { GuideTabTarget, InteractiveGuideHub } from './InteractiveGuideHub';

export interface LoggedInMerchantSummary {
  slug: string;
  businessName: string;
  itemsCount: number;
  scansUsed: number;
  isActiveCurrentMonth: boolean;
  isEnabled: boolean;
  isProPlan: boolean;
  enabledMonths?: string[];
}

interface LandingViewProps {
  user?: User | null;
  merchantSummary?: LoggedInMerchantSummary | null;
  onStartMerchant: (preferredPlan?: PlanType, preferredTier?: PlanTier) => void;
  onOpenMerchantTab?: (tab: GuideTabTarget | 'guia') => void;
  onPreviewMenu?: (slug: string) => void;
}

const SHOWCASE_DISHES = [
  {
    name: 'Combo Doble Smash Cheddar & Bacon',
    category: 'Comidas Rápidas',
    highlight: 'Más vendida',
    description:
      'Doble medallón smash a la plancha, doble cheddar fundido, panceta crocante y papas fritas.',
    priceArs: 12500,
    imageUrl: GALLERY_PRESETS[0].url,
  },
  {
    name: 'Milanesa a la Napolitana + Fritas',
    category: 'Platos Típicos',
    highlight: 'Clásico argentino',
    description:
      'Milanesa XL con salsa de tomate casera, jamón, muzzarella gratinada, orégano y papas fritas.',
    priceArs: 14200,
    imageUrl: GALLERY_PRESETS[7].url,
  },
  {
    name: 'Tabla de Asado y Parrilla Completa',
    category: 'Platos Típicos',
    highlight: 'Parrilla',
    description:
      'Cortes a las brasas con chorizo, morcilla, papas rústicas y chimichurri mendocino.',
    priceArs: 21500,
    imageUrl: GALLERY_PRESETS[9].url,
  },
];

export const LandingView: React.FC<LandingViewProps> = ({
  user,
  merchantSummary,
  onStartMerchant,
  onOpenMerchantTab,
  onPreviewMenu,
}) => {
  const firstName = user?.displayName?.split(' ')[0] || '';
  const scansUsed = merchantSummary?.scansUsed ?? 0;
  const scansRemaining = Math.max(0, FREE_TRIAL_SCANS - scansUsed);
  const isTrialBlocked =
    Boolean(merchantSummary) &&
    !merchantSummary!.isActiveCurrentMonth &&
    (!merchantSummary!.isEnabled || scansRemaining === 0);
  const nextPayment = merchantSummary ? getNextPaymentInfo(merchantSummary.enabledMonths) : null;

  return (
    <div>
      {user ? (
        <section className="max-w-6xl mx-auto px-6 pt-10 pb-16 space-y-6">
          {/* Top Payment Countdown Alert Strip for Logged-in Merchants */}
          {nextPayment ? (
            <div
              className={`px-5 py-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                nextPayment.urgency === 'ok'
                  ? 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/60 text-emerald-950 dark:text-emerald-100'
                  : nextPayment.urgency === 'warn'
                    ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700/60 text-amber-950 dark:text-amber-100'
                    : 'bg-red-50 dark:bg-red-950/45 border-red-300 dark:border-red-800/70 text-red-950 dark:text-red-100'
              }`}
            >
              <div className="flex items-start sm:items-center gap-3.5">
                <CalendarClock
                  className={`w-5 h-5 shrink-0 mt-0.5 sm:mt-0 ${
                    nextPayment.urgency === 'ok'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : nextPayment.urgency === 'warn'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-red-600 dark:text-red-400'
                  }`}
                />
                <div>
                  <p className="text-sm font-extrabold">
                    {nextPayment.urgency === 'expired'
                      ? 'Cuota vencida · Renová tu plan para habilitar el QR'
                      : nextPayment.daysLeft === 1
                        ? 'Vence mañana · Falta 1 día para el próximo pago'
                        : `Faltan ${nextPayment.daysLeft} días para el próximo pago`}
                  </p>
                  <p className="text-xs opacity-85 mt-0.5 font-mono tabular-nums">
                    {nextPayment.urgency === 'expired'
                      ? 'Sin mes activo.'
                      : `Próximo pago: ${nextPayment.dueDateLabel}`}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="font-mono text-lg font-extrabold tabular-nums">
                  {nextPayment.urgency === 'expired' ? '0 días' : `${nextPayment.daysLeft} d`}
                </span>
                {nextPayment.urgency !== 'ok' ? (
                  <button
                    type="button"
                    onClick={() => onOpenMerchantTab?.('negocio')}
                    className={`px-4 py-2 text-xs font-bold text-white rounded-lg cursor-pointer ${
                      nextPayment.urgency === 'warn'
                        ? 'bg-amber-600 hover:bg-amber-700'
                        : 'bg-[#D62300] hover:bg-[#B91C00]'
                    }`}
                  >
                    Renovar
                  </button>
                ) : null}
              </div>
            </div>
          ) : null}

          {/* Logged-in Home Welcome Banner */}
          <div className="bg-[#181412] text-white rounded-2xl p-6 sm:p-8 lg:p-10 relative overflow-hidden">
            <img
              src={HERO_BG_IMAGE}
              alt="Mostrador gastronómico"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover opacity-25"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#181412] via-[#181412]/90 to-[#181412]/65" />

            <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="max-w-2xl">
                <p className="text-xs font-semibold text-amber-400">
                  Centro de inicio y guía práctica
                  {merchantSummary ? ` · ${merchantSummary.businessName}` : ''}
                </p>
                <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-balance mt-1.5">
                  {merchantSummary
                    ? `¡Hola${firstName ? `, ${firstName}` : ''}! Todo listo para optimizar tu carta QR.`
                    : `¡Bienvenido${firstName ? `, ${firstName}` : ''}! Armá tu menú QR en minutos.`}
                </h1>
                <p className="mt-2.5 text-sm sm:text-base text-neutral-300 leading-relaxed">
                  {merchantSummary
                    ? 'Seguí la checklist, ensayá las herramientas sin tocar tus datos reales y escribinos por WhatsApp si necesitás una mano.'
                    : `Empezás con ${FREE_TRIAL_SCANS} escaneadas gratis de prueba. Creá tu local hoy y seguí la guía interactiva paso a paso.`}
                </p>

                {merchantSummary ? (
                  <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs">
                    {merchantSummary.isActiveCurrentMonth ? (
                      <span className="inline-flex items-center gap-1.5 text-emerald-400 font-semibold">
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Plan activo · Escaneos ilimitados</span>
                      </span>
                    ) : isTrialBlocked ? (
                      <span className="inline-flex items-center gap-1.5 text-red-400 font-semibold">
                        <Lock className="w-4 h-4" />
                        <span>QR bloqueado por renovación de cuota</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-amber-300 font-semibold">
                        <PauseCircle className="w-4 h-4" />
                        <span>
                          Prueba gratis: quedan {scansRemaining} de {FREE_TRIAL_SCANS} escaneos
                        </span>
                      </span>
                    )}
                    <span aria-hidden="true" className="text-white/25">
                      ·
                    </span>
                    <span className="text-neutral-300 font-mono tabular-nums">
                      {merchantSummary.itemsCount} platos cargados
                    </span>
                    <span aria-hidden="true" className="text-white/25">
                      ·
                    </span>
                    <span className="text-neutral-300">
                      {merchantSummary.isProPlan ? 'Plan Pro' : 'Plan Básico'}
                    </span>
                  </div>
                ) : null}
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    merchantSummary ? onOpenMerchantTab?.('menu') : onStartMerchant('mensual', 'basico')
                  }
                  className="inline-flex items-center gap-2 px-5 py-3 bg-[#D62300] text-white text-xs sm:text-sm font-bold rounded-lg hover:bg-[#B91C00] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{merchantSummary ? 'Ir a mi panel' : 'Crear mi local ahora'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                {merchantSummary ? (
                  <button
                    type="button"
                    onClick={() => onPreviewMenu?.(merchantSummary.slug)}
                    className="inline-flex items-center gap-2 px-4 py-3 bg-white/10 border border-white/20 text-white text-xs sm:text-sm font-semibold rounded-lg hover:bg-white/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>Ver menú QR</span>
                  </button>
                ) : null}
                <a
                  href={SUPPORT_WHATSAPP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-3 bg-emerald-600 text-white text-xs sm:text-sm font-bold rounded-lg hover:bg-emerald-700 transition-colors whitespace-nowrap shrink-0"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Soporte</span>
                </a>
              </div>
            </div>
          </div>

          {/* Interactive Checklist, Walkthrough Simulators, FAQ & Direct Support */}
          <InteractiveGuideHub
            mode="home_logged_in"
            businessName={merchantSummary?.businessName}
            slug={merchantSummary?.slug}
            itemsCount={merchantSummary?.itemsCount ?? 0}
            isActiveCurrentMonth={merchantSummary?.isActiveCurrentMonth ?? false}
            isProPlan={merchantSummary?.isProPlan ?? false}
            scansUsed={scansUsed}
            onStartOrCreateMerchant={() => onStartMerchant('mensual', 'basico')}
            onOpenTab={(tab) => onOpenMerchantTab?.(tab)}
            onPreviewMenu={(s) => onPreviewMenu?.(s)}
            onOpenCheckout={(tier, plan) => onStartMerchant(plan || 'anual', tier || 'basico')}
          />
        </section>
      ) : (
      <>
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
              Arrancá con <strong>{FREE_TRIAL_SCANS} escaneadas gratis de prueba</strong>. Armá tu
              carta con nuestra galería de {GALLERY_PRESETS.length} fotos de comidas rápidas y
              platos típicos, o subí tus propias fotos con Plan Pro.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onStartMerchant('mensual', 'basico')}
                className="inline-flex items-center gap-2.5 px-6 py-3.5 bg-[#D62300] text-white text-sm font-bold rounded-lg hover:bg-[#B91C00] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Empezar con {FREE_TRIAL_SCANS} escaneos gratis</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <a
                href={SUPPORT_WHATSAPP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-5 py-3.5 border border-emerald-400/50 bg-emerald-950/40 text-emerald-200 text-sm font-semibold rounded-lg hover:bg-emerald-900/50 transition-colors whitespace-nowrap shrink-0"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Consultas WhatsApp {SUPPORT_WHATSAPP_DISPLAY}</span>
              </a>
            </div>

            <div className="mt-10 pt-8 border-t border-white/15 grid grid-cols-3 gap-6 max-w-xl">
              <div>
                <p className="font-mono text-xl font-bold tabular-nums text-emerald-400">
                  {FREE_TRIAL_SCANS} gratis
                </p>
                <p className="text-xs text-neutral-300 mt-1">
                  Escaneadas de prueba sin pagar antes
                </p>
              </div>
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
            </div>
          </div>

          {/* 10 Free Scans Trial Overview Card */}
          <div className="lg:col-span-5 flex justify-center lg:justify-end">
            <div className="bg-white dark:bg-[#1E1B19] text-[#181412] dark:text-white rounded-2xl p-6 sm:p-7 max-w-sm w-full border border-neutral-200 dark:border-white/15 shadow-2xl space-y-5">
              <div className="flex items-center justify-between gap-4 pb-4 border-b border-neutral-100 dark:border-white/10">
                <MorfiLogo size="sm" />
                <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                  {FREE_TRIAL_SCANS} escaneos gratis
                </span>
              </div>

              <div>
                <h2 className="font-display text-xl font-extrabold text-neutral-900 dark:text-white">
                  Probalo sin compromiso en tu local
                </h2>
                <p className="text-xs text-neutral-600 dark:text-neutral-300 mt-1.5 leading-relaxed">
                  Creás tu carta QR hoy y tenés un contador visible en tu panel con tus{' '}
                  <strong>{FREE_TRIAL_SCANS} escaneadas gratuitas</strong>.
                </p>
              </div>

              <div className="space-y-3 text-xs">
                <div className="flex items-start gap-2.5 p-3 rounded-xl bg-neutral-50 dark:bg-[#141211] border border-neutral-200 dark:border-white/10">
                  <Sparkles className="w-4 h-4 text-[#D62300] dark:text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-neutral-900 dark:text-white">
                      1. Cargás platos y precios
                    </p>
                    <p className="text-neutral-500 dark:text-neutral-400 mt-0.5">
                      Descargás el cartel QR con el nombre de tu negocio.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5 p-3 rounded-xl bg-neutral-50 dark:bg-[#141211] border border-neutral-200 dark:border-white/10">
                  <QrCode className="w-4 h-4 text-[#D62300] dark:text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-neutral-900 dark:text-white">
                      2. {FREE_TRIAL_SCANS} escaneadas gratis de prueba
                    </p>
                    <p className="text-neutral-500 dark:text-neutral-400 mt-0.5">
                      Ves en vivo cuántas te quedan desde tu panel de dueño.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-2.5 p-3 rounded-xl bg-neutral-50 dark:bg-[#141211] border border-neutral-200 dark:border-white/10">
                  <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-neutral-900 dark:text-white">
                      3. Elegís plan y seguís sin límites
                    </p>
                    <p className="text-neutral-500 dark:text-neutral-400 mt-0.5">
                      Pagás por Mercado Pago (12 meses pagás solo 10).
                    </p>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onStartMerchant('mensual', 'basico')}
                className="w-full py-3 px-4 bg-[#D62300] text-white text-sm font-bold rounded-lg hover:bg-[#B91C00] transition-colors cursor-pointer"
              >
                Crear mi carta ahora
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Fast-Food & Traditional Dishes Showcase */}
      <section className="max-w-6xl mx-auto px-6 py-20">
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
            onClick={() => onStartMerchant('mensual', 'basico')}
            className="inline-flex items-center gap-2 text-sm font-bold text-[#D62300] dark:text-amber-400 hover:underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Armar mi carta gratis ({FREE_TRIAL_SCANS} escaneos)</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
          {SHOWCASE_DISHES.map((dish) => (
            <div
              key={dish.name}
              className="bg-white dark:bg-[#1E1B19] border border-neutral-200 dark:border-white/10 rounded-xl overflow-hidden flex flex-col"
            >
              <div className="aspect-[4/3] bg-neutral-100 dark:bg-[#141211] overflow-hidden">
                <img
                  src={dish.imageUrl}
                  alt={dish.name}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  decoding="async"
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
                    Foto incluida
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
                  loading="lazy"
                  decoding="async"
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

        {/* Interactive Walkthrough Preview for Visitors */}
        <div className="mt-16">
          <InteractiveGuideHub
            mode="visitor_preview"
            onStartOrCreateMerchant={() => onStartMerchant('mensual', 'basico')}
          />
        </div>
      </section>
      </>
      )}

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
              {FREE_TRIAL_SCANS} escaneadas gratis de prueba · Después elegís tu plan por Mercado Pago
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
                  <span>Cartel QR descargable y escaneos ilimitados al activar</span>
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

          <div className="mt-10 p-5 rounded-2xl bg-white/5 border border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-sm font-bold text-white">
                ¿Tenés dudas sobre los planes, las 10 escaneadas gratis o Mercado Pago?
              </p>
              <p className="text-xs text-neutral-300 mt-0.5">
                Escribinos directo por WhatsApp de soporte técnico y comercial.
              </p>
            </div>
            <a
              href={SUPPORT_WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-emerald-600 text-white text-xs font-bold rounded-lg hover:bg-emerald-700 transition-colors shrink-0"
            >
              <MessageCircle className="w-4 h-4" />
              <span>WhatsApp Soporte · {SUPPORT_WHATSAPP_DISPLAY}</span>
            </a>
          </div>
        </div>
      </section>
    </div>
  );
};
