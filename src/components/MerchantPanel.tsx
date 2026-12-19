import React, { useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  BookOpen,
  CalendarClock,
  Camera,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  ImagePlus,
  Lock,
  LogIn,
  MessageCircle,
  Palette,
  PauseCircle,
  Pencil,
  Plus,
  QrCode,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Store,
  Trash2,
  TrendingUp,
  Upload,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType, signInWithGoogle } from '../lib/firebase';
import { compressAndUploadImage, downloadBackupPhoto } from '../lib/demoData';
import {
  BASIC_ANNUAL_RATE_ARS,
  BASIC_MONTHLY_RATE_ARS,
  BgStyle,
  BillingSettingsDoc,
  COVER_PRESETS,
  DEFAULT_BILLING_SETTINGS,
  formatArs,
  FREE_TRIAL_SCANS,
  GALLERY_PRESETS,
  GalleryCategory,
  getConsecutiveMonthKeys,
  getCurrentMonthKey,
  getNextPaymentInfo,
  getPlanRateArs,
  getYearMonthKeys,
  GRILL_BG_IMAGE,
  HERO_BG_IMAGE,
  isValidSafeHttpsUrl,
  MENU_BG_STYLES,
  MENU_THEME_PRESETS,
  MenuDoc,
  MenuItemDoc,
  MercadoPagoReturnInfo,
  PaymentRecordDoc,
  PlanTier,
  PlanType,
  PRO_ANNUAL_RATE_ARS,
  PRO_MONTHLY_RATE_ARS,
  sanitizeSlug,
  SubscriptionDoc,
  SUPPORT_WHATSAPP_DISPLAY,
  SUPPORT_WHATSAPP_URL,
  ThemePreset,
} from '../types/morfi';
import { MorfiLogo, downloadQrTableCardPng, QrCodeDisplay } from './MorfiLogo';
import { InteractiveGuideHub, saveGuideFlag } from './InteractiveGuideHub';

export type MerchantTab = 'menu' | 'tema' | 'qr' | 'negocio' | 'guia';

interface MerchantPanelProps {
  user: User | null;
  authReady: boolean;
  preferredPlan: PlanType;
  preferredTier: PlanTier;
  initialTab?: MerchantTab;
  mpReturnInfo?: MercadoPagoReturnInfo | null;
  onClearMpReturn?: () => void;
  onPreviewMenu: (slug: string) => void;
}

