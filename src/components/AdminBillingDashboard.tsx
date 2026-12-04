import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Eye,
  LogOut,
  MessageCircle,
  Plus,
  ReceiptText,
  RotateCcw,
  Save,
  Search,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { APP_CONFIG, EQUIPOS_CLUB } from '../config/appConfig';
import {
  AdminAuthExpiredError,
  createAdminRecibo,
  deleteAdminBillingAthlete,
  deleteAdminRecibo,
  fetchAdminDashboard,
  resetAdminFolio,
  subscribeAdminLiveEvents,
  updateAdminBillingAthlete,
  updateAdminRecibo,
  upsertAdminBillingAthlete,
  type UpsertBillingAthleteInput,
} from '../services/billingApi';
import type {
  AdminSessionState,
  BillingAthleteRecord,
  ConceptoPago,
  EquipoChapultepec,
  EstadoRecibo,
  RamaVoleibol,
  ReciboPagoRecord,
} from '../types/volleymind';
import {
  buildWhatsAppReceiptHref,
  formatCurrencyMxn,
  formatReceiptDate,
} from '../utils/receiptGenerator';
import { AdminAthleteDetailModal } from './AdminAthleteDetailModal';
import { AdminAthleteFormModal } from './AdminAthleteFormModal';
import { AdminAthletesDirectory } from './AdminAthletesDirectory';
import { ClubLogo } from './ClubLogo';
import { ReceiptPreviewModal } from './ReceiptPreviewModal';

interface AdminBillingDashboardProps {
  session: AdminSessionState;
  isFirestoreLinked?: boolean;
  onReturnToCoach?: () => void;
  onLinkCoachFirestore?: () => Promise<void>;
  onReconcileFirestoreNow?: () => Promise<void>;
  onFirestoreDirectUpdate?: (saved: BillingAthleteRecord) => Promise<void>;
  onFirestoreDirectDelete?: (athlete: BillingAthleteRecord) => Promise<void>;
  onSignOut: () => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

interface AdminReceiptDraft {
  selectedAtletaId: string;
  telefonoContacto: string;
  concepto: ConceptoPago;
  descripcion: string;
  monto: string;
  fechaEmision: string;
  notasAdmin: string;
  updatedAt: string;
}

function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getDraftStorageKey(username: string): string {
  const safeUser = username.trim().toLowerCase() || 'admin';
  return `volleymind_admin_receipt_draft:${safeUser}`;
}

function readSavedReceiptDraft(storageKey: string): AdminReceiptDraft | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AdminReceiptDraft>;
    if (!parsed || typeof parsed !== 'object') return null;

    const concepto: ConceptoPago =
      parsed.concepto === 'Mensualidad' ||
      parsed.concepto === 'Uniforme' ||
      parsed.concepto === 'Otro'
        ? parsed.concepto
        : 'Mensualidad';
    const fechaEmision =
      typeof parsed.fechaEmision === 'string' &&
      /^\d{4}-\d{2}-\d{2}$/.test(parsed.fechaEmision)
        ? parsed.fechaEmision
        : getTodayDateString();

