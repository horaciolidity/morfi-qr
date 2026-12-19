import React, { useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  AlertTriangle,
  CalendarCheck,
  CheckCircle2,
  CreditCard,
  DollarSign,
  ExternalLink,
  Mail,
  Megaphone,
  PauseCircle,
  Printer,
  Save,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { PromoFlyerKit } from './PromoFlyerKit';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  BASIC_ANNUAL_RATE_ARS,
  BASIC_MONTHLY_RATE_ARS,
  BillingSettingsDoc,
  DEFAULT_BILLING_SETTINGS,
  formatArs,
  getConsecutiveMonthKeys,
  getCurrentMonthKey,
  getPlanRateArs,
  getYearMonthKeys,
  isValidSafeHttpsUrl,
  PaymentRecordDoc,
  PlanTier,
  PRO_ANNUAL_RATE_ARS,
  PRO_MONTHLY_RATE_ARS,
  SubscriptionDoc,
  SUPERADMIN_EMAIL,
  SystemAnnouncementDoc,
} from '../types/morfi';

interface SuperAdminPanelProps {
  user: User | null;
  onPreviewMenu: (slug: string) => void;
}

type AdminFilter = 'todos' | 'habilitados' | 'deshabilitados' | 'deuda' | 'pro';

export const SuperAdminPanel: React.FC<SuperAdminPanelProps> = ({ user, onPreviewMenu }) => {
  const [subscribers, setSubscribers] = useState<SubscriptionDoc[]>([]);
  const [pendingPayments, setPendingPayments] = useState<PaymentRecordDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [filter, setFilter] = useState<AdminFilter>('todos');
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());

  // Mercado Pago Config
  const [showMpConfig, setShowMpConfig] = useState(false);
  const [mpConfig, setMpConfig] = useState<BillingSettingsDoc>(DEFAULT_BILLING_SETTINGS);
  const [savingMp, setSavingMp] = useState(false);

  // Balance / Payment Modal
  const [ledgerTarget, setLedgerTarget] = useState<SubscriptionDoc | null>(null);
  const [ledgerAmount, setLedgerAmount] = useState('10000');
  const [ledgerAction, setLedgerAction] = useState<'pago' | 'cargo' | 'saldo'>('pago');
  const [ledgerNote, setLedgerNote] = useState('Pago mensual acreditado');

  // Reject Order Modal
  const [rejectTarget, setRejectTarget] = useState<PaymentRecordDoc | null>(null);
  const [rejectReason, setRejectReason] = useState('Comprobante no verificado o no acreditado');

  // Delete Merchant Account Modal
  const [deleteTarget, setDeleteTarget] = useState<SubscriptionDoc | null>(null);

  // System Broadcast Composer
  const [showBroadcast, setShowBroadcast] = useState(false);
  const [savingBroadcast, setSavingBroadcast] = useState(false);
  const [activeBroadcast, setActiveBroadcast] = useState<SystemAnnouncementDoc | null>(null);
  const [bcTitle, setBcTitle] = useState('Actualización del sistema');
  const [bcMessage, setBcMessage] = useState('');
  const [bcAudience, setBcAudience] = useState<'all' | 'selected'>('all');
  const [bcTargetUids, setBcTargetUids] = useState<string[]>([]);
  const [bcShowRefresh, setBcShowRefresh] = useState(true);

  // Commercial Flyers Kit
  const [showFlyers, setShowFlyers] = useState(false);

  const isSuperAdmin =
    Boolean(user?.emailVerified) && user?.email?.toLowerCase() === SUPERADMIN_EMAIL.toLowerCase();

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const showMsg = (type: 'ok' | 'err', text: string) => setToast({ type, text });

  const loadAdminData = async () => {
    if (!isSuperAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      try {
        const subsSnap = await getDocs(query(collection(db, 'subscriptions'), limit(100)));
        const list = subsSnap.docs
          .map((d) => d.data() as SubscriptionDoc)
          .sort((a, b) => a.businessName.localeCompare(b.businessName));
        setSubscribers(list);
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'subscriptions');
      }

      try {
        const pendingQ = query(
          collection(db, 'payment_notices'),
          where('status', '==', 'pendiente'),
          limit(50),
        );
        const pendingSnap = await getDocs(pendingQ);
        setPendingPayments(
          pendingSnap.docs.map((d) => ({ id: d.id, ...(d.data() as PaymentRecordDoc) })),
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'payment_notices');
      }

      try {
        const mpSnap = await getDoc(doc(db, 'app_settings', 'billing'));
        if (mpSnap.exists()) {
          setMpConfig({
            ...DEFAULT_BILLING_SETTINGS,
            ...(mpSnap.data() as Partial<BillingSettingsDoc>),
          });
        }
      } catch {
        // Not configured yet
      }

      try {
        const bcSnap = await getDoc(doc(db, 'system_announcements', 'active'));
        if (bcSnap.exists()) {
          setActiveBroadcast(bcSnap.data() as SystemAnnouncementDoc);
        } else {
          setActiveBroadcast(null);
        }
      } catch {
        // No active announcement yet
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminData();
  }, [isSuperAdmin]);

  const handleSaveMpConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;
    const linksToCheck = [
      mpConfig.mpLinkBasicMonthly,
      mpConfig.mpLinkBasicAnnual,
      mpConfig.mpLinkProMonthly,
      mpConfig.mpLinkProAnnual,
    ];
    for (const lnk of linksToCheck) {
      if (lnk.trim() && !isValidSafeHttpsUrl(lnk.trim())) {
        showMsg('err', 'Los links de pago de Mercado Pago deben comenzar con https://');
        return;
      }
    }
    setSavingMp(true);
    try {
      await setDoc(doc(db, 'app_settings', 'billing'), {
        mpOwnerName: mpConfig.mpOwnerName.trim().slice(0, 100),
        mpAlias: mpConfig.mpAlias.trim().slice(0, 80),
        mpCvu: mpConfig.mpCvu.trim().slice(0, 40),
        mpLinkBasicMonthly: mpConfig.mpLinkBasicMonthly.trim().slice(0, 300),
        mpLinkBasicAnnual: mpConfig.mpLinkBasicAnnual.trim().slice(0, 300),
        mpLinkProMonthly: mpConfig.mpLinkProMonthly.trim().slice(0, 300),
        mpLinkProAnnual: mpConfig.mpLinkProAnnual.trim().slice(0, 300),
        updatedAt: serverTimestamp(),
      });
      showMsg('ok', 'Datos y links de Mercado Pago guardados para todos los comercios.');
      setShowMpConfig(false);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'app_settings/billing');
    } finally {
      setSavingMp(false);
    }
  };

  const toggleBroadcastTarget = (uid: string) => {
    setBcTargetUids((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid].slice(0, 100),
    );
  };

  const handlePublishBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin) return;
    const cleanTitle = bcTitle.trim().slice(0, 100);
    const cleanMsg = bcMessage.trim().slice(0, 600);
    if (!cleanTitle || !cleanMsg) {
      showMsg('err', 'Completá el título y el mensaje del aviso.');
      return;
    }
    if (bcAudience === 'selected' && bcTargetUids.length === 0) {
      showMsg('err', 'Seleccioná al menos un usuario para enviar el aviso.');
      return;
    }

    setSavingBroadcast(true);
    try {
      const payload: SystemAnnouncementDoc = {
        broadcastId: `bc_${Date.now()}`,
        title: cleanTitle,
        message: cleanMsg,
        audience: bcAudience,
        targetOwnerIds: bcAudience === 'selected' ? bcTargetUids.slice(0, 100) : [],
        active: true,
        showRefreshButton: bcShowRefresh,
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'system_announcements', 'active'), payload);
      setActiveBroadcast(payload);
      setBcMessage('');
      setShowBroadcast(false);
      showMsg(
        'ok',
        bcAudience === 'all'
          ? 'Aviso masivo enviado. Le aparecerá una vez a cada usuario.'
          : `Aviso enviado a ${bcTargetUids.length} usuario${bcTargetUids.length === 1 ? '' : 's'} seleccionado${bcTargetUids.length === 1 ? '' : 's'}.`,
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'system_announcements/active');
    } finally {
      setSavingBroadcast(false);
    }
  };

  const handleDeactivateBroadcast = async () => {
    if (!isSuperAdmin || !activeBroadcast) return;
    setSavingBroadcast(true);
    try {
      const updated: SystemAnnouncementDoc = {
        ...activeBroadcast,
        active: false,
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'system_announcements', 'active'), updated);
      setActiveBroadcast(updated);
      showMsg('ok', 'Aviso global desactivado.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'system_announcements/active');
    } finally {
      setSavingBroadcast(false);
    }
  };

  const handleToggleTier = async (sub: SubscriptionDoc) => {
    const currentTier: PlanTier = sub.planTier || 'basico';
    const nextTier: PlanTier = currentTier === 'pro' ? 'basico' : 'pro';
    const monthlyRate = nextTier === 'pro' ? PRO_MONTHLY_RATE_ARS : BASIC_MONTHLY_RATE_ARS;
    const annualRate = nextTier === 'pro' ? PRO_ANNUAL_RATE_ARS : BASIC_ANNUAL_RATE_ARS;
    setBusyId(sub.merchantId);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'subscriptions', sub.merchantId), {
        planTier: nextTier,
        monthlyRateArs: monthlyRate,
        annualRateArs: annualRate,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      setSubscribers((prev) =>
        prev.map((s) =>
          s.merchantId === sub.merchantId
            ? {
                ...s,
                planTier: nextTier,
                monthlyRateArs: monthlyRate,
                annualRateArs: annualRate,
              }
            : s,
        ),
      );
      showMsg(
        'ok',
        `${sub.businessName} ahora está en Plan ${nextTier === 'pro' ? 'Pro (fotos propias)' : 'Básico'}.`,
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `subscriptions/${sub.merchantId}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleGlobalEnabled = async (sub: SubscriptionDoc) => {
    const nextEnabled = !sub.isEnabled;
    setBusyId(sub.merchantId);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'subscriptions', sub.merchantId), {
        isEnabled: nextEnabled,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'menus', sub.merchantId), {
        isEnabled: nextEnabled,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();

      setSubscribers((prev) =>
        prev.map((s) => (s.merchantId === sub.merchantId ? { ...s, isEnabled: nextEnabled } : s)),
      );
      showMsg(
        'ok',
        `${sub.businessName}: ${nextEnabled ? 'Habilitado manualmente' : 'Deshabilitado manualmente'}.`,
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `subscriptions/${sub.merchantId}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleMonth = async (sub: SubscriptionDoc, monthKey: string) => {
    const current = Array.isArray(sub.enabledMonths) ? sub.enabledMonths : [];
    const exists = current.includes(monthKey);
    const nextMonths = exists
      ? current.filter((m) => m !== monthKey)
      : [...current, monthKey].sort().slice(0, 24);

    setBusyId(sub.merchantId);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'subscriptions', sub.merchantId), {
        enabledMonths: nextMonths,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'menus', sub.merchantId), {
        enabledMonths: nextMonths,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();

      setSubscribers((prev) =>
        prev.map((s) =>
          s.merchantId === sub.merchantId ? { ...s, enabledMonths: nextMonths } : s,
        ),
      );
      showMsg(
        'ok',
        `${sub.businessName} · ${monthKey} ${exists ? 'deshabilitado' : 'habilitado'}.`,
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `subscriptions/${sub.merchantId}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleEnableFullYear = async (sub: SubscriptionDoc) => {
    const allYear = getYearMonthKeys(selectedYear).map((m) => m.key);
    const merged = Array.from(new Set([...(sub.enabledMonths || []), ...allYear]))
      .sort()
      .slice(0, 24);

    setBusyId(sub.merchantId);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'subscriptions', sub.merchantId), {
        isEnabled: true,
        enabledMonths: merged,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'menus', sub.merchantId), {
        isEnabled: true,
        enabledMonths: merged,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();

      setSubscribers((prev) =>
        prev.map((s) =>
          s.merchantId === sub.merchantId ? { ...s, isEnabled: true, enabledMonths: merged } : s,
        ),
      );
      showMsg('ok', `${sub.businessName}: 12 meses de ${selectedYear} habilitados.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `subscriptions/${sub.merchantId}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleDisableYearMonths = async (sub: SubscriptionDoc) => {
    const yearPrefix = `${selectedYear}-`;
    const nextMonths = (sub.enabledMonths || []).filter((m) => !m.startsWith(yearPrefix));
    setBusyId(sub.merchantId);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'subscriptions', sub.merchantId), {
        enabledMonths: nextMonths,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'menus', sub.merchantId), {
        enabledMonths: nextMonths,
        updatedAt: serverTimestamp(),
      });
      await batch.commit();

      setSubscribers((prev) =>
        prev.map((s) =>
          s.merchantId === sub.merchantId ? { ...s, enabledMonths: nextMonths } : s,
        ),
      );
      showMsg('ok', `${sub.businessName}: meses de ${selectedYear} deshabilitados.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `subscriptions/${sub.merchantId}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleApplyLedger = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ledgerTarget) return;
    const amt = Number(ledgerAmount);
    if (Number.isNaN(amt)) return;

    setBusyId(ledgerTarget.merchantId);
    try {
      let nextBalance = ledgerTarget.balanceArs;
      let nextPaid = ledgerTarget.paidTotalArs;
      let recordType: PaymentRecordDoc['type'] = 'pago_recibido';
      let delta = amt;

      if (ledgerAction === 'pago') {
        nextBalance = ledgerTarget.balanceArs + amt;
        nextPaid = ledgerTarget.paidTotalArs + Math.max(0, amt);
        recordType = 'pago_recibido';
      } else if (ledgerAction === 'cargo') {
        nextBalance = ledgerTarget.balanceArs - Math.abs(amt);
        recordType =
          Math.abs(amt) === BASIC_ANNUAL_RATE_ARS || Math.abs(amt) === PRO_ANNUAL_RATE_ARS
            ? 'cargo_anual'
            : 'cargo_mensual';
        delta = -Math.abs(amt);
      } else {
        nextBalance = amt;
        recordType = 'ajuste';
      }

      const batch = writeBatch(db);
      batch.update(doc(db, 'subscriptions', ledgerTarget.merchantId), {
        balanceArs: Math.round(nextBalance),
        paidTotalArs: Math.round(nextPaid),
        updatedAt: serverTimestamp(),
      });
      const payId = `adm_${Date.now()}`;
      batch.set(doc(db, 'subscriptions', ledgerTarget.merchantId, 'payments', payId), {
        merchantId: ledgerTarget.merchantId,
        ownerId: ledgerTarget.ownerId,
        amountArs: Math.round(delta),
        type: recordType,
        monthKey: getCurrentMonthKey(),
        note: ledgerNote.trim().slice(0, 200) || 'Movimiento administrativo',
        status: 'acreditado',
        createdAt: serverTimestamp(),
      });

      await batch.commit();
      setSubscribers((prev) =>
        prev.map((s) =>
          s.merchantId === ledgerTarget.merchantId
            ? { ...s, balanceArs: Math.round(nextBalance), paidTotalArs: Math.round(nextPaid) }
            : s,
        ),
      );
      showMsg('ok', `Saldo actualizado para ${ledgerTarget.businessName}.`);
      setLedgerTarget(null);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `subscriptions/${ledgerTarget.merchantId}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleApprovePendingPayment = async (p: PaymentRecordDoc) => {
    if (!isSuperAdmin || !p.id) return;
    const sub = subscribers.find((s) => s.merchantId === p.merchantId);
    if (!sub) return;

    setBusyId(p.id);
    try {
      const isProPayment =
        p.amountArs === PRO_MONTHLY_RATE_ARS ||
        p.amountArs === PRO_ANNUAL_RATE_ARS ||
        p.note.toLowerCase().includes('plan pro');
      const nextTier: PlanTier = isProPayment ? 'pro' : sub.planTier || 'basico';
      const nextPlanType =
        p.amountArs === BASIC_ANNUAL_RATE_ARS || p.amountArs === PRO_ANNUAL_RATE_ARS
          ? 'anual'
          : sub.planType;
      const monthsToAdd = getConsecutiveMonthKeys(nextPlanType === 'anual' ? 12 : 1);
      const nextMonths = Array.from(new Set([...(sub.enabledMonths || []), ...monthsToAdd]))
        .sort()
        .slice(-24);
      const monthlyRate = nextTier === 'pro' ? PRO_MONTHLY_RATE_ARS : BASIC_MONTHLY_RATE_ARS;
      const annualRate = nextTier === 'pro' ? PRO_ANNUAL_RATE_ARS : BASIC_ANNUAL_RATE_ARS;
      const nextBalance = sub.balanceArs < 0 ? Math.min(0, sub.balanceArs + p.amountArs) : sub.balanceArs;

      const batch = writeBatch(db);
      batch.update(doc(db, 'payment_notices', p.id), {
        status: 'acreditado',
      });
      batch.update(doc(db, 'subscriptions', p.merchantId), {
        planTier: nextTier,
        planType: nextPlanType,
        monthlyRateArs: monthlyRate,
        annualRateArs: annualRate,
        balanceArs: nextBalance,
        paidTotalArs: sub.paidTotalArs + p.amountArs,
        isEnabled: true,
        enabledMonths: nextMonths,
        updatedAt: serverTimestamp(),
      });
      batch.update(doc(db, 'menus', p.merchantId), {
        isEnabled: true,
        enabledMonths: nextMonths,
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      showMsg(
        'ok',
        `Pago de ${formatArs(p.amountArs)} acreditado para ${sub.businessName} (${
          nextPlanType === 'anual' ? '12 meses' : 'mes actual'
        } habilitados).`,
      );
      await loadAdminData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `payment_notices/${p.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleRejectPendingPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSuperAdmin || !rejectTarget?.id) return;
    const target = rejectTarget;
    const cleanReason =
      rejectReason.trim().slice(0, 140) || 'Comprobante no verificado o no acreditado';

    setBusyId(target.id!);
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'payment_notices', target.id!), {
        status: 'rechazado',
        note: `Rechazado: ${cleanReason}`.slice(0, 200),
      });
      await batch.commit();

      setPendingPayments((prev) => prev.filter((item) => item.id !== target.id));
      setRejectTarget(null);
      showMsg('ok', `Pedido de ${target.merchantId} rechazado correctamente.`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `payment_notices/${target.id}`);
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteAccount = async () => {
    if (!isSuperAdmin || !deleteTarget) return;
    const target = deleteTarget;
    setBusyId(target.merchantId);

    try {
      const refsToDelete = [
        doc(db, 'menus', target.merchantId),
        doc(db, 'subscriptions', target.merchantId),
      ];

      const itemsSnap = await getDocs(
        query(collection(db, 'menus', target.merchantId, 'items'), limit(500)),
      );
      itemsSnap.forEach((d) => refsToDelete.push(d.ref));

      const paysSnap = await getDocs(
        query(collection(db, 'subscriptions', target.merchantId, 'payments'), limit(500)),
      );
      paysSnap.forEach((d) => refsToDelete.push(d.ref));

      const noticesSnap = await getDocs(
        query(
          collection(db, 'payment_notices'),
          where('merchantId', '==', target.merchantId),
          limit(200),
        ),
      );
      noticesSnap.forEach((d) => refsToDelete.push(d.ref));

      for (let i = 0; i < refsToDelete.length; i += 450) {
        const chunk = refsToDelete.slice(i, i + 450);
        const batch = writeBatch(db);
        chunk.forEach((ref) => batch.delete(ref));
        await batch.commit();
      }

      setSubscribers((prev) => prev.filter((s) => s.merchantId !== target.merchantId));
      setPendingPayments((prev) => prev.filter((p) => p.merchantId !== target.merchantId));
      setDeleteTarget(null);
      showMsg(
        'ok',
        `Cuenta de ${target.businessName} (${target.ownerEmail}) eliminada por completo.`,
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `subscriptions/${target.merchantId}`);
    } finally {
      setBusyId(null);
    }
  };

  const yearMonths = useMemo(() => getYearMonthKeys(selectedYear), [selectedYear]);
  const currentMonthKey = getCurrentMonthKey();

  const kpis = useMemo(() => {
    const total = subscribers.length;
    const activeThisMonth = subscribers.filter(
      (s) => s.isEnabled && s.enabledMonths?.includes(currentMonthKey),
    ).length;
    const totalDebt = subscribers.reduce(
      (acc, s) => (s.balanceArs < 0 ? acc + Math.abs(s.balanceArs) : acc),
      0,
    );
    const totalCollected = subscribers.reduce((acc, s) => acc + (s.paidTotalArs || 0), 0);
    return { total, activeThisMonth, totalDebt, totalCollected };
  }, [subscribers, currentMonthKey]);

  const filteredSubscribers = useMemo(() => {
    return subscribers.filter((s) => {
      const q = searchTerm.trim().toLowerCase();
      const matchText =
        !q ||
        s.businessName.toLowerCase().includes(q) ||
        s.ownerEmail.toLowerCase().includes(q) ||
        s.merchantId.toLowerCase().includes(q);
      if (!matchText) return false;
      if (filter === 'habilitados') return s.isEnabled;
      if (filter === 'deshabilitados') return !s.isEnabled;
      if (filter === 'deuda') return s.balanceArs < 0;
      if (filter === 'pro') return (s.planTier || 'basico') === 'pro';
      return true;
    });
  }, [subscribers, searchTerm, filter]);

  if (!isSuperAdmin) {
    return (
      <div className="max-w-lg mx-auto px-6 py-20 text-center">
        <div className="bg-white dark:bg-[#1E1B19] border border-neutral-200 dark:border-white/10 rounded-2xl p-8">
          <ShieldCheck className="w-10 h-10 text-[#D62300] dark:text-amber-400 mx-auto mb-3" />
          <h1 className="font-display text-2xl font-bold text-neutral-900 dark:text-white">
            Acceso exclusivo SuperAdmin
          </h1>
          <p className="text-sm text-neutral-600 dark:text-neutral-400 mt-2">
            Este panel de control multicomercio está habilitado únicamente para la cuenta
            administradora ({SUPERADMIN_EMAIL}).
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-6 py-10 space-y-8">
      {toast ? (
        <div
          className={`px-4 py-3 rounded-xl border text-sm font-medium flex items-center justify-between ${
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

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#D62300] dark:text-amber-400 mb-1">
            Consola SuperAdmin · MENU QR PRO
          </p>
          <h1 className="font-display text-3xl font-bold text-neutral-900 dark:text-white">
            Suscriptores, Saldos y Habilitación por Mes
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            className="px-3.5 py-2 text-sm font-mono bg-white dark:bg-[#1E1B19] text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-white/15 rounded-lg"
          >
            <option value={2025}>Año 2025</option>
            <option value={2026}>Año 2026</option>
            <option value={2027}>Año 2027</option>
          </select>

          <button
            type="button"
            onClick={() => setShowFlyers((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#181412] dark:bg-amber-400 text-white dark:text-[#181412] text-xs font-bold rounded-lg hover:opacity-90 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Flyers</span>
          </button>

          <button
            type="button"
            onClick={() => setShowBroadcast((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#D62300] text-white text-xs font-bold rounded-lg hover:bg-[#B91C00] cursor-pointer"
          >
            <Megaphone className="w-4 h-4" />
            <span>Enviar aviso</span>
          </button>

          <button
            type="button"
            onClick={() => setShowMpConfig((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-[#009EE3] text-white text-xs font-bold rounded-lg hover:bg-[#0088C7] cursor-pointer"
          >
            <CreditCard className="w-4 h-4" />
            <span>Mi Mercado Pago</span>
          </button>
        </div>
      </div>

      {/* Printable & Social Flyer Kit */}
      {showFlyers ? <PromoFlyerKit onClose={() => setShowFlyers(false)} /> : null}

      {/* SuperAdmin Broadcast Message Composer */}
      {showBroadcast ? (
        <form
          onSubmit={handlePublishBroadcast}
          className="bg-white dark:bg-[#1E1B19] border border-[#D62300]/35 rounded-2xl p-6 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-neutral-200 dark:border-white/10">
            <div>
              <h2 className="font-display text-lg font-bold text-neutral-900 dark:text-white flex items-center gap-2">
                <Megaphone className="w-4 h-4 text-[#D62300] dark:text-amber-400" />
                <span>Enviar mensaje o aviso de actualización</span>
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                Aparece como un popup único dentro de la app (nunca interrumpe el menú QR público).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowBroadcast(false)}
              className="self-start sm:self-center p-1 text-neutral-400 hover:text-neutral-700 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {activeBroadcast?.active ? (
            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div>
                <p className="font-bold text-amber-950 dark:text-amber-200">
                  Aviso activo actual: {activeBroadcast.title}
                </p>
                <p className="text-amber-900/80 dark:text-amber-300/80 mt-0.5">
                  {activeBroadcast.message}
                  {' · '}
                  {activeBroadcast.audience === 'all'
                    ? 'Todos los usuarios'
                    : `${activeBroadcast.targetOwnerIds.length} seleccionados`}
                </p>
              </div>
              <button
                type="button"
                disabled={savingBroadcast}
                onClick={handleDeactivateBroadcast}
                className="px-3 py-1.5 border border-amber-400 dark:border-amber-700 text-amber-900 dark:text-amber-200 font-semibold rounded-lg hover:bg-amber-100 dark:hover:bg-amber-950/60 shrink-0 cursor-pointer"
              >
                Desactivar actual
              </button>
            </div>
          ) : null}

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                Título del aviso
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={bcTitle}
                onChange={(e) => setBcTitle(e.target.value)}
                placeholder="Actualización del sistema"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141211] text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-white/15 rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                Destinatarios
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setBcAudience('all')}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3 text-xs font-bold rounded-lg border cursor-pointer ${
                    bcAudience === 'all'
                      ? 'bg-[#181412] dark:bg-white text-white dark:text-[#181412] border-transparent'
                      : 'border-neutral-300 dark:border-white/15 text-neutral-700 dark:text-neutral-300'
                  }`}
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Todos ({subscribers.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBcAudience('selected')}
                  className={`flex-1 py-2 px-3 text-xs font-bold rounded-lg border cursor-pointer ${
                    bcAudience === 'selected'
                      ? 'bg-[#D62300] text-white border-transparent'
                      : 'border-neutral-300 dark:border-white/15 text-neutral-700 dark:text-neutral-300'
                  }`}
                >
                  Elegir usuarios ({bcTargetUids.length})
                </button>
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
              Mensaje
            </label>
            <textarea
              required
              rows={3}
              maxLength={600}
              value={bcMessage}
              onChange={(e) => setBcMessage(e.target.value)}
              placeholder="Ej: Actualizamos MENU QR PRO con mejoras de velocidad. Tocá Refrescar sitio para aplicar la nueva versión."
              className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141211] text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-white/15 rounded-lg"
            />
          </div>

          {bcAudience === 'selected' ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-neutral-700 dark:text-neutral-300">
                  Marcá los comercios que van a ver el popup:
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setBcTargetUids(Array.from(new Set(subscribers.map((s) => s.ownerId))).slice(0, 100))
                    }
                    className="text-[#D62300] dark:text-amber-400 font-semibold hover:underline cursor-pointer"
                  >
                    Marcar todos
                  </button>
                  <button
                    type="button"
                    onClick={() => setBcTargetUids([])}
                    className="text-neutral-500 hover:underline cursor-pointer"
                  >
                    Limpiar
                  </button>
                </div>
              </div>
              <div className="max-h-48 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-2 p-2.5 rounded-xl bg-neutral-50 dark:bg-[#141211] border border-neutral-200 dark:border-white/10">
                {subscribers.map((sub) => {
                  const checked = bcTargetUids.includes(sub.ownerId);
                  return (
                    <label
                      key={sub.merchantId}
                      className="flex items-center gap-2.5 text-xs p-2 rounded-lg hover:bg-neutral-100 dark:hover:bg-white/5 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => toggleBroadcastTarget(sub.ownerId)}
                        className="accent-[#D62300]"
                      />
                      <span className="min-w-0">
                        <span className="font-bold text-neutral-900 dark:text-white block truncate">
                          {sub.businessName}
                        </span>
                        <span className="text-neutral-500 dark:text-neutral-400 truncate block">
                          {sub.ownerEmail}
                        </span>
                      </span>
                    </label>
                  );
                })}
              </div>
            </div>
          ) : null}

          <label className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-700 dark:text-neutral-300 cursor-pointer">
            <input
              type="checkbox"
              checked={bcShowRefresh}
              onChange={(e) => setBcShowRefresh(e.target.checked)}
              className="accent-[#D62300]"
            />
            <span>Mostrar botón "Refrescar sitio" en el popup</span>
          </label>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowBroadcast(false)}
              className="px-4 py-2 text-xs font-semibold border border-neutral-300 dark:border-white/15 text-neutral-700 dark:text-neutral-200 rounded-lg cursor-pointer"
            >
              Cerrar
            </button>
            <button
              type="submit"
              disabled={savingBroadcast}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#D62300] text-white text-xs font-bold rounded-lg hover:bg-[#B91C00] cursor-pointer"
            >
              <Megaphone className="w-3.5 h-3.5" />
              <span>{savingBroadcast ? 'Enviando...' : 'Enviar aviso ahora'}</span>
            </button>
          </div>
        </form>
      ) : null}

      {/* Mercado Pago Billing Config Drawer */}
      {showMpConfig ? (
        <form
          onSubmit={handleSaveMpConfig}
          className="bg-white dark:bg-[#1E1B19] border border-[#009EE3]/40 rounded-2xl p-6 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-neutral-200 dark:border-white/10">
            <div>
              <h2 className="font-display text-lg font-bold text-neutral-900 dark:text-white flex items-center gap-2">
                <Settings className="w-4 h-4 text-[#009EE3]" />
                Tu cuenta de Mercado Pago para cobrar suscripciones
              </h2>
              <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                Pegá tu Alias/CVU y tus 4 Links de pago de Mercado Pago (o configurá{' '}
                <span className="font-mono">MERCADOPAGO_ACCESS_TOKEN</span> en Vercel para generar
                checkouts automáticos).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowMpConfig(false)}
              className="self-start sm:self-center p-1 text-neutral-400 hover:text-neutral-700 dark:hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                Titular de la cuenta MP
              </label>
              <input
                type="text"
                maxLength={100}
                value={mpConfig.mpOwnerName}
                onChange={(e) => setMpConfig({ ...mpConfig, mpOwnerName: e.target.value })}
                placeholder="Horacio Ortiz"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#141211] text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-white/15 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                Alias de Mercado Pago
              </label>
              <input
                type="text"
                maxLength={80}
                value={mpConfig.mpAlias}
                onChange={(e) => setMpConfig({ ...mpConfig, mpAlias: e.target.value })}
                placeholder="menuqrpro.mendoza.mp"
                className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-[#141211] text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-white/15 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                CVU (22 dígitos)
              </label>
              <input
                type="text"
                maxLength={40}
                value={mpConfig.mpCvu}
                onChange={(e) => setMpConfig({ ...mpConfig, mpCvu: e.target.value })}
                placeholder="00000031000..."
                className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-[#141211] text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-white/15 rounded-lg"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 pt-1">
            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                Link MP · Plan Básico Mensual ($ 10.000)
              </label>
              <input
                type="url"
                maxLength={300}
                value={mpConfig.mpLinkBasicMonthly}
                onChange={(e) => setMpConfig({ ...mpConfig, mpLinkBasicMonthly: e.target.value })}
                placeholder="https://mpago.la/..."
                className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-[#141211] text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-white/15 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                Link MP · Plan Básico 12 Meses x 10 ($ 100.000)
              </label>
              <input
                type="url"
                maxLength={300}
                value={mpConfig.mpLinkBasicAnnual}
                onChange={(e) => setMpConfig({ ...mpConfig, mpLinkBasicAnnual: e.target.value })}
                placeholder="https://mpago.la/..."
                className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-[#141211] text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-white/15 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                Link MP · Plan Pro Fotos Propias Mensual ($ 20.000)
              </label>
              <input
                type="url"
                maxLength={300}
                value={mpConfig.mpLinkProMonthly}
                onChange={(e) => setMpConfig({ ...mpConfig, mpLinkProMonthly: e.target.value })}
                placeholder="https://mpago.la/..."
                className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-[#141211] text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-white/15 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                Link MP · Plan Pro Fotos Propias 12 Meses x 10 ($ 200.000)
              </label>
              <input
                type="url"
                maxLength={300}
                value={mpConfig.mpLinkProAnnual}
                onChange={(e) => setMpConfig({ ...mpConfig, mpLinkProAnnual: e.target.value })}
                placeholder="https://mpago.la/..."
                className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-[#141211] text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-white/15 rounded-lg"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowMpConfig(false)}
              className="px-4 py-2 text-xs font-semibold border border-neutral-300 dark:border-white/15 text-neutral-700 dark:text-neutral-200 rounded-lg cursor-pointer"
            >
              Cerrar
            </button>
            <button
              type="submit"
              disabled={savingMp}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#009EE3] text-white text-xs font-bold rounded-lg hover:bg-[#0088C7] cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{savingMp ? 'Guardando...' : 'Guardar Mercado Pago'}</span>
            </button>
          </div>
        </form>
      ) : null}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#1E1B19] border border-neutral-200 dark:border-white/10 rounded-xl p-5">
          <p className="text-xs text-neutral-500 dark:text-neutral-400">Comercios suscriptos</p>
          <p className="font-mono text-2xl font-bold text-neutral-900 dark:text-white mt-1 tabular-nums">
            {kpis.total}
          </p>
        </div>
        <div className="bg-white dark:bg-[#1E1B19] border border-neutral-200 dark:border-white/10 rounded-xl p-5">
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Habilitados este mes ({currentMonthKey})
          </p>
          <p className="font-mono text-2xl font-bold text-emerald-700 dark:text-emerald-400 mt-1 tabular-nums">
            {kpis.activeThisMonth}
          </p>
        </div>
        <div className="bg-white dark:bg-[#1E1B19] border border-neutral-200 dark:border-white/10 rounded-xl p-5">
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Saldo pendiente por cobrar
          </p>
          <p className="font-mono text-2xl font-bold text-red-700 dark:text-red-400 mt-1 tabular-nums">
            {formatArs(kpis.totalDebt)}
          </p>
        </div>
        <div className="bg-white dark:bg-[#1E1B19] border border-neutral-200 dark:border-white/10 rounded-xl p-5">
          <p className="text-xs text-neutral-500 dark:text-neutral-400">Total cobrado acumulado</p>
          <p className="font-mono text-2xl font-bold text-neutral-900 dark:text-white mt-1 tabular-nums">
            {formatArs(kpis.totalCollected)}
          </p>
        </div>
      </div>

      {/* Pending Payment Reports */}
      {pendingPayments.length > 0 ? (
        <div className="bg-amber-50/70 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-700/40 rounded-2xl p-5">
          <h2 className="font-display text-lg font-bold text-neutral-900 dark:text-white mb-3">
            Avisos de pago pendientes de aprobación ({pendingPayments.length})
          </h2>
          <div className="space-y-2.5">
            {pendingPayments.map((p) => (
              <div
                key={p.id}
                className="bg-white dark:bg-[#1E1B19] border border-amber-200 dark:border-amber-700/40 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="text-sm">
                  <span className="font-semibold text-neutral-900 dark:text-white">
                    {p.merchantId}
                  </span>
                  <span className="mx-2 text-neutral-300 dark:text-neutral-600">·</span>
                  <span className="font-mono font-bold text-[#D62300] dark:text-amber-400 tabular-nums">
                    {formatArs(p.amountArs)}
                  </span>
                  <span className="mx-2 text-neutral-300 dark:text-neutral-600">·</span>
                  <span className="text-neutral-600 dark:text-neutral-300">{p.note}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={busyId === p.id}
                    onClick={() => handleApprovePendingPayment(p)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-700 text-white text-xs font-semibold rounded-lg hover:bg-emerald-800 disabled:opacity-50 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Aprobar pedido</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyId === p.id}
                    onClick={() => {
                      setRejectTarget(p);
                      setRejectReason('Comprobante no verificado o no acreditado');
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/60 text-red-700 dark:text-red-300 text-xs font-semibold rounded-lg hover:bg-red-100 dark:hover:bg-red-950/80 disabled:opacity-50 cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Rechazar pedido</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {/* Search & Filter Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-neutral-100 dark:bg-[#1E1B19] border border-transparent dark:border-white/10 rounded-lg w-fit">
          {(
            [
              { id: 'todos', label: 'Todos' },
              { id: 'pro', label: 'Plan Pro' },
              { id: 'habilitados', label: 'Habilitados' },
              { id: 'deshabilitados', label: 'Deshabilitados' },
              { id: 'deuda', label: 'Con saldo pendiente' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                filter === tab.id
                  ? 'bg-white dark:bg-[#2C2724] text-neutral-900 dark:text-white shadow-sm'
                  : 'text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="relative sm:w-80">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Buscar comercio, slug o correo..."
            className="w-full pl-9 pr-3 py-2 text-sm bg-white dark:bg-[#1E1B19] text-neutral-900 dark:text-neutral-100 border border-neutral-200 dark:border-white/15 rounded-lg focus:outline-none focus:border-[#D62300]"
          />
        </div>
      </div>

      {/* Subscribers Ledger */}
      {loading ? (
        <div className="bg-white dark:bg-[#1E1B19] border border-neutral-200 dark:border-white/10 rounded-2xl p-10 text-center text-sm text-neutral-500 dark:text-neutral-400">
          Cargando suscriptores...
        </div>
      ) : filteredSubscribers.length === 0 ? (
        <div className="bg-white dark:bg-[#1E1B19] border border-neutral-200 dark:border-white/10 rounded-2xl p-10 text-center">
          <p className="font-medium text-neutral-900 dark:text-white">
            No hay suscriptores para mostrar
          </p>
          <p className="text-sm text-neutral-500 dark:text-neutral-400 mt-1">
            A medida que los comercios creen su carta QR y activen su plan, aparecerán aquí.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredSubscribers.map((sub) => {
            const isBusy = busyId === sub.merchantId;
            return (
              <div
                key={sub.merchantId}
                className="bg-white dark:bg-[#1E1B19] border border-neutral-200 dark:border-white/10 rounded-2xl p-5 sm:p-6"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                  {/* Subscriber Identity & Email */}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400 mb-1">
                      <span className="font-mono text-neutral-700 dark:text-neutral-300">
                        /{sub.merchantId}
                      </span>
                      <span aria-hidden="true">·</span>
                      {(sub.planTier || 'basico') === 'pro' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-700/50 font-semibold">
                          <Sparkles className="w-3 h-3" />
                          Plan Pro ·{' '}
                          {sub.planType === 'anual' ? '12x10 ($200.000)' : 'Mensual ($20.000/mes)'}
                        </span>
                      ) : (
                        <span>
                          Plan Básico ·{' '}
                          {sub.planType === 'anual' ? '12x10 ($100.000)' : 'Mensual ($10.000/mes)'}
                        </span>
                      )}
                      <span aria-hidden="true">·</span>
                      {sub.isEnabled ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Habilitado
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-red-700 dark:text-red-400 font-semibold">
                          <PauseCircle className="w-3.5 h-3.5" />
                          Deshabilitado
                        </span>
                      )}
                    </div>

                    <h2 className="font-display text-xl font-bold text-neutral-900 dark:text-white">
                      {sub.businessName}
                    </h2>

                    <div className="mt-1.5 flex flex-wrap items-center gap-4 text-xs text-neutral-600 dark:text-neutral-400">
                      <span className="inline-flex items-center gap-1.5">
                        <Mail className="w-3.5 h-3.5 text-neutral-400" />
                        <span>{sub.ownerEmail}</span>
                      </span>
                      <span>Titular: {sub.ownerName}</span>
                    </div>
                  </div>

                  {/* Balance & Controls */}
                  <div className="flex flex-wrap items-center gap-4">
                    <div className="text-left lg:text-right">
                      <p className="text-xs text-neutral-500 dark:text-neutral-400">Saldo actual</p>
                      <p
                        className={`font-mono text-xl font-bold tabular-nums ${
                          sub.balanceArs < 0
                            ? 'text-red-700 dark:text-red-400'
                            : sub.balanceArs > 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-neutral-900 dark:text-white'
                        }`}
                      >
                        {formatArs(sub.balanceArs)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleToggleTier(sub)}
                        className="px-3 py-2 text-xs font-semibold rounded-lg border border-amber-300 dark:border-amber-700/60 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-300 hover:bg-amber-100 dark:hover:bg-amber-950/70 cursor-pointer"
                      >
                        {(sub.planTier || 'basico') === 'pro' ? 'Pasar a Básico' : 'Habilitar Pro'}
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleToggleGlobalEnabled(sub)}
                        className={`px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                          sub.isEnabled
                            ? 'border-red-200 dark:border-red-800/50 bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-950/60'
                            : 'border-emerald-200 dark:border-emerald-800/50 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/60'
                        }`}
                      >
                        {sub.isEnabled ? 'Deshabilitar local' : 'Habilitar local'}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const tier = sub.planTier || 'basico';
                          setLedgerTarget(sub);
                          setLedgerAction('pago');
                          setLedgerAmount(String(getPlanRateArs(tier, sub.planType)));
                          setLedgerNote(
                            `Pago Plan ${tier === 'pro' ? 'Pro' : 'Básico'} ${
                              sub.planType === 'anual' ? '12x10' : 'mensual'
                            } acreditado`,
                          );
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#141113] dark:bg-white text-white dark:text-[#141113] text-xs font-semibold rounded-lg hover:bg-neutral-800 dark:hover:bg-neutral-200 cursor-pointer"
                      >
                        <Wallet className="w-3.5 h-3.5" />
                        <span>Saldo / Pago</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onPreviewMenu(sub.merchantId)}
                        className="inline-flex items-center gap-1 px-3 py-2 border border-neutral-300 dark:border-white/15 text-neutral-700 dark:text-neutral-200 text-xs font-medium rounded-lg hover:bg-neutral-50 dark:hover:bg-[#2A2522] cursor-pointer"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        <span>Ver QR</span>
                      </button>

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setDeleteTarget(sub)}
                        title="Eliminar cuenta y menú completo"
                        className="inline-flex items-center gap-1.5 px-3 py-2 border border-red-300 dark:border-red-800/60 text-red-700 dark:text-red-400 text-xs font-semibold rounded-lg hover:bg-red-50 dark:hover:bg-red-950/50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Eliminar cuenta</span>
                      </button>
                    </div>
                  </div>
                </div>

                {/* Manual Month-by-Month Enable/Disable Matrix */}
                <div className="mt-5 pt-4 border-t border-neutral-100 dark:border-white/10">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2.5">
                    <span className="text-xs font-semibold text-neutral-700 dark:text-neutral-300 inline-flex items-center gap-1.5">
                      <CalendarCheck className="w-3.5 h-3.5 text-[#D62300] dark:text-amber-400" />
                      Habilitación manual por mes ({selectedYear}) — clic para activar o pausar
                    </span>
                    <div className="flex items-center gap-3 text-xs">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleEnableFullYear(sub)}
                        className="text-emerald-700 dark:text-emerald-400 font-semibold hover:underline cursor-pointer"
                      >
                        Habilitar los 12 meses
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleDisableYearMonths(sub)}
                        className="text-neutral-500 dark:text-neutral-400 hover:text-red-700 dark:hover:text-red-400 hover:underline cursor-pointer"
                      >
                        Deshabilitar {selectedYear}
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-6 sm:grid-cols-12 gap-1.5">
                    {yearMonths.map((m) => {
                      const active = sub.enabledMonths?.includes(m.key);
                      const isCurr = m.key === currentMonthKey;
                      return (
                        <button
                          key={m.key}
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleToggleMonth(sub, m.key)}
                          title={`${m.fullLabel}: clic para ${active ? 'deshabilitar' : 'habilitar'}`}
                          className={`py-2 px-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                            active
                              ? 'bg-emerald-600 border-emerald-700 text-white hover:bg-emerald-700'
                              : 'bg-neutral-50 dark:bg-[#141211] border-neutral-200 dark:border-white/10 text-neutral-500 dark:text-neutral-400 hover:border-neutral-400 dark:hover:border-white/30 hover:text-neutral-900 dark:hover:text-white'
                          } ${isCurr ? 'ring-2 ring-[#D62300] ring-offset-1 dark:ring-offset-[#1E1B19]' : ''}`}
                        >
                          {m.shortLabel}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Balance & Payment Ledger Modal */}
      {ledgerTarget ? (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1E1B19] border border-neutral-200 dark:border-white/10 w-full max-w-md rounded-2xl p-6">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200 dark:border-white/10">
              <div>
                <h3 className="font-display text-lg font-bold text-neutral-900 dark:text-white">
                  Gestionar saldo · {ledgerTarget.businessName}
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  {ledgerTarget.ownerEmail}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLedgerTarget(null)}
                className="p-1 text-neutral-500 dark:text-neutral-400 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleApplyLedger} className="mt-4 space-y-4">
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setLedgerAction('pago');
                    setLedgerNote('Pago acreditado');
                  }}
                  className={`py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                    ledgerAction === 'pago'
                      ? 'bg-emerald-600 text-white border-emerald-700'
                      : 'border-neutral-300 dark:border-white/15 text-neutral-700 dark:text-neutral-200'
                  }`}
                >
                  Acreditar pago
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLedgerAction('cargo');
                    setLedgerNote('Cargo de cuota mensual');
                  }}
                  className={`py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                    ledgerAction === 'cargo'
                      ? 'bg-red-700 text-white border-red-800'
                      : 'border-neutral-300 dark:border-white/15 text-neutral-700 dark:text-neutral-200'
                  }`}
                >
                  Generar deuda
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLedgerAction('saldo');
                    setLedgerNote('Ajuste manual de saldo');
                  }}
                  className={`py-2 text-xs font-semibold rounded-lg border cursor-pointer ${
                    ledgerAction === 'saldo'
                      ? 'bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 border-neutral-900 dark:border-white'
                      : 'border-neutral-300 dark:border-white/15 text-neutral-700 dark:text-neutral-200'
                  }`}
                >
                  Fijar saldo
                </button>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                  Monto (ARS)
                </label>
                <div className="flex flex-wrap gap-2 mb-2">
                  <button
                    type="button"
                    onClick={() => setLedgerAmount(String(BASIC_MONTHLY_RATE_ARS))}
                    className="px-2.5 py-1 text-xs border border-neutral-300 dark:border-white/15 text-neutral-800 dark:text-neutral-200 rounded-md cursor-pointer"
                  >
                    $ 10.000
                  </button>
                  <button
                    type="button"
                    onClick={() => setLedgerAmount(String(PRO_MONTHLY_RATE_ARS))}
                    className="px-2.5 py-1 text-xs border border-amber-300 dark:border-amber-700/60 text-amber-800 dark:text-amber-300 rounded-md cursor-pointer"
                  >
                    $ 20.000 (Pro)
                  </button>
                  <button
                    type="button"
                    onClick={() => setLedgerAmount(String(BASIC_ANNUAL_RATE_ARS))}
                    className="px-2.5 py-1 text-xs border border-neutral-300 dark:border-white/15 text-neutral-800 dark:text-neutral-200 rounded-md cursor-pointer"
                  >
                    $ 100.000
                  </button>
                  <button
                    type="button"
                    onClick={() => setLedgerAmount(String(PRO_ANNUAL_RATE_ARS))}
                    className="px-2.5 py-1 text-xs border border-amber-300 dark:border-amber-700/60 text-amber-800 dark:text-amber-300 rounded-md cursor-pointer"
                  >
                    $ 200.000 (Pro)
                  </button>
                  <button
                    type="button"
                    onClick={() => setLedgerAmount('0')}
                    className="px-2.5 py-1 text-xs border border-neutral-300 dark:border-white/15 text-neutral-800 dark:text-neutral-200 rounded-md cursor-pointer"
                  >
                    $ 0
                  </button>
                </div>
                <div className="relative">
                  <DollarSign className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="number"
                    required
                    value={ledgerAmount}
                    onChange={(e) => setLedgerAmount(e.target.value)}
                    className="w-full pl-9 pr-3 py-2.5 text-sm font-mono bg-white dark:bg-[#141211] text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-white/15 rounded-lg tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                  Detalle del movimiento
                </label>
                <input
                  type="text"
                  required
                  value={ledgerNote}
                  onChange={(e) => setLedgerNote(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#141211] text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-white/15 rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setLedgerTarget(null)}
                  className="px-4 py-2 text-sm border border-neutral-300 dark:border-white/15 text-neutral-800 dark:text-neutral-200 rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={busyId === ledgerTarget.merchantId}
                  className="px-4 py-2 bg-[#D62300] text-white text-sm font-semibold rounded-lg cursor-pointer"
                >
                  Guardar movimiento
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Reject Pending Order Modal */}
      {rejectTarget ? (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1E1B19] border border-neutral-200 dark:border-white/10 w-full max-w-md rounded-2xl p-6">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200 dark:border-white/10">
              <h3 className="font-display text-lg font-bold text-neutral-900 dark:text-white flex items-center gap-2">
                <XCircle className="w-5 h-5 text-red-600" />
                Rechazar pedido de pago
              </h3>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="p-1 text-neutral-500 dark:text-neutral-400 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleRejectPendingPayment} className="mt-4 space-y-4">
              <p className="text-xs text-neutral-600 dark:text-neutral-300">
                Local: <strong className="font-mono">{rejectTarget.merchantId}</strong> · Monto:{' '}
                <strong className="font-mono">{formatArs(rejectTarget.amountArs)}</strong>
              </p>

              <div>
                <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300 mb-1">
                  Motivo del rechazo (lo verá el dueño del local)
                </label>
                <input
                  type="text"
                  required
                  maxLength={140}
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Ej. Transferencia no acreditada en cuenta"
                  className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-[#141211] text-neutral-900 dark:text-neutral-100 border border-neutral-300 dark:border-white/15 rounded-lg"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setRejectTarget(null)}
                  className="px-4 py-2 text-sm border border-neutral-300 dark:border-white/15 text-neutral-800 dark:text-neutral-200 rounded-lg cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={busyId === rejectTarget.id}
                  className="px-4 py-2 bg-red-700 text-white text-sm font-bold rounded-lg hover:bg-red-800 disabled:opacity-50 cursor-pointer"
                >
                  {busyId === rejectTarget.id ? 'Rechazando...' : 'Confirmar rechazo'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Delete Merchant Account Confirmation Modal */}
      {deleteTarget ? (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#1E1B19] border border-red-300 dark:border-red-800/60 w-full max-w-md rounded-2xl p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-400 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display text-lg font-bold text-neutral-900 dark:text-white">
                  Eliminar cuenta de {deleteTarget.businessName}
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5 font-mono">
                  /{deleteTarget.merchantId} · {deleteTarget.ownerEmail}
                </p>
              </div>
            </div>

            <p className="text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed">
              Esta acción borrará de forma permanente el menú QR, todos sus platos cargados, su
              historial de pagos, sus avisos y su suscripción. No se puede deshacer.
            </p>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 text-sm border border-neutral-300 dark:border-white/15 text-neutral-800 dark:text-neutral-200 rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={busyId === deleteTarget.merchantId}
                onClick={handleDeleteAccount}
                className="inline-flex items-center gap-1.5 px-4 py-2 bg-red-700 text-white text-sm font-bold rounded-lg hover:bg-red-800 disabled:opacity-50 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                <span>
                  {busyId === deleteTarget.merchantId ? 'Eliminando...' : 'Sí, eliminar cuenta'}
                </span>
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
