import React, { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  collection,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  query,
  where,
} from 'firebase/firestore';
import { LogOut, Megaphone, MessageCircle, Moon, RefreshCw, Sun, X } from 'lucide-react';
import { auth, db, logoutUser, signInWithGoogle } from './lib/firebase';
import {
  getCurrentMonthKey,
  MenuDoc,
  MercadoPagoReturnInfo,
  PlanTier,
  PlanType,
  SubscriptionDoc,
  SUPERADMIN_EMAIL,
  SUPPORT_WHATSAPP_DISPLAY,
  SUPPORT_WHATSAPP_URL,
  SystemAnnouncementDoc,
} from './types/morfi';
import { MorfiLogo } from './components/MorfiLogo';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingView, LoggedInMerchantSummary } from './components/LandingView';
import { PublicMenuView } from './components/PublicMenuView';
import { MerchantPanel, MerchantTab } from './components/MerchantPanel';
import { SuperAdminPanel } from './components/SuperAdminPanel';

type AppView = 'landing' | 'menu' | 'merchant' | 'superadmin';
type ThemeMode = 'light' | 'dark';

function readMenuParamFromUrl(): string | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const m = params.get('menu');
  return m && m.trim().length > 0 ? m.trim().toLowerCase() : null;
}

function readInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = window.localStorage.getItem('morfi_theme');
    if (saved === 'dark' || saved === 'light') return saved;
  } catch {
    // ignore storage access issues
  }
  return 'light';
}

