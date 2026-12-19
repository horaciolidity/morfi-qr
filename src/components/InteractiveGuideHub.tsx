import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  Circle,
  Copy,
  CreditCard,
  ExternalLink,
  HelpCircle,
  MessageCircle,
  Palette,
  Printer,
  QrCode,
  SlidersHorizontal,
  UtensilsCrossed,
} from 'lucide-react';
import {
  BASIC_ANNUAL_RATE_ARS,
  BASIC_MONTHLY_RATE_ARS,
  formatArs,
  FREE_TRIAL_SCANS,
  GALLERY_PRESETS,
  PRO_ANNUAL_RATE_ARS,
  PRO_MONTHLY_RATE_ARS,
  SUPPORT_WHATSAPP_DISPLAY,
  SUPPORT_WHATSAPP_URL,
} from '../types/morfi';

export type GuideTabTarget = 'menu' | 'tema' | 'qr' | 'negocio';

export interface GuideProgressFlags {
  qrDownloaded?: boolean;
  themeCustomized?: boolean;
  previewTested?: boolean;
}

interface InteractiveGuideHubProps {
  mode: 'home_logged_in' | 'merchant_tab' | 'visitor_preview';
  businessName?: string;
  slug?: string;
  itemsCount?: number;
  isActiveCurrentMonth?: boolean;
  isProPlan?: boolean;
  scansUsed?: number;
  onStartOrCreateMerchant?: () => void;
  onOpenTab?: (tab: GuideTabTarget) => void;
  onAddFirstDish?: () => void;
  onPreviewMenu?: (slug: string) => void;
  onOpenCheckout?: (tier?: 'basico' | 'pro', plan?: 'mensual' | 'anual') => void;
}

type WalkthroughStepId = 'carta' | 'precios' | 'qr' | 'plan';

const STORAGE_PREFIX = 'menuqrpro_guide_flags_';

