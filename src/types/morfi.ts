export const SUPERADMIN_EMAIL = 'horaciowalterortiz@gmail.com';

export const MONTHLY_RATE_ARS = 10000;
export const ANNUAL_RATE_ARS = 100000;

export const BASIC_MONTHLY_RATE_ARS = 10000;
export const BASIC_ANNUAL_RATE_ARS = 100000;
export const PRO_MONTHLY_RATE_ARS = 20000;
export const PRO_ANNUAL_RATE_ARS = 200000;

export const FREE_TRIAL_SCANS = 10;
export const SUPPORT_WHATSAPP_DISPLAY = '261 704-8835';
export const SUPPORT_WHATSAPP_URL =
  'https://wa.me/5492617048835?text=Hola%2C%20tengo%20una%20duda%20sobre%20MENU%20QR%20PRO';

export type PlanTier = 'basico' | 'pro';
export type PlanType = 'mensual' | 'anual';
export type ThemePreset = 'burger' | 'urbano' | 'fresco' | 'pizza' | 'azul';
export type BgStyle = 'claro' | 'oscuro' | 'foto' | 'trama';

export function getPlanRateArs(tier: PlanTier, type: PlanType): number {
  if (tier === 'pro') {
    return type === 'anual' ? PRO_ANNUAL_RATE_ARS : PRO_MONTHLY_RATE_ARS;
  }
  return type === 'anual' ? BASIC_ANNUAL_RATE_ARS : BASIC_MONTHLY_RATE_ARS;
}

