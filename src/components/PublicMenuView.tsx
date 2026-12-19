import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  ArrowLeft,
  Clock,
  Lock,
  MapPin,
  MessageCircle,
  Plus,
  Minus,
  RefreshCw,
  Search,
  ShoppingBag,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  BgStyle,
  formatArs,
  FREE_TRIAL_SCANS,
  getCurrentMonthKey,
  HERO_BG_IMAGE,
  MENU_THEME_PRESETS,
  MenuDoc,
  MenuItemDoc,
  MONTH_NAMES_FULL,
  ThemePreset,
} from '../types/morfi';
import { MorfiLogo } from './MorfiLogo';

interface PublicMenuViewProps {
  slug: string;
  onBackHome: () => void;
  onGoToMerchant?: () => void;
}

const PAID_MENU_CACHE_TTL_MS = 5 * 60 * 1000;
const PAID_SCAN_THROTTLE_MS = 24 * 60 * 60 * 1000;

interface CachedPublicMenuPayload {
  savedAt: number;
  monthKey: string;
  menu: MenuDoc;
  items: MenuItemDoc[];
}

function readCachedPaidMenu(slug: string, currentMonthKey: string): CachedPublicMenuPayload | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(`menuqrpro_cache_${slug}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedPublicMenuPayload;
    if (!parsed?.menu || !Array.isArray(parsed?.items)) return null;
    if (parsed.monthKey !== currentMonthKey) return null;
    if (Date.now() - (parsed.savedAt || 0) > PAID_MENU_CACHE_TTL_MS) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCachedPaidMenu(slug: string, currentMonthKey: string, menu: MenuDoc, items: MenuItemDoc[]) {
  if (typeof window === 'undefined') return;
  try {
    const payload: CachedPublicMenuPayload = {
      savedAt: Date.now(),
      monthKey: currentMonthKey,
      menu,
      items,
    };
    window.localStorage.setItem(`menuqrpro_cache_${slug}`, JSON.stringify(payload));
  } catch {
    // ignore storage quota errors
  }
}

function shouldCountTrialScan(slug: string, currentMonthKey: string): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const key = `menuqrpro_trial_scan_${slug}_${currentMonthKey}`;
    if (window.sessionStorage.getItem(key) === '1') return false;
    window.sessionStorage.setItem(key, '1');
    return true;
  } catch {
    return true;
  }
}

function shouldCountPaidScan(slug: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const key = `menuqrpro_paid_scan_${slug}`;
    const last = Number(window.localStorage.getItem(key) || '0');
    if (last > 0 && Date.now() - last < PAID_SCAN_THROTTLE_MS) return false;
    window.localStorage.setItem(key, String(Date.now()));
    return true;
  } catch {
    return false;
  }
}

export const PublicMenuView: React.FC<PublicMenuViewProps> = ({
  slug,
  onBackHome,
  onGoToMerchant,
}) => {
  const [menu, setMenu] = useState<MenuDoc | null>(null);
  const [items, setItems] = useState<MenuItemDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const [selectedCategory, setSelectedCategory] = useState<string>('Todas');
  const [searchTerm, setSearchTerm] = useState('');
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const [tableCart, setTableCart] = useState<Record<string, number>>({});
  const [showCartDrawer, setShowCartDrawer] = useState(false);
  const [servedFromCache, setServedFromCache] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);
  const countedSlugRef = useRef<string | null>(null);

  const currentMonthKey = getCurrentMonthKey();
  const currentMonthIdx = new Date().getMonth();
  const currentMonthLabel = MONTH_NAMES_FULL[currentMonthIdx];

  useEffect(() => {
    let active = true;
    const forceRefresh = reloadNonce > 0;
    setNotFound(false);
    setServedFromCache(false);
    if (!forceRefresh) {
      setSelectedCategory('Todas');
      setSearchTerm('');
    }

    async function fetchMenu() {
      if (!slug) {
        if (active) {
          setNotFound(true);
          setLoading(false);
        }
        return;
      }

      if (!forceRefresh) {
        const cached = readCachedPaidMenu(slug, currentMonthKey);
        if (cached) {
          if (active) {
            setMenu(cached.menu);
            setItems(cached.items);
            setServedFromCache(true);
            setLoading(false);
          }
          return;
        }
      }

      setLoading(true);

      const menuPath = `menus/${slug}`;
      let loadedMenu: MenuDoc | null = null;
      try {
        const snap = await getDoc(doc(db, 'menus', slug));
        if (snap.exists()) {
          loadedMenu = snap.data() as MenuDoc;
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, menuPath);
      }

      if (!loadedMenu) {
        if (active) {
          setNotFound(true);
          setLoading(false);
        }
        return;
      }

      const scansUsed = typeof loadedMenu.scanCount === 'number' ? loadedMenu.scanCount : 0;
      const isPaidForMonth =
        loadedMenu.isEnabled &&
        Array.isArray(loadedMenu.enabledMonths) &&
        loadedMenu.enabledMonths.includes(currentMonthKey);
      const isTrialOpen = loadedMenu.isEnabled && scansUsed < FREE_TRIAL_SCANS;

      if (!isPaidForMonth && !isTrialOpen) {
        if (active) {
          setMenu(loadedMenu);
          setItems([]);
          setLoading(false);
        }
        return;
      }

      if (countedSlugRef.current !== slug) {
        const shouldWrite = isPaidForMonth
          ? shouldCountPaidScan(slug)
          : shouldCountTrialScan(slug, currentMonthKey);
        countedSlugRef.current = slug;
        if (shouldWrite) {
          updateDoc(doc(db, 'menus', slug), {
            scanCount: increment(1),
            updatedAt: serverTimestamp(),
          }).catch(() => {
            // ignore offline or transient write errors during public scan
          });
        }
      }

      const itemsPath = `menus/${slug}/items`;
      let loadedItems: MenuItemDoc[] = [];
      try {
        const q = query(
          collection(db, 'menus', slug, 'items'),
          where('isPublic', '==', true),
          limit(120),
        );
        const itemsSnap = await getDocs(q);
        loadedItems = itemsSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as MenuItemDoc) }))
          .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, itemsPath);
      }

      if (isPaidForMonth) {
        writeCachedPaidMenu(slug, currentMonthKey, loadedMenu, loadedItems);
      }

      if (active) {
        setMenu(loadedMenu);
        setItems(loadedItems);
        setServedFromCache(false);
        setLoading(false);
      }
    }

    fetchMenu();
    return () => {
      active = false;
    };
  }, [slug, currentMonthKey, reloadNonce]);

  const isMenuAccessible = useMemo(() => {
    if (!menu) return false;
    if (!menu.isEnabled) return false;
    const isPaid =
      Array.isArray(menu.enabledMonths) && menu.enabledMonths.includes(currentMonthKey);
    if (isPaid) return true;
    const scansUsed = typeof menu.scanCount === 'number' ? menu.scanCount : 0;
    return scansUsed < FREE_TRIAL_SCANS;
  }, [menu, currentMonthKey]);

  const categories = useMemo(() => {
    if (!menu) return ['Todas'];
    const fromMenu = menu.categories || [];
    const fromItems = Array.from(new Set(items.map((i) => i.category))).filter(
      (c) => !fromMenu.includes(c),
    );
    return ['Todas', ...fromMenu, ...fromItems];
  }, [menu, items]);

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      const catMatch = selectedCategory === 'Todas' || item.category === selectedCategory;
      const q = searchTerm.trim().toLowerCase();
      const textMatch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      return catMatch && textMatch;
    });
  }, [items, selectedCategory, searchTerm]);

  const cartSummary = useMemo(() => {
    let count = 0;
    let total = 0;
    const lines: { item: MenuItemDoc; qty: number }[] = [];
    for (const item of items) {
      const id = item.id || item.name;
      const qty = tableCart[id] || 0;
      if (qty > 0) {
        count += qty;
        total += qty * item.priceArs;
        lines.push({ item, qty });
      }
    }
    return { count, total, lines };
  }, [items, tableCart]);

  const adjustCart = (id: string, delta: number) => {
    setTableCart((prev) => {
      const nextQty = Math.max(0, (prev[id] || 0) + delta);
      if (nextQty === 0) {
        const copy = { ...prev };
        delete copy[id];
        return copy;
      }
      return { ...prev, [id]: nextQty };
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8F7F5] dark:bg-[#12100F] flex flex-col items-center justify-center p-6">
        <MorfiLogo />
        <p className="mt-4 text-sm text-neutral-500 dark:text-neutral-400">Cargando carta...</p>
      </div>
    );
  }

  if (notFound || !menu) {
    return (
      <div className="min-h-screen bg-[#F8F7F5] dark:bg-[#12100F] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-[#1E1B19] border border-neutral-200 dark:border-white/10 rounded-2xl p-8 text-center">
          <MorfiLogo />
          <h1 className="font-display text-2xl font-bold text-neutral-900 dark:text-white mt-6 mb-2">
            No encontramos este local
          </h1>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 mb-6">
            El código QR <span className="font-mono text-neutral-900 dark:text-white">/{slug}</span>{' '}
            no corresponde a un comercio registrado.
          </p>
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#181412] dark:bg-white text-white dark:text-[#181412] text-sm font-semibold rounded-lg hover:bg-neutral-800 dark:hover:bg-neutral-200 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Volver a MENU QR PRO
          </button>
        </div>
      </div>
    );
  }

  if (!isMenuAccessible) {
    const scansUsed = typeof menu.scanCount === 'number' ? menu.scanCount : 0;
    const reachedFreeLimit = scansUsed >= FREE_TRIAL_SCANS;
    return (
      <div className="min-h-screen bg-[#F8F7F5] dark:bg-[#12100F] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white dark:bg-[#1E1B19] border border-red-200 dark:border-red-900/50 rounded-2xl p-8 text-center shadow-lg">
          <div className="w-14 h-14 rounded-2xl bg-red-50 dark:bg-red-950/60 text-[#D62300] dark:text-amber-400 flex items-center justify-center mx-auto mb-5">
            <Lock className="w-7 h-7" />
          </div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#D62300] dark:text-amber-400 mb-1">
            Bloqueo de renovación de cuota
          </p>
          <h1 className="font-display text-2xl font-extrabold text-neutral-900 dark:text-white mb-3">
            {menu.businessName}
          </h1>
          <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed mb-6">
            {reachedFreeLimit
              ? `Este menú QR completó sus ${FREE_TRIAL_SCANS} escaneadas gratis de prueba y requiere elegir un plan para volver a mostrar los precios y platos.`
              : `Esta carta digital requiere renovación de cuota para ${currentMonthLabel}.`}
          </p>
          <div className="p-4 rounded-xl bg-neutral-50 dark:bg-[#141211] border border-neutral-200 dark:border-white/10 text-xs text-neutral-600 dark:text-neutral-400 mb-6">
            ¿Sos el dueño del local? Ingresá a tu panel para elegir tu plan y habilitar el menú al
            instante.
          </div>
          <div className="flex flex-col gap-2.5">
            <button
              type="button"
              onClick={onGoToMerchant || onBackHome}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-[#D62300] text-white text-sm font-bold rounded-xl hover:bg-[#B91C00] transition-colors cursor-pointer"
            >
              <span>Elegir plan y reactivar QR</span>
            </button>
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 border border-neutral-300 dark:border-white/15 text-neutral-700 dark:text-neutral-200 text-xs font-semibold rounded-xl hover:bg-neutral-100 dark:hover:bg-[#2A2522] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Ir a MENU QR PRO</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const themeKey: ThemePreset = menu.themePreset && MENU_THEME_PRESETS[menu.themePreset] ? menu.themePreset : 'burger';
  const theme = MENU_THEME_PRESETS[themeKey];
  const bgStyle: BgStyle = menu.bgStyle || 'claro';
  const isDarkSurface = bgStyle === 'oscuro' || bgStyle === 'foto';

  const outerWrapperClass =
    bgStyle === 'oscuro'
      ? 'bg-[#141211] text-white'
      : bgStyle === 'foto'
        ? 'bg-[#141211] text-white'
        : bgStyle === 'trama'
          ? 'bg-morfi-trama text-[#181412]'
          : 'bg-[#F8F7F5] text-[#181412]';

  const cardSurfaceClass = isDarkSurface
    ? 'bg-[#1E1B19]/95 border-white/10 text-white'
    : 'bg-white border-neutral-200 text-[#181412]';

  return (
    <div className={`min-h-screen relative pb-24 ${outerWrapperClass}`}>
      {/* Full-Screen Custom Background Photo Mode */}
      {bgStyle === 'foto' ? (
        <div className="fixed inset-0 z-0 pointer-events-none">
          <img
            src={menu.coverImage || HERO_BG_IMAGE}
            alt=""
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover opacity-35"
          />
          <div className="absolute inset-0 bg-[#141211]/75" />
        </div>
      ) : null}

      {/* Top Merchant Header */}
      <header className="relative z-10 bg-[#181412] text-white overflow-hidden">
        <img
          src={menu.coverImage || HERO_BG_IMAGE}
          alt={menu.businessName}
          referrerPolicy="no-referrer"
          fetchPriority="high"
          decoding="async"
          className="absolute inset-0 w-full h-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#181412] via-[#181412]/70 to-[#181412]/40" />

        <div className="relative max-w-5xl mx-auto px-5 sm:px-8 pt-5 pb-9">
          <div className="flex items-center justify-between gap-4 mb-8">
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-2 text-xs font-semibold text-white/85 hover:text-white transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>MENU QR PRO</span>
            </button>
            {menu.whatsapp ? (
              <a
                href={`https://wa.me/${menu.whatsapp.replace(/[^0-9]/g, '')}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-white/95 hover:text-white underline underline-offset-4"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Pedir por WhatsApp</span>
              </a>
            ) : null}
          </div>

          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-200 mb-2.5">
              <span>{menu.rubro}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" />
                {menu.neighborhood}
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                {menu.hours}
              </span>
            </div>

            <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-balance">
              {menu.businessName}
            </h1>
            {menu.tagline ? (
              <p className="mt-2.5 text-sm sm:text-base text-neutral-200 max-w-xl leading-relaxed">
                {menu.tagline}
              </p>
            ) : null}
          </div>
        </div>
      </header>

      {/* Filter & Search Sticky Bar */}
      <div
        className={`sticky top-0 z-20 backdrop-blur-md border-b ${
          isDarkSurface
            ? 'bg-[#141211]/90 border-white/10'
            : 'bg-[#F8F7F5]/95 border-neutral-200'
        }`}
      >
        <div className="max-w-5xl mx-auto px-5 sm:px-8 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
            {categories.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  style={active ? { backgroundColor: theme.primaryHex } : undefined}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'text-white'
                      : isDarkSurface
                        ? 'bg-white/10 border border-white/10 text-neutral-200 hover:bg-white/15'
                        : 'bg-white border border-neutral-200 text-neutral-700 hover:border-neutral-300'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>

          <div className="relative sm:w-64 shrink-0">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Buscar combo, burger, pizza..."
              className={`w-full pl-9 pr-3 py-2 text-sm border rounded-lg focus:outline-none ${
                isDarkSurface
                  ? 'bg-white/10 border-white/15 text-white placeholder:text-neutral-400'
                  : 'bg-white border-neutral-200 text-neutral-900'
              }`}
            />
          </div>
        </div>
      </div>

      {/* Menu Grid */}
      <main className="relative z-10 max-w-5xl mx-auto px-5 sm:px-8 pt-8">
        {filteredItems.length === 0 ? (
          <div className={`border rounded-2xl p-10 text-center ${cardSurfaceClass}`}>
            <UtensilsCrossed className="w-8 h-8 opacity-60 mx-auto mb-3" />
            <p className="font-semibold">No hay productos en esta búsqueda</p>
            <p className="text-sm opacity-70 mt-1">
              Probá eligiendo otra categoría o borrando el filtro.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredItems.map((item) => {
              const id = item.id || item.name;
              const qty = tableCart[id] || 0;
              const imgFailed = brokenImages[id] || !item.imageUrl;

              return (
                <article
                  key={id}
                  className={`border rounded-xl overflow-hidden flex flex-col transition-transform duration-150 ${cardSurfaceClass} ${
                    item.available ? 'hover:-translate-y-0.5' : 'opacity-65'
                  }`}
                >
                  <div className="aspect-[4/3] w-full bg-neutral-900 relative overflow-hidden">
                    {imgFailed ? (
                      <div
                        style={{ backgroundColor: theme.primaryHex }}
                        className="w-full h-full flex flex-col items-center justify-center p-4 text-center text-white"
                      >
                        <UtensilsCrossed className="w-7 h-7 mb-2 opacity-85" />
                        <span className="font-display text-sm font-bold line-clamp-2">
                          {item.name}
                        </span>
                      </div>
                    ) : (
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        decoding="async"
                        onError={() =>
                          setBrokenImages((prev) => ({
                            ...prev,
                            [id]: true,
                          }))
                        }
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>

                  <div className="p-5 flex-1 flex flex-col">
                    <div
                      className={`flex items-center gap-2 text-xs mb-1.5 ${
                        isDarkSurface ? 'text-neutral-400' : 'text-neutral-500'
                      }`}
                    >
                      <span>{item.category}</span>
                      {item.highlight ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span style={{ color: isDarkSurface ? theme.secondaryHex : theme.primaryHex }} className="font-semibold">
                            {item.highlight}
                          </span>
                        </>
                      ) : null}
                      {!item.available ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-red-500 font-semibold">Sin stock hoy</span>
                        </>
                      ) : null}
                    </div>

                    <h2 className="font-display text-lg font-bold leading-snug">{item.name}</h2>

                    {item.description ? (
                      <p
                        className={`mt-2 text-sm leading-relaxed flex-1 ${
                          isDarkSurface ? 'text-neutral-300' : 'text-neutral-600'
                        }`}
                      >
                        {item.description}
                      </p>
                    ) : (
                      <div className="flex-1" />
                    )}

                    <div
                      className={`mt-5 pt-4 border-t flex items-center justify-between gap-3 ${
                        isDarkSurface ? 'border-white/10' : 'border-neutral-100'
                      }`}
                    >
                      <span className="font-mono text-xl font-bold tabular-nums">
                        {formatArs(item.priceArs)}
                      </span>

                      {item.available ? (
                        qty === 0 ? (
                          <button
                            type="button"
                            onClick={() => adjustCart(id, 1)}
                            style={{ backgroundColor: theme.primaryHex }}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white rounded-lg hover:opacity-90 transition-opacity cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            <span>Sumar</span>
                          </button>
                        ) : (
                          <div className="inline-flex items-center gap-2 bg-neutral-100 text-neutral-900 rounded-lg p-1">
                            <button
                              type="button"
                              aria-label="Restar unidad"
                              onClick={() => adjustCart(id, -1)}
                              className="w-7 h-7 flex items-center justify-center rounded-md bg-white text-neutral-800 hover:bg-neutral-200 transition-colors cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="font-mono text-xs font-bold w-5 text-center tabular-nums">
                              {qty}
                            </span>
                            <button
                              type="button"
                              aria-label="Sumar unidad"
                              onClick={() => adjustCart(id, 1)}
                              style={{ backgroundColor: theme.primaryHex }}
                              className="w-7 h-7 flex items-center justify-center rounded-md text-white transition-opacity hover:opacity-90 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )
                      ) : (
                        <span className="text-xs opacity-50">No disponible</span>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Floating Table Order Calculator */}
      {cartSummary.count > 0 ? (
        <div className="fixed bottom-4 inset-x-4 z-30 flex justify-center pointer-events-none">
          <button
            type="button"
            onClick={() => setShowCartDrawer(true)}
            style={{ backgroundColor: theme.primaryHex }}
            className="pointer-events-auto max-w-md w-full text-white px-5 py-3.5 rounded-xl shadow-lg flex items-center justify-between gap-4 hover:opacity-95 transition-opacity cursor-pointer"
          >
            <span className="inline-flex items-center gap-2.5 text-sm font-semibold">
              <ShoppingBag className="w-4 h-4" />
              <span>Tu pedido ({cartSummary.count})</span>
            </span>
            <span className="font-mono text-base font-bold tabular-nums">
              {formatArs(cartSummary.total)}
            </span>
          </button>
        </div>
      ) : null}

      {/* Table Summary Drawer */}
      {showCartDrawer ? (
        <div className="fixed inset-0 z-40 bg-black/60 flex items-end sm:items-center justify-center p-0 sm:p-6">
          <div className="bg-white text-[#181412] w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl p-6 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-4 border-b border-neutral-200">
              <div>
                <h3 className="font-display text-lg font-bold text-neutral-900">
                  Resumen para pedir en caja o mesa
                </h3>
                <p className="text-xs text-neutral-500">{menu.businessName}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowCartDrawer(false)}
                className="p-2 text-neutral-500 hover:text-neutral-900 cursor-pointer"
                aria-label="Cerrar resumen"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="py-4 space-y-3 overflow-y-auto flex-1">
              {cartSummary.lines.map(({ item, qty }) => {
                const id = item.id || item.name;
                return (
                  <div key={id} className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-neutral-900 truncate">{item.name}</p>
                      <p className="text-xs font-mono text-neutral-500 tabular-nums">
                        {qty} x {formatArs(item.priceArs)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => adjustCart(id, -1)}
                        className="w-7 h-7 border border-neutral-200 rounded-md flex items-center justify-center text-neutral-700 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="font-mono text-sm font-bold tabular-nums">
                        {formatArs(item.priceArs * qty)}
                      </span>
                      <button
                        type="button"
                        onClick={() => adjustCart(id, 1)}
                        className="w-7 h-7 border border-neutral-200 rounded-md flex items-center justify-center text-neutral-700 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-4 border-t border-neutral-200 flex items-center justify-between">
              <span className="text-sm font-semibold text-neutral-600">Total estimado</span>
              <span className="font-mono text-xl font-bold text-neutral-900 tabular-nums">
                {formatArs(cartSummary.total)}
              </span>
            </div>
          </div>
        </div>
      ) : null}

      <footer
        className={`relative z-10 max-w-5xl mx-auto px-5 sm:px-8 mt-16 pt-8 border-t flex flex-col sm:flex-row items-center justify-between gap-4 text-xs ${
          isDarkSurface ? 'border-white/10 text-neutral-400' : 'border-neutral-200 text-neutral-500'
        }`}
      >
        <MorfiLogo variant={isDarkSurface ? 'light' : 'dark'} size="sm" />
        <div className="flex flex-wrap items-center justify-center gap-4">
          {servedFromCache ? (
            <button
              type="button"
              onClick={() => setReloadNonce((n) => n + 1)}
              className="inline-flex items-center gap-1.5 font-semibold underline underline-offset-4 hover:opacity-80 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              <span>Actualizar precios</span>
            </button>
          ) : null}
          <p>Carta digital armada con MENU QR PRO · Mendoza, Argentina</p>
        </div>
      </footer>
    </div>
  );
};