    return {
      selectedAtletaId:
        typeof parsed.selectedAtletaId === 'string'
          ? parsed.selectedAtletaId.slice(0, 128)
          : '',
      telefonoContacto:
        typeof parsed.telefonoContacto === 'string'
          ? parsed.telefonoContacto.slice(0, 20)
          : '',
      concepto,
      descripcion:
        typeof parsed.descripcion === 'string'
          ? parsed.descripcion.slice(0, 180)
          : '',
      monto: typeof parsed.monto === 'string' ? parsed.monto.slice(0, 20) : '',
      fechaEmision,
      notasAdmin:
        typeof parsed.notasAdmin === 'string'
          ? parsed.notasAdmin.slice(0, 240)
          : '',
      updatedAt:
        typeof parsed.updatedAt === 'string'
          ? parsed.updatedAt
          : new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

function formatDraftTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('es-MX', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const AdminBillingDashboard: React.FC<AdminBillingDashboardProps> = ({
  session,
  isFirestoreLinked = false,
  onReturnToCoach,
  onLinkCoachFirestore,
  onReconcileFirestoreNow,
  onFirestoreDirectUpdate,
  onFirestoreDirectDelete,
  onSignOut,
  onNotify,
}) => {
  const draftStorageKey = useMemo(
    () => getDraftStorageKey(session.username),
    [session.username]
  );
  const initialDraftRef = useRef<AdminReceiptDraft | null | undefined>(
    undefined
  );
  if (initialDraftRef.current === undefined) {
    initialDraftRef.current = readSavedReceiptDraft(draftStorageKey);
  }
  const initialDraft = initialDraftRef.current;

  const [activeTab, setActiveTab] = useState<'recibos' | 'atletas'>('recibos');
  const [atletas, setAtletas] = useState<BillingAthleteRecord[]>([]);
  const [recibos, setRecibos] = useState<ReciboPagoRecord[]>([]);
  const [nextFolioPreview, setNextFolioPreview] = useState('CHAP-0001');
  const [loading, setLoading] = useState(true);
  const [refreshingDirectory, setRefreshingDirectory] = useState(false);
  const [linkingCoach, setLinkingCoach] = useState(false);
  const [detailAthleteId, setDetailAthleteId] = useState<string | null>(null);
  const [athleteFormState, setAthleteFormState] = useState<{
    mode: 'create' | 'edit';
    athlete?: BillingAthleteRecord;
  } | null>(null);
  const [savingAthleteModal, setSavingAthleteModal] = useState(false);
  const [deletingAthleteId, setDeletingAthleteId] = useState<string | null>(
    null
  );

  // Create Receipt Form State (restores autosaved draft if present)
  const [selectedAtletaId, setSelectedAtletaId] = useState(
    () => initialDraft?.selectedAtletaId ?? ''
  );
  const [telefonoContacto, setTelefonoContacto] = useState(
    () => initialDraft?.telefonoContacto ?? ''
  );
  const [concepto, setConcepto] = useState<ConceptoPago>(
    () => initialDraft?.concepto ?? 'Mensualidad'
  );
  const [descripcion, setDescripcion] = useState(
    () => initialDraft?.descripcion ?? ''
  );
  const [monto, setMonto] = useState(() => initialDraft?.monto ?? '');
  const [fechaEmision, setFechaEmision] = useState(
    () => initialDraft?.fechaEmision ?? getTodayDateString()
  );
  const [notasAdmin, setNotasAdmin] = useState(
    () => initialDraft?.notasAdmin ?? ''
  );
  const [submitting, setSubmitting] = useState(false);
  const [draftSavedAt, setDraftSavedAt] = useState<string | null>(
    () => initialDraft?.updatedAt ?? null
  );
  const [draftWasRestored, setDraftWasRestored] = useState<boolean>(
    () => initialDraft !== null
  );

  const draftDirtyRef = useRef<boolean>(initialDraft !== null);
  const selectedAtletaIdRef = useRef<string>(selectedAtletaId);
  selectedAtletaIdRef.current = selectedAtletaId;

  // Manual athlete registration drawer
  const [showManualAthlete, setShowManualAthlete] = useState(false);
  const [manualNombre, setManualNombre] = useState('');
  const [manualRama, setManualRama] = useState<RamaVoleibol>('Femenil');
  const [manualEquipo, setManualEquipo] = useState<EquipoChapultepec | ''>('');
  const [manualCamiseta, setManualCamiseta] = useState('');
  const [manualTutor, setManualTutor] = useState('');
  const [manualTelefono, setManualTelefono] = useState('');
  const [savingAthlete, setSavingAthlete] = useState(false);

  // Filter / Search state
  const [searchQuery, setSearchQuery] = useState('');
  const [estadoFilter, setEstadoFilter] = useState<'Todos' | EstadoRecibo>(
    'Todos'
  );
  const [conceptoFilter, setConceptoFilter] = useState<'Todos' | ConceptoPago>(
    'Todos'
  );
  const [equipoFilter, setEquipoFilter] = useState<
    'Todos' | EquipoChapultepec | 'Sin asignar'
  >('Todos');
  const [busyReciboId, setBusyReciboId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmResetFolio, setConfirmResetFolio] = useState(false);
  const [resettingFolio, setResettingFolio] = useState(false);
  const [previewRecibo, setPreviewRecibo] = useState<ReciboPagoRecord | null>(
    null
  );

  const clearDraftStorage = useCallback(() => {
    draftDirtyRef.current = false;
    setDraftSavedAt(null);
    setDraftWasRestored(false);
    if (typeof window !== 'undefined') {
      try {
        window.localStorage.removeItem(draftStorageKey);
      } catch {
        // Ignore storage errors
      }
    }
  }, [draftStorageKey]);

  const handleExplicitSignOut = useCallback(() => {
    clearDraftStorage();
    onSignOut();
  }, [clearDraftStorage, onSignOut]);

  const loadDashboard = useCallback(
    async (options?: { silent?: boolean }) => {
      const silent = Boolean(options?.silent);
      if (!silent) {
        setLoading(true);
      }
      try {
        const data = await fetchAdminDashboard(session.token);
        setAtletas(data.atletas);
        setRecibos(data.recibos);
        setNextFolioPreview(data.nextFolioPreview);

        const currentSelectedId = selectedAtletaIdRef.current;
        if (currentSelectedId) {
          const stillExists = data.atletas.some(
            (a) => a.id === currentSelectedId
          );
          if (!stillExists) {
            setSelectedAtletaId('');
          }
        } else if (!draftDirtyRef.current && data.atletas.length > 0) {
          setSelectedAtletaId(data.atletas[0].id);
          setTelefonoContacto(data.atletas[0].telefono_tutor || '');
        }
      } catch (err) {
        if (silent) {
          if (err instanceof AdminAuthExpiredError) {
            onNotify(err.message, true);
            onSignOut();
          }
          return;
        }
        const msg =
          err instanceof Error
            ? err.message
            : 'No se pudo cargar el panel administrativo.';
        onNotify(msg, true);
        if (
          err instanceof AdminAuthExpiredError ||
          msg.toLowerCase().includes('sesión') ||
          msg.toLowerCase().includes('expiró')
        ) {
          onSignOut();
        }
      } finally {
        if (!silent) {
          setLoading(false);
        }
      }
    },
    [session.token, onNotify, onSignOut]
  );

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  // Real-time SSE live sync + window focus/visibility refresh
  useEffect(() => {
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    const scheduleSilentRefresh = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        void loadDashboard({ silent: true });
      }, 250);
    };

    const unsubscribe = subscribeAdminLiveEvents(
      session.token,
      scheduleSilentRefresh,
      () => {
        onNotify('Tu sesión administrativa expiró.', true);
        onSignOut();
      }
    );

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        scheduleSilentRefresh();
      }
    };