export function isValidSafeHttpsUrl(raw: string): boolean {
  if (!raw || typeof raw !== 'string') return false;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export interface ThemeConfig {
  id: ThemePreset;
  name: string;
  subtitle: string;
  primaryHex: string;
  primaryHoverHex: string;
  secondaryHex: string;
  swatchClasses: string;
}

export const MENU_THEME_PRESETS: Record<ThemePreset, ThemeConfig> = {
  burger: {
    id: 'burger',
    name: 'Llama & Cheddar',
    subtitle: 'Estilo hamburguesería clásica',
    primaryHex: '#D62300',
    primaryHoverHex: '#B91C00',
    secondaryHex: '#F59E0B',
    swatchClasses: 'bg-[#D62300]',
  },
  urbano: {
    id: 'urbano',
    name: 'Negro & Mostaza',
    subtitle: 'Food truck / Cervecería',
    primaryHex: '#18181B',
    primaryHoverHex: '#27272A',
    secondaryHex: '#EAB308',
    swatchClasses: 'bg-[#18181B]',
  },
  fresco: {
    id: 'fresco',
    name: 'Verde Mercado',
    subtitle: 'Sándwiches, café y saludable',
    primaryHex: '#15803D',
    primaryHoverHex: '#166534',
    secondaryHex: '#84CC16',
    swatchClasses: 'bg-[#15803D]',
  },
  pizza: {
    id: 'pizza',
    name: 'Rojo Pizzería',
    subtitle: 'Pizzerías, empanadas y rotisería',
    primaryHex: '#B91C1C',
    primaryHoverHex: '#991B1B',
    secondaryHex: '#F97316',
    swatchClasses: 'bg-[#B91C1C]',
  },
  azul: {
    id: 'azul',
    name: 'Azul Eléctrico',
    subtitle: 'Heladerías, kioscos y bares',
    primaryHex: '#1D4ED8',
    primaryHoverHex: '#1E40AF',
    secondaryHex: '#EC4899',
    swatchClasses: 'bg-[#1D4ED8]',
  },
};

export const MENU_BG_STYLES: { id: BgStyle; name: string; desc: string }[] = [
  { id: 'claro', name: 'Fondo Claro', desc: 'Limpio y rápido de leer de día' },
  { id: 'oscuro', name: 'Fondo Oscuro', desc: 'Pizarra nocturna para barras y burgers' },
  { id: 'foto', name: 'Tu Foto de Fondo', desc: 'Tu imagen elegida detrás de toda la carta' },
  { id: 'trama', name: 'Trama Fast-Food', desc: 'Fondo claro con patrón geométrico sutil' },
];

export interface MenuDoc {
  slug: string;
  ownerId: string;
  businessName: string;
  rubro: string;
  neighborhood: string;
  hours: string;
  whatsapp?: string;
  tagline?: string;
  coverImage?: string;
  themePreset?: ThemePreset;
  bgStyle?: BgStyle;
  isEnabled: boolean;
  enabledMonths: string[];
  scanCount?: number;
  categories: string[];
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MenuItemDoc {
  id?: string;
  menuId: string;
  ownerId: string;
  name: string;
  description: string;
  category: string;
  priceArs: number;
  imageUrl: string;
  highlight?: string;
  available: boolean;
  isPublic: boolean;
  sortOrder: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SubscriptionDoc {
  merchantId: string;
  ownerId: string;
  ownerEmail: string;
  ownerName: string;
  businessName: string;
  planTier?: PlanTier;
  planType: PlanType;
  monthlyRateArs: number;
  annualRateArs: number;
  balanceArs: number;
  paidTotalArs: number;
  enabledMonths: string[];
  isEnabled: boolean;
  notes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PaymentRecordDoc {
  id?: string;
  merchantId: string;
  ownerId: string;
  amountArs: number;
  type: 'cargo_mensual' | 'cargo_anual' | 'pago_recibido' | 'ajuste';
  monthKey: string;
  note: string;
  status: 'pendiente' | 'acreditado' | 'rechazado';
  createdAt?: unknown;
}

export interface MercadoPagoReturnInfo {
  mpStatus: string | null;
  paymentId: string | null;
  externalReference: string | null;
}

export interface BillingSettingsDoc {
  mpOwnerName: string;
  mpAlias: string;
  mpCvu: string;
  mpLinkBasicMonthly: string;
  mpLinkBasicAnnual: string;
  mpLinkProMonthly: string;
  mpLinkProAnnual: string;
  updatedAt?: unknown;
}

export const DEFAULT_BILLING_SETTINGS: BillingSettingsDoc = {
  mpOwnerName: 'Horacio Ortiz · MENU QR PRO',
  mpAlias: '',
  mpCvu: '',
  mpLinkBasicMonthly: '',
  mpLinkBasicAnnual: '',
  mpLinkProMonthly: '',
  mpLinkProAnnual: '',
};

export interface SystemAnnouncementDoc {
  broadcastId: string;
  title: string;
  message: string;
  audience: 'all' | 'selected';
  targetOwnerIds: string[];
  active: boolean;
  showRefreshButton: boolean;
  updatedAt?: unknown;
}

export const HERO_BG_IMAGE = '/src/assets/images/hero_fastfood_counter_1797538932198.jpg';
export const GRILL_BG_IMAGE = '/src/assets/images/bg_grill_ember_1797538931403.jpg';

export type GalleryCategory = 'Comidas Rápidas' | 'Platos Típicos' | 'Cafetería y Postres';

export interface GalleryPreset {
  label: string;
  category: GalleryCategory;
  url: string;
}

export const GALLERY_PRESETS: GalleryPreset[] = [
  {
    label: 'Burger Doble Cheddar',
    category: 'Comidas Rápidas',
    url: '/src/assets/images/food_double_burger_1797538932337.jpg',
  },
  {
    label: 'Pizza Muzza & Pepperoni',
    category: 'Comidas Rápidas',
    url: '/src/assets/images/food_pizza_muzza_1797538933288.jpg',
  },
  {
    label: 'Panchos & Papas Cheddar',
    category: 'Comidas Rápidas',
    url: '/src/assets/images/food_panchos_papas_1797538933267.jpg',
  },
  {
    label: 'Combo Pollo Crispy',
    category: 'Comidas Rápidas',
    url: '/src/assets/images/food_combo_pollo_1797538933530.jpg',
  },
  {
    label: 'Lomo Completo Mendocino',
    category: 'Comidas Rápidas',
    url: '/src/assets/images/dish_lomo_mendocino_1797538211124.jpg',
  },
  {
    label: 'Choripán con Chimichurri',
    category: 'Comidas Rápidas',
    url: '/src/assets/images/food_choripan_criollo_1797544237683.jpg',
  },
  {
    label: 'Wraps & Tacos con Papas',
    category: 'Comidas Rápidas',
    url: '/src/assets/images/food_wraps_tacos_1797544239499.jpg',
  },
  {
    label: 'Milanesa Napolitana con Fritas',
    category: 'Platos Típicos',
    url: '/src/assets/images/food_milanesa_napolitana_1797544237929.jpg',
  },
  {
    label: 'Empanadas al Horno',
    category: 'Platos Típicos',
    url: '/src/assets/images/dish_empanadas_horno_1797538210785.jpg',
  },
  {
    label: 'Tabla de Asado y Parrilla',
    category: 'Platos Típicos',
    url: '/src/assets/images/food_asado_parrillada_1797544238481.jpg',
  },
  {
    label: 'Locro Tradicional Mendocino',
    category: 'Platos Típicos',
    url: '/src/assets/images/food_locro_argentino_1797544239384.jpg',
  },
  {
    label: 'Picada Regional & Malbec',
    category: 'Platos Típicos',
    url: '/src/assets/images/dish_malbec_tabla_1797538210935.jpg',
  },
  {
    label: 'Café con Medialunas',
    category: 'Cafetería y Postres',
    url: '/src/assets/images/dish_cafe_medialunas_1797538213511.jpg',
  },
  {
    label: 'Flan con Dulce de Leche & Helado',
    category: 'Cafetería y Postres',
    url: '/src/assets/images/food_flan_helado_1797544239200.jpg',
  },
];

export const COVER_PRESETS = [
  {
    label: 'Mostrador & Burgers',
    url: HERO_BG_IMAGE,
  },
  {
    label: 'Parrilla & Brasas',
    url: GRILL_BG_IMAGE,
  },
  {
    label: 'Bodegón & Mesas',
    url: '/src/assets/images/hero_mendoza_bodegon_1797538212275.jpg',
  },
  {
    label: 'Viñedos de Mendoza',
    url: '/src/assets/images/bg_vineyard_andes_1797538210340.jpg',
  },
  {
    label: 'Asado a las Brasas',
    url: '/src/assets/images/food_asado_parrillada_1797544238481.jpg',
  },
  {
    label: 'Horno Pizzería',
    url: '/src/assets/images/food_pizza_muzza_1797538933288.jpg',
  },
];

export const MONTH_NAMES_SHORT = [
  'Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
  'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic',
];

export const MONTH_NAMES_FULL = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

export function getCurrentMonthKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getConsecutiveMonthKeys(count: number, startDate: Date = new Date()): string[] {
  const keys: string[] = [];
  const baseYear = startDate.getFullYear();
  const baseMonth = startDate.getMonth();
  for (let i = 0; i < count; i += 1) {
    const d = new Date(baseYear, baseMonth + i, 1);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    keys.push(`${y}-${m}`);
  }
  return keys;
}

export function getYearMonthKeys(year: number): { key: string; shortLabel: string; fullLabel: string }[] {
  return MONTH_NAMES_SHORT.map((shortLabel, idx) => {
    const m = String(idx + 1).padStart(2, '0');
    return {
      key: `${year}-${m}`,
      shortLabel,
      fullLabel: `${MONTH_NAMES_FULL[idx]} ${year}`,
    };
  });
}

export interface NextPaymentCountdown {
  daysLeft: number;
  dueDateLabel: string;
  urgency: 'ok' | 'warn' | 'urgent' | 'expired';
  coveredUntilLabel: string;
}

export function getNextPaymentInfo(enabledMonths?: string[]): NextPaymentCountdown | null {
  if (!Array.isArray(enabledMonths) || enabledMonths.length === 0) return null;
  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const currentKey = getCurrentMonthKey();
  if (!enabledMonths.includes(currentKey)) {
    return {
      daysLeft: 0,
      dueDateLabel: 'Vencido',
      urgency: 'expired',
      coveredUntilLabel: 'Sin mes activo',
    };
  }

  // Walk consecutive enabled months starting from the current month
  let year = now.getFullYear();
  let monthIdx = now.getMonth();
  while (true) {
    const nextMonthDate = new Date(year, monthIdx + 1, 1);
    const nextKey = `${nextMonthDate.getFullYear()}-${String(nextMonthDate.getMonth() + 1).padStart(2, '0')}`;
    if (enabledMonths.includes(nextKey)) {
      year = nextMonthDate.getFullYear();
      monthIdx = nextMonthDate.getMonth();
    } else {
      break;
    }
  }

  // Coverage runs through the last day of (year, monthIdx); next payment is the 1st of the following month
  const lastDayCovered = new Date(year, monthIdx + 1, 0);
  const dueDate = new Date(year, monthIdx + 1, 1);
  const msPerDay = 24 * 60 * 60 * 1000;
  const daysLeft = Math.max(0, Math.ceil((dueDate.getTime() - todayStart.getTime()) / msPerDay));

  const formatDateEs = (d: Date) =>
    `${d.getDate()} de ${MONTH_NAMES_FULL[d.getMonth()].toLowerCase()} de ${d.getFullYear()}`;

  const urgency: NextPaymentCountdown['urgency'] =
    daysLeft <= 0 ? 'expired' : daysLeft <= 3 ? 'urgent' : daysLeft <= 10 ? 'warn' : 'ok';

  return {
    daysLeft,
    dueDateLabel: formatDateEs(dueDate),
    urgency,
    coveredUntilLabel: formatDateEs(lastDayCovered),
  };
}

export function formatArs(amount: number): string {
  const abs = Math.abs(Math.round(amount));
  const formatted = abs.toLocaleString('es-AR');
  return amount < 0 ? `-$ ${formatted}` : `$ ${formatted}`;
}

export function sanitizeSlug(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}