export function readGuideFlags(slug?: string): GuideProgressFlags {
  if (!slug || typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${slug}`);
    if (!raw) return {};
    return JSON.parse(raw) as GuideProgressFlags;
  } catch {
    return {};
  }
}

export function saveGuideFlag(slug: string, key: keyof GuideProgressFlags, value = true): void {
  if (!slug || typeof window === 'undefined') return;
  try {
    const current = readGuideFlags(slug);
    window.localStorage.setItem(
      `${STORAGE_PREFIX}${slug}`,
      JSON.stringify({ ...current, [key]: value }),
    );
  } catch {
    // ignore storage limits
  }
}

const SAMPLE_DISHES = [
  { id: 'burger', name: 'Doble Smash Cheddar', basePrice: 12500, category: 'Burgers' },
  { id: 'mila', name: 'Milanesa Napolitana + Fritas', basePrice: 14200, category: 'Platos Típicos' },
  { id: 'pizza', name: 'Pizza Muzzarella Grande', basePrice: 11800, category: 'Pizzas' },
];

const PLACEMENT_TIPS = [
  {
    id: 'caja',
    label: 'Mostrador o caja principal',
    detail: 'Quien espera para pedir ve precios al instante sin pedir la carta en papel.',
  },
  {
    id: 'mesas',
    label: 'Una lámina plastificada por mesa',
    detail: 'Ideal en tamaño A6 o 10x15 cm. Mismo QR siempre, aunque cambies precios.',
  },
  {
    id: 'delivery',
    label: 'En la bolsa o caja de delivery',
    detail: 'Pegá un sticker chiquito para que te vuelvan a pedir directo sin comisiones.',
  },
  {
    id: 'whatsapp',
    label: 'En tu estado y bio de WhatsApp / Instagram',
    detail: 'Pegá tu enlace directo /?menu=tu-local para que el cliente mire todo antes de escribir.',
  },
];

const FAQ_ITEMS = [
  {
    id: 'trial',
    q: `¿Cómo funcionan las ${FREE_TRIAL_SCANS} escaneadas gratis de prueba?`,
    a: `Apenas creás tu local, tus clientes pueden escanear el QR hasta ${FREE_TRIAL_SCANS} veces sin costo. En tu panel ves en vivo cuántas te quedan para elegir plan antes de llegar al límite.`,
  },
  {
    id: 'blocked',
    q: '¿Qué pasa si se completan las 10 escaneadas y no activé un plan?',
    a: 'Tu menú no se borra ni perdés tus platos ni tus fotos. Solo aparece un aviso temporal de renovación de cuota al escanear el QR hasta que acredites tu plan por Mercado Pago.',
  },
  {
    id: 'pro',
    q: '¿Cómo paso de Plan Básico ($10.000) a Plan Pro ($20.000) para subir fotos propias?',
    a: 'En cualquier momento tocás "Pasarme a Pro" desde tu panel. Con Básico tenés todas las fotos pre-cargadas listas; con Pro sumás subida ilimitada de tus propias fotos de platos y portada.',
  },
  {
    id: 'annual',
    q: '¿Cómo funciona la promo de 12 meses pagando solo 10?',
    a: 'Si pagás el año junto, ahorrás 2 meses completos: Plan Básico queda en $100.000/año (ahorrás $20.000) y Plan Pro en $200.000/año (ahorrás $40.000), con escaneos ilimitados todo el año.',
  },
  {
    id: 'bulk',
    q: '¿Cómo actualizo todos los precios rápido cuando sube un proveedor?',
    a: 'Entrá a Menú, Fotos y Precios y usá el ajuste masivo por porcentaje. Podés subir o bajar toda tu carta en un clic, con redondeo automático a $50 para que queden precios limpios.',
  },
  {
    id: 'backup',
    q: 'Si cambio de celular o compu, ¿pierdo mis fotos propias?',
    a: 'No. Tus fotos propias se guardan en la nube con acceso rápido para tus clientes. Además, en Local y Plan tenés el botón "Descargar respaldo de fotos" para bajar una copia cuando quieras.',
  },
];

function buildSupportLink(topic: string, businessName?: string, slug?: string): string {
  const ref = businessName ? ` (Local: ${businessName}${slug ? ` / ${slug}` : ''})` : '';
  const text = `Hola, tengo una consulta en MENU QR PRO: ${topic}${ref}`;
  return `https://wa.me/5492617048835?text=${encodeURIComponent(text)}`;
}

export const InteractiveGuideHub: React.FC<InteractiveGuideHubProps> = ({
  mode,
  businessName,
  slug,
  itemsCount = 0,
  isActiveCurrentMonth = false,
  isProPlan = false,
  scansUsed = 0,
  onStartOrCreateMerchant,
  onOpenTab,
  onAddFirstDish,
  onPreviewMenu,
  onOpenCheckout,
}) => {
  const [activeStep, setActiveStep] = useState<WalkthroughStepId>('carta');
  const [openFaqId, setOpenFaqId] = useState<string>('trial');
  const [copiedPhone, setCopiedPhone] = useState(false);

  // Local interactive checklist flags (complement live Firestore state)
  const [flags, setFlags] = useState<GuideProgressFlags>(() => readGuideFlags(slug));

  // Simulator 1: Interactive dish availability preview
  const [simCategory, setSimCategory] = useState<'Todas' | 'Burgers' | 'Platos Típicos' | 'Pizzas'>('Todas');
  const [simPausedIds, setSimPausedIds] = useState<string[]>([]);

  // Simulator 2: Bulk price calculator (exact rounding to $50 like MerchantPanel)
  const [simPct, setSimPct] = useState<number>(10);

  // Simulator 3: QR placement tips checked by user
  const [checkedTips, setCheckedTips] = useState<string[]>(['caja', 'mesas']);

  // Simulator 4: Plan savings calculator
  const [calcTier, setCalcTier] = useState<'basico' | 'pro'>(isProPlan ? 'pro' : 'basico');
  const [calcBilling, setCalcBilling] = useState<'mensual' | 'anual'>('anual');

  useEffect(() => {
    setFlags(readGuideFlags(slug));
  }, [slug]);

  useEffect(() => {
    setCalcTier(isProPlan ? 'pro' : 'basico');
  }, [isProPlan]);

  const markFlag = (key: keyof GuideProgressFlags) => {
    if (!slug) return;
    saveGuideFlag(slug, key, true);
    setFlags((prev) => ({ ...prev, [key]: true }));
  };

  const hasMenu = Boolean(slug);
  const scansRemaining = Math.max(0, FREE_TRIAL_SCANS - scansUsed);

  const checklist = useMemo(() => {
    return [
      {
        id: 'create',
        title: 'Crear tu local y enlace QR',
        detail: hasMenu
          ? `Tu carta pública ya está lista en /?menu=${slug}.`
          : 'Definí nombre, rubro y enlace corto para generar tu código QR único.',
        done: hasMenu,
        actionLabel: hasMenu ? 'Ver datos' : 'Crear mi local',
        onAction: () => {
          if (hasMenu) {
            onOpenTab?.('negocio');
          } else {
            onStartOrCreateMerchant?.();
          }
        },
      },
      {
        id: 'items',
        title: 'Cargar tus primeros 3 platos o combos',
        detail:
          itemsCount >= 3
            ? `Excelente: ya tenés ${itemsCount} productos cargados en tu carta.`
            : `Llevás ${itemsCount} de 3 recomendados. Usá las ${GALLERY_PRESETS.length} fotos listas o subí las tuyas en Pro.`,
        done: hasMenu && itemsCount >= 3,
        actionLabel: hasMenu ? 'Agregar plato' : 'Empezar',
        onAction: () => {
          if (!hasMenu) {
            onStartOrCreateMerchant?.();
            return;
          }
          if (onAddFirstDish) {
            onAddFirstDish();
          } else {
            onOpenTab?.('menu');
          }
        },
      },
      {
        id: 'theme',
        title: 'Elegir colores y fondo de tu marca',
        detail: 'Adaptá el diseño a tu hamburguesería, rotisería, parrilla o café.',
        done: hasMenu && Boolean(flags.themeCustomized),
        actionLabel: 'Personalizar tema',
        onAction: () => {
          if (!hasMenu) {
            onStartOrCreateMerchant?.();
            return;
          }
          markFlag('themeCustomized');
          onOpenTab?.('tema');
        },
      },
      {
        id: 'qr',
        title: 'Descargar el cartel QR para imprimir',
        detail: 'Descargá la lámina PNG con el nombre de tu local y pegala en mesas o caja.',
        done: hasMenu && Boolean(flags.qrDownloaded),
        actionLabel: 'Ir a Cartel QR',
        onAction: () => {
          if (!hasMenu) {
            onStartOrCreateMerchant?.();
            return;
          }
          onOpenTab?.('qr');
        },
      },
      {
        id: 'test',
        title: 'Probar cómo ve tu cliente la carta',
        detail: 'Abrí el enlace como si fueras un comensal y revisá precios y fotos.',
        done: hasMenu && Boolean(flags.previewTested || scansUsed > 0),
        actionLabel: 'Abrir vista cliente',
        onAction: () => {
          if (!hasMenu || !slug) {
            onStartOrCreateMerchant?.();
            return;
          }
          markFlag('previewTested');
          onPreviewMenu?.(slug);
        },
      },
      {
        id: 'plan',
        title: 'Asegurar escaneos ilimitados',
        detail: isActiveCurrentMonth
          ? 'Tu plan está activo este mes y tus clientes escanean sin límite.'
          : hasMenu
            ? `Te quedan ${scansRemaining} de ${FREE_TRIAL_SCANS} escaneadas gratis de prueba.`
            : `Arrancás con ${FREE_TRIAL_SCANS} escaneadas gratis antes de elegir tu plan.`,
        done: isActiveCurrentMonth,
        actionLabel: isActiveCurrentMonth ? 'Ver plan' : 'Elegir plan MP',
        onAction: () => {
          if (!hasMenu) {
            onStartOrCreateMerchant?.();
            return;
          }
          if (isActiveCurrentMonth) {
            onOpenTab?.('negocio');
          } else {
            onOpenCheckout?.(isProPlan ? 'pro' : 'basico', 'anual');
          }
        },
      },
    ];
  }, [
    hasMenu,
    slug,
    itemsCount,
    flags,
    scansUsed,
    scansRemaining,
    isActiveCurrentMonth,
    isProPlan,
    onStartOrCreateMerchant,
    onOpenTab,
    onAddFirstDish,
    onPreviewMenu,
    onOpenCheckout,
  ]);

  const doneCount = checklist.filter((c) => c.done).length;
  const progressPercent = Math.round((doneCount / checklist.length) * 100);

  const toggleSimDish = (id: string) => {
    setSimPausedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const toggleTip = (id: string) => {
    setCheckedTips((prev) =>
      prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id],
    );
  };

  const handleCopyPhone = () => {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return;
    navigator.clipboard.writeText('2617048835').catch(() => {
      // ignore clipboard errors
    });
    setCopiedPhone(true);
    setTimeout(() => setCopiedPhone(false), 2000);
  };

  const monthlyRate = calcTier === 'pro' ? PRO_MONTHLY_RATE_ARS : BASIC_MONTHLY_RATE_ARS;
  const annualRate = calcTier === 'pro' ? PRO_ANNUAL_RATE_ARS : BASIC_ANNUAL_RATE_ARS;
  const annualSavings = monthlyRate * 12 - annualRate;

  const visibleSimDishes =
    simCategory === 'Todas'
      ? SAMPLE_DISHES
      : SAMPLE_DISHES.filter((d) => d.category === simCategory);

  const walkthroughSteps: {
    id: WalkthroughStepId;
    num: string;
    label: string;
    icon: React.ReactNode;
  }[] = [
    { id: 'carta', num: '01', label: 'Armá tu carta', icon: <UtensilsCrossed className="w-4 h-4" /> },
    { id: 'precios', num: '02', label: 'Ajustá precios', icon: <SlidersHorizontal className="w-4 h-4" /> },
    { id: 'qr', num: '03', label: 'Pegá tu QR', icon: <QrCode className="w-4 h-4" /> },
    { id: 'plan', num: '04', label: 'Plan y ahorro', icon: <CreditCard className="w-4 h-4" /> },
  ];

  return (
    <div className="space-y-12">
      {/* 1. Interactive Launch Checklist (Logged-in users & merchant panel) */}
      {mode !== 'visitor_preview' ? (
        <section className="bg-white dark:bg-[#1E1B19] border border-neutral-200 dark:border-white/10 rounded-2xl p-6 sm:p-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-neutral-200 dark:border-white/10">
            <div>
              <p className="text-xs font-semibold text-[#D62300] dark:text-amber-400">
                Puesta en marcha paso a paso
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-neutral-900 dark:text-white mt-1">
                Tu checklist para dejar la carta lista hoy
              </h2>
              <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1.5 max-w-2xl">
                Cada paso te lleva directo a la herramienta real de tu panel y se marca listo a
                medida que configurás tu comercio.
              </p>
            </div>
            <div className="md:text-right shrink-0">
              <p className="font-mono text-2xl font-bold text-neutral-900 dark:text-white tabular-nums">
                {doneCount} / {checklist.length}
              </p>
              <p className="text-xs text-neutral-500 dark:text-neutral-400">
                {doneCount === checklist.length ? 'Tu local está al 100%' : 'pasos completados'}
              </p>
            </div>
          </div>

          <div
            className="w-full h-2 rounded-full bg-neutral-100 dark:bg-black/30 overflow-hidden mt-5"
            role="progressbar"
            aria-valuenow={progressPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Progreso de configuración del menú QR"
          >
            <div
              className="h-full bg-[#D62300] transition-transform duration-300 origin-left"
              style={{ transform: `scaleX(${progressPercent / 100})` }}
            />
          </div>

          <div className="mt-4 divide-y divide-neutral-100 dark:divide-white/10">
            {checklist.map((step) => (
              <div
                key={step.id}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  {step.done ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <Circle className="w-5 h-5 text-neutral-300 dark:text-neutral-600 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                      <p
                        className={`text-sm font-bold ${
                          step.done
                            ? 'text-neutral-500 dark:text-neutral-400 line-through'
                            : 'text-neutral-900 dark:text-white'
                        }`}
                      >
                        {step.title}
                      </p>
                      <span aria-hidden="true" className="text-neutral-300 dark:text-neutral-700">
                        ·
                      </span>
                      <span
                        className={`text-xs font-semibold ${
                          step.done
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {step.done ? 'Listo' : 'Pendiente'}
                      </span>
                    </div>
                    <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1">
                      {step.detail}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={step.onAction}
                  className={`inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    step.done
                      ? 'border border-neutral-300 dark:border-white/15 text-neutral-700 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-[#2A2522]'
                      : 'bg-[#181412] dark:bg-white text-white dark:text-[#181412] hover:bg-neutral-800 dark:hover:bg-neutral-200'
                  }`}
                >
                  <span>{step.actionLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* 2. Interactive Walkthrough & Live Simulators */}
      <section className="bg-white dark:bg-[#1E1B19] border border-neutral-200 dark:border-white/10 rounded-2xl overflow-hidden">
        <div className="p-6 sm:p-8 border-b border-neutral-200 dark:border-white/10">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
            <div>
              <p className="text-xs font-semibold text-[#D62300] dark:text-amber-400 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5" />
                <span>Tutorial interactivo</span>
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-neutral-900 dark:text-white mt-1">
                Probá cómo se usa MENU QR PRO en 4 pasos
              </h2>
              <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1.5 max-w-2xl">
                Tocá cada pestaña para ensayar las funciones clave sin modificar tu carta real.
              </p>
            </div>

            <div
              role="tablist"
              aria-label="Pasos del tutorial interactivo"
              className="flex flex-wrap items-center gap-1 p-1 bg-neutral-100 dark:bg-[#141211] rounded-xl"
            >
              {walkthroughSteps.map((s) => {
                const active = activeStep === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveStep(s.id)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-[#2A2522] text-neutral-900 dark:text-white shadow-sm'
                        : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
                    }`}
                  >
                    <span className="font-mono tabular-nums text-[#D62300] dark:text-amber-400">
                      {s.num}
                    </span>
                    <span>{s.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Explanation Column */}
          <div className="lg:col-span-5 space-y-4">
            {activeStep === 'carta' ? (
              <>
                <h3 className="font-display text-xl font-bold text-neutral-900 dark:text-white">
                  01. Cargá platos y pausá lo que se agotó en 1 toque
                </h3>
                <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
                  Elegí entre {GALLERY_PRESETS.length} fotos listas sin costo extra o subí tus
                  propias fotos en Plan Pro. Si un combo se termina a mitad del turno, pausalo sin
                  borrarlo para volver a activarlo mañana.
                </p>
                <div className="pt-2 flex flex-wrap gap-3">
                  {hasMenu ? (
                    <button
                      type="button"
                      onClick={() => (onAddFirstDish ? onAddFirstDish() : onOpenTab?.('menu'))}
                      className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#D62300] text-white text-xs font-bold rounded-lg hover:bg-[#B91C00] transition-colors cursor-pointer"
                    >
                      <span>Ir a mi carta</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onStartOrCreateMerchant}
                      className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#D62300] text-white text-xs font-bold rounded-lg hover:bg-[#B91C00] transition-colors cursor-pointer"
                    >
                      <span>Empezar con {FREE_TRIAL_SCANS} escaneos gratis</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveStep('precios')}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 border border-neutral-300 dark:border-white/15 text-neutral-800 dark:text-neutral-200 text-xs font-semibold rounded-lg hover:bg-neutral-50 dark:hover:bg-[#2A2522] cursor-pointer"
                  >
                    <span>Siguiente paso</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </>
            ) : null}

            {activeStep === 'precios' ? (
              <>
                <h3 className="font-display text-xl font-bold text-neutral-900 dark:text-white">
                  02. Ajustá toda tu lista cuando cambia un insumo
                </h3>
                <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
                  No edites plato por plato ni vuelvas a diseñar PDFs. Desde tu panel aplicás un
                  porcentaje a toda la carta y el sistema redondea automáticamente a $50.
                </p>
                <div className="pt-2 flex flex-wrap gap-3">
                  {hasMenu ? (
                    <button
                      type="button"
                      onClick={() => onOpenTab?.('menu')}
                      className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#D62300] text-white text-xs font-bold rounded-lg hover:bg-[#B91C00] transition-colors cursor-pointer"
                    >
                      <span>Abrir ajuste masivo</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => setActiveStep('qr')}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 border border-neutral-300 dark:border-white/15 text-neutral-800 dark:text-neutral-200 text-xs font-semibold rounded-lg hover:bg-neutral-50 dark:hover:bg-[#2A2522] cursor-pointer"
                  >
                    <span>Siguiente paso</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </>
            ) : null}

            {activeStep === 'qr' ? (
              <>
                <h3 className="font-display text-xl font-bold text-neutral-900 dark:text-white">
                  03. Un solo cartel QR para siempre
                </h3>
                <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
                  Tu código QR nunca cambia aunque actualices precios, fotos o colores de fondo.
                  Descargá la lámina lista para imprimir y marcala en los puntos que más venden.
                </p>
                <div className="pt-2 flex flex-wrap gap-3">
                  {hasMenu ? (
                    <button
                      type="button"
                      onClick={() => onOpenTab?.('qr')}
                      className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#D62300] text-white text-xs font-bold rounded-lg hover:bg-[#B91C00] transition-colors cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Ir a mi Cartel QR</span>
                    </button>
                  ) : null}
                  {hasMenu ? (
                    <button
                      type="button"
                      onClick={() => onOpenTab?.('tema')}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 border border-neutral-300 dark:border-white/15 text-neutral-800 dark:text-neutral-200 text-xs font-semibold rounded-lg hover:bg-neutral-50 dark:hover:bg-[#2A2522] cursor-pointer"
                    >
                      <Palette className="w-3.5 h-3.5" />
                      <span>Elegir colores</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setActiveStep('plan')}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 border border-neutral-300 dark:border-white/15 text-neutral-800 dark:text-neutral-200 text-xs font-semibold rounded-lg hover:bg-neutral-50 dark:hover:bg-[#2A2522] cursor-pointer"
                    >
                      <span>Ver planes y ahorro</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </>
            ) : null}

            {activeStep === 'plan' ? (
              <>
                <h3 className="font-display text-xl font-bold text-neutral-900 dark:text-white">
                  04. Elegí el plan que mejor rinde para tu local
                </h3>
                <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
                  Usá tus {FREE_TRIAL_SCANS} escaneadas gratis primero. Cuando quieras escaneos
                  ilimitados, abonás con Mercado Pago y si elegís 12 meses juntos solo pagás 10.
                </p>
                <div className="pt-2 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      hasMenu
                        ? onOpenCheckout?.(calcTier, calcBilling)
                        : onStartOrCreateMerchant?.()
                    }
                    className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#009EE3] text-white text-xs font-bold rounded-lg hover:bg-[#0089C7] transition-colors cursor-pointer"
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    <span>
                      {hasMenu
                        ? `Activar ${calcTier === 'pro' ? 'Pro' : 'Básico'} (${
                            calcBilling === 'anual' ? '12 meses' : 'Mensual'
                          })`
                        : 'Crear mi carta y probar gratis'}
                    </span>
                  </button>
                </div>
              </>
            ) : null}
          </div>

          {/* Right Interactive Playground Column (Flat surface, hairline divider) */}
          <div className="lg:col-span-7 bg-[#F8F7F5] dark:bg-[#141211] rounded-xl p-5 sm:p-6">
            {activeStep === 'carta' ? (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs font-semibold text-neutral-600 dark:text-neutral-400">
                    Simulación interactiva · Tocá un plato para pausarlo o activarlo
                  </p>
                  <div className="flex flex-wrap items-center gap-1">
                    {(['Todas', 'Burgers', 'Platos Típicos', 'Pizzas'] as const).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setSimCategory(cat)}
                        className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                          simCategory === cat
                            ? 'bg-[#181412] dark:bg-white text-white dark:text-[#181412]'
                            : 'text-neutral-600 dark:text-neutral-400 hover:bg-neutral-200/70 dark:hover:bg-white/10'
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="divide-y divide-neutral-200 dark:divide-white/10">
                  {visibleSimDishes.map((dish) => {
                    const paused = simPausedIds.includes(dish.id);
                    return (
                      <div
                        key={dish.id}
                        className="py-3.5 flex items-center justify-between gap-4"
                      >
                        <div className="min-w-0">
                          <p
                            className={`text-sm font-bold truncate ${
                              paused
                                ? 'text-neutral-400 dark:text-neutral-500 line-through'
                                : 'text-neutral-900 dark:text-white'
                            }`}
                          >
                            {dish.name}
                          </p>
                          <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                            {dish.category}
                            <span aria-hidden="true"> · </span>
                            <span className="font-mono tabular-nums">{formatArs(dish.basePrice)}</span>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleSimDish(dish.id)}
                          className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            paused
                              ? 'bg-neutral-200 dark:bg-white/10 text-neutral-700 dark:text-neutral-300'
                              : 'bg-emerald-600 text-white hover:bg-emerald-700'
                          }`}
                        >
                          {paused ? 'Agotado · Reactivar' : 'Visible · Pausar'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {activeStep === 'precios' ? (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs font-semibold text-neutral-600 dark:text-neutral-400">
                    Calculadora en vivo · Redondeo automático a $50
                  </p>
                  <span className="font-mono text-sm font-bold text-[#D62300] dark:text-amber-400 tabular-nums">
                    {simPct > 0 ? `+${simPct}%` : `${simPct}%`}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {[5, 10, 15, 20, -10].map((val) => (
                    <button
                      key={val}
                      type="button"
                      onClick={() => setSimPct(val)}
                      className={`px-3 py-1.5 text-xs font-mono font-bold rounded-lg transition-colors cursor-pointer ${
                        simPct === val
                          ? 'bg-[#D62300] text-white'
                          : 'bg-white dark:bg-[#1E1B19] text-neutral-800 dark:text-neutral-200 border border-neutral-200 dark:border-white/10 hover:border-neutral-400'
                      }`}
                    >
                      {val > 0 ? `+${val}%` : `${val}%`}
                    </button>
                  ))}
                  <input
                    type="range"
                    min={-20}
                    max={40}
                    step={5}
                    value={simPct}
                    onChange={(e) => setSimPct(Number(e.target.value))}
                    aria-label="Porcentaje de ajuste de ejemplo"
                    className="flex-1 min-w-[140px] accent-[#D62300] cursor-pointer"
                  />
                </div>

                <div className="divide-y divide-neutral-200 dark:divide-white/10">
                  {SAMPLE_DISHES.map((dish) => {
                    const updatedPrice = Math.max(
                      0,
                      Math.round((dish.basePrice * (1 + simPct / 100)) / 50) * 50,
                    );
                    return (
                      <div
                        key={dish.id}
                        className="py-3 flex items-center justify-between gap-4 text-sm"
                      >
                        <span className="font-medium text-neutral-900 dark:text-white truncate">
                          {dish.name}
                        </span>
                        <div className="flex items-center gap-3 font-mono tabular-nums shrink-0">
                          <span className="text-xs text-neutral-400 line-through">
                            {formatArs(dish.basePrice)}
                          </span>
                          <span className="font-bold text-neutral-900 dark:text-white">
                            {formatArs(updatedPrice)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {activeStep === 'qr' ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="text-xs font-semibold text-neutral-600 dark:text-neutral-400">
                    Marcá dónde conviene colocar tu QR para multiplicar escaneos
                  </p>
                  <span className="font-mono text-xs font-bold text-neutral-700 dark:text-neutral-300 tabular-nums">
                    {checkedTips.length}/{PLACEMENT_TIPS.length}
                  </span>
                </div>
                <div className="divide-y divide-neutral-200 dark:divide-white/10">
                  {PLACEMENT_TIPS.map((tip) => {
                    const checked = checkedTips.includes(tip.id);
                    return (
                      <button
                        key={tip.id}
                        type="button"
                        onClick={() => toggleTip(tip.id)}
                        className="w-full py-3 flex items-start gap-3 text-left cursor-pointer group"
                      >
                        <span
                          className={`w-5 h-5 rounded flex items-center justify-center shrink-0 mt-0.5 border transition-colors ${
                            checked
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'border-neutral-300 dark:border-white/25 bg-white dark:bg-[#1E1B19]'
                          }`}
                        >
                          {checked ? <Check className="w-3.5 h-3.5" /> : null}
                        </span>
                        <div>
                          <p className="text-sm font-bold text-neutral-900 dark:text-white group-hover:text-[#D62300] dark:group-hover:text-amber-400 transition-colors">
                            {tip.label}
                          </p>
                          <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-0.5">
                            {tip.detail}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : null}

            {activeStep === 'plan' ? (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-1 p-1 bg-white dark:bg-[#1E1B19] rounded-lg border border-neutral-200 dark:border-white/10">
                    <button
                      type="button"
                      onClick={() => setCalcTier('basico')}
                      className={`px-3 py-1.5 text-xs font-bold rounded-md cursor-pointer ${
                        calcTier === 'basico'
                          ? 'bg-[#181412] dark:bg-white text-white dark:text-[#181412]'
                          : 'text-neutral-600 dark:text-neutral-400'
                      }`}
                    >
                      Básico (fotos listas)
                    </button>
                    <button
                      type="button"
                      onClick={() => setCalcTier('pro')}
                      className={`px-3 py-1.5 text-xs font-bold rounded-md cursor-pointer ${
                        calcTier === 'pro'
                          ? 'bg-[#D62300] text-white'
                          : 'text-neutral-600 dark:text-neutral-400'
                      }`}
                    >
                      Pro (fotos propias)
                    </button>
                  </div>

                  <div className="flex items-center gap-1 p-1 bg-white dark:bg-[#1E1B19] rounded-lg border border-neutral-200 dark:border-white/10">
                    <button
                      type="button"
                      onClick={() => setCalcBilling('mensual')}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                        calcBilling === 'mensual'
                          ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900'
                          : 'text-neutral-600 dark:text-neutral-400'
                      }`}
                    >
                      Mensual
                    </button>
                    <button
                      type="button"
                      onClick={() => setCalcBilling('anual')}
                      className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                        calcBilling === 'anual'
                          ? 'bg-emerald-600 text-white'
                          : 'text-neutral-600 dark:text-neutral-400'
                      }`}
                    >
                      12 meses (pagás 10)
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-2 border-t border-neutral-200 dark:border-white/10">
                  <div>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                      {calcBilling === 'anual' ? 'Total por 12 meses' : 'Valor mensual'}
                    </p>
                    <p className="font-mono text-2xl font-bold text-neutral-900 dark:text-white tabular-nums mt-1">
                      {formatArs(calcBilling === 'anual' ? annualRate : monthlyRate)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                      Equivalente por mes
                    </p>
                    <p className="font-mono text-2xl font-bold text-neutral-900 dark:text-white tabular-nums mt-1">
                      {formatArs(
                        calcBilling === 'anual' ? Math.round(annualRate / 12) : monthlyRate,
                      )}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400">Ahorro anual</p>
                    <p className="font-mono text-2xl font-bold text-emerald-700 dark:text-emerald-400 tabular-nums mt-1">
                      {calcBilling === 'anual' ? formatArs(annualSavings) : '$ 0'}
                    </p>
                  </div>
                </div>
                <p className="text-xs text-neutral-600 dark:text-neutral-400">
                  {calcTier === 'pro'
                    ? 'Incluye subida ilimitada de fotos propias en la nube y botón de respaldo.'
                    : `Incluye las ${GALLERY_PRESETS.length} fotos pre-cargadas de comidas rápidas y platos típicos.`}
                </p>
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {/* 3. FAQ Accordions + Direct Support Contact (App only, NEVER on public QR menu) */}
      {mode !== 'visitor_preview' ? (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 bg-white dark:bg-[#1E1B19] border border-neutral-200 dark:border-white/10 rounded-2xl p-6 sm:p-8">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#D62300] dark:text-amber-400 mb-1">
              <HelpCircle className="w-3.5 h-3.5" />
              <span>Preguntas frecuentes</span>
            </div>
            <h2 className="font-display text-2xl font-extrabold text-neutral-900 dark:text-white mb-5">
              Respuestas rápidas para el día a día
            </h2>

            <div className="divide-y divide-neutral-200 dark:divide-white/10">
              {FAQ_ITEMS.map((item) => {
                const isOpen = openFaqId === item.id;
                return (
                  <div key={item.id}>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setOpenFaqId(isOpen ? '' : item.id)}
                      className="w-full py-4 flex items-center justify-between gap-4 text-left cursor-pointer"
                    >
                      <span className="text-sm font-bold text-neutral-900 dark:text-white">
                        {item.q}
                      </span>
                      <ChevronDown
                        className={`w-4 h-4 text-neutral-500 shrink-0 transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    {isOpen ? (
                      <p className="pb-4 text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
                        {item.a}
                      </p>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="lg:col-span-5 bg-white dark:bg-[#1E1B19] border border-neutral-200 dark:border-white/10 rounded-2xl p-6 sm:p-8 space-y-5">
            <div>
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                Soporte directo · Solo dentro de la app
              </p>
              <h2 className="font-display text-2xl font-extrabold text-neutral-900 dark:text-white mt-1">
                ¿Necesitás una mano con tu carta o pago?
              </h2>
              <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-2 leading-relaxed">
                Escribinos por WhatsApp y te ayudamos a cargar tus platos, destrabar un pago de
                Mercado Pago o imprimir tu QR. Este número nunca aparece en la carta pública de tus
                clientes.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <a
                href={
                  businessName
                    ? buildSupportLink('Ayuda con mi local', businessName, slug)
                    : SUPPORT_WHATSAPP_URL
                }
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 min-w-[200px] inline-flex items-center justify-center gap-2 px-5 py-3 bg-emerald-600 text-white text-sm font-bold rounded-lg hover:bg-emerald-700 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>WhatsApp {SUPPORT_WHATSAPP_DISPLAY}</span>
              </a>
              <button
                type="button"
                onClick={handleCopyPhone}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-3 border border-neutral-300 dark:border-white/15 text-neutral-800 dark:text-neutral-200 text-xs font-bold rounded-lg hover:bg-neutral-50 dark:hover:bg-[#2A2522] cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{copiedPhone ? 'Copiado' : 'Copiar'}</span>
              </button>
            </div>

            <div className="pt-4 border-t border-neutral-200 dark:border-white/10 space-y-2">
              <p className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 mb-2">
                Atajos con mensaje pre-armado:
              </p>
              <a
                href={buildSupportLink('Duda sobre pago en Mercado Pago', businessName, slug)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-3 py-2.5 px-3 rounded-lg bg-[#F8F7F5] dark:bg-[#141211] text-xs font-semibold text-neutral-800 dark:text-neutral-200 hover:bg-neutral-200/70 dark:hover:bg-white/10 transition-colors"
              >
                <span>Consulta de pago o activación MP</span>
                <ExternalLink className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
              </a>
              <a
                href={buildSupportLink('Ayuda cargando platos, precios o fotos', businessName, slug)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-3 py-2.5 px-3 rounded-lg bg-[#F8F7F5] dark:bg-[#141211] text-xs font-semibold text-neutral-800 dark:text-neutral-200 hover:bg-neutral-200/70 dark:hover:bg-white/10 transition-colors"
              >
                <span>Ayuda cargando platos o fotos propias</span>
                <ExternalLink className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
              </a>
              <a
                href={buildSupportLink('Quiero reportar un problema en mi menú', businessName, slug)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-3 py-2.5 px-3 rounded-lg bg-[#F8F7F5] dark:bg-[#141211] text-xs font-semibold text-neutral-800 dark:text-neutral-200 hover:bg-neutral-200/70 dark:hover:bg-white/10 transition-colors"
              >
                <span>Reportar un problema técnico</span>
                <ExternalLink className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
              </a>
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
};