function readMpReturnFromUrl(): MercadoPagoReturnInfo | null {
  if (typeof window === 'undefined') return null;
  const params = new URLSearchParams(window.location.search);
  const mpStatus = params.get('mp_status') || params.get('collection_status') || params.get('status');
  const paymentId = params.get('payment_id') || params.get('collection_id');
  const externalReference = params.get('external_reference') || params.get('mp_ref');
  if (!mpStatus && !paymentId && !externalReference) return null;
  return {
    mpStatus,
    paymentId,
    externalReference,
  };
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const initialMenu = readMenuParamFromUrl();
  const [mpReturnInfo, setMpReturnInfo] = useState<MercadoPagoReturnInfo | null>(() =>
    readMpReturnFromUrl(),
  );
  const [view, setView] = useState<AppView>(
    initialMenu ? 'menu' : mpReturnInfo ? 'merchant' : 'landing',
  );
  const [activeMenuSlug, setActiveMenuSlug] = useState<string>(initialMenu || '');
  const [preferredPlan, setPreferredPlan] = useState<PlanType>('mensual');
  const [preferredTier, setPreferredTier] = useState<PlanTier>('basico');
  const [merchantInitialTab, setMerchantInitialTab] = useState<MerchantTab>('menu');
  const [merchantSummary, setMerchantSummary] = useState<LoggedInMerchantSummary | null>(null);
  const summaryCacheRef = useRef<{ uid: string; fetchedAt: number } | null>(null);
  const [broadcastPopup, setBroadcastPopup] = useState<SystemAnnouncementDoc | null>(null);
  const checkedBroadcastUidRef = useRef<string | null>(null);
  const [themeMode, setThemeMode] = useState<ThemeMode>(readInitialTheme);

  useEffect(() => {
    if (typeof window === 'undefined' || !mpReturnInfo) return;
    const params = new URLSearchParams(window.location.search);
    [
      'mp_status',
      'mp_ref',
      'collection_id',
      'collection_status',
      'payment_id',
      'status',
      'external_reference',
      'payment_type',
      'merchant_order_id',
      'preference_id',
      'site_id',
      'processing_mode',
      'merchant_account_id',
    ].forEach((k) => params.delete(k));
    const nextSearch = params.toString();
    const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}`;
    window.history.replaceState({}, '', nextUrl);
  }, [mpReturnInfo]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', themeMode === 'dark');
    try {
      window.localStorage.setItem('morfi_theme', themeMode);
    } catch {
      // ignore storage access issues
    }
  }, [themeMode]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!authReady || !user) {
      setMerchantSummary(null);
      summaryCacheRef.current = null;
      return;
    }
    if (view !== 'landing') return;
    if (
      summaryCacheRef.current &&
      summaryCacheRef.current.uid === user.uid &&
      Date.now() - summaryCacheRef.current.fetchedAt < 60_000
    ) {
      return;
    }

    let active = true;
    (async () => {
      try {
        const menusQ = query(collection(db, 'menus'), where('ownerId', '==', user.uid), limit(1));
        const menusSnap = await getDocs(menusQ);
        if (!active) return;
        if (menusSnap.empty) {
          setMerchantSummary(null);
          summaryCacheRef.current = { uid: user.uid, fetchedAt: Date.now() };
          return;
        }
        const m = menusSnap.docs[0].data() as MenuDoc;
        const [subSnap, countSnap] = await Promise.all([
          getDoc(doc(db, 'subscriptions', m.slug)).catch(() => null),
          getCountFromServer(
            query(collection(db, 'menus', m.slug, 'items'), where('ownerId', '==', user.uid)),
          ).catch(() => null),
        ]);
        if (!active) return;
        const sub = subSnap?.exists() ? (subSnap.data() as SubscriptionDoc) : null;
        const currentMonthKey = getCurrentMonthKey();
        const isActiveCurrentMonth =
          Boolean(m.isEnabled) &&
          Array.isArray(m.enabledMonths) &&
          m.enabledMonths.includes(currentMonthKey);

        setMerchantSummary({
          slug: m.slug,
          businessName: m.businessName,
          itemsCount: countSnap ? countSnap.data().count : 0,
          scansUsed: typeof m.scanCount === 'number' ? m.scanCount : 0,
          isActiveCurrentMonth,
          isEnabled: Boolean(m.isEnabled),
          isProPlan: (sub?.planTier || 'basico') === 'pro',
          enabledMonths: Array.isArray(m.enabledMonths) ? m.enabledMonths : [],
        });
        summaryCacheRef.current = { uid: user.uid, fetchedAt: Date.now() };
      } catch {
        // leave summary untouched on transient offline/network errors
      }
    })();

    return () => {
      active = false;
    };
  }, [authReady, user, view]);

  useEffect(() => {
    if (!authReady || !user) {
      setBroadcastPopup(null);
      checkedBroadcastUidRef.current = null;
      return;
    }
    if (view === 'menu') return;
    if (checkedBroadcastUidRef.current === user.uid) return;
    checkedBroadcastUidRef.current = user.uid;

    let active = true;
    (async () => {
      try {
        const snap = await getDoc(doc(db, 'system_announcements', 'active'));
        if (!active || !snap.exists()) return;
        const ann = snap.data() as SystemAnnouncementDoc;
        if (!ann.active || !ann.broadcastId) return;
        const targeted =
          ann.audience === 'all' ||
          (Array.isArray(ann.targetOwnerIds) && ann.targetOwnerIds.includes(user.uid));
        if (!targeted) return;
        let dismissedId: string | null = null;
        try {
          dismissedId = window.localStorage.getItem('menuqrpro_dismissed_broadcast');
        } catch {
          // ignore storage errors
        }
        if (dismissedId === ann.broadcastId) return;
        setBroadcastPopup(ann);
      } catch {
        // ignore absent/offline announcement read
      }
    })();

    return () => {
      active = false;
    };
  }, [authReady, user, view]);

  const dismissBroadcast = (reloadPage: boolean) => {
    if (broadcastPopup?.broadcastId) {
      try {
        window.localStorage.setItem('menuqrpro_dismissed_broadcast', broadcastPopup.broadcastId);
        if (reloadPage) {
          Object.keys(window.localStorage)
            .filter((k) => k.startsWith('menuqrpro_cache_'))
            .forEach((k) => window.localStorage.removeItem(k));
        }
      } catch {
        // ignore storage errors
      }
    }
    setBroadcastPopup(null);
    if (reloadPage && typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  useEffect(() => {
    const onPopState = () => {
      const m = readMenuParamFromUrl();
      if (m) {
        setActiveMenuSlug(m);
        setView('menu');
      } else {
        setView('landing');
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateToMenu = (slug: string) => {
    const clean = slug.trim().toLowerCase();
    setActiveMenuSlug(clean);
    setView('menu');
    const url = new URL(window.location.href);
    url.searchParams.set('menu', clean);
    window.history.pushState({}, '', url.toString());
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToAppView = (target: 'landing' | 'merchant' | 'superadmin', anchorId?: string) => {
    setView(target);
    const url = new URL(window.location.href);
    url.searchParams.delete('menu');
    window.history.pushState({}, '', url.toString());

    if (anchorId && target === 'landing') {
      setTimeout(() => {
        document.getElementById(anchorId)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleStartMerchant = async (
    plan: PlanType = 'mensual',
    tier: PlanTier = 'basico',
  ) => {
    setPreferredPlan(plan);
    setPreferredTier(tier);
    setMerchantInitialTab('menu');
    if (!user) {
      try {
        await signInWithGoogle();
      } catch {
        // user closed popup
      }
    }
    navigateToAppView('merchant');
  };

  const handleOpenMerchantTab = (tab: MerchantTab) => {
    setMerchantInitialTab(tab);
    navigateToAppView('merchant');
  };

  const isSuperAdmin =
    Boolean(user?.emailVerified) && user?.email?.toLowerCase() === SUPERADMIN_EMAIL.toLowerCase();

  const toggleTheme = () => {
    setThemeMode((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  if (view === 'menu') {
    return (
      <ErrorBoundary>
        <PublicMenuView
          slug={activeMenuSlug}
          onBackHome={() => navigateToAppView('landing')}
          onGoToMerchant={() => handleStartMerchant('mensual', 'basico')}
        />
        <OfflineIndicator />
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex flex-col bg-[#F8F7F5] text-[#181412] dark:bg-[#12100F] dark:text-neutral-100 transition-colors">
        {/* Clean 3-Zone Top Bar Contract */}
        <header className="sticky top-0 z-30 bg-[#F8F7F5]/95 dark:bg-[#12100F]/95 backdrop-blur-sm border-b border-neutral-200 dark:border-white/10">
          <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between gap-6">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                navigateToAppView('landing');
              }}
              className="whitespace-nowrap shrink-0"
            >
              <MorfiLogo variant={themeMode === 'dark' ? 'light' : 'dark'} />
            </a>

            <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-neutral-600 dark:text-neutral-300">
              <button
                type="button"
                onClick={() => navigateToAppView('landing')}
                className={`hover:text-neutral-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  view === 'landing' ? 'text-neutral-900 dark:text-white font-semibold' : ''
                }`}
              >
                Inicio
              </button>
              <button
                type="button"
                onClick={() => navigateToAppView('landing', 'planes')}
                className="hover:text-neutral-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Planes
              </button>
              <button
                type="button"
                onClick={() => navigateToAppView('merchant')}
                className={`hover:text-neutral-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  view === 'merchant' ? 'text-[#D62300] dark:text-amber-400 font-semibold' : ''
                }`}
              >
                Mi Local
              </button>
              {isSuperAdmin ? (
                <button
                  type="button"
                  onClick={() => navigateToAppView('superadmin')}
                  className={`hover:text-neutral-900 dark:hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    view === 'superadmin' ? 'text-[#D62300] dark:text-amber-400 font-semibold' : ''
                  }`}
                >
                  SuperAdmin
                </button>
              ) : null}
            </nav>

            <div className="flex items-center gap-2.5 shrink-0">
              <a
                href={SUPPORT_WHATSAPP_URL}
                target="_blank"
                rel="noopener noreferrer"
                title={`Soporte por WhatsApp: ${SUPPORT_WHATSAPP_DISPLAY}`}
                className="hidden lg:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/50 rounded-lg hover:bg-emerald-100 dark:hover:bg-emerald-950/60 transition-colors whitespace-nowrap shrink-0"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Soporte</span>
              </a>
              <PWAInstallButton />
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={themeMode === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
                title={themeMode === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro'}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-neutral-700 dark:text-neutral-200 bg-white dark:bg-[#1E1B19] border border-neutral-300 dark:border-white/15 rounded-lg hover:bg-neutral-100 dark:hover:bg-[#2A2522] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {themeMode === 'dark' ? (
                  <>
                    <Sun className="w-3.5 h-3.5 text-amber-400" />
                    <span className="hidden sm:inline">Tema claro</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-3.5 h-3.5 text-neutral-600" />
                    <span className="hidden sm:inline">Tema oscuro</span>
                  </>
                )}
              </button>

              {user ? (
                <button
                  type="button"
                  onClick={() => logoutUser()}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-neutral-800 dark:text-neutral-100 bg-white dark:bg-[#1E1B19] border border-neutral-300 dark:border-white/15 rounded-lg hover:bg-neutral-100 dark:hover:bg-[#2A2522] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span className="max-w-[110px] truncate">
                    {user.displayName?.split(' ')[0] || 'Cuenta'}
                  </span>
                  <LogOut className="w-3.5 h-3.5 text-neutral-500 dark:text-neutral-400" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleStartMerchant('mensual')}
                  className="px-4 py-2 text-xs font-bold text-white bg-[#D62300] rounded-lg hover:bg-[#B91C00] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Ingresar
                </button>
              )}
            </div>
          </div>

          {/* Mobile Compact Sub-Nav */}
          <div className="md:hidden px-6 pb-3 flex items-center gap-5 overflow-x-auto text-xs font-medium text-neutral-600 dark:text-neutral-300 border-t border-neutral-100 dark:border-white/10 pt-2.5">
            <button
              type="button"
              onClick={() => navigateToAppView('landing')}
              className={`whitespace-nowrap shrink-0 ${view === 'landing' ? 'text-neutral-900 dark:text-white font-semibold' : ''}`}
            >
              Inicio
            </button>
            <button
              type="button"
              onClick={() => navigateToAppView('landing', 'planes')}
              className="whitespace-nowrap shrink-0"
            >
              Planes
            </button>
            <button
              type="button"
              onClick={() => navigateToAppView('merchant')}
              className={`whitespace-nowrap shrink-0 ${view === 'merchant' ? 'text-[#D62300] dark:text-amber-400 font-semibold' : ''}`}
            >
              Mi Local
            </button>
            <a
              href={SUPPORT_WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="whitespace-nowrap shrink-0 text-emerald-700 dark:text-emerald-400 font-semibold"
            >
              Soporte {SUPPORT_WHATSAPP_DISPLAY}
            </a>
            {isSuperAdmin ? (
              <button
                type="button"
                onClick={() => navigateToAppView('superadmin')}
                className={`whitespace-nowrap shrink-0 ${view === 'superadmin' ? 'text-[#D62300] dark:text-amber-400 font-semibold' : ''}`}
              >
                SuperAdmin
              </button>
            ) : null}
          </div>
        </header>

        <main className="flex-1">
          {view === 'landing' ? (
            <LandingView
              user={user}
              merchantSummary={merchantSummary}
              onStartMerchant={handleStartMerchant}
              onOpenMerchantTab={handleOpenMerchantTab}
              onPreviewMenu={navigateToMenu}
            />
          ) : null}

          {view === 'merchant' ? (
            <MerchantPanel
              user={user}
              authReady={authReady}
              preferredPlan={preferredPlan}
              preferredTier={preferredTier}
              initialTab={merchantInitialTab}
              mpReturnInfo={mpReturnInfo}
              onClearMpReturn={() => setMpReturnInfo(null)}
              onPreviewMenu={navigateToMenu}
            />
          ) : null}

          {view === 'superadmin' ? (
            <SuperAdminPanel user={user} onPreviewMenu={navigateToMenu} />
          ) : null}
        </main>

        <footer className="bg-white dark:bg-[#171412] border-t border-neutral-200 dark:border-white/10 mt-auto">
          <div className="max-w-7xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-neutral-500 dark:text-neutral-400">
            <div className="flex items-center gap-4">
              <MorfiLogo variant={themeMode === 'dark' ? 'light' : 'dark'} size="sm" />
              <span>Menús QR para comidas rápidas, platos típicos y comercios de Mendoza.</span>
            </div>
            <div className="flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={() => navigateToAppView('merchant')}
                className="hover:text-neutral-900 dark:hover:text-white cursor-pointer"
              >
                Panel Local
              </button>
              <a
                href={SUPPORT_WHATSAPP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-semibold hover:underline"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>Soporte WhatsApp {SUPPORT_WHATSAPP_DISPLAY}</span>
              </a>
              <span>Básico $10.000/mes · Pro $20.000/mes</span>
            </div>
          </div>
        </footer>

        {/* Direct WhatsApp Support button (App only, never shown in public QR menu) */}
        <a
          href={SUPPORT_WHATSAPP_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Soporte por WhatsApp ${SUPPORT_WHATSAPP_DISPLAY}`}
          className="fixed bottom-5 right-5 z-30 inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-emerald-600 text-white text-xs font-bold shadow-lg hover:bg-emerald-700 transition-colors"
        >
          <MessageCircle className="w-4 h-4" />
          <span>Soporte {SUPPORT_WHATSAPP_DISPLAY}</span>
        </a>
        {/* One-time SuperAdmin Broadcast / Update Popup (App only, never on public QR menu) */}
        {broadcastPopup ? (
          <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4">
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="broadcast-title"
              className="bg-white dark:bg-[#1E1B19] border border-neutral-200 dark:border-white/15 w-full max-w-md rounded-2xl p-6 sm:p-7 shadow-2xl space-y-5"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-[#D62300]/20 text-[#D62300] dark:text-amber-400 flex items-center justify-center shrink-0">
                    <Megaphone className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[#D62300] dark:text-amber-400">
                      Aviso de MENU QR PRO
                    </p>
                    <h2
                      id="broadcast-title"
                      className="font-display text-xl font-extrabold text-neutral-900 dark:text-white leading-snug"
                    >
                      {broadcastPopup.title}
                    </h2>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Cerrar aviso"
                  onClick={() => dismissBroadcast(false)}
                  className="p-1.5 text-neutral-400 hover:text-neutral-700 dark:hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <p className="text-sm text-neutral-700 dark:text-neutral-200 leading-relaxed whitespace-pre-line">
                {broadcastPopup.message}
              </p>

              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-neutral-100 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => dismissBroadcast(false)}
                  className="px-4 py-2.5 border border-neutral-300 dark:border-white/15 text-neutral-700 dark:text-neutral-200 text-xs font-semibold rounded-lg hover:bg-neutral-50 dark:hover:bg-[#2A2522] cursor-pointer"
                >
                  Cerrar
                </button>
                {broadcastPopup.showRefreshButton ? (
                  <button
                    type="button"
                    onClick={() => dismissBroadcast(true)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#D62300] text-white text-xs font-bold rounded-lg hover:bg-[#B91C00] transition-colors cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>Refrescar sitio</span>
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        ) : null}

        <OfflineIndicator />
      </div>
    </ErrorBoundary>
  );
}