export const MerchantPanel: React.FC<MerchantPanelProps> = ({
  user,
  authReady,
  preferredPlan,
  preferredTier,
  initialTab,
  mpReturnInfo,
  onClearMpReturn,
  onPreviewMenu,
}) => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingCategory, setSavingCategory] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadingBg, setUploadingBg] = useState(false);
  const [downloadingPhotos, setDownloadingPhotos] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [menu, setMenu] = useState<MenuDoc | null>(null);
  const [subscription, setSubscription] = useState<SubscriptionDoc | null>(null);
  const [billingSettings, setBillingSettings] = useState<BillingSettingsDoc>(DEFAULT_BILLING_SETTINGS);
  const [items, setItems] = useState<MenuItemDoc[]>([]);
  const [activeTab, setActiveTab] = useState<MerchantTab>(initialTab || 'menu');
  const [categoryFilter, setCategoryFilter] = useState<string>('Todas');
  const [galleryTab, setGalleryTab] = useState<'Todas' | GalleryCategory>('Todas');
  const newCategoryInputRef = useRef<HTMLInputElement | null>(null);

  // Onboarding Form State
  const [obName, setObName] = useState('');
  const [obSlug, setObSlug] = useState('');
  const [obSlugTouched, setObSlugTouched] = useState(false);
  const [obRubro, setObRubro] = useState('Hamburguesería & Lomitería');
  const [obNeighborhood, setObNeighborhood] = useState('Ciudad de Mendoza');
  const [obHours, setObHours] = useState('Todos los días · 11:30 a 01:30');
  const [obWhatsapp, setObWhatsapp] = useState('');
  const [obTagline, setObTagline] = useState('');
  const [obCover, setObCover] = useState(HERO_BG_IMAGE);
  const [obTheme, setObTheme] = useState<ThemePreset>('burger');
  const [obBgStyle, setObBgStyle] = useState<BgStyle>('claro');
  const [obPlan, setObPlan] = useState<PlanType>(preferredPlan);
  const [obTier, setObTier] = useState<PlanTier>(preferredTier);

  // Item Modal State
  const [editingItem, setEditingItem] = useState<MenuItemDoc | null>(null);
  const [showItemModal, setShowItemModal] = useState(false);
  const [itemName, setItemName] = useState('');
  const [itemPrice, setItemPrice] = useState('');
  const [itemCategory, setItemCategory] = useState('');
  const [itemDesc, setItemDesc] = useState('');
  const [itemHighlight, setItemHighlight] = useState('');
  const [itemImage, setItemImage] = useState(GALLERY_PRESETS[0].url);
  const [itemAvailable, setItemAvailable] = useState(true);

  const [newCategory, setNewCategory] = useState('');
  const [bulkPercent, setBulkPercent] = useState('10');
  const [qrHeadline, setQrHeadline] = useState('ESCANEÁ EL MENÚ');

  // Mercado Pago & Plan Upgrade Modal State
  const [showPayReport, setShowPayReport] = useState(false);
  const [checkoutTier, setCheckoutTier] = useState<PlanTier>('basico');
  const [checkoutPlan, setCheckoutPlan] = useState<PlanType>('mensual');
  const [payAmount, setPayAmount] = useState(String(BASIC_MONTHLY_RATE_ARS));
  const [payNote, setPayNote] = useState('Transferencia por Alias / CVU');
  const [mpDynamicUrl, setMpDynamicUrl] = useState<string | null>(null);
  const [mpExternalRef, setMpExternalRef] = useState<string | null>(null);
  const [mpApiConfigured, setMpApiConfigured] = useState(false);
  const [mpLoadingUrl, setMpLoadingUrl] = useState(false);
  const [verifyingMp, setVerifyingMp] = useState(false);
  const [showManualNoticeForm, setShowManualNoticeForm] = useState(false);
  const [notices, setNotices] = useState<PaymentRecordDoc[]>([]);
  const mpOpenedCheckoutRef = useRef(false);
  const mpAutoVerifyHandledRef = useRef(false);

  // Edit Business Profile & Theme State
  const [editName, setEditName] = useState('');
  const [editRubro, setEditRubro] = useState('');
  const [editNeighborhood, setEditNeighborhood] = useState('');
  const [editHours, setEditHours] = useState('');
  const [editWhatsapp, setEditWhatsapp] = useState('');
  const [editTagline, setEditTagline] = useState('');
  const [editCover, setEditCover] = useState(HERO_BG_IMAGE);
  const [editTheme, setEditTheme] = useState<ThemePreset>('burger');
  const [editBgStyle, setEditBgStyle] = useState<BgStyle>('claro');

  useEffect(() => {
    setObPlan(preferredPlan);
    setObTier(preferredTier);
  }, [preferredPlan, preferredTier]);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 5000);
    return () => clearTimeout(t);
  }, [toast]);

  const showMsg = (type: 'ok' | 'err', text: string) => setToast({ type, text });

  const loadMerchantData = async (uid: string) => {
    setLoading(true);
    try {
      const billingSnap = await getDoc(doc(db, 'app_settings', 'billing')).catch(() => null);
      if (billingSnap?.exists()) {
        setBillingSettings({
          ...DEFAULT_BILLING_SETTINGS,
          ...(billingSnap.data() as Partial<BillingSettingsDoc>),
        });
      }

      const menusQ = query(collection(db, 'menus'), where('ownerId', '==', uid), limit(1));
      const menusSnap = await getDocs(menusQ);

      if (menusSnap.empty) {
        setMenu(null);
        setSubscription(null);
        setItems([]);
        setNotices([]);
        setLoading(false);
        return;
      }

      const menuDoc = menusSnap.docs[0].data() as MenuDoc;
      try {
        window.localStorage.removeItem(`menuqrpro_cache_${menuDoc.slug}`);
      } catch {
        // ignore storage errors
      }
      setMenu(menuDoc);
      setEditName(menuDoc.businessName);
      setEditRubro(menuDoc.rubro);
      setEditNeighborhood(menuDoc.neighborhood);
      setEditHours(menuDoc.hours);
      setEditWhatsapp(menuDoc.whatsapp || '');
      setEditTagline(menuDoc.tagline || '');
      setEditCover(menuDoc.coverImage || HERO_BG_IMAGE);
      setEditTheme(menuDoc.themePreset || 'burger');
      setEditBgStyle(menuDoc.bgStyle || 'claro');

      const subSnap = await getDoc(doc(db, 'subscriptions', menuDoc.slug));
      if (subSnap.exists()) {
        setSubscription(subSnap.data() as SubscriptionDoc);
      }

      const itemsQ = query(
        collection(db, 'menus', menuDoc.slug, 'items'),
        where('ownerId', '==', uid),
        limit(120),
      );
      const itemsSnap = await getDocs(itemsQ);
      const list = itemsSnap.docs
        .map((d) => ({ id: d.id, ...(d.data() as MenuItemDoc) }))
        .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
      setItems(list);

      try {
        const noticesQ = query(
          collection(db, 'payment_notices'),
          where('ownerId', '==', uid),
          limit(10),
        );
        const noticesSnap = await getDocs(noticesQ);
        const myNotices = noticesSnap.docs
          .map((d) => ({ id: d.id, ...(d.data() as PaymentRecordDoc) }))
          .filter((n) => n.merchantId === menuDoc.slug)
          .reverse();
        setNotices(myNotices);
      } catch {
        setNotices([]);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'menus');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setLoading(false);
      setMenu(null);
      setSubscription(null);
      setItems([]);
      return;
    }
    loadMerchantData(user.uid);
  }, [authReady, user]);

  const handleCreateMerchant = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const cleanName = obName.trim();
    const cleanSlug = sanitizeSlug(obSlug || obName);
    if (cleanName.length < 2) {
      showMsg('err', 'Ingresá el nombre de tu local (mínimo 2 caracteres).');
      return;
    }
    if (cleanSlug.length < 3) {
      showMsg('err', 'El enlace QR debe tener al menos 3 letras o números.');
      return;
    }

    setSaving(true);
    try {
      const existingSnap = await getDoc(doc(db, 'menus', cleanSlug));
      if (existingSnap.exists()) {
        showMsg('err', `El enlace "${cleanSlug}" ya está usado. Probá con otro.`);
        setSaving(false);
        return;
      }

      const monthlyRate = obTier === 'pro' ? PRO_MONTHLY_RATE_ARS : BASIC_MONTHLY_RATE_ARS;
      const annualRate = obTier === 'pro' ? PRO_ANNUAL_RATE_ARS : BASIC_ANNUAL_RATE_ARS;
      const defaultCats = ['Burgers & Lomos', 'Platos Típicos', 'Pizzas & Empanadas', 'Bebidas'];

      const batch = writeBatch(db);
      batch.set(doc(db, 'menus', cleanSlug), {
        slug: cleanSlug,
        ownerId: user.uid,
        businessName: cleanName.slice(0, 80),
        rubro: obRubro.trim().slice(0, 50) || 'Comidas Rápidas',
        neighborhood: obNeighborhood.trim().slice(0, 100) || 'Mendoza',
        hours: obHours.trim().slice(0, 80) || 'Todos los días',
        whatsapp: obWhatsapp.trim().slice(0, 32),
        tagline: obTagline.trim().slice(0, 140),
        coverImage: obCover,
        themePreset: obTheme,
        bgStyle: obBgStyle,
        isEnabled: true,
        enabledMonths: [],
        scanCount: 0,
        categories: defaultCats,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      batch.set(doc(db, 'subscriptions', cleanSlug), {
        merchantId: cleanSlug,
        ownerId: user.uid,
        ownerEmail: (user.email || '').slice(0, 160),
        ownerName: (user.displayName || cleanName).slice(0, 100),
        businessName: cleanName.slice(0, 80),
        planTier: obTier,
        planType: obPlan,
        monthlyRateArs: monthlyRate,
        annualRateArs: annualRate,
        balanceArs: 0,
        paidTotalArs: 0,
        enabledMonths: [],
        isEnabled: true,
        notes: `Prueba gratis de ${FREE_TRIAL_SCANS} escaneadas iniciada (Plan ${obTier === 'pro' ? 'Pro' : 'Básico'}).`,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      showMsg('ok', `¡Listo! Tenés ${FREE_TRIAL_SCANS} escaneadas gratis de prueba en MENU QR PRO.`);
      await loadMerchantData(user.uid);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `menus/${cleanSlug}`);
    } finally {
      setSaving(false);
    }
  };

  const openNewItemModal = () => {
    const defaultCat =
      categoryFilter !== 'Todas'
        ? categoryFilter
        : menu?.categories?.[0] || 'Burgers & Lomos';
    setEditingItem(null);
    setItemName('');
    setItemPrice('');
    setItemCategory(defaultCat);
    setItemDesc('');
    setItemHighlight('');
    setItemImage(GALLERY_PRESETS[0].url);
    setItemAvailable(true);
    setShowItemModal(true);
  };

  const openEditItemModal = (item: MenuItemDoc) => {
    setEditingItem(item);
    setItemName(item.name);
    setItemPrice(String(item.priceArs));
    setItemCategory(item.category);
    setItemDesc(item.description);
    setItemHighlight(item.highlight || '');
    setItemImage(item.imageUrl || GALLERY_PRESETS[0].url);
    setItemAvailable(item.available);
    setShowItemModal(true);
  };

  const isProPlan = (subscription?.planTier || 'basico') === 'pro';

  const openMercadoPagoCheckout = (targetTier?: PlanTier, targetPlan?: PlanType) => {
    const t = targetTier || (subscription?.planTier || 'basico');
    const p = targetPlan || (subscription?.planType || 'mensual');
    setCheckoutTier(t);
    setCheckoutPlan(p);
    const rate = getPlanRateArs(t, p);
    setPayAmount(String(rate));
    setPayNote(`Transferencia · Plan ${t === 'pro' ? 'Pro' : 'Básico'} (${p === 'anual' ? '12 meses' : 'Mensual'})`);
    setShowManualNoticeForm(false);
    mpOpenedCheckoutRef.current = false;
    setShowPayReport(true);
  };

  const verifyAndActivateMercadoPagoPayment = async (opts?: {
    paymentId?: string | null;
    externalReference?: string | null;
    silentNotFound?: boolean;
  }) => {
    if (!user || !menu || verifyingMp) return false;
    setVerifyingMp(true);
    try {
      const idToken = await user.getIdToken();
      let storedRef: string | null = null;
      try {
        storedRef = window.localStorage.getItem(`menuqrpro_mp_ref_${menu.slug}`);
      } catch {
        // ignore storage errors
      }

      const resp = await fetch('/api/mercadopago', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({
          action: 'verify_payment',
          slug: menu.slug,
          paymentId: opts?.paymentId || undefined,
          externalReference: opts?.externalReference || mpExternalRef || storedRef || undefined,
        }),
      });

      const contentType = resp.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        if (!opts?.silentNotFound) {
          showMsg('err', 'No pudimos conectar con el verificador de Mercado Pago.');
        }
        return false;
      }

      const data = (await resp.json()) as {
        configured?: boolean;
        verified?: boolean;
        paymentId?: string;
        amountArs?: number;
        planTier?: PlanTier;
        planType?: PlanType;
        message?: string;
        error?: string;
      };

      if (!data.configured) {
        if (!opts?.silentNotFound) {
          showMsg(
            'err',
            data.error || 'La verificación automática requiere MERCADOPAGO_ACCESS_TOKEN en el servidor.',
          );
        }
        return false;
      }

      if (!data.verified || !data.paymentId) {
        if (!opts?.silentNotFound) {
          showMsg('err', data.message || data.error || 'Todavía no figura un pago aprobado en Mercado Pago.');
        }
        return false;
      }

      const mpPayDocId = `mp_${data.paymentId}`;
      const existingPay = await getDoc(
        doc(db, 'subscriptions', menu.slug, 'payments', mpPayDocId),
      );
      if (existingPay.exists()) {
        try {
          window.localStorage.removeItem(`menuqrpro_mp_ref_${menu.slug}`);
        } catch {
          // ignore
        }
        setShowPayReport(false);
        showMsg('ok', `Pago #${data.paymentId} ya verificado y tu menú QR está activo.`);
        await loadMerchantData(user.uid);
        return true;
      }

      const verifiedTier: PlanTier = data.planTier === 'pro' ? 'pro' : 'basico';
      const verifiedPlan: PlanType = data.planType === 'anual' ? 'anual' : 'mensual';
      const verifiedAmount = getPlanRateArs(verifiedTier, verifiedPlan);
      const monthsToAdd = getConsecutiveMonthKeys(verifiedPlan === 'anual' ? 12 : 1);
      const nextMonths = Array.from(new Set([...(menu.enabledMonths || []), ...monthsToAdd]))
        .sort()
        .slice(-24);

      const monthlyRate = getPlanRateArs(verifiedTier, 'mensual');
      const annualRate = getPlanRateArs(verifiedTier, 'anual');
      const prevPaid = subscription?.paidTotalArs ?? 0;
      const prevBal = subscription?.balanceArs ?? 0;
      const nextBalance = prevBal < 0 ? Math.min(0, prevBal + verifiedAmount) : prevBal;

      const batch = writeBatch(db);
      batch.update(doc(db, 'subscriptions', menu.slug), {
        planTier: verifiedTier,
        planType: verifiedPlan,
        monthlyRateArs: monthlyRate,
        annualRateArs: annualRate,
        balanceArs: nextBalance,
        paidTotalArs: prevPaid + verifiedAmount,
        enabledMonths: nextMonths,
        isEnabled: true,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'menus', menu.slug), {
        isEnabled: true,
        enabledMonths: nextMonths,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'subscriptions', menu.slug, 'payments', mpPayDocId), {
        merchantId: menu.slug,
        ownerId: user.uid,
        amountArs: verifiedAmount,
        type: 'pago_recibido',
        monthKey: getCurrentMonthKey(),
        note: `MP #${data.paymentId} · Plan ${verifiedTier === 'pro' ? 'Pro' : 'Básico'} (${
          verifiedPlan === 'anual' ? '12 meses' : 'Mensual'
        })`,
        status: 'acreditado',
        createdAt: serverTimestamp(),
      });
      batch.set(doc(db, 'payment_notices', mpPayDocId), {
        merchantId: menu.slug,
        ownerId: user.uid,
        amountArs: verifiedAmount,
        type: 'pago_recibido',
        monthKey: getCurrentMonthKey(),
        note: `MP #${data.paymentId} · Pago automático verificado (${
          verifiedTier === 'pro' ? 'Pro' : 'Básico'
        })`,
        status: 'acreditado',
        createdAt: serverTimestamp(),
      });

      await batch.commit();

      try {
        window.localStorage.removeItem(`menuqrpro_mp_ref_${menu.slug}`);
      } catch {
        // ignore
      }
      mpOpenedCheckoutRef.current = false;
      setShowPayReport(false);
      showMsg(
        'ok',
        `¡Pago verificado en Mercado Pago (#${data.paymentId})! Tu Plan ${
          verifiedTier === 'pro' ? 'Pro' : 'Básico'
        } quedó activo al instante.`,
      );
      await loadMerchantData(user.uid);
      return true;
    } catch (err) {
      if (!opts?.silentNotFound) {
        showMsg(
          'err',
          err instanceof Error ? err.message : 'No pudimos verificar el pago en Mercado Pago.',
        );
      }
      return false;
    } finally {
      setVerifyingMp(false);
    }
  };

  useEffect(() => {
    if (!authReady || !user || !menu || !mpReturnInfo || mpAutoVerifyHandledRef.current) return;
    mpAutoVerifyHandledRef.current = true;

    if (mpReturnInfo.mpStatus === 'failure' || mpReturnInfo.mpStatus === 'rejected') {
      showMsg('err', 'El pago no se completó en Mercado Pago. Podés intentarlo nuevamente.');
      onClearMpReturn?.();
      return;
    }

    verifyAndActivateMercadoPagoPayment({
      paymentId: mpReturnInfo.paymentId,
      externalReference: mpReturnInfo.externalReference,
      silentNotFound: false,
    }).finally(() => {
      onClearMpReturn?.();
    });
  }, [authReady, user, menu, mpReturnInfo]);

  useEffect(() => {
    if (!showPayReport || !menu || !user) return;
    let active = true;
    setMpLoadingUrl(true);
    setMpDynamicUrl(null);
    setMpApiConfigured(false);

    (async () => {
      try {
        const idToken = await user.getIdToken();
        const resp = await fetch('/api/mercadopago', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({
            action: 'create_preference',
            slug: menu.slug,
            businessName: menu.businessName,
            payerEmail: user.email || '',
            planTier: checkoutTier,
            planType: checkoutPlan,
          }),
        });
        const contentType = resp.headers.get('content-type') || '';
        if (!contentType.includes('application/json')) return;
        const data = (await resp.json()) as {
          configured?: boolean;
          initPoint?: string;
          externalReference?: string;
        };
        if (!active) return;
        setMpApiConfigured(Boolean(data?.configured));
        if (data?.externalReference) {
          setMpExternalRef(data.externalReference);
          try {
            window.localStorage.setItem(`menuqrpro_mp_ref_${menu.slug}`, data.externalReference);
          } catch {
            // ignore
          }
        }
        if (data?.configured && data.initPoint && isValidSafeHttpsUrl(data.initPoint)) {
          setMpDynamicUrl(data.initPoint);
        }
      } catch {
        // fallback cleanly to configured SuperAdmin link/alias
      } finally {
        if (active) setMpLoadingUrl(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [showPayReport, checkoutTier, checkoutPlan, menu, user]);

  useEffect(() => {
    if (!showPayReport || !mpApiConfigured || !menu || !user) return;
    const onFocus = () => {
      if (mpOpenedCheckoutRef.current && !verifyingMp) {
        verifyAndActivateMercadoPagoPayment({ silentNotFound: true });
      }
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [showPayReport, mpApiConfigured, menu, user, verifyingMp, mpExternalRef]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!isProPlan) {
      e.target.value = '';
      openMercadoPagoCheckout('pro', subscription?.planType || 'mensual');
      return;
    }
    setUploadingPhoto(true);
    try {
      const uploadedUrl = await compressAndUploadImage(file, itemName || 'combo');
      setItemImage(uploadedUrl);
      showMsg('ok', 'Foto subida al toque.');
    } catch (err) {
      showMsg('err', err instanceof Error ? err.message : 'No se pudo subir la foto.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const isCustomPhotoUrl = (url?: string): boolean => {
    if (!url) return false;
    const trimmed = url.trim();
    if (!trimmed) return false;
    return !trimmed.startsWith('/src/assets/');
  };

  const handleDownloadCustomPhotosBackup = async () => {
    if (!menu || downloadingPhotos) return;
    const targets: { url: string; name: string }[] = [];
    const seen = new Set<string>();

    if (isCustomPhotoUrl(menu.coverImage) && !seen.has(menu.coverImage!)) {
      seen.add(menu.coverImage!);
      targets.push({ url: menu.coverImage!, name: `${menu.slug}-portada` });
    }
    for (const item of items) {
      if (isCustomPhotoUrl(item.imageUrl) && !seen.has(item.imageUrl)) {
        seen.add(item.imageUrl);
        targets.push({ url: item.imageUrl, name: `${menu.slug}-${item.name}` });
      }
    }

    if (targets.length === 0) {
      showMsg('err', 'Todavía no tenés fotos propias subidas para descargar.');
      return;
    }

    setDownloadingPhotos(true);
    let okCount = 0;
    try {
      for (const target of targets) {
        try {
          await downloadBackupPhoto(target.url, target.name);
          okCount += 1;
        } catch {
          // continue downloading remaining photos
        }
      }
      if (okCount > 0) {
        showMsg(
          'ok',
          okCount === targets.length
            ? `Se descargaron ${okCount} foto${okCount === 1 ? '' : 's'} de respaldo.`
            : `Se descargaron ${okCount} de ${targets.length} fotos de respaldo.`,
        );
      } else {
        showMsg('err', 'El navegador bloqueó la descarga directa de las imágenes.');
      }
    } finally {
      setDownloadingPhotos(false);
    }
  };

  const handleBgPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!isProPlan) {
      e.target.value = '';
      openMercadoPagoCheckout('pro', subscription?.planType || 'mensual');
      return;
    }
    setUploadingBg(true);
    try {
      const uploadedUrl = await compressAndUploadImage(file, menu?.slug || 'fondo');
      setEditCover(uploadedUrl);
      showMsg('ok', 'Imagen de fondo cargada. Tocá "Guardar apariencia" para aplicarla.');
    } catch (err) {
      showMsg('err', err instanceof Error ? err.message : 'No se pudo subir la imagen.');
    } finally {
      setUploadingBg(false);
    }
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !menu) return;
    const cleanName = itemName.trim();
    const numericPrice = Number(itemPrice);
    if (!cleanName || Number.isNaN(numericPrice) || numericPrice < 0) {
      showMsg('err', 'Completá el nombre y un precio válido en pesos.');
      return;
    }

    setSaving(true);
    const cat = itemCategory.trim() || menu.categories[0] || 'General';
    try {
      if (editingItem?.id) {
        const itemPath = `menus/${menu.slug}/items/${editingItem.id}`;
        await updateDoc(doc(db, 'menus', menu.slug, 'items', editingItem.id), {
          name: cleanName.slice(0, 100),
          description: itemDesc.trim().slice(0, 280),
          category: cat.slice(0, 50),
          priceArs: Math.round(numericPrice),
          imageUrl: itemImage.trim().slice(0, 500),
          highlight: itemHighlight.trim().slice(0, 60),
          available: itemAvailable,
          isPublic: true,
          sortOrder: editingItem.sortOrder ?? 0,
          updatedAt: serverTimestamp(),
        }).catch((err) => handleFirestoreError(err, OperationType.UPDATE, itemPath));
        showMsg('ok', 'Producto actualizado.');
      } else {
        const newId = `item_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        const itemPath = `menus/${menu.slug}/items/${newId}`;
        await setDoc(doc(db, 'menus', menu.slug, 'items', newId), {
          menuId: menu.slug,
          ownerId: user.uid,
          name: cleanName.slice(0, 100),
          description: itemDesc.trim().slice(0, 280),
          category: cat.slice(0, 50),
          priceArs: Math.round(numericPrice),
          imageUrl: itemImage.trim().slice(0, 500),
          highlight: itemHighlight.trim().slice(0, 60),
          available: itemAvailable,
          isPublic: true,
          sortOrder: items.length + 1,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }).catch((err) => handleFirestoreError(err, OperationType.CREATE, itemPath));
        showMsg('ok', 'Producto agregado al menú.');
      }

      if (!menu.categories.includes(cat) && menu.categories.length < 20) {
        await updateDoc(doc(db, 'menus', menu.slug), {
          categories: [...menu.categories, cat],
          updatedAt: serverTimestamp(),
        });
      }

      setShowItemModal(false);
      await loadMerchantData(user.uid);
    } finally {
      setSaving(false);
    }
  };

  const handleToggleItemAvailability = async (item: MenuItemDoc) => {
    if (!menu || !item.id || !user) return;
    try {
      await updateDoc(doc(db, 'menus', menu.slug, 'items', item.id), {
        available: !item.available,
        updatedAt: serverTimestamp(),
      });
      setItems((prev) =>
        prev.map((i) => (i.id === item.id ? { ...i, available: !item.available } : i)),
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `menus/${menu.slug}/items/${item.id}`);
    }
  };

  const handleDeleteItem = async (item: MenuItemDoc) => {
    if (!menu || !item.id) return;
    try {
      await deleteDoc(doc(db, 'menus', menu.slug, 'items', item.id));
      setItems((prev) => prev.filter((i) => i.id !== item.id));
      showMsg('ok', 'Producto eliminado.');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `menus/${menu.slug}/items/${item.id}`);
    }
  };

  const handleBulkPriceAdjust = async () => {
    if (!menu || items.length === 0) return;
    const pct = Number(bulkPercent);
    if (Number.isNaN(pct) || pct === 0) return;
    setSaving(true);
    try {
      const batch = writeBatch(db);
      const updated = items.map((it) => {
        const nextPrice = Math.max(0, Math.round((it.priceArs * (1 + pct / 100)) / 50) * 50);
        if (it.id) {
          batch.update(doc(db, 'menus', menu.slug, 'items', it.id), {
            priceArs: nextPrice,
            updatedAt: serverTimestamp(),
          });
        }
        return { ...it, priceArs: nextPrice };
      });
      await batch.commit();
      setItems(updated);
      showMsg('ok', `Precios ajustados un ${pct > 0 ? `+${pct}` : pct}% (redondeo a $50).`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `menus/${menu.slug}/items`);
    } finally {
      setSaving(false);
    }
  };

  const handleAddCategory = async () => {
    if (!menu || savingCategory) return;
    const clean = newCategory.trim().slice(0, 50);
    if (!clean) {
      showMsg('err', 'Escribí el nombre de una categoría antes de sumarla.');
      newCategoryInputRef.current?.focus();
      return;
    }
    const currentCats = Array.isArray(menu.categories) ? menu.categories : [];
    if (currentCats.some((c) => c.toLowerCase() === clean.toLowerCase())) {
      showMsg('err', `La categoría "${clean}" ya existe en tu menú.`);
      return;
    }
    if (currentCats.length >= 20) {
      showMsg('err', 'Alcanzaste el máximo de 20 categorías.');
      return;
    }
    setSavingCategory(true);
    try {
      const next = [...currentCats, clean];
      await updateDoc(doc(db, 'menus', menu.slug), {
        categories: next,
        updatedAt: serverTimestamp(),
      });
      setMenu({ ...menu, categories: next });
      setNewCategory('');
      showMsg('ok', `Categoría "${clean}" agregada al menú.`);
    } catch (err) {
      console.error('Error al sumar categoría:', err);
      const errMsg = err instanceof Error ? err.message : 'Error de permisos o conexión';
      showMsg('err', `No se pudo agregar la categoría: ${errMsg}`);
    } finally {
      setSavingCategory(false);
    }
  };

  const handleRemoveCategory = async (catToRemove: string) => {
    if (!menu || savingCategory) return;
    const currentCats = Array.isArray(menu.categories) ? menu.categories : [];
    if (currentCats.length <= 1) {
      showMsg('err', 'Tu menú debe tener al menos 1 categoría activa.');
      return;
    }
    setSavingCategory(true);
    try {
      const next = currentCats.filter((c) => c !== catToRemove);
      await updateDoc(doc(db, 'menus', menu.slug), {
        categories: next,
        updatedAt: serverTimestamp(),
      });
      setMenu({ ...menu, categories: next });
      if (categoryFilter === catToRemove) {
        setCategoryFilter('Todas');
      }
      showMsg('ok', `Categoría "${catToRemove}" quitada.`);
    } catch (err) {
      console.error('Error al quitar categoría:', err);
      const errMsg = err instanceof Error ? err.message : 'Error de permisos o conexión';
      showMsg('err', `No se pudo quitar la categoría: ${errMsg}`);
    } finally {
      setSavingCategory(false);
    }
  };

  const handleSaveThemeAndBg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!menu || !user) return;
    setSaving(true);
    try {
      await updateDoc(doc(db, 'menus', menu.slug), {
        themePreset: editTheme,
        bgStyle: editBgStyle,
        coverImage: editCover.trim().slice(0, 500) || HERO_BG_IMAGE,
        updatedAt: serverTimestamp(),
      });
      setMenu({
        ...menu,
        themePreset: editTheme,
        bgStyle: editBgStyle,
        coverImage: editCover.trim().slice(0, 500) || HERO_BG_IMAGE,
      });
      saveGuideFlag(menu.slug, 'themeCustomized', true);
      showMsg('ok', '¡Tema y fondo guardados! Ya se ven en tu carta QR.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `menus/${menu.slug}`);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!menu || !user) return;
    setSaving(true);
    try {
      await updateDoc(doc(db, 'menus', menu.slug), {
        businessName: editName.trim().slice(0, 80),
        rubro: editRubro.trim().slice(0, 50),
        neighborhood: editNeighborhood.trim().slice(0, 100),
        hours: editHours.trim().slice(0, 80),
        whatsapp: editWhatsapp.trim().slice(0, 32),
        tagline: editTagline.trim().slice(0, 140),
        updatedAt: serverTimestamp(),
      });
      showMsg('ok', 'Datos del local actualizados.');
      await loadMerchantData(user.uid);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `menus/${menu.slug}`);
    } finally {
      setSaving(false);
    }
  };

  const handleSwitchPlan = async (nextPlan: PlanType, nextTier?: PlanTier) => {
    if (!menu || !subscription) return;
    const tierToSave: PlanTier = nextTier || (subscription.planTier || 'basico');
    const monthlyRate = tierToSave === 'pro' ? PRO_MONTHLY_RATE_ARS : BASIC_MONTHLY_RATE_ARS;
    const annualRate = tierToSave === 'pro' ? PRO_ANNUAL_RATE_ARS : BASIC_ANNUAL_RATE_ARS;
    try {
      await updateDoc(doc(db, 'subscriptions', menu.slug), {
        planTier: tierToSave,
        planType: nextPlan,
        monthlyRateArs: monthlyRate,
        annualRateArs: annualRate,
        updatedAt: serverTimestamp(),
      });
      setSubscription({
        ...subscription,
        planTier: tierToSave,
        planType: nextPlan,
        monthlyRateArs: monthlyRate,
        annualRateArs: annualRate,
      });
      showMsg(
        'ok',
        `Plan actualizado: ${tierToSave === 'pro' ? 'Pro (Fotos propias)' : 'Básico'} · ${
          nextPlan === 'anual' ? 'Pack 12 meses (pagás 10)' : 'Mensual'
        } (${formatArs(getPlanRateArs(tierToSave, nextPlan))}).`,
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `subscriptions/${menu.slug}`);
    }
  };

  const handleReportPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !menu) return;
    const amt = Number(payAmount);
    if (Number.isNaN(amt) || amt <= 0) return;
    setSaving(true);
    try {
      const targetTier = checkoutTier;
      const targetPlan = checkoutPlan;
      if (subscription && (subscription.planTier !== targetTier || subscription.planType !== targetPlan)) {
        const monthlyRate = targetTier === 'pro' ? PRO_MONTHLY_RATE_ARS : BASIC_MONTHLY_RATE_ARS;
        const annualRate = targetTier === 'pro' ? PRO_ANNUAL_RATE_ARS : BASIC_ANNUAL_RATE_ARS;
        await updateDoc(doc(db, 'subscriptions', menu.slug), {
          planTier: targetTier,
          planType: targetPlan,
          monthlyRateArs: monthlyRate,
          annualRateArs: annualRate,
          updatedAt: serverTimestamp(),
        });
        setSubscription({
          ...subscription,
          planTier: targetTier,
          planType: targetPlan,
          monthlyRateArs: monthlyRate,
          annualRateArs: annualRate,
        });
      }

      const payId = `pay_${Date.now()}`;
      await setDoc(doc(db, 'payment_notices', payId), {
        merchantId: menu.slug,
        ownerId: user.uid,
        amountArs: Math.round(amt),
        type: 'pago_recibido',
        monthKey: getCurrentMonthKey(),
        note: payNote.trim().slice(0, 200) || 'Transferencia informada',
        status: 'pendiente',
        createdAt: serverTimestamp(),
      });
      setShowPayReport(false);
      showMsg(
        'ok',
        'Comprobante enviado. El administrador verificará la acreditación y habilitará tus meses.',
      );
      await loadMerchantData(user.uid);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, 'payment_notices');
    } finally {
      setSaving(false);
    }
  };

  const currentYear = new Date().getFullYear();
  const yearMonths = useMemo(() => getYearMonthKeys(currentYear), [currentYear]);
  const currentMonthKey = getCurrentMonthKey();

  const qrUrl = useMemo(() => {
    if (!menu) return '';
    return typeof window !== 'undefined'
      ? `${window.location.origin}/?menu=${menu.slug}`
      : `/?menu=${menu.slug}`;
  }, [menu]);

  const filteredItems = useMemo(() => {
    if (categoryFilter === 'Todas') return items;
    return items.filter((item) => item.category === categoryFilter);
  }, [items, categoryFilter]);

  const previewTheme = MENU_THEME_PRESETS[editTheme];

  if (!authReady || loading) {
    return (
      <div className="max-w-5xl mx-auto px-6 py-20 text-center">
        <MorfiLogo />
        <p className="mt-4 text-sm text-neutral-500 dark:text-neutral-400">
          Cargando el panel de tu local...
        </p>
      </div>
    );
  }

  if (!user) {
    return (
      <section className="relative bg-[#181412] text-white min-h-[75vh] flex items-center justify-center px-6 py-20 overflow-hidden">
        <img
          src={GRILL_BG_IMAGE}
          alt="Parrilla y comidas rápidas"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-45"
        />
        <div className="absolute inset-0 bg-[#181412]/70" />

        <div className="relative max-w-md w-full bg-white dark:bg-[#1E1B19] text-[#181412] dark:text-neutral-100 rounded-2xl p-8 border border-neutral-200 dark:border-white/10 text-center">
          <div className="flex justify-center mb-5">
            <MorfiLogo />
          </div>
          <h1 className="font-display text-2xl font-extrabold text-neutral-900 dark:text-white">
            Ingresá al panel de tu local
          </h1>
          <p className="mt-3 text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
            Entrá con Google para armar tu menú rápido, elegir los colores y el fondo, subir fotos
            y descargar el cartel QR.
          </p>
          <button
            type="button"
            onClick={() => signInWithGoogle()}
            className="mt-6 w-full inline-flex items-center justify-center gap-2.5 py-3 px-5 bg-[#D62300] text-white text-sm font-bold rounded-lg hover:bg-[#B91C00] transition-colors cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>Continuar con Google</span>
          </button>
          <p className="mt-4 text-xs text-neutral-500 dark:text-neutral-400">
            Básico desde $10.000/mes · Pro con fotos propias desde $20.000/mes.
          </p>
        </div>
      </section>
    );
  }

  if (!menu) {
    return (
      <section className="max-w-3xl mx-auto px-6 py-12">
        <div className="mb-8">
          <p className="text-xs font-bold text-[#D62300] dark:text-amber-400 mb-1">
            Prueba gratis · {FREE_TRIAL_SCANS} escaneadas sin costo
          </p>
          <h1 className="font-display text-3xl font-extrabold text-neutral-900 dark:text-white">
            Creá tu menú QR en 2 minutos
          </h1>
          <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">
            Empezás con <strong>{FREE_TRIAL_SCANS} escaneadas gratis de prueba</strong>. Cuando las
            completás, elegís tu plan para seguir mostrando tu carta sin bloqueo.
          </p>
        </div>

        <form
          onSubmit={handleCreateMerchant}
          className="bg-white dark:bg-[#1E1B19] border border-neutral-200 dark:border-white/10 rounded-2xl p-6 sm:p-8 space-y-6"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                Nombre del local
              </label>
              <input
                type="text"
                required
                value={obName}
                onChange={(e) => {
                  setObName(e.target.value);
                  if (!obSlugTouched) {
                    setObSlug(sanitizeSlug(e.target.value));
                  }
                }}
                placeholder="Ej. Smash Burger Mendoza"
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#141211] text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-white/15 rounded-lg focus:outline-none focus:border-[#D62300]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                Enlace del QR
              </label>
              <input
                type="text"
                required
                value={obSlug}
                onChange={(e) => {
                  setObSlugTouched(true);
                  setObSlug(sanitizeSlug(e.target.value));
                }}
                placeholder="smash-burger-mendoza"
                className="w-full px-3.5 py-2.5 text-sm font-mono bg-white dark:bg-[#141211] text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-white/15 rounded-lg focus:outline-none focus:border-[#D62300]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                Rubro
              </label>
              <input
                type="text"
                required
                value={obRubro}
                onChange={(e) => setObRubro(e.target.value)}
                placeholder="Hamburguesería, Pizzería, Panchería..."
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#141211] text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-white/15 rounded-lg focus:outline-none focus:border-[#D62300]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                Dirección / Zona
              </label>
              <input
                type="text"
                required
                value={obNeighborhood}
                onChange={(e) => setObNeighborhood(e.target.value)}
                placeholder="San Martín 1150, Mendoza"
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#141211] text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-white/15 rounded-lg focus:outline-none focus:border-[#D62300]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                Horarios
              </label>
              <input
                type="text"
                required
                value={obHours}
                onChange={(e) => setObHours(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#141211] text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-white/15 rounded-lg focus:outline-none focus:border-[#D62300]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                WhatsApp para pedidos (opcional)
              </label>
              <input
                type="text"
                value={obWhatsapp}
                onChange={(e) => setObWhatsapp(e.target.value)}
                placeholder="+54 9 261 ..."
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#141211] text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-white/15 rounded-lg focus:outline-none focus:border-[#D62300]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
              Frase corta de tu local
            </label>
            <input
              type="text"
              value={obTagline}
              onChange={(e) => setObTagline(e.target.value)}
              placeholder="Ej. Combos rápidos, papas con cheddar y envíos al toque."
              className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#141211] text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-white/15 rounded-lg focus:outline-none focus:border-[#D62300]"
            />
          </div>

          {/* Initial Theme & Background Selection */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 pt-2 border-t border-neutral-100 dark:border-white/10">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-2">
                Color del menú
              </label>
              <div className="flex flex-wrap gap-2">
                {Object.values(MENU_THEME_PRESETS).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setObTheme(t.id)}
                    className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                      obTheme === t.id
                        ? 'border-neutral-900 dark:border-white bg-neutral-100 dark:bg-white/10 text-neutral-900 dark:text-white'
                        : 'border-neutral-200 dark:border-white/15 text-neutral-600 dark:text-neutral-300'
                    }`}
                  >
                    <span className={`w-3.5 h-3.5 rounded-full ${t.swatchClasses}`} />
                    <span>{t.name}</span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-2">
                Fondo del menú
              </label>
              <div className="grid grid-cols-2 gap-2">
                {MENU_BG_STYLES.map((bg) => (
                  <button
                    key={bg.id}
                    type="button"
                    onClick={() => setObBgStyle(bg.id)}
                    className={`px-3 py-2 rounded-lg border text-left text-xs font-semibold cursor-pointer ${
                      obBgStyle === bg.id
                        ? 'border-[#D62300] bg-red-50/50 dark:bg-[#D62300]/15 text-[#D62300] dark:text-amber-300'
                        : 'border-neutral-200 dark:border-white/15 text-neutral-700 dark:text-neutral-300'
                    }`}
                  >
                    {bg.name}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-2">
              Foto de portada / fondo
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {COVER_PRESETS.map((preset) => (
                <button
                  key={preset.url}
                  type="button"
                  onClick={() => setObCover(preset.url)}
                  className={`relative rounded-xl overflow-hidden border-2 text-left cursor-pointer ${
                    obCover === preset.url
                      ? 'border-[#D62300]'
                      : 'border-neutral-200 dark:border-white/15'
                  }`}
                >
                  <img
                    src={preset.url}
                    alt={preset.label}
                    referrerPolicy="no-referrer"
                    className="w-full h-20 object-cover"
                  />
                  <span className="block px-2.5 py-1.5 text-xs font-medium text-neutral-900 dark:text-neutral-100 bg-white dark:bg-[#141211] truncate">
                    {preset.label}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-2">
                1. Elegí tu plan (fotos incluidas o fotos propias)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => setObTier('basico')}
                  className={`p-4 rounded-xl border-2 text-left transition-colors cursor-pointer ${
                    obTier === 'basico'
                      ? 'border-[#D62300] bg-red-50/40 dark:bg-[#D62300]/15'
                      : 'border-neutral-200 dark:border-white/15 hover:border-neutral-300 dark:hover:border-white/25'
                  }`}
                >
                  <p className="text-sm font-bold text-neutral-900 dark:text-white">
                    Plan Básico
                  </p>
                  <p className="font-mono text-lg font-bold text-neutral-900 dark:text-white mt-1 tabular-nums">
                    {formatArs(BASIC_MONTHLY_RATE_ARS)}/mes · {formatArs(BASIC_ANNUAL_RATE_ARS)}/año
                  </p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                    Usa las {GALLERY_PRESETS.length} fotos pre-cargadas de MENU QR PRO
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setObTier('pro')}
                  className={`p-4 rounded-xl border-2 text-left transition-colors cursor-pointer ${
                    obTier === 'pro'
                      ? 'border-[#D62300] bg-red-50/40 dark:bg-[#D62300]/15'
                      : 'border-neutral-200 dark:border-white/15 hover:border-neutral-300 dark:hover:border-white/25'
                  }`}
                >
                  <p className="text-sm font-bold text-[#D62300] dark:text-amber-400">
                    Plan Pro (Fotos propias)
                  </p>
                  <p className="font-mono text-lg font-bold text-neutral-900 dark:text-white mt-1 tabular-nums">
                    {formatArs(PRO_MONTHLY_RATE_ARS)}/mes · {formatArs(PRO_ANNUAL_RATE_ARS)}/año
                  </p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                    Subís tus propias fotos de platos y fondos
                  </p>
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-2">
                2. Forma de pago (por Mercado Pago)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => setObPlan('mensual')}
                  className={`p-4 rounded-xl border-2 text-left transition-colors cursor-pointer ${
                    obPlan === 'mensual'
                      ? 'border-[#D62300] bg-red-50/40 dark:bg-[#D62300]/15'
                      : 'border-neutral-200 dark:border-white/15 hover:border-neutral-300 dark:hover:border-white/25'
                  }`}
                >
                  <p className="text-sm font-semibold text-neutral-900 dark:text-white">Mensual</p>
                  <p className="font-mono text-xl font-bold text-neutral-900 dark:text-white mt-1 tabular-nums">
                    {formatArs(getPlanRateArs(obTier, 'mensual'))} / mes
                  </p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                    Pagás mes a mes
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setObPlan('anual')}
                  className={`p-4 rounded-xl border-2 text-left transition-colors cursor-pointer ${
                    obPlan === 'anual'
                      ? 'border-[#D62300] bg-red-50/40 dark:bg-[#D62300]/15'
                      : 'border-neutral-200 dark:border-white/15 hover:border-neutral-300 dark:hover:border-white/25'
                  }`}
                >
                  <p className="text-sm font-semibold text-neutral-900 dark:text-white">
                    Pack 12 Meses Juntos
                  </p>
                  <p className="font-mono text-xl font-bold text-[#D62300] dark:text-amber-400 mt-1 tabular-nums">
                    {formatArs(getPlanRateArs(obTier, 'anual'))} / año
                  </p>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                    Pagás solo 10 meses y tenés 12 cubiertos
                  </p>
                </button>
              </div>
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-3 bg-[#D62300] text-white text-sm font-bold rounded-lg hover:bg-[#B91C00] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {saving ? 'Creando local...' : 'Crear mi local y cargar precios'}
            </button>
          </div>
        </form>
      </section>
    );
  }

  const isActiveCurrentMonth =
    menu.isEnabled &&
    Array.isArray(menu.enabledMonths) &&
    menu.enabledMonths.includes(currentMonthKey);

  const scansUsed = typeof menu.scanCount === 'number' ? menu.scanCount : 0;
  const scansRemaining = Math.max(0, FREE_TRIAL_SCANS - scansUsed);
  const isTrialBlocked = !isActiveCurrentMonth && (!menu.isEnabled || scansRemaining === 0);

  const activeTheme =
    MENU_THEME_PRESETS[menu.themePreset || 'burger'] || MENU_THEME_PRESETS.burger;

  const nextPayment = getNextPaymentInfo(menu.enabledMonths);
  const latestNotice = notices[0] || null;

  return (
    <div className="max-w-6xl mx-auto px-6 py-10">
      {/* Top Countdown to Next Payment with Color-Coded Alert */}
      {nextPayment ? (
        <div
          className={`mb-6 px-5 py-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
            nextPayment.urgency === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-800/60 text-emerald-950 dark:text-emerald-100'
              : nextPayment.urgency === 'warn'
                ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700/60 text-amber-950 dark:text-amber-100'
                : 'bg-red-50 dark:bg-red-950/45 border-red-300 dark:border-red-800/70 text-red-950 dark:text-red-100'
          }`}
        >
          <div className="flex items-start sm:items-center gap-3.5">
            <CalendarClock
              className={`w-6 h-6 shrink-0 mt-0.5 sm:mt-0 ${
                nextPayment.urgency === 'ok'
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : nextPayment.urgency === 'warn'
                    ? 'text-amber-600 dark:text-amber-400'
                    : 'text-red-600 dark:text-red-400'
              }`}
            />
            <div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <p className="text-sm font-extrabold">
                  {nextPayment.urgency === 'expired'
                    ? 'Cuota vencida · Renovación requerida'
                    : nextPayment.daysLeft === 1
                      ? 'Vence mañana · Falta 1 día para el próximo pago'
                      : `Faltan ${nextPayment.daysLeft} días para el próximo pago`}
                </p>
                <span aria-hidden="true" className="opacity-40">
                  ·
                </span>
                <span className="text-xs font-bold">
                  {nextPayment.urgency === 'ok'
                    ? 'Al día'
                    : nextPayment.urgency === 'warn'
                      ? 'Vence pronto'
                      : 'Alerta de vencimiento'}
                </span>
              </div>
              <p className="text-xs opacity-85 mt-0.5 font-mono tabular-nums">
                {nextPayment.urgency === 'expired'
                  ? 'Elegí tu plan para reactivar tus escaneos ilimitados.'
                  : `Fecha de próximo pago: ${nextPayment.dueDateLabel} · Cubierto hasta el ${nextPayment.coveredUntilLabel}`}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span
              className={`font-mono text-xl font-extrabold tabular-nums ${
                nextPayment.urgency === 'ok'
                  ? 'text-emerald-700 dark:text-emerald-300'
                  : nextPayment.urgency === 'warn'
                    ? 'text-amber-700 dark:text-amber-300'
                    : 'text-red-700 dark:text-red-300'
              }`}
            >
              {nextPayment.urgency === 'expired' ? '0 días' : `${nextPayment.daysLeft} d`}
            </span>
            {nextPayment.urgency !== 'ok' ? (
              <button
                type="button"
                onClick={() => openMercadoPagoCheckout()}
                className={`px-4 py-2 text-xs font-bold text-white rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  nextPayment.urgency === 'warn'
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : 'bg-[#D62300] hover:bg-[#B91C00]'
                }`}
              >
                Renovar ahora
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {verifyingMp ? (
        <div className="mb-6 px-4 py-3.5 rounded-xl border border-sky-300 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/50 text-sky-900 dark:text-sky-200 text-sm font-semibold flex items-center gap-2.5">
          <RefreshCw className="w-4 h-4 animate-spin shrink-0" />
          <span>Verificando tu pago directamente con Mercado Pago...</span>
        </div>
      ) : null}

      {latestNotice && latestNotice.status === 'rechazado' && !isActiveCurrentMonth ? (
        <div className="mb-6 px-4 py-3.5 rounded-xl border border-red-300 dark:border-red-800/60 bg-red-50 dark:bg-red-950/40 text-red-900 dark:text-red-200 text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <ShieldAlert className="w-4 h-4 mt-0.5 shrink-0" />
            <div>
              <p className="font-bold">Tu último aviso de pago fue rechazado</p>
              <p className="text-xs opacity-90 mt-0.5">{latestNotice.note}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => openMercadoPagoCheckout()}
            className="px-3.5 py-2 bg-[#009EE3] text-white text-xs font-bold rounded-lg hover:bg-[#0089C7] shrink-0 cursor-pointer"
          >
            Pagar con Mercado Pago
          </button>
        </div>
      ) : null}

      {latestNotice && latestNotice.status === 'pendiente' && !isActiveCurrentMonth ? (
        <div className="mb-6 px-4 py-3 rounded-xl border border-amber-200 dark:border-amber-800/50 bg-amber-50/70 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 text-xs font-medium">
          Tenés un aviso manual pendiente de revisión por {formatArs(latestNotice.amountArs)} (
          {latestNotice.note}). Si preferís activación inmediata sin esperar aprobación, pagá con el
          botón de Mercado Pago.
        </div>
      ) : null}

      {toast ? (
        <div
          className={`mb-6 px-4 py-3 rounded-xl border text-sm font-medium flex items-center justify-between ${
            toast.type === 'ok'
              ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/60 text-emerald-900 dark:text-emerald-200'
              : 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-800/60 text-red-900 dark:text-red-200'
          }`}
        >
          <span>{toast.text}</span>
          <button type="button" onClick={() => setToast(null)} className="cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : null}

      {/* Commerce Header & Subscription Strip */}
      <div className="bg-white dark:bg-[#1E1B19] border border-neutral-200 dark:border-white/10 rounded-2xl p-6 mb-8">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <div className="flex items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 mb-1">
              <Store className="w-3.5 h-3.5 text-[#D62300] dark:text-amber-400" />
              <span>{menu.rubro}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">/?menu={menu.slug}</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-neutral-900 dark:text-white">
              {menu.businessName}
            </h1>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs">
              {isActiveCurrentMonth ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-semibold">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Plan activo este mes · Escaneos ilimitados</span>
                </span>
              ) : isTrialBlocked ? (
                <span className="inline-flex items-center gap-1.5 text-red-700 dark:text-red-400 font-semibold">
                  <Lock className="w-4 h-4" />
                  <span>QR bloqueado por renovación de cuota</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-amber-700 dark:text-amber-400 font-semibold">
                  <PauseCircle className="w-4 h-4" />
                  <span>
                    Prueba gratis activa · Quedan {scansRemaining} de {FREE_TRIAL_SCANS} escaneadas
                  </span>
                </span>
              )}
              <span aria-hidden="true" className="text-neutral-300 dark:text-neutral-700">
                |
              </span>
              <span className="text-neutral-600 dark:text-neutral-400">
                Plan:{' '}
                <strong className="text-neutral-900 dark:text-neutral-100">
                  {isProPlan ? 'Pro (Fotos propias)' : 'Básico'} ·{' '}
                  {subscription?.planType === 'anual'
                    ? `${formatArs(getPlanRateArs(isProPlan ? 'pro' : 'basico', 'anual'))}/año`
                    : `${formatArs(getPlanRateArs(isProPlan ? 'pro' : 'basico', 'mensual'))}/mes`}
                </strong>
              </span>
              <span aria-hidden="true" className="text-neutral-300 dark:text-neutral-700">
                |
              </span>
              <span className="text-neutral-600 dark:text-neutral-400">
                Saldo:{' '}
                <strong
                  className={`font-mono tabular-nums ${
                    (subscription?.balanceArs ?? 0) < 0
                      ? 'text-red-700 dark:text-red-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {formatArs(subscription?.balanceArs ?? 0)}
                </strong>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <a
              href={SUPPORT_WHATSAPP_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 border border-emerald-500/50 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 text-xs font-bold rounded-lg hover:bg-emerald-100 dark:hover:bg-emerald-950/50 transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>Soporte {SUPPORT_WHATSAPP_DISPLAY}</span>
            </a>

            {!isProPlan ? (
              <button
                type="button"
                onClick={() => openMercadoPagoCheckout('pro', subscription?.planType || 'mensual')}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 border border-amber-400/60 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-300 text-xs font-bold rounded-lg hover:bg-amber-100 dark:hover:bg-amber-950/50 transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Pasarme a Pro</span>
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => openMercadoPagoCheckout()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 bg-[#009EE3] text-white text-xs font-bold rounded-lg hover:bg-[#0089C7] transition-colors cursor-pointer"
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>Elegir plan / Pagar MP</span>
            </button>
            <button
              type="button"
              onClick={() => onPreviewMenu(menu.slug)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#D62300] text-white text-xs font-bold rounded-lg hover:bg-[#B91C00] transition-colors cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Ver mi menú QR</span>
            </button>
          </div>
        </div>

        {/* Free 10-Scan Trial Counter / Plan Status Banner */}
        <div
          className={`mt-5 p-4 rounded-xl border flex flex-col md:flex-row md:items-center justify-between gap-4 ${
            isActiveCurrentMonth
              ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800/50'
              : isTrialBlocked
                ? 'bg-red-50 dark:bg-red-950/40 border-red-300 dark:border-red-800/60'
                : 'bg-amber-50/80 dark:bg-amber-950/30 border-amber-200 dark:border-amber-700/50'
          }`}
        >
          {isActiveCurrentMonth ? (
            <>
              <div>
                <p className="text-sm font-bold text-emerald-900 dark:text-emerald-200">
                  Suscripción activa · Escaneadas ilimitadas este mes
                </p>
                <p className="text-xs text-emerald-800/80 dark:text-emerald-300/80 mt-0.5">
                  Tus clientes escanean el QR sin restricciones. Escaneos acumulados hasta hoy:{' '}
                  <strong className="font-mono">{scansUsed}</strong>.
                </p>
              </div>
              <span className="font-mono text-sm font-bold text-emerald-800 dark:text-emerald-300 tabular-nums shrink-0">
                {scansUsed} escaneos totales
              </span>
            </>
          ) : (
            <>
              <div className="flex-1 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p
                    className={`text-sm font-bold ${
                      isTrialBlocked
                        ? 'text-red-900 dark:text-red-200'
                        : 'text-amber-950 dark:text-amber-200'
                    }`}
                  >
                    {isTrialBlocked
                      ? 'QR bloqueado: completaste las 10 escaneadas gratis de prueba'
                      : `Prueba gratis: te quedan ${scansRemaining} de ${FREE_TRIAL_SCANS} escaneadas sin cargo`}
                  </p>
                  <span
                    className={`font-mono text-sm font-extrabold tabular-nums ${
                      isTrialBlocked
                        ? 'text-red-700 dark:text-red-300'
                        : 'text-[#D62300] dark:text-amber-400'
                    }`}
                  >
                    {scansRemaining} / {FREE_TRIAL_SCANS} restantes
                  </span>
                </div>

                <div className="w-full h-2.5 rounded-full bg-white/80 dark:bg-black/30 overflow-hidden border border-black/5 dark:border-white/10">
                  <div
                    className={`h-full transition-all ${
                      isTrialBlocked ? 'bg-red-600' : 'bg-[#D62300]'
                    }`}
                    style={{
                      width: `${Math.min(100, Math.round((scansUsed / FREE_TRIAL_SCANS) * 100))}%`,
                    }}
                  />
                </div>

                <p
                  className={`text-xs ${
                    isTrialBlocked
                      ? 'text-red-800 dark:text-red-300'
                      : 'text-amber-900/80 dark:text-amber-200/80'
                  }`}
                >
                  {isTrialBlocked
                    ? 'Ahora el QR muestra el aviso de bloqueo por renovación de cuota en lugar de tus platos. Elegí tu plan para reactivarlo.'
                    : `Usaste ${scansUsed} de ${FREE_TRIAL_SCANS} escaneadas. Al llegar a ${FREE_TRIAL_SCANS}, el QR mostrará un aviso de renovación de cuota hasta que elijas un plan.`}
                </p>
              </div>

              <button
                type="button"
                onClick={() => openMercadoPagoCheckout()}
                className="px-4 py-2.5 bg-[#D62300] text-white text-xs font-bold rounded-lg hover:bg-[#B91C00] transition-colors shrink-0 cursor-pointer"
              >
                {isTrialBlocked ? 'Elegir plan y desbloquear QR' : 'Elegir plan ahora'}
              </button>
            </>
          )}
        </div>

        {/* 12-Month Calendar Bar */}
        <div className="mt-6 pt-5 border-t border-neutral-100 dark:border-white/10">
          <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400 mb-2.5">
            Meses habilitados en {currentYear}
          </p>
          <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5">
            {yearMonths.map((m) => {
              const enabled = menu.enabledMonths?.includes(m.key);
              const isCurrent = m.key === currentMonthKey;
              return (
                <div
                  key={m.key}
                  className={`py-1.5 px-2 rounded-lg text-center text-xs font-medium border ${
                    enabled
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-700/50 text-emerald-800 dark:text-emerald-300'
                      : 'bg-neutral-50 dark:bg-[#141211] border-neutral-200 dark:border-white/10 text-neutral-400 dark:text-neutral-500'
                  } ${isCurrent ? 'ring-2 ring-[#D62300]/40' : ''}`}
                >
                  {m.shortLabel}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Workspace Tabs */}
      <div className="flex flex-wrap items-center gap-2 p-1 bg-neutral-200/70 dark:bg-[#1E1B19] border border-transparent dark:border-white/10 rounded-xl w-fit mb-8">
        <button
          type="button"
          onClick={() => setActiveTab('menu')}
          className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'menu'
              ? 'bg-white dark:bg-[#2C2724] text-neutral-900 dark:text-white shadow-sm'
              : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
          }`}
        >
          Menú, Fotos y Precios ({items.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('tema')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'tema'
              ? 'bg-white dark:bg-[#2C2724] text-neutral-900 dark:text-white shadow-sm'
              : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
          }`}
        >
          <Palette className="w-4 h-4 text-[#D62300] dark:text-amber-400" />
          <span>Tema y Fondo</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('qr')}
          className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'qr'
              ? 'bg-white dark:bg-[#2C2724] text-neutral-900 dark:text-white shadow-sm'
              : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
          }`}
        >
          Cartel QR
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('negocio')}
          className={`px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'negocio'
              ? 'bg-white dark:bg-[#2C2724] text-neutral-900 dark:text-white shadow-sm'
              : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
          }`}
        >
          Local y Plan
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('guia')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'guia'
              ? 'bg-white dark:bg-[#2C2724] text-neutral-900 dark:text-white shadow-sm'
              : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
          }`}
        >
          <BookOpen className="w-4 h-4 text-[#D62300] dark:text-amber-400" />
          <span>Guía y Soporte</span>
        </button>
      </div>

      {/* Tab 1: Menu & Prices */}
      {activeTab === 'menu' ? (
        <div className="space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-[#1E1B19] border border-neutral-200 dark:border-white/10 rounded-xl p-5">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={openNewItemModal}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#D62300] text-white text-sm font-bold rounded-lg hover:bg-[#B91C00] transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Agregar producto o combo</span>
              </button>

              <div className="flex items-center gap-2">
                <input
                  ref={newCategoryInputRef}
                  type="text"
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCategory();
                    }
                  }}
                  placeholder="Nueva categoría..."
                  className="px-3 py-2 text-sm bg-white dark:bg-[#141211] text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-white/15 rounded-lg w-44 focus:outline-none focus:border-[#D62300]"
                />
                <button
                  type="button"
                  disabled={savingCategory}
                  onClick={handleAddCategory}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-neutral-100 dark:bg-[#2A2522] text-neutral-800 dark:text-neutral-100 border border-neutral-300 dark:border-white/15 rounded-lg hover:bg-neutral-200 dark:hover:bg-[#352F2B] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{savingCategory ? 'Sumando...' : 'Sumar categoría'}</span>
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-3 md:pt-0 border-t md:border-t-0 border-neutral-100 dark:border-white/10">
              <TrendingUp className="w-4 h-4 text-neutral-500 dark:text-neutral-400 shrink-0" />
              <span className="text-xs text-neutral-600 dark:text-neutral-300 whitespace-nowrap">
                Subir todos:
              </span>
              <input
                type="number"
                value={bulkPercent}
                onChange={(e) => setBulkPercent(e.target.value)}
                className="w-16 px-2.5 py-1.5 text-sm font-mono bg-white dark:bg-[#141211] text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-white/15 rounded-lg text-center tabular-nums"
              />
              <span className="text-xs text-neutral-600 dark:text-neutral-300">%</span>
              <button
                type="button"
                disabled={saving || items.length === 0}
                onClick={handleBulkPriceAdjust}
                className="px-3 py-2 bg-[#181412] dark:bg-white text-white dark:text-[#181412] text-xs font-semibold rounded-lg hover:bg-neutral-800 dark:hover:bg-neutral-200 disabled:opacity-40 cursor-pointer whitespace-nowrap"
              >
                Aplicar aumento
              </button>
            </div>
          </div>

          {/* Interactive Categories Strip */}
          <div className="bg-white dark:bg-[#1E1B19] border border-neutral-200 dark:border-white/10 rounded-xl px-5 py-3.5 flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-neutral-500 dark:text-neutral-400 mr-1">
              Categorías ({menu.categories.length}):
            </span>
            <button
              type="button"
              onClick={() => setCategoryFilter('Todas')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                categoryFilter === 'Todas'
                  ? 'bg-[#D62300] text-white'
                  : 'bg-neutral-100 dark:bg-[#141211] text-neutral-700 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-[#2A2522]'
              }`}
            >
              Todas ({items.length})
            </button>
            {menu.categories.map((cat) => {
              const count = items.filter((it) => it.category === cat).length;
              const active = categoryFilter === cat;
              return (
                <div
                  key={cat}
                  className={`inline-flex items-center rounded-lg border text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[#181412] dark:bg-white text-white dark:text-[#181412] border-[#181412] dark:border-white'
                      : 'bg-neutral-50 dark:bg-[#141211] text-neutral-700 dark:text-neutral-200 border-neutral-200 dark:border-white/15'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
                    className="px-3 py-1.5 cursor-pointer"
                  >
                    {cat} ({count})
                  </button>
                  {menu.categories.length > 1 ? (
                    <button
                      type="button"
                      disabled={savingCategory}
                      onClick={() => handleRemoveCategory(cat)}
                      aria-label={`Quitar categoría ${cat}`}
                      title={`Quitar categoría "${cat}"`}
                      className={`pr-2 pl-0.5 py-1.5 hover:text-red-500 cursor-pointer ${
                        active ? 'text-white/75 dark:text-neutral-600' : 'text-neutral-400'
                      }`}
                    >
                      <X className="w-3 h-3" />
                    </button>
                  ) : null}
                </div>
              );
            })}
          </div>

          {filteredItems.length === 0 ? (
            <div className="bg-white dark:bg-[#1E1B19] border border-neutral-200 dark:border-white/10 rounded-2xl p-12 text-center">
              <UtensilsCrossed className="w-9 h-9 text-neutral-400 mx-auto mb-3" />
              <h2 className="font-display text-xl font-bold text-neutral-900 dark:text-white">
                {items.length === 0
                  ? 'Todavía no cargaste productos'
                  : `No hay productos en "${categoryFilter}"`}
              </h2>
              <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1 max-w-md mx-auto">
                {items.length === 0
                  ? 'Subí tu primer combo, burger, pizza, pancho o bebida con foto y precio. Aparece en tu QR al toque.'
                  : 'Agregá un producto en esta categoría o volvé a "Todas" para ver la lista completa.'}
              </p>
              <button
                type="button"
                onClick={openNewItemModal}
                className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 bg-[#D62300] text-white text-sm font-bold rounded-lg hover:bg-[#B91C00] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>
                  {items.length === 0
                    ? 'Cargar primer producto'
                    : `Cargar producto en ${categoryFilter}`}
                </span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredItems.map((item) => (
                <div
                  key={item.id}
                  className="bg-white dark:bg-[#1E1B19] border border-neutral-200 dark:border-white/10 rounded-xl overflow-hidden flex flex-col"
                >
                  <div className="aspect-[4/3] bg-neutral-100 dark:bg-[#141211] relative overflow-hidden">
                    {item.imageUrl ? (
                      <img
                        src={item.imageUrl}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-neutral-800 flex items-center justify-center text-white">
                        <UtensilsCrossed className="w-7 h-7 opacity-70" />
                      </div>
                    )}
                  </div>

                  <div className="p-4 flex-1 flex flex-col">
                    <div className="flex items-center justify-between gap-2 text-xs text-neutral-500 dark:text-neutral-400 mb-1">
                      <span>{item.category}</span>
                      <button
                        type="button"
                        onClick={() => handleToggleItemAvailability(item)}
                        className={`font-semibold cursor-pointer ${
                          item.available
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-red-700 dark:text-red-400'
                        }`}
                      >
                        {item.available ? 'Disponible' : 'Sin stock'}
                      </button>
                    </div>
                    <h3 className="font-display text-lg font-bold text-neutral-900 dark:text-white">
                      {item.name}
                    </h3>
                    <p className="text-xs text-neutral-600 dark:text-neutral-400 mt-1 line-clamp-2 flex-1">
                      {item.description}
                    </p>

                    <div className="mt-4 pt-3 border-t border-neutral-100 dark:border-white/10 flex items-center justify-between">
                      <span className="font-mono text-lg font-bold text-neutral-900 dark:text-white tabular-nums">
                        {formatArs(item.priceArs)}
                      </span>
                      <div className="flex items-center gap-1">
                        {isCustomPhotoUrl(item.imageUrl) ? (
                          <button
                            type="button"
                            onClick={() =>
                              downloadBackupPhoto(item.imageUrl, item.name).catch((err) =>
                                showMsg(
                                  'err',
                                  err instanceof Error
                                    ? err.message
                                    : 'No se pudo descargar la foto.',
                                ),
                              )
                            }
                            className="p-2 text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/10 rounded-lg cursor-pointer"
                            aria-label="Descargar foto"
                            title="Descargar respaldo de esta foto"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => openEditItemModal(item)}
                          className="p-2 text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 dark:hover:text-white hover:bg-neutral-100 dark:hover:bg-white/10 rounded-lg cursor-pointer"
                          aria-label="Editar producto"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteItem(item)}
                          className="p-2 text-neutral-500 dark:text-neutral-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg cursor-pointer"
                          aria-label="Eliminar producto"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : null}

      {/* Tab 2: Theme & Background Customizer */}
      {activeTab === 'tema' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={handleSaveThemeAndBg}
            className="lg:col-span-7 bg-white dark:bg-[#1E1B19] border border-neutral-200 dark:border-white/10 rounded-2xl p-6 sm:p-8 space-y-6"
          >
            <div>
              <h2 className="font-display text-2xl font-extrabold text-neutral-900 dark:text-white">
                Personalizá el tema y el fondo de tu menú
              </h2>
              <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-1">
                Elegí la paleta de colores, el estilo de fondo y la foto que ven tus clientes cuando
                escanean el QR.
              </p>
            </div>

            {/* Color Theme Picker */}
            <div>
              <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-2.5">
                1. Paleta de colores
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {Object.values(MENU_THEME_PRESETS).map((t) => {
                  const active = editTheme === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setEditTheme(t.id)}
                      className={`p-3.5 rounded-xl border-2 text-left flex items-center gap-3 transition-colors cursor-pointer ${
                        active
                          ? 'border-neutral-900 dark:border-white bg-neutral-50 dark:bg-white/10'
                          : 'border-neutral-200 dark:border-white/15'
                      }`}
                    >
                      <span
                        style={{ backgroundColor: t.primaryHex }}
                        className="w-7 h-7 rounded-lg shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-neutral-900 dark:text-white">
                          {t.name}
                        </p>
                        <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
                          {t.subtitle}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Background Mode Picker */}
            <div>
              <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300 mb-2.5">
                2. Estilo de fondo (Background)
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {MENU_BG_STYLES.map((bg) => {
                  const active = editBgStyle === bg.id;
                  return (
                    <button
                      key={bg.id}
                      type="button"
                      onClick={() => setEditBgStyle(bg.id)}
                      className={`p-3.5 rounded-xl border-2 text-left transition-colors cursor-pointer ${
                        active
                          ? 'border-[#D62300] bg-red-50/40 dark:bg-[#D62300]/15'
                          : 'border-neutral-200 dark:border-white/15'
                      }`}
                    >
                      <p className="text-sm font-bold text-neutral-900 dark:text-white">
                        {bg.name}
                      </p>
                      <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                        {bg.desc}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Background / Cover Photo Picker & Pro Custom Upload */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                <label className="block text-xs font-bold text-neutral-700 dark:text-neutral-300">
                  3. Foto de portada o fondo completo ({COVER_PRESETS.length} incluidas)
                </label>
                {isProPlan ? (
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-neutral-300 dark:border-white/15 rounded-lg text-xs font-semibold text-neutral-800 dark:text-neutral-100 hover:bg-neutral-50 dark:hover:bg-[#2A2522] cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{uploadingBg ? 'Subiendo...' : 'Subir fondo propio'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleBgPhotoUpload}
                      className="hidden"
                    />
                  </label>
                ) : (
                  <button
                    type="button"
                    onClick={() => openMercadoPagoCheckout('pro', subscription?.planType || 'mensual')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-amber-400/60 bg-amber-50 dark:bg-amber-950/30 rounded-lg text-xs font-semibold text-amber-900 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950/50 cursor-pointer"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    <span>Subir fondo propio (Plan Pro)</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-3">
                {COVER_PRESETS.map((c) => (
                  <button
                    key={c.url}
                    type="button"
                    onClick={() => setEditCover(c.url)}
                    className={`rounded-xl overflow-hidden border-2 text-left cursor-pointer ${
                      editCover === c.url
                        ? 'border-[#D62300]'
                        : 'border-neutral-200 dark:border-white/15'
                    }`}
                  >
                    <img
                      src={c.url}
                      alt={c.label}
                      referrerPolicy="no-referrer"
                      className="w-full h-16 object-cover"
                    />
                    <span className="block px-2 py-1 text-xs font-medium text-neutral-900 dark:text-neutral-100 bg-white dark:bg-[#141211] truncate">
                      {c.label}
                    </span>
                  </button>
                ))}
              </div>

              {isProPlan ? (
                <div className="flex items-center gap-2">
                  <ImagePlus className="w-4 h-4 text-neutral-400 shrink-0" />
                  <input
                    type="text"
                    value={editCover}
                    onChange={(e) => setEditCover(e.target.value)}
                    placeholder="O pegá la URL de una foto de fondo..."
                    className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-[#141211] text-neutral-900 dark:text-neutral-100 border border-neutral-200 dark:border-white/15 rounded-lg"
                  />
                </div>
              ) : null}
            </div>

            <div className="pt-2 flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={saving || uploadingBg}
                className="px-6 py-3 bg-[#D62300] text-white text-sm font-bold rounded-lg hover:bg-[#B91C00] disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'Guardando...' : 'Guardar apariencia del menú'}
              </button>
              <button
                type="button"
                onClick={() => onPreviewMenu(menu.slug)}
                className="px-4 py-3 border border-neutral-300 dark:border-white/15 text-neutral-800 dark:text-neutral-100 text-sm font-semibold rounded-lg hover:bg-neutral-50 dark:hover:bg-[#2A2522] cursor-pointer"
              >
                Abrir menú en vivo
              </button>
            </div>
          </form>

          {/* Live Phone Preview */}
          <div className="lg:col-span-5 bg-white dark:bg-[#1E1B19] border border-neutral-200 dark:border-white/10 rounded-2xl p-6">
            <p className="text-xs font-bold text-neutral-500 dark:text-neutral-400 mb-3">
              Vista previa en celular
            </p>
            <div
              className={`rounded-2xl border border-neutral-300 dark:border-white/15 overflow-hidden relative ${
                editBgStyle === 'oscuro' || editBgStyle === 'foto'
                  ? 'bg-[#141211] text-white'
                  : editBgStyle === 'trama'
                    ? 'bg-morfi-trama text-[#181412]'
                    : 'bg-[#F8F7F5] text-[#181412]'
              }`}
            >
              {editBgStyle === 'foto' ? (
                <img
                  src={editCover || HERO_BG_IMAGE}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover opacity-30 pointer-events-none"
                />
              ) : null}

              <div className="relative bg-[#181412] text-white p-5">
                <img
                  src={editCover || HERO_BG_IMAGE}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover opacity-50"
                />
                <div className="relative">
                  <p className="text-[11px] text-neutral-300">{menu.rubro}</p>
                  <p className="font-display text-xl font-extrabold">{menu.businessName}</p>
                </div>
              </div>

              <div className="relative p-4 space-y-3">
                <div className="flex gap-2">
                  <span
                    style={{ backgroundColor: previewTheme.primaryHex }}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold text-white"
                  >
                    Todos
                  </span>
                  <span
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border ${
                      editBgStyle === 'oscuro' || editBgStyle === 'foto'
                        ? 'border-white/15 bg-white/10 text-neutral-200'
                        : 'border-neutral-200 bg-white text-neutral-700'
                    }`}
                  >
                    Combos
                  </span>
                </div>

                <div
                  className={`rounded-xl border overflow-hidden ${
                    editBgStyle === 'oscuro' || editBgStyle === 'foto'
                      ? 'bg-[#1E1B19]/95 border-white/10'
                      : 'bg-white border-neutral-200'
                  }`}
                >
                  <img
                    src={items[0]?.imageUrl || GALLERY_PRESETS[0].url}
                    alt="Ejemplo"
                    referrerPolicy="no-referrer"
                    className="w-full h-28 object-cover"
                  />
                  <div className="p-3.5">
                    <p
                      style={{
                        color:
                          editBgStyle === 'oscuro' || editBgStyle === 'foto'
                            ? previewTheme.secondaryHex
                            : previewTheme.primaryHex,
                      }}
                      className="text-[11px] font-bold"
                    >
                      {items[0]?.category || 'Burgers & Combos'}
                    </p>
                    <p className="font-display text-base font-bold mt-0.5">
                      {items[0]?.name || 'Combo Doble Smash Cheddar'}
                    </p>
                    <div className="mt-3 flex items-center justify-between">
                      <span className="font-mono text-sm font-bold tabular-nums">
                        {formatArs(items[0]?.priceArs ?? 12500)}
                      </span>
                      <span
                        style={{ backgroundColor: previewTheme.primaryHex }}
                        className="px-3 py-1 rounded-md text-xs font-semibold text-white"
                      >
                        + Sumar
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {/* Tab 3: QR Studio */}
      {activeTab === 'qr' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 bg-[#181412] text-white rounded-2xl p-8 flex flex-col items-center text-center border border-transparent dark:border-white/10">
            <MorfiLogo variant="light" size="sm" />
            <p className="font-display text-2xl sm:text-3xl font-black tracking-tight text-white mt-4 uppercase">
              {qrHeadline.trim() || 'ESCANEÁ EL MENÚ'}
            </p>
            <h2 className="font-display text-lg font-bold text-amber-400 mt-1.5">
              {menu.businessName}
            </h2>
            <p className="text-xs text-neutral-400 mt-0.5 mb-5">{menu.neighborhood}</p>
            <QrCodeDisplay url={qrUrl} size={230} />
            <p className="mt-5 text-sm font-semibold">Apuntá con la cámara de tu celu</p>
            <p className="mt-1 text-xs text-neutral-400 font-mono break-all">{qrUrl}</p>
          </div>

          <div className="lg:col-span-7 bg-white dark:bg-[#1E1B19] border border-neutral-200 dark:border-white/10 rounded-2xl p-8 space-y-6">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-neutral-900 dark:text-white">
                Tu cartel QR listo para imprimir
              </h2>
              <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-2 leading-relaxed">
                Cada vez que cambiás un precio, agregás un combo o modificás el color de fondo,
                este mismo QR se actualiza solo. No hace falta volver a imprimirlo.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1.5">
                Título del cartel QR (se ve al imprimir o descargar)
              </label>
              <input
                type="text"
                maxLength={26}
                value={qrHeadline}
                onChange={(e) => setQrHeadline(e.target.value)}
                placeholder="ESCANEÁ EL MENÚ"
                className="w-full max-w-sm px-3.5 py-2.5 text-sm font-bold uppercase bg-white dark:bg-[#141211] text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-white/15 rounded-lg focus:outline-none focus:border-[#D62300]"
              />
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => {
                  saveGuideFlag(menu.slug, 'qrDownloaded', true);
                  downloadQrTableCardPng({
                    url: qrUrl,
                    businessName: menu.businessName,
                    neighborhood: menu.neighborhood,
                    slug: menu.slug,
                    accentHex: activeTheme.primaryHex,
                    headline: qrHeadline.trim() || 'ESCANEÁ EL MENÚ',
                  });
                }}
                className="inline-flex items-center gap-2 px-5 py-3 bg-[#D62300] text-white text-sm font-bold rounded-lg hover:bg-[#B91C00] transition-colors cursor-pointer"
              >
                <Download className="w-4 h-4" />
                <span>Descargar cartel QR (PNG)</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(qrUrl);
                  showMsg('ok', 'Enlace copiado.');
                }}
                className="inline-flex items-center gap-2 px-4 py-3 border border-neutral-300 dark:border-white/15 text-neutral-800 dark:text-neutral-100 text-sm font-semibold rounded-lg hover:bg-neutral-50 dark:hover:bg-[#2A2522] cursor-pointer"
              >
                <Copy className="w-4 h-4" />
                <span>Copiar enlace</span>
              </button>

              <button
                type="button"
                onClick={() => onPreviewMenu(menu.slug)}
                className="inline-flex items-center gap-2 px-4 py-3 border border-neutral-300 dark:border-white/15 text-neutral-800 dark:text-neutral-100 text-sm font-semibold rounded-lg hover:bg-neutral-50 dark:hover:bg-[#2A2522] cursor-pointer"
              >
                <QrCode className="w-4 h-4" />
                <span>Probar vista de cliente</span>
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* Tab 4: Local & Plan */}
      {activeTab === 'negocio' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <form
            onSubmit={handleSaveProfile}
            className="lg:col-span-7 bg-white dark:bg-[#1E1B19] border border-neutral-200 dark:border-white/10 rounded-2xl p-6 sm:p-8 space-y-5"
          >
            <h2 className="font-display text-xl font-bold text-neutral-900 dark:text-white">
              Datos del local
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                  Nombre
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#141211] text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-white/15 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                  Rubro
                </label>
                <input
                  type="text"
                  required
                  value={editRubro}
                  onChange={(e) => setEditRubro(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#141211] text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-white/15 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                  Dirección / Zona
                </label>
                <input
                  type="text"
                  required
                  value={editNeighborhood}
                  onChange={(e) => setEditNeighborhood(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#141211] text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-white/15 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                  Horarios
                </label>
                <input
                  type="text"
                  required
                  value={editHours}
                  onChange={(e) => setEditHours(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#141211] text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-white/15 rounded-lg"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                WhatsApp
              </label>
              <input
                type="text"
                value={editWhatsapp}
                onChange={(e) => setEditWhatsapp(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#141211] text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-white/15 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                Frase corta del local
              </label>
              <input
                type="text"
                value={editTagline}
                onChange={(e) => setEditTagline(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#141211] text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-white/15 rounded-lg"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 bg-[#181412] dark:bg-white text-white dark:text-[#181412] text-sm font-semibold rounded-lg hover:bg-neutral-800 dark:hover:bg-neutral-200 disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Guardando...' : 'Guardar datos'}
            </button>
          </form>

          <div className="lg:col-span-5 bg-white dark:bg-[#1E1B19] border border-neutral-200 dark:border-white/10 rounded-2xl p-6 sm:p-8 space-y-5 h-fit">
            <h2 className="font-display text-xl font-bold text-neutral-900 dark:text-white">
              Tu suscripción MENU QR PRO
            </h2>
            <div className="p-4 bg-neutral-50 dark:bg-[#141211] border border-neutral-200 dark:border-white/10 rounded-xl space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-neutral-600 dark:text-neutral-400">Saldo actual</span>
                <span className="font-mono font-bold tabular-nums text-neutral-900 dark:text-white">
                  {formatArs(subscription?.balanceArs ?? 0)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-600 dark:text-neutral-400">Total abonado</span>
                <span className="font-mono font-semibold tabular-nums text-neutral-900 dark:text-white">
                  {formatArs(subscription?.paidTotalArs ?? 0)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-neutral-600 dark:text-neutral-400">Correo titular</span>
                <span className="text-neutral-900 dark:text-neutral-100 truncate max-w-[190px]">
                  {subscription?.ownerEmail || user.email}
                </span>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <p className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-2">
                  Nivel de suscripción
                </p>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleSwitchPlan(subscription?.planType || 'mensual', 'basico')}
                    className={`p-3 rounded-xl border-2 text-left cursor-pointer ${
                      !isProPlan
                        ? 'border-[#D62300] bg-red-50/40 dark:bg-[#D62300]/15'
                        : 'border-neutral-200 dark:border-white/15'
                    }`}
                  >
                    <p className="text-sm font-bold text-neutral-900 dark:text-white">Plan Básico</p>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                      Fotos pre-cargadas · $10 mil/mes
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleSwitchPlan(subscription?.planType || 'mensual', 'pro')}
                    className={`p-3 rounded-xl border-2 text-left cursor-pointer ${
                      isProPlan
                        ? 'border-[#D62300] bg-red-50/40 dark:bg-[#D62300]/15'
                        : 'border-neutral-200 dark:border-white/15'
                    }`}
                  >
                    <p className="text-sm font-bold text-[#D62300] dark:text-amber-400">
                      Plan Pro
                    </p>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                      Tus propias fotos · $20 mil/mes
                    </p>
                  </button>
                </div>
              </div>

              <div className="space-y-2.5">
                <p className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  Modalidad de pago (12 meses pagás solo 10)
                </p>
                <button
                  type="button"
                  onClick={() => handleSwitchPlan('mensual')}
                  className={`w-full p-3.5 rounded-xl border-2 text-left cursor-pointer ${
                    subscription?.planType === 'mensual'
                      ? 'border-[#D62300] bg-red-50/40 dark:bg-[#D62300]/15'
                      : 'border-neutral-200 dark:border-white/15'
                  }`}
                >
                  <div className="flex justify-between items-center text-neutral-900 dark:text-white">
                    <span className="text-sm font-semibold">Pago Mensual</span>
                    <span className="font-mono text-sm font-bold tabular-nums">
                      {formatArs(getPlanRateArs(isProPlan ? 'pro' : 'basico', 'mensual'))}/mes
                    </span>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => handleSwitchPlan('anual')}
                  className={`w-full p-3.5 rounded-xl border-2 text-left cursor-pointer ${
                    subscription?.planType === 'anual'
                      ? 'border-[#D62300] bg-red-50/40 dark:bg-[#D62300]/15'
                      : 'border-neutral-200 dark:border-white/15'
                  }`}
                >
                  <div className="flex justify-between items-center text-neutral-900 dark:text-white">
                    <span className="text-sm font-semibold">Pack 12 Meses Juntos</span>
                    <span className="font-mono text-sm font-bold text-[#D62300] dark:text-amber-400 tabular-nums">
                      {formatArs(getPlanRateArs(isProPlan ? 'pro' : 'basico', 'anual'))}/año
                    </span>
                  </div>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-1">
                    Pagás solo 10 meses y tenés los 12 meses cubiertos
                  </p>
                </button>
              </div>

              <button
                type="button"
                onClick={() => openMercadoPagoCheckout()}
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 bg-[#009EE3] text-white text-sm font-bold rounded-xl hover:bg-[#0089C7] transition-colors cursor-pointer"
              >
                <CreditCard className="w-4 h-4" />
                <span>Pagar ahora con Mercado Pago</span>
              </button>

              {(() => {
                const customUrls = new Set<string>();
                if (isCustomPhotoUrl(menu.coverImage)) customUrls.add(menu.coverImage!);
                items.forEach((it) => {
                  if (isCustomPhotoUrl(it.imageUrl)) customUrls.add(it.imageUrl);
                });
                const customCount = customUrls.size;
                return (
                  <div className="pt-4 border-t border-neutral-200 dark:border-white/10 space-y-2.5">
                    <p className="text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                      Tus fotos propias ({customCount})
                    </p>
                    <p className="text-xs text-neutral-500 dark:text-neutral-400 leading-relaxed">
                      Se guardan en la nube (Cloudinary) para que cualquier cliente las vea desde su
                      celular al escanear tu QR y no las pierdas si cambiás de dispositivo.
                    </p>
                    <button
                      type="button"
                      disabled={downloadingPhotos || customCount === 0}
                      onClick={handleDownloadCustomPhotosBackup}
                      className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 border border-neutral-300 dark:border-white/15 bg-neutral-50 dark:bg-[#141211] text-neutral-800 dark:text-neutral-100 text-xs font-semibold rounded-xl hover:bg-neutral-100 dark:hover:bg-[#2A2522] disabled:opacity-45 transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>
                        {downloadingPhotos
                          ? 'Descargando respaldo...'
                          : customCount === 0
                            ? 'Sin fotos propias para respaldar'
                            : `Descargar respaldo de fotos (${customCount})`}
                      </span>
                    </button>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      ) : null}

      {/* Tab 5: Guía Interactiva y Soporte */}
      {activeTab === 'guia' ? (
        <InteractiveGuideHub
          mode="merchant_tab"
          businessName={menu.businessName}
          slug={menu.slug}
          itemsCount={items.length}
          isActiveCurrentMonth={isActiveCurrentMonth}
          isProPlan={isProPlan}
          scansUsed={scansUsed}
          onOpenTab={(tab) => setActiveTab(tab)}
          onAddFirstDish={() => {
            setActiveTab('menu');
            openNewItemModal();
          }}
          onPreviewMenu={onPreviewMenu}
          onOpenCheckout={(tier, plan) => openMercadoPagoCheckout(tier, plan)}
        />
      ) : null}

      {/* Item Add/Edit Modal */}
      {showItemModal ? (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1E1B19] border border-neutral-200 dark:border-white/10 w-full max-w-lg rounded-2xl p-6 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-neutral-200 dark:border-white/10">
              <h2 className="font-display text-xl font-bold text-neutral-900 dark:text-white">
                {editingItem ? 'Editar producto' : 'Nuevo producto o combo'}
              </h2>
              <button
                type="button"
                onClick={() => setShowItemModal(false)}
                className="p-1.5 text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveItem} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                  Nombre del producto o combo
                </label>
                <input
                  type="text"
                  required
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  placeholder="Ej. Combo Doble Cheddar + Papas"
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#141211] text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-white/15 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                    Precio (ARS)
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={itemPrice}
                    onChange={(e) => setItemPrice(e.target.value)}
                    placeholder="12500"
                    className="w-full px-3.5 py-2.5 text-sm font-mono bg-white dark:bg-[#141211] text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-white/15 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                    Categoría
                  </label>
                  <select
                    value={itemCategory}
                    onChange={(e) => setItemCategory(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm border border-neutral-300 dark:border-white/15 rounded-lg bg-white dark:bg-[#141211] text-neutral-900 dark:text-neutral-100"
                  >
                    {menu.categories.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                  Descripción rápida
                </label>
                <textarea
                  rows={2}
                  value={itemDesc}
                  onChange={(e) => setItemDesc(e.target.value)}
                  placeholder="Ej. Doble carne, cheddar, bacon y papas medianas..."
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#141211] text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-white/15 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                  Etiqueta corta (opcional)
                </label>
                <input
                  type="text"
                  value={itemHighlight}
                  onChange={(e) => setItemHighlight(e.target.value)}
                  placeholder="Ej. Promo del día / Sale con papas / Nuevo"
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#141211] text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-white/15 rounded-lg"
                />
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                  <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                    Foto del producto ({GALLERY_PRESETS.length} incluidas)
                  </label>

                  {isProPlan ? (
                    <label className="inline-flex items-center gap-2 px-3 py-1.5 border border-neutral-300 dark:border-white/15 rounded-lg text-xs font-semibold text-neutral-800 dark:text-neutral-100 hover:bg-neutral-50 dark:hover:bg-[#2A2522] cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploadingPhoto ? 'Subiendo...' : 'Subir foto propia'}</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                    </label>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        openMercadoPagoCheckout('pro', subscription?.planType || 'mensual')
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-amber-400/60 bg-amber-50 dark:bg-amber-950/30 rounded-lg text-xs font-semibold text-amber-900 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950/50 cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>Subir foto propia (Plan Pro)</span>
                    </button>
                  )}
                </div>

                {/* Filter Tabs for Pre-Loaded Gallery */}
                <div className="flex flex-wrap items-center gap-1.5 mb-2.5">
                  {(
                    ['Todas', 'Comidas Rápidas', 'Platos Típicos', 'Cafetería y Postres'] as const
                  ).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setGalleryTab(cat)}
                      className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                        galleryTab === cat
                          ? 'bg-[#D62300] text-white'
                          : 'bg-neutral-100 dark:bg-[#141211] text-neutral-600 dark:text-neutral-300 hover:bg-neutral-200 dark:hover:bg-[#2A2522]'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 max-h-48 overflow-y-auto pr-1 mb-3">
                  {GALLERY_PRESETS.filter(
                    (g) => galleryTab === 'Todas' || g.category === galleryTab,
                  ).map((g) => (
                    <button
                      key={g.url}
                      type="button"
                      onClick={() => setItemImage(g.url)}
                      className={`rounded-lg overflow-hidden border-2 text-left cursor-pointer ${
                        itemImage === g.url
                          ? 'border-[#D62300]'
                          : 'border-neutral-200 dark:border-white/15'
                      }`}
                    >
                      <img
                        src={g.url}
                        alt={g.label}
                        referrerPolicy="no-referrer"
                        className="w-full h-14 object-cover"
                      />
                      <span className="block px-1.5 py-1 text-[10px] font-medium text-neutral-800 dark:text-neutral-200 bg-white dark:bg-[#141211] truncate">
                        {g.label}
                      </span>
                    </button>
                  ))}
                </div>

                {isProPlan ? (
                  <div className="flex items-center gap-2">
                    <ImagePlus className="w-4 h-4 text-neutral-400 shrink-0" />
                    <input
                      type="text"
                      value={itemImage}
                      onChange={(e) => setItemImage(e.target.value)}
                      placeholder="URL de imagen propia..."
                      className="w-full px-3 py-2 text-xs font-mono bg-white dark:bg-[#141211] text-neutral-900 dark:text-neutral-100 border border-neutral-200 dark:border-white/15 rounded-lg"
                    />
                  </div>
                ) : (
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    En Plan Básico tenés {GALLERY_PRESETS.length} fotos listas. ¿Querés subir fotos
                    sacadas por vos? Pasate al <strong>Plan Pro ($20.000/mes)</strong>.
                  </p>
                )}
              </div>

              <label className="flex items-center gap-2.5 text-sm text-neutral-800 dark:text-neutral-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={itemAvailable}
                  onChange={(e) => setItemAvailable(e.target.checked)}
                  className="w-4 h-4 accent-[#D62300]"
                />
                <span>Disponible hoy</span>
              </label>

              <div className="pt-3 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowItemModal(false)}
                  className="px-4 py-2.5 border border-neutral-300 dark:border-white/15 text-neutral-800 dark:text-neutral-200 text-sm font-medium rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving || uploadingPhoto}
                  className="px-5 py-2.5 bg-[#D62300] text-white text-sm font-bold rounded-lg hover:bg-[#B91C00] disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Guardando...' : editingItem ? 'Guardar cambios' : 'Agregar al menú'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Mercado Pago Checkout & Upgrade Modal */}
      {showPayReport ? (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1E1B19] border border-neutral-200 dark:border-white/10 w-full max-w-lg rounded-2xl p-6 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200 dark:border-white/10">
              <div>
                <h3 className="font-display text-lg font-bold text-neutral-900 dark:text-white">
                  Pagar suscripción con Mercado Pago
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Elegí Plan Básico o Plan Pro (fotos propias) y aboná directo con Mercado Pago.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowPayReport(false)}
                className="p-1 text-neutral-500 dark:text-neutral-400 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              {/* Plan Tier Selector inside Checkout */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setCheckoutTier('basico');
                    const r = getPlanRateArs('basico', checkoutPlan);
                    setPayAmount(String(r));
                    setPayNote(
                      `Mercado Pago · Plan Básico (${checkoutPlan === 'anual' ? '12 meses' : 'Mensual'})`,
                    );
                  }}
                  className={`p-3 rounded-xl border-2 text-left cursor-pointer ${
                    checkoutTier === 'basico'
                      ? 'border-[#D62300] bg-red-50/40 dark:bg-[#D62300]/15'
                      : 'border-neutral-200 dark:border-white/15'
                  }`}
                >
                  <p className="text-xs font-bold text-neutral-900 dark:text-white">Plan Básico</p>
                  <p className="font-mono text-sm font-bold text-neutral-900 dark:text-white mt-0.5 tabular-nums">
                    $10.000/mes · $100.000/año
                  </p>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    {GALLERY_PRESETS.length} fotos pre-cargadas
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCheckoutTier('pro');
                    const r = getPlanRateArs('pro', checkoutPlan);
                    setPayAmount(String(r));
                    setPayNote(
                      `Mercado Pago · Plan Pro (${checkoutPlan === 'anual' ? '12 meses' : 'Mensual'})`,
                    );
                  }}
                  className={`p-3 rounded-xl border-2 text-left cursor-pointer ${
                    checkoutTier === 'pro'
                      ? 'border-[#D62300] bg-red-50/40 dark:bg-[#D62300]/15'
                      : 'border-neutral-200 dark:border-white/15'
                  }`}
                >
                  <p className="text-xs font-bold text-[#D62300] dark:text-amber-400">
                    Plan Pro (Fotos propias)
                  </p>
                  <p className="font-mono text-sm font-bold text-neutral-900 dark:text-white mt-0.5 tabular-nums">
                    $20.000/mes · $200.000/año
                  </p>
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    Subís tus fotos · 12m pagás 10
                  </p>
                </button>
              </div>

              {/* Monthly vs Annual Toggle */}
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setCheckoutPlan('mensual');
                    const r = getPlanRateArs(checkoutTier, 'mensual');
                    setPayAmount(String(r));
                    setPayNote(
                      `Mercado Pago · Plan ${checkoutTier === 'pro' ? 'Pro' : 'Básico'} (Mensual)`,
                    );
                  }}
                  className={`px-3 py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                    checkoutPlan === 'mensual'
                      ? 'bg-[#181412] dark:bg-white text-white dark:text-[#181412] border-[#181412] dark:border-white'
                      : 'border-neutral-300 dark:border-white/15 text-neutral-700 dark:text-neutral-300'
                  }`}
                >
                  1 Mes ({formatArs(getPlanRateArs(checkoutTier, 'mensual'))})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCheckoutPlan('anual');
                    const r = getPlanRateArs(checkoutTier, 'anual');
                    setPayAmount(String(r));
                    setPayNote(
                      `Mercado Pago · Plan ${checkoutTier === 'pro' ? 'Pro' : 'Básico'} (12 meses pagás 10)`,
                    );
                  }}
                  className={`px-3 py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                    checkoutPlan === 'anual'
                      ? 'bg-[#181412] dark:bg-white text-white dark:text-[#181412] border-[#181412] dark:border-white'
                      : 'border-neutral-300 dark:border-white/15 text-neutral-700 dark:text-neutral-300'
                  }`}
                >
                  12 Meses ({formatArs(getPlanRateArs(checkoutTier, 'anual'))})
                </button>
              </div>

              {/* Mercado Pago Direct Payment Card */}
              {(() => {
                const configuredLink =
                  checkoutTier === 'pro'
                    ? checkoutPlan === 'anual'
                      ? billingSettings.mpLinkProAnnual
                      : billingSettings.mpLinkProMonthly
                    : checkoutPlan === 'anual'
                      ? billingSettings.mpLinkBasicAnnual
                      : billingSettings.mpLinkBasicMonthly;
                const checkoutHref =
                  mpDynamicUrl ||
                  (isValidSafeHttpsUrl(configuredLink) ? configuredLink.trim() : '');

                return (
                  <div className="p-4 rounded-xl bg-sky-50/70 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800/50 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-sky-900 dark:text-sky-200">
                        Mercado Pago · Total a abonar
                      </span>
                      <span className="font-mono text-lg font-bold text-sky-950 dark:text-white tabular-nums">
                        {formatArs(getPlanRateArs(checkoutTier, checkoutPlan))}
                      </span>
                    </div>

                    {mpLoadingUrl ? (
                      <p className="text-xs text-sky-800 dark:text-sky-300">
                        Preparando checkout automático de Mercado Pago...
                      </p>
                    ) : checkoutHref ? (
                      <div className="space-y-2.5">
                        <a
                          href={checkoutHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => {
                            mpOpenedCheckoutRef.current = true;
                          }}
                          className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 bg-[#009EE3] text-white text-sm font-bold rounded-lg hover:bg-[#0089C7] transition-colors"
                        >
                          <CreditCard className="w-4 h-4" />
                          <span>Pagar ahora con Mercado Pago</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>

                        {mpApiConfigured ? (
                          <>
                            <button
                              type="button"
                              disabled={verifyingMp}
                              onClick={() =>
                                verifyAndActivateMercadoPagoPayment({ silentNotFound: false })
                              }
                              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-emerald-700 text-white text-xs font-bold rounded-lg hover:bg-emerald-800 disabled:opacity-60 transition-colors cursor-pointer"
                            >
                              <RefreshCw
                                className={`w-3.5 h-3.5 ${verifyingMp ? 'animate-spin' : ''}`}
                              />
                              <span>
                                {verifyingMp
                                  ? 'Verificando pago con Mercado Pago...'
                                  : 'Ya pagué · Verificar y activar al instante'}
                              </span>
                            </button>
                            <p className="text-[11px] text-sky-900/80 dark:text-sky-200/80 leading-relaxed">
                              Al aprobarse el pago en Mercado Pago, tu suscripción y tu menú QR se
                              activan automáticamente sin esperar aprobación manual.
                            </p>
                          </>
                        ) : null}
                      </div>
                    ) : null}

                    {billingSettings.mpAlias || billingSettings.mpCvu ? (
                      <div className="pt-2 border-t border-sky-200/80 dark:border-sky-800/40 text-xs space-y-1.5">
                        <p className="text-sky-900 dark:text-sky-200 font-semibold">
                          {billingSettings.mpOwnerName || 'Cuenta Mercado Pago (Transferencia)'}
                        </p>
                        {billingSettings.mpAlias ? (
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sky-800 dark:text-sky-300">
                              Alias:{' '}
                              <strong className="font-mono select-all">
                                {billingSettings.mpAlias}
                              </strong>
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(billingSettings.mpAlias);
                                showMsg('ok', 'Alias de Mercado Pago copiado.');
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 bg-white dark:bg-[#141211] border border-sky-300 dark:border-sky-700 rounded text-[11px] font-semibold text-sky-900 dark:text-sky-200 cursor-pointer"
                            >
                              <Copy className="w-3 h-3" />
                              Copiar
                            </button>
                          </div>
                        ) : null}
                        {billingSettings.mpCvu ? (
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sky-800 dark:text-sky-300">
                              CVU:{' '}
                              <strong className="font-mono select-all">
                                {billingSettings.mpCvu}
                              </strong>
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard.writeText(billingSettings.mpCvu);
                                showMsg('ok', 'CVU de Mercado Pago copiado.');
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 bg-white dark:bg-[#141211] border border-sky-300 dark:border-sky-700 rounded text-[11px] font-semibold text-sky-900 dark:text-sky-200 cursor-pointer"
                            >
                              <Copy className="w-3 h-3" />
                              Copiar
                            </button>
                          </div>
                        ) : null}
                      </div>
                    ) : !checkoutHref ? (
                      <p className="text-xs text-sky-900 dark:text-sky-200">
                        Transferí a la cuenta de Mercado Pago del administrador e informá el
                        comprobante abajo para activar tu plan.
                      </p>
                    ) : null}
                  </div>
                );
              })()}

              {/* Manual Transfer Receipt Toggle (Alias / CVU fallback) */}
              {mpApiConfigured && !showManualNoticeForm ? (
                <div className="pt-2 border-t border-neutral-200 dark:border-white/10 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setShowManualNoticeForm(true)}
                    className="text-xs font-semibold text-neutral-600 dark:text-neutral-300 hover:underline cursor-pointer"
                  >
                    ¿Transferiste por Alias/CVU? Informar comprobante manual
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowPayReport(false)}
                    className="px-4 py-2 text-xs font-semibold border border-neutral-300 dark:border-white/15 text-neutral-800 dark:text-neutral-200 rounded-lg cursor-pointer"
                  >
                    Cerrar
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={handleReportPayment}
                  className="pt-3 border-t border-neutral-200 dark:border-white/10 space-y-3"
                >
                  <p className="text-xs font-bold text-neutral-800 dark:text-neutral-200">
                    ¿Transferiste por Alias / CVU? Informá tu comprobante para revisión:
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 mb-1">
                        Monto abonado (ARS)
                      </label>
                      <input
                        type="number"
                        required
                        min={1}
                        value={payAmount}
                        onChange={(e) => setPayAmount(e.target.value)}
                        className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-[#141211] text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-white/15 rounded-lg"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-neutral-600 dark:text-neutral-400 mb-1">
                        Nº operación / Comprobante
                      </label>
                      <input
                        type="text"
                        required
                        value={payNote}
                        onChange={(e) => setPayNote(e.target.value)}
                        placeholder="Ej. Transferencia #123456"
                        className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141211] text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-white/15 rounded-lg"
                      />
                    </div>
                  </div>
                  <div className="flex justify-end gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setShowPayReport(false)}
                      className="px-4 py-2 text-sm border border-neutral-300 dark:border-white/15 text-neutral-800 dark:text-neutral-200 rounded-lg cursor-pointer"
                    >
                      Cerrar
                    </button>
                    <button
                      type="submit"
                      disabled={saving}
                      className="px-4 py-2 bg-[#D62300] text-white text-sm font-bold rounded-lg hover:bg-[#B91C00] cursor-pointer"
                    >
                      {saving ? 'Enviando...' : 'Informar comprobante manual'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