    window.addEventListener('focus', scheduleSilentRefresh);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      window.removeEventListener('focus', scheduleSilentRefresh);
      document.removeEventListener('visibilitychange', handleVisibility);
      unsubscribe();
    };
  }, [session.token, loadDashboard, onNotify, onSignOut]);

  const handleManualRefreshDirectory = useCallback(async () => {
    setRefreshingDirectory(true);
    try {
      if (isFirestoreLinked && onReconcileFirestoreNow) {
        await onReconcileFirestoreNow();
      }
      await loadDashboard({ silent: true });
      onNotify(
        isFirestoreLinked
          ? 'Base de datos sincronizada con el plantel de entrenadores.'
          : 'Base de datos actualizada.'
      );
    } finally {
      setRefreshingDirectory(false);
    }
  }, [isFirestoreLinked, onReconcileFirestoreNow, loadDashboard, onNotify]);

  const handleLinkCoach = useCallback(async () => {
    if (!onLinkCoachFirestore) return;
    setLinkingCoach(true);
    try {
      await onLinkCoachFirestore();
      await loadDashboard({ silent: true });
    } finally {
      setLinkingCoach(false);
    }
  }, [onLinkCoachFirestore, loadDashboard]);

  // Persist receipt form draft automatically whenever fields are edited
  useEffect(() => {
    if (!draftDirtyRef.current) return;
    const hasContent =
      Boolean(descripcion.trim()) ||
      Boolean(monto.trim()) ||
      Boolean(notasAdmin.trim()) ||
      Boolean(selectedAtletaId) ||
      Boolean(telefonoContacto.trim());
    if (!hasContent) return;

    const nowIso = new Date().toISOString();
    const payload: AdminReceiptDraft = {
      selectedAtletaId,
      telefonoContacto,
      concepto,
      descripcion,
      monto,
      fechaEmision,
      notasAdmin,
      updatedAt: nowIso,
    };
    try {
      window.localStorage.setItem(draftStorageKey, JSON.stringify(payload));
      setDraftSavedAt(nowIso);
    } catch {
      // Ignore storage quota errors
    }
  }, [
    draftStorageKey,
    selectedAtletaId,
    telefonoContacto,
    concepto,
    descripcion,
    monto,
    fechaEmision,
    notasAdmin,
  ]);

  const handleSelectAtleta = (id: string) => {
    draftDirtyRef.current = true;
    setDraftWasRestored(false);
    setSelectedAtletaId(id);
    const found = atletas.find((a) => a.id === id);
    setTelefonoContacto(found?.telefono_tutor || '');
  };

  const handleClearDraft = () => {
    clearDraftStorage();
    setConcepto('Mensualidad');
    setDescripcion('');
    setMonto('');
    setFechaEmision(getTodayDateString());
    setNotasAdmin('');
    if (atletas.length > 0) {
      setSelectedAtletaId(atletas[0].id);
      setTelefonoContacto(atletas[0].telefono_tutor || '');
    } else {
      setSelectedAtletaId('');
      setTelefonoContacto('');
    }
    onNotify('Borrador del formulario limpiado.');
  };

  const handleCreateManualAthlete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (manualNombre.trim().length < 2) {
      onNotify('Ingresa el nombre completo del atleta.', true);
      return;
    }
    setSavingAthlete(true);
    try {
      const created = await upsertAdminBillingAthlete(session.token, {
        nombre_completo: manualNombre.trim(),
        rama: manualRama,
        equipo: manualEquipo || undefined,
        numero_camiseta: manualCamiseta ? Number(manualCamiseta) : 0,
        nombre_tutor: manualTutor.trim(),
        telefono_tutor: manualTelefono.trim(),
      });
      setAtletas((prev) =>
        [...prev.filter((a) => a.id !== created.id), created].sort((a, b) =>
          a.nombre_completo.localeCompare(b.nombre_completo, 'es')
        )
      );
      draftDirtyRef.current = true;
      setDraftWasRestored(false);
      setSelectedAtletaId(created.id);
      setTelefonoContacto(created.telefono_tutor);
      setManualNombre('');
      setManualEquipo('');
      setManualCamiseta('');
      setManualTutor('');
      setManualTelefono('');
      setShowManualAthlete(false);
      onNotify(`Atleta "${created.nombre_completo}" registrado para cobros.`);
    } catch (err) {
      if (err instanceof AdminAuthExpiredError) {
        onNotify(err.message, true);
        onSignOut();
        return;
      }
      onNotify(
        err instanceof Error ? err.message : 'No se pudo guardar el atleta.',
        true
      );
    } finally {
      setSavingAthlete(false);
    }
  };

  const handleCreateReceipt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAtletaId) {
      onNotify('Selecciona o registra primero un atleta.', true);
      return;
    }
    const montoNum = Number(monto);
    if (!Number.isFinite(montoNum) || montoNum <= 0) {
      onNotify('Ingresa un monto válido mayor a $0.', true);
      return;
    }

    setSubmitting(true);
    try {
      const selectedAthlete = atletas.find((a) => a.id === selectedAtletaId);
      const res = await createAdminRecibo(session.token, {
        atleta_id: selectedAtletaId,
        atleta_nombre: selectedAthlete?.nombre_completo,
        atleta_rama: selectedAthlete?.rama,
        atleta_equipo: selectedAthlete?.equipo,
        concepto,
        descripcion: descripcion.trim(),
        monto: montoNum,
        fecha_emision: fechaEmision,
        estado: 'Pagado',
        telefono_contacto: telefonoContacto.trim(),
        notas_admin: notasAdmin.trim(),
      });
      setRecibos((prev) => [res.recibo, ...prev]);
      setNextFolioPreview(res.nextFolioPreview);
      if (telefonoContacto.trim() && selectedAthlete) {
        setAtletas((prev) =>
          prev.map((a) =>
            a.id === selectedAthlete.id
              ? { ...a, telefono_tutor: telefonoContacto.replace(/\D+/g, '') }
              : a
          )
        );
      }
      clearDraftStorage();
      setDescripcion('');
      setMonto('');
      setNotasAdmin('');
      setPreviewRecibo(res.recibo);
      onNotify(
        `Recibo ${res.recibo.folio} generado y registrado en Pagados.`
      );
    } catch (err) {
      if (err instanceof AdminAuthExpiredError) {
        onNotify(err.message, true);
        onSignOut();
        return;
      }
      onNotify(
        err instanceof Error ? err.message : 'No se pudo generar el recibo.',
        true
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleEstado = async (recibo: ReciboPagoRecord) => {
    const nextEstado: EstadoRecibo =
      recibo.estado === 'Pagado' ? 'Pendiente' : 'Pagado';
    setBusyReciboId(recibo.id);
    try {
      const updated = await updateAdminRecibo(session.token, recibo.id, {
        estado: nextEstado,
      });
      setRecibos((prev) =>
        prev.map((r) => (r.id === updated.id ? updated : r))
      );
      if (previewRecibo?.id === updated.id) {
        setPreviewRecibo(updated);
      }
      onNotify(
        nextEstado === 'Pagado'
          ? `Folio ${updated.folio} marcado como Pagado. El atleta ya puede descargarlo.`
          : `Folio ${updated.folio} marcado como Pendiente.`
      );
    } catch (err) {
      if (err instanceof AdminAuthExpiredError) {
        onNotify(err.message, true);
        onSignOut();
        return;
      }
      onNotify(
        err instanceof Error
          ? err.message
          : 'No se pudo actualizar el estado del recibo.',
        true
      );
    } finally {
      setBusyReciboId(null);
    }
  };

  const handleDeleteRecibo = async (recibo: ReciboPagoRecord) => {
    setBusyReciboId(recibo.id);
    try {
      await deleteAdminRecibo(session.token, recibo.id);
      setRecibos((prev) => prev.filter((r) => r.id !== recibo.id));
      setConfirmDeleteId(null);
      if (previewRecibo?.id === recibo.id) {
        setPreviewRecibo(null);
      }
      onNotify(`Recibo ${recibo.folio} eliminado.`);
    } catch (err) {
      if (err instanceof AdminAuthExpiredError) {
        onNotify(err.message, true);
        onSignOut();
        return;
      }
      onNotify(
        err instanceof Error ? err.message : 'No se pudo eliminar el recibo.',
        true
      );
    } finally {
      setBusyReciboId(null);
    }
  };

  const handleResetFolio = async () => {
    setResettingFolio(true);
    try {
      const res = await resetAdminFolio(session.token, 1);
      setNextFolioPreview(res.nextFolioPreview);
      setConfirmResetFolio(false);
      onNotify(`Folio reiniciado a ${res.nextFolioPreview}.`);
    } catch (err) {
      if (err instanceof AdminAuthExpiredError) {
        onNotify(err.message, true);
        onSignOut();
        return;
      }
      onNotify(
        err instanceof Error
          ? err.message
          : 'No se pudo reiniciar el contador de folios.',
        true
      );
    } finally {
      setResettingFolio(false);
    }
  };

  const summary = useMemo(() => {
    let totalPagado = 0;
    let totalPendiente = 0;
    let countPagados = 0;
    let countPendientes = 0;
    for (const r of recibos) {
      if (r.estado === 'Pagado') {
        totalPagado += r.monto;
        countPagados += 1;
      } else if (r.estado === 'Pendiente') {
        totalPendiente += r.monto;
        countPendientes += 1;
      }
    }
    return {
      totalPagado,
      totalPendiente,
      countPagados,
      countPendientes,
      totalRecibos: recibos.length,
    };
  }, [recibos]);

  const detailAthlete = useMemo(
    () =>
      detailAthleteId
        ? atletas.find((a) => a.id === detailAthleteId) ?? null
        : null,
    [atletas, detailAthleteId]
  );

  const detailAthleteRecibos = useMemo(() => {
    if (!detailAthleteId) return [];
    return recibos
      .filter((r) => r.atleta_id === detailAthleteId)
      .sort((a, b) => b.fecha_creacion.localeCompare(a.fecha_creacion));
  }, [recibos, detailAthleteId]);

  const handleSaveAthleteModal = async (
    payload: UpsertBillingAthleteInput,
    existingId?: string
  ) => {
    setSavingAthleteModal(true);
    try {
      const saved = existingId
        ? await updateAdminBillingAthlete(session.token, existingId, payload)
        : await upsertAdminBillingAthlete(session.token, payload);
      setAtletas((prev) =>
        [...prev.filter((a) => a.id !== saved.id), saved].sort((a, b) =>
          a.nombre_completo.localeCompare(b.nombre_completo, 'es')
        )
      );
      if (existingId && selectedAtletaId === saved.id) {
        setTelefonoContacto(saved.telefono_tutor || '');
      }
      if (
        isFirestoreLinked &&
        onFirestoreDirectUpdate &&
        saved.origen === 'firestore'
      ) {
        await onFirestoreDirectUpdate(saved).catch(() => undefined);
      }
      setAthleteFormState(null);
      onNotify(
        existingId
          ? `Ficha de "${saved.nombre_completo}" actualizada.`
          : `Atleta "${saved.nombre_completo}" registrado en la base de datos.`
      );
    } catch (err) {
      if (err instanceof AdminAuthExpiredError) {
        onNotify(err.message, true);
        onSignOut();
        return;
      }
      onNotify(
        err instanceof Error ? err.message : 'No se pudo guardar el atleta.',
        true
      );
    } finally {
      setSavingAthleteModal(false);
    }
  };

  const handleDeleteAthlete = async (athlete: BillingAthleteRecord) => {
    setDeletingAthleteId(athlete.id);
    try {
      await deleteAdminBillingAthlete(session.token, athlete.id);
      if (
        isFirestoreLinked &&
        onFirestoreDirectDelete &&
        athlete.origen === 'firestore'
      ) {
        await onFirestoreDirectDelete(athlete).catch(() => undefined);
      }
      setAtletas((prev) => prev.filter((a) => a.id !== athlete.id));
      if (detailAthleteId === athlete.id) {
        setDetailAthleteId(null);
      }
      if (selectedAtletaId === athlete.id) {
        setSelectedAtletaId('');
        setTelefonoContacto('');
      }
      onNotify(
        `Atleta "${athlete.nombre_completo}" eliminado del directorio sincronizado. Los recibos históricos se conservan.`
      );
    } catch (err) {
      if (err instanceof AdminAuthExpiredError) {
        onNotify(err.message, true);
        onSignOut();
        return;
      }
      onNotify(
        err instanceof Error ? err.message : 'No se pudo eliminar el atleta.',
        true
      );
    } finally {
      setDeletingAthleteId(null);
    }
  };

  const handleQuickEmitReceipt = (athlete: BillingAthleteRecord) => {
    draftDirtyRef.current = true;
    setDraftWasRestored(false);
    setSelectedAtletaId(athlete.id);
    setTelefonoContacto(athlete.telefono_tutor || '');
    setDetailAthleteId(null);
    setActiveTab('recibos');
    onNotify(
      `Atleta "${athlete.nombre_completo}" seleccionado para emitir recibo.`
    );
  };

  const filteredRecibos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return recibos.filter((r) => {
      if (estadoFilter !== 'Todos' && r.estado !== estadoFilter) return false;
      if (conceptoFilter !== 'Todos' && r.concepto !== conceptoFilter)
        return false;
      if (equipoFilter === 'Sin asignar') {
        if (r.atleta_equipo) return false;
      } else if (
        equipoFilter !== 'Todos' &&
        r.atleta_equipo !== equipoFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        r.folio.toLowerCase().includes(q) ||
        r.atleta_nombre.toLowerCase().includes(q) ||
        r.descripcion.toLowerCase().includes(q) ||
        (r.atleta_equipo ?? '').toLowerCase().includes(q)
      );
    });
  }, [recibos, searchQuery, estadoFilter, conceptoFilter, equipoFilter]);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 h-14 bg-charcoal-900 text-white border-b border-white/10">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <ClubLogo size="sm" />
            <span className="font-display text-lg sm:text-xl font-bold tracking-tight">
              {APP_CONFIG.appName}{' '}
              <span className="text-crimson-500">· Administración</span>
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <span className="hidden md:inline font-mono text-xs text-slate-300">
              Cuenta: <strong className="text-white">{session.username}</strong>
            </span>
            {onReturnToCoach && (
              <button
                type="button"
                onClick={onReturnToCoach}
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-crimson-500/40 bg-crimson-600/20 px-3 py-1.5 text-xs font-semibold text-white hover:bg-crimson-600/35 transition-colors whitespace-nowrap"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Panel Coach</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleExplicitSignOut}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-white/15 transition-colors whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Cerrar Sesión</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 space-y-6">
        {/* 4-Column Financial KPI Strip */}
        <section
          aria-label="Resumen administrativo"
          className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
        >
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium text-slate-500">Total cobrado</p>
            <p className="mt-1 font-mono text-xl sm:text-2xl font-bold text-emerald-700 tabular-nums">
              {formatCurrencyMxn(summary.totalPagado)}
            </p>
            <p className="mt-1 text-xs text-slate-500 tabular-nums">
              {summary.countPagados} recibos pagados
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium text-slate-500">Por cobrar</p>
            <p className="mt-1 font-mono text-xl sm:text-2xl font-bold text-amber-700 tabular-nums">
              {formatCurrencyMxn(summary.totalPendiente)}
            </p>
            <p className="mt-1 text-xs text-slate-500 tabular-nums">
              {summary.countPendientes} pendientes
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <p className="text-xs font-medium text-slate-500">
              Recibos emitidos
            </p>
            <p className="mt-1 font-mono text-xl sm:text-2xl font-bold text-charcoal-900 tabular-nums">
              {summary.totalRecibos}
            </p>
            <p className="mt-1 text-xs text-slate-500 tabular-nums">
              {atletas.length} atletas en directorio
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-charcoal-900 p-4 text-white flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-red-300">
                  Próximo folio único
                </p>
                {!confirmResetFolio && nextFolioPreview !== 'CHAP-0001' && (
                  <button
                    type="button"
                    onClick={() => setConfirmResetFolio(true)}
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-2 py-1 text-[11px] font-semibold text-slate-200 hover:bg-white/20 transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    <span>Reiniciar</span>
                  </button>
                )}
              </div>
              <p className="mt-1 font-mono text-xl sm:text-2xl font-bold text-white tabular-nums">
                {nextFolioPreview}
              </p>
            </div>

            {confirmResetFolio ? (
              <div className="mt-2 flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={resettingFolio}
                  onClick={handleResetFolio}
                  className="inline-flex min-h-[32px] flex-1 items-center justify-center rounded-lg bg-crimson-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-crimson-700 disabled:opacity-60 whitespace-nowrap"
                >
                  {resettingFolio ? 'Reiniciando...' : 'Confirmar CHAP-0001'}
                </button>
                <button
                  type="button"
                  disabled={resettingFolio}
                  onClick={() => setConfirmResetFolio(false)}
                  className="inline-flex min-h-[32px] items-center justify-center rounded-lg border border-white/15 px-2 py-1 text-[11px] font-semibold text-slate-300 hover:bg-white/10"
                >
                  Cancelar
                </button>
              </div>
            ) : (
              <p className="mt-1 text-xs text-slate-400">
                Asignación automática
              </p>
            )}
          </div>
        </section>

        {/* Admin Primary Tab Switcher: Recibos | Base de datos de Atletas */}
        <div
          role="tablist"
          aria-label="Secciones administrativas"
          className="inline-flex w-full sm:w-auto items-center gap-1 rounded-2xl border border-slate-200 bg-slate-100 p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'recibos'}
            onClick={() => setActiveTab('recibos')}
            className={`flex-1 sm:flex-initial inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'recibos'
                ? 'bg-white text-charcoal-900 shadow-xs'
                : 'text-slate-600 hover:text-charcoal-900'
            }`}
          >
            <ReceiptText className="h-4 w-4" aria-hidden="true" />
            <span>Recibos</span>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              ({recibos.length})
            </span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'atletas'}
            onClick={() => setActiveTab('atletas')}
            className={`flex-1 sm:flex-initial inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'atletas'
                ? 'bg-white text-charcoal-900 shadow-xs'
                : 'text-slate-600 hover:text-charcoal-900'
            }`}
          >
            <Users className="h-4 w-4" aria-hidden="true" />
            <span>Atletas</span>
            <span className="font-mono text-xs text-slate-500 tabular-nums">
              ({atletas.length})
            </span>
          </button>
        </div>

        {activeTab === 'atletas' ? (
          <AdminAthletesDirectory
            atletas={atletas}
            recibos={recibos}
            loading={loading}
            refreshing={refreshingDirectory}
            isFirestoreLinked={isFirestoreLinked}
            linkingCoach={linkingCoach}
            deletingAthleteId={deletingAthleteId}
            onRefresh={handleManualRefreshDirectory}
            onLinkCoachFirestore={
              onLinkCoachFirestore ? handleLinkCoach : undefined
            }
            onCreateAthlete={() => setAthleteFormState({ mode: 'create' })}
            onEditAthlete={(athlete) =>
              setAthleteFormState({ mode: 'edit', athlete })
            }
            onDeleteAthlete={handleDeleteAthlete}
            onSelectAthleteDetail={(athlete) => setDetailAthleteId(athlete.id)}
            onQuickEmitReceipt={handleQuickEmitReceipt}
          />
        ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Receipt Generator Form */}
          <section className="lg:col-span-5 rounded-3xl border border-slate-200 bg-white p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h1 className="font-display text-2xl font-bold text-charcoal-900">
                  Generar recibo oficial
                </h1>
                <p className="text-xs text-slate-500">
                  Folio consecutivo con escudo y colores del club
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowManualAthlete((prev) => !prev)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-charcoal-900 hover:bg-slate-100 transition-colors whitespace-nowrap"
              >
                <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{showManualAthlete ? 'Cerrar alta' : 'Alta atleta'}</span>
              </button>
            </div>

            {/* Inline Quick Athlete Registration */}
            {showManualAthlete && (
              <form
                onSubmit={handleCreateManualAthlete}
                className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3"
              >
                <p className="text-xs font-bold text-charcoal-900">
                  Agregar atleta al directorio de cobranza
                </p>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Nombre completo del atleta
                  </label>
                  <input
                    type="text"
                    value={manualNombre}
                    onChange={(e) => setManualNombre(e.target.value)}
                    placeholder="Ej. Sofía Ramírez López"
                    required
                    className="mt-1 w-full min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Rama
                    </label>
                    <select
                      value={manualRama}
                      onChange={(e) =>
                        setManualRama(e.target.value as RamaVoleibol)
                      }
                      className="mt-1 w-full min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    >
                      <option value="Femenil">Femenil</option>
                      <option value="Varonil">Varonil</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Nombre del equipo
                    </label>
                    <select
                      value={manualEquipo}
                      onChange={(e) =>
                        setManualEquipo(
                          e.target.value as EquipoChapultepec | ''
                        )
                      }
                      className="mt-1 w-full min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    >
                      <option value="">Sin asignar</option>
                      {EQUIPOS_CLUB.map((eq) => (
                        <option key={eq} value={eq}>
                          {eq}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Dorsal (opcional)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={99}
                      value={manualCamiseta}
                      onChange={(e) => setManualCamiseta(e.target.value)}
                      placeholder="12"
                      className="mt-1 w-full min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Tutor (opcional)
                    </label>
                    <input
                      type="text"
                      value={manualTutor}
                      onChange={(e) => setManualTutor(e.target.value)}
                      placeholder="Nombre del tutor"
                      className="mt-1 w-full min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700">
                      Teléfono WhatsApp
                    </label>
                    <input
                      type="tel"
                      value={manualTelefono}
                      onChange={(e) => setManualTelefono(e.target.value)}
                      placeholder="5512345678"
                      className="mt-1 w-full min-h-[40px] rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={savingAthlete}
                  className="inline-flex min-h-[42px] w-full items-center justify-center rounded-xl bg-charcoal-900 px-4 py-2 text-xs font-semibold text-white hover:bg-charcoal-800 transition-colors disabled:opacity-60"
                >
                  {savingAthlete
                    ? 'Guardando atleta...'
                    : 'Guardar atleta y seleccionar'}
                </button>
              </form>
            )}

            {draftSavedAt && (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-y border-slate-100 py-2 text-xs text-slate-600">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Save
                    className="h-3.5 w-3.5 text-emerald-700 shrink-0"
                    aria-hidden="true"
                  />
                  <span className="truncate">
                    {draftWasRestored
                      ? 'Borrador restaurado'
                      : 'Borrador guardado automáticamente'}
                    {formatDraftTime(draftSavedAt)
                      ? ` · ${formatDraftTime(draftSavedAt)}`
                      : ''}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleClearDraft}
                  className="text-xs font-semibold text-slate-500 hover:text-crimson-600 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
                >
                  Limpiar borrador
                </button>
              </div>
            )}

            <form onSubmit={handleCreateReceipt} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="receipt-athlete"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Atleta
                </label>
                {atletas.length === 0 ? (
                  <p className="mt-1 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                    Aún no hay atletas sincronizados. Usa{' '}
                    <strong>Alta atleta</strong> arriba o inicia sesión como
                    atleta o entrenador para sincronizar el plantel.
                  </p>
                ) : (
                  <select
                    id="receipt-athlete"
                    value={selectedAtletaId}
                    onChange={(e) => handleSelectAtleta(e.target.value)}
                    required
                    className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-charcoal-900 focus:border-crimson-600 focus:outline-none focus:ring-2 focus:ring-crimson-600/20"
                  >
                    <option value="">Selecciona un atleta...</option>
                    {atletas.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.nombre_completo}
                        {a.equipo ? ` · ${a.equipo}` : ''}
                        {a.rama ? ` · ${a.rama}` : ''}
                        {a.numero_camiseta > 0 ? ` · #${a.numero_camiseta}` : ''}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              <div>
                <label
                  htmlFor="receipt-phone"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Teléfono WhatsApp del atleta / tutor
                </label>
                <input
                  id="receipt-phone"
                  type="tel"
                  value={telefonoContacto}
                  onChange={(e) => {
                    draftDirtyRef.current = true;
                    setDraftWasRestored(false);
                    setTelefonoContacto(e.target.value);
                  }}
                  placeholder="10 dígitos (ej. 5512345678)"
                  className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-mono tabular-nums text-charcoal-900 focus:border-crimson-600 focus:outline-none focus:ring-2 focus:ring-crimson-600/20"
                />
              </div>

              <div>
                <span className="block text-xs font-semibold text-slate-700">
                  Concepto de cobro
                </span>
                <div className="mt-1.5 grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1">
                  {(['Mensualidad', 'Uniforme', 'Otro'] as const).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        draftDirtyRef.current = true;
                        setDraftWasRestored(false);
                        setConcepto(c);
                      }}
                      className={`min-h-[40px] rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                        concepto === c
                          ? 'bg-charcoal-900 text-white'
                          : 'text-slate-600 hover:text-charcoal-900'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="receipt-description"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Detalle / Periodo
                </label>
                <input
                  id="receipt-description"
                  type="text"
                  maxLength={180}
                  value={descripcion}
                  onChange={(e) => {
                    draftDirtyRef.current = true;
                    setDraftWasRestored(false);
                    setDescripcion(e.target.value);
                  }}
                  placeholder={
                    concepto === 'Mensualidad'
                      ? 'Ej. Mensualidad Diciembre 2026'
                      : concepto === 'Uniforme'
                        ? 'Ej. Uniforme oficial completo talla M'
                        : 'Ej. Inscripción torneo regional'
                  }
                  className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-charcoal-900 focus:border-crimson-600 focus:outline-none focus:ring-2 focus:ring-crimson-600/20"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="receipt-amount"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Cantidad (MXN)
                  </label>
                  <input
                    id="receipt-amount"
                    type="number"
                    min="1"
                    max="500000"
                    step="0.01"
                    required
                    value={monto}
                    onChange={(e) => {
                      draftDirtyRef.current = true;
                      setDraftWasRestored(false);
                      setMonto(e.target.value);
                    }}
                    placeholder="850.00"
                    className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-mono tabular-nums text-charcoal-900 focus:border-crimson-600 focus:outline-none focus:ring-2 focus:ring-crimson-600/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="receipt-date"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Fecha
                  </label>
                  <input
                    id="receipt-date"
                    type="date"
                    required
                    value={fechaEmision}
                    onChange={(e) => {
                      draftDirtyRef.current = true;
                      setDraftWasRestored(false);
                      setFechaEmision(e.target.value);
                    }}
                    className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-mono tabular-nums text-charcoal-900 focus:border-crimson-600 focus:outline-none focus:ring-2 focus:ring-crimson-600/20"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 flex items-start gap-2.5">
                <CheckCircle2
                  className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="text-xs text-emerald-950">
                  <p className="font-semibold">Alta automática en Pagado</p>
                  <p className="mt-0.5 text-emerald-800">
                    Al emitir el recibo se registra automáticamente en Pagados
                    para descarga inmediata del atleta. Podrás cambiar su estado
                    después desde el historial.
                  </p>
                </div>
              </div>

              <div>
                <label
                  htmlFor="receipt-notes"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Observaciones (opcional)
                </label>
                <input
                  id="receipt-notes"
                  type="text"
                  maxLength={240}
                  value={notasAdmin}
                  onChange={(e) => {
                    draftDirtyRef.current = true;
                    setDraftWasRestored(false);
                    setNotasAdmin(e.target.value);
                  }}
                  placeholder="Ej. Pago por transferencia o efectivo en cancha"
                  className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-charcoal-900 focus:border-crimson-600 focus:outline-none focus:ring-2 focus:ring-crimson-600/20"
                />
              </div>

              <button
                type="submit"
                disabled={submitting || !selectedAtletaId}
                className="flex w-full min-h-[48px] items-center justify-center gap-2 rounded-xl bg-crimson-600 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-crimson-700 transition-colors disabled:opacity-50"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>
                  {submitting
                    ? 'Generando recibo...'
                    : `Generar y registrar Pagado ${nextFolioPreview}`}
                </span>
              </button>
            </form>
          </section>

          {/* Right: Receipts Ledger & Dispatch */}
          <section className="lg:col-span-7 rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-2xl font-bold text-charcoal-900">
                  Recibos emitidos
                </h2>
                <p className="text-xs text-slate-500">
                  Marca pagos confirmados, envía por WhatsApp o descarga copias
                </p>
              </div>
              <div className="relative w-full sm:w-64">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar atleta o folio..."
                  aria-label="Buscar recibos por atleta o folio"
                  className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs sm:text-sm focus:border-crimson-600 focus:bg-white focus:outline-none"
                />
              </div>
            </div>

            {/* Filters */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
                {(['Todos', 'Pendiente', 'Pagado'] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setEstadoFilter(status)}
                    className={`min-h-[36px] rounded-lg px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                      estadoFilter === status
                        ? 'bg-white text-charcoal-900 shadow-xs'
                        : 'text-slate-600 hover:text-charcoal-900'
                    }`}
                  >
                    {status === 'Pendiente'
                      ? 'Pendientes'
                      : status === 'Pagado'
                        ? 'Pagados'
                        : 'Todos'}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
                {(['Todos', 'Mensualidad', 'Uniforme', 'Otro'] as const).map(
                  (c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setConceptoFilter(c)}
                      className={`min-h-[36px] rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                        conceptoFilter === c
                          ? 'bg-charcoal-900 text-white'
                          : 'text-slate-600 hover:text-charcoal-900'
                      }`}
                    >
                      {c}
                    </button>
                  )
                )}
              </div>

              <div className="flex items-center gap-2">
                <label
                  htmlFor="admin-filter-equipo"
                  className="text-xs font-semibold text-slate-600 whitespace-nowrap"
                >
                  Equipo:
                </label>
                <select
                  id="admin-filter-equipo"
                  value={equipoFilter}
                  onChange={(e) =>
                    setEquipoFilter(
                      e.target.value as
                        | 'Todos'
                        | EquipoChapultepec
                        | 'Sin asignar'
                    )
                  }
                  className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-charcoal-900 focus:border-crimson-600 focus:outline-none"
                >
                  <option value="Todos">Todos</option>
                  <option value="Sin asignar">Sin asignar</option>
                  {EQUIPOS_CLUB.map((eq) => (
                    <option key={eq} value={eq}>
                      {eq}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-24 rounded-2xl border border-slate-200 bg-slate-50 animate-pulse"
                  />
                ))}
              </div>
            ) : filteredRecibos.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
                <ReceiptText
                  className="mx-auto h-8 w-8 text-slate-400"
                  aria-hidden="true"
                />
                <p className="mt-2 text-sm font-semibold text-charcoal-900">
                  Sin recibos para mostrar
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Genera el primer recibo con el formulario para asignarle su
                  folio único consecutivo.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-200 border-t border-b border-slate-200">
                {filteredRecibos.map((r) => {
                  const isPaid = r.estado === 'Pagado';
                  const waHref = buildWhatsAppReceiptHref(r);
                  const isBusy = busyReciboId === r.id;

                  return (
                    <article
                      key={r.id}
                      className="py-4 flex flex-col gap-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span className="font-mono font-bold text-crimson-600 tabular-nums">
                              {r.folio}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{r.concepto}</span>
                            {r.atleta_equipo && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-semibold text-charcoal-900">
                                  {r.atleta_equipo}
                                </span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {formatReceiptDate(r.fecha_emision)}
                            </span>
                          </div>
                          <h3 className="mt-1 text-base font-bold text-charcoal-900 truncate">
                            {r.atleta_nombre}
                          </h3>
                          <p className="text-xs sm:text-sm text-slate-600">
                            {r.descripcion}
                            {r.telefono_contacto
                              ? ` · Tel. ${r.telefono_contacto}`
                              : ''}
                          </p>
                        </div>

                        <div className="text-right shrink-0">
                          <p className="font-mono text-lg font-bold text-charcoal-900 tabular-nums">
                            {formatCurrencyMxn(r.monto)}
                          </p>
                          <p
                            className={`mt-0.5 inline-flex items-center gap-1 text-xs font-semibold ${
                              isPaid ? 'text-emerald-700' : 'text-amber-700'
                            }`}
                          >
                            {isPaid ? (
                              <CheckCircle2
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                            ) : (
                              <Clock
                                className="h-3.5 w-3.5"
                                aria-hidden="true"
                              />
                            )}
                            <span>{isPaid ? 'Pagado' : 'Pendiente'}</span>
                          </p>
                        </div>
                      </div>

                      {/* Row Controls */}
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleToggleEstado(r)}
                          className={`inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                            isPaid
                              ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                              : 'border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700'
                          } disabled:opacity-60`}
                        >
                          <CheckCircle2
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          <span>
                            {isPaid ? 'Pasar a Pendiente' : 'Marcar ya pagó'}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setPreviewRecibo(r)}
                          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-charcoal-900 hover:bg-slate-50 transition-colors whitespace-nowrap"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Recibo PNG / PDF</span>
                        </button>

                        {waHref ? (
                          <a
                            href={waHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors whitespace-nowrap"
                          >
                            <MessageCircle
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            <span>WhatsApp</span>
                          </a>
                        ) : (
                          <span className="text-xs text-slate-400 px-1">
                            Sin teléfono
                          </span>
                        )}

                        {confirmDeleteId === r.id ? (
                          <div className="ml-auto flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDeleteRecibo(r)}
                              className="inline-flex min-h-[38px] items-center justify-center rounded-xl bg-rose-600 px-3 py-1 text-xs font-semibold text-white hover:bg-rose-700"
                            >
                              Confirmar
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="inline-flex min-h-[38px] items-center justify-center rounded-xl border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(r.id)}
                            aria-label={`Eliminar recibo ${r.folio}`}
                            className="ml-auto inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 transition-colors"
                          >
                            <Trash2 className="h-4 w-4" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
        )}
      </main>

      {detailAthlete && (
        <AdminAthleteDetailModal
          athlete={detailAthlete}
          recibos={detailAthleteRecibos}
          busyReciboId={busyReciboId}
          deletingAthlete={deletingAthleteId === detailAthlete.id}
          onClose={() => setDetailAthleteId(null)}
          onEditAthlete={(athlete) =>
            setAthleteFormState({ mode: 'edit', athlete })
          }
          onDeleteAthlete={handleDeleteAthlete}
          onQuickEmitReceipt={handleQuickEmitReceipt}
          onToggleReciboEstado={handleToggleEstado}
          onPreviewRecibo={(recibo) => setPreviewRecibo(recibo)}
        />
      )}

      {athleteFormState && (
        <AdminAthleteFormModal
          mode={athleteFormState.mode}
          initialAthlete={athleteFormState.athlete}
          saving={savingAthleteModal}
          onClose={() => setAthleteFormState(null)}
          onSave={handleSaveAthleteModal}
        />
      )}

      {previewRecibo && (
        <ReceiptPreviewModal
          recibo={previewRecibo}
          isAdmin
          onClose={() => setPreviewRecibo(null)}
          onNotify={onNotify}
        />
      )}
    </div>
  );
};
