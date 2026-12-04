import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  AlertTriangle,
  BookOpenCheck,
  CheckCircle2,
  ClipboardList,
  Home,
  LogOut,
  Megaphone,
  ShieldCheck,
  Target,
  Users,
} from 'lucide-react';
import { AdminBillingDashboard } from './components/AdminBillingDashboard';
import { AdminQuickLoginModal } from './components/AdminQuickLoginModal';
import { AthleteDashboard } from './components/AthleteDashboard';
import { AthleteGoalsView } from './components/AthleteGoalsView';
import { AthleteOnboarding } from './components/AthleteOnboarding';
import { AthleteReceiptsSection } from './components/AthleteReceiptsSection';
import { ChapultepecCover } from './components/ChapultepecCover';
import { ClubLogo } from './components/ClubLogo';
import { CoachAthleteDetail } from './components/CoachAthleteDetail';
import { CoachDashboard } from './components/CoachDashboard';
import { CoachNotificationBell } from './components/CoachNotificationBell';
import { DiaryCheckInForm } from './components/DiaryCheckInForm';
import { LoginScreen } from './components/LoginScreen';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { TeamBulletinBoard } from './components/TeamBulletinBoard';
import { APP_CONFIG } from './config/appConfig';
import { auth, signInWithGoogle, signOutUser } from './firebase';
import {
  createCoachManualAthlete,
  deleteCoachUnifiedAthlete,
  fetchAthleteOwnRecibos,
  logoutAdminSession,
  subscribeCoachLiveEvents,
  syncAthleteDirectoryWithServer,
  syncCoachRosterWithServer,
  updateCoachUnifiedAthlete,
  verifyAdminSession,
  type UpsertBillingAthleteInput,
} from './services/billingApi';
import {
  type AttachedImageInput,
  type CreateAnuncioTablonInput,
  type CreateDiarioInput,
  type CreateMetaInput,
  type MetaFeedbackVideoInput,
  type UpdateAnuncioTablonInput,
  type UpdateAtletaPerfilInput,
  addDiarioEntradaInFirestore,
  addRespuestaHiloInFirestore,
  applyServerAthletePatchToFirestore,
  createAnuncioTablonInFirestore,
  createMetaInFirestore,
  deleteAnuncioTablonInFirestore,
  deleteAtletaAndHistoryInFirestore,
  deleteDiarioEntradaByCoachInFirestore,
  deleteMetaByCoachInFirestore,
  deleteRespuestaHiloByCoachInFirestore,
  ensureUserProfileOnSignIn,
  evaluateMetaAsCoachInFirestore,
  grantStickerReconocimientoInFirestore,
  isHeadCoachEmail,
  markAllCoachNotificationsAttendedInFirestore,
  markCoachNotificationAttendedInFirestore,
  markDiarioAsReadInFirestore,
  markMetaFeedbackAsReadInFirestore,
  revokeStickerReconocimientoInFirestore,
  saveAtletaOnboardingOrProfile,
  setAnuncioEnPortadaInFirestore,
  subscribeToAllAtletas,
  subscribeToAllDiario,
  subscribeToAllMetas,
  subscribeToAtletaDiario,
  subscribeToAtletaMetas,
  subscribeToCoachNotificacionesVistas,
  subscribeToReacciones,
  subscribeToReconocimientosStickers,
  subscribeToRespuestasHilo,
  subscribeToTablonAnuncios,
  subscribeToUserDoc,
  toggleAnuncioFijadoInFirestore,
  toggleReaccionInFirestore,
  updateAnuncioTablonInFirestore,
  updateAtletaAutoevaluacionInFirestore,
  updateAtletaByCoachInFirestore,
} from './services/firestoreRepository';
import type {
  AdminSessionState,
  AnuncioTablon,
  BillingAthleteRecord,
  CoachNotificationItem,
  DiarioEntrada,
  EntrenadorNotificacionVista,
  EstadoMeta,
  LogroStickerId,
  Meta,
  ReaccionItem,
  ReaccionTipo,
  ReciboPagoRecord,
  ReconocimientoSticker,
  RespuestaHilo,
  Usuario,
} from './types/volleymind';
import {
  type BrowserNotificationState,
  getBrowserNotificationPermission,
  requestBrowserNotificationPermission,
  showCoachBrowserNotification,
} from './utils/browserNotifications';
import type { CompressedImagePayload } from './utils/imageUpload';
import { evaluateAtletaStickers } from './utils/stickerCatalog';
import {
  buildCoachNotifications,
  hasUnreadCoachFeedback,
} from './utils/volleyballHelpers';

type AthleteTab = 'dashboard' | 'checkin' | 'metas' | 'tablon' | 'perfil';
type CoachTab = 'plantel' | 'tablon';

const ADMIN_UI_HINT_KEY = 'volleymind_admin_ui_hint';

function hasAdminUiHint(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(ADMIN_UI_HINT_KEY) === '1';
  } catch {
    return false;
  }
}

function setAdminUiHint(active: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (active) {
      window.localStorage.setItem(ADMIN_UI_HINT_KEY, '1');
    } else {
      window.localStorage.removeItem(ADMIN_UI_HINT_KEY);
    }
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

function shouldSkipCoverOnEntry(): boolean {
  if (typeof window === 'undefined') return false;
  if (hasAdminUiHint()) {
    return true;
  }
  const { pathname, search, hash } = window.location;
  if (pathname !== '/' && pathname !== '/index.html') {
    return true;
  }
  const combined = `${search}&${hash}`;
  return /(?:^|[?&#])(oobCode|mode|apiKey|code|state|action)=/i.test(combined);
}

function mapManualRecordToUsuario(rec: BillingAthleteRecord): Usuario {
  return {
    id: rec.id,
    rol: 'atleta',
    rama: rec.rama,
    equipo: rec.equipo,
    entrenadores:
      rec.entrenadores && rec.entrenadores.length > 0
        ? rec.entrenadores
        : undefined,
    email: rec.email || '',
    nombre_completo: rec.nombre_completo,
    fecha_nacimiento: rec.fecha_nacimiento || '2011-01-01',
    numero_camiseta: rec.numero_camiseta ?? 0,
    posicion_principal: rec.posicion_principal || 'Punta',
    estatura_cm: rec.estatura_cm ?? 165,
    alcance_ataque_cm: rec.alcance_ataque_cm ?? 260,
    nombre_tutor: rec.nombre_tutor || '',
    telefono_tutor: rec.telefono_tutor || '',
    consentimiento_datos: true,
    fecha_registro: rec.actualizado_en,
    fecha_actualizacion: rec.actualizado_en,
    onboarding_completo: true,
    origen: 'manual',
  };
}

export default function App() {
  const [entrar, setEntrar] = useState<boolean>(() => shouldSkipCoverOnEntry());
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [perfil, setPerfil] = useState<Usuario | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  // Scoped state (athlete sees ONLY own metas/diario; head coach sees ALL)
  const [atletasRoster, setAtletasRoster] = useState<Usuario[]>([]);
  const [manualAtletas, setManualAtletas] = useState<BillingAthleteRecord[]>(
    []
  );
  const [metas, setMetas] = useState<Meta[]>([]);
  const [diario, setDiario] = useState<DiarioEntrada[]>([]);
  const [anunciosTablon, setAnunciosTablon] = useState<AnuncioTablon[]>([]);
  const [reacciones, setReacciones] = useState<ReaccionItem[]>([]);
  const [respuestasHilo, setRespuestasHilo] = useState<RespuestaHilo[]>([]);
  const [coachNotifVistas, setCoachNotifVistas] = useState<
    EntrenadorNotificacionVista[]
  >([]);
  const [reconocimientosStickers, setReconocimientosStickers] = useState<
    ReconocimientoSticker[]
  >([]);
  const [coachStreamsLoaded, setCoachStreamsLoaded] = useState(false);
  const [coachAtletasLoaded, setCoachAtletasLoaded] = useState(false);
  const [athleteStreamsLoaded, setAthleteStreamsLoaded] = useState(false);

  const [athleteTab, setAthleteTab] = useState<AthleteTab>('dashboard');
  const [coachTab, setCoachTab] = useState<CoachTab>('plantel');
  const [autoOpenGoalForm, setAutoOpenGoalForm] = useState(false);
  const [coachSelectedAtletaId, setCoachSelectedAtletaId] = useState<
    string | null
  >(null);
  const [highlightedTablonId, setHighlightedTablonId] = useState<string | null>(
    null
  );
  const [browserNotifPermission, setBrowserNotifPermission] =
    useState<BrowserNotificationState>(() =>
      getBrowserNotificationPermission()
    );
  const [adminSession, setAdminSession] = useState<AdminSessionState | null>(
    null
  );
  const [showAdminPortal, setShowAdminPortal] = useState<boolean>(false);
  const [showAdminUnlockModal, setShowAdminUnlockModal] = useState(false);
  const [adminSessionChecking, setAdminSessionChecking] = useState<boolean>(
    () => hasAdminUiHint()
  );
  const [atletaRecibos, setAtletaRecibos] = useState<ReciboPagoRecord[]>([]);
  const [atletaRecibosLoading, setAtletaRecibosLoading] = useState(false);
  const [toastState, setToastState] = useState<{
    text: string;
    isError?: boolean;
  } | null>(null);
  const [runtimeError, setRuntimeError] = useState<Error | null>(null);

  const coachNotifHydratedRef = useRef(false);
  const seenCoachNotifKeysRef = useRef<Set<string>>(new Set());
  const athleteStickersHydratedRef = useRef(false);
  const unlockedStickerIdsRef = useRef<Set<LogroStickerId>>(new Set());
  const atletasRosterRef = useRef<Usuario[]>(atletasRoster);
  atletasRosterRef.current = atletasRoster;
  const coachSelectedAtletaIdRef = useRef<string | null>(coachSelectedAtletaId);
  coachSelectedAtletaIdRef.current = coachSelectedAtletaId;
  const reconcileInFlightRef = useRef(false);
  const reconcileQueuedRef = useRef(false);
  const pendingCoachDeletesRef = useRef<Set<string>>(new Set());

  if (runtimeError) {
    throw runtimeError;
  }

  const showToast = useCallback((msg: string, isError = false) => {
    setToastState({ text: msg, isError });
  }, []);

  const reportActionError = useCallback(
    (err: unknown, fallbackMessage: string) => {
      console.error(fallbackMessage, err);
      showToast(fallbackMessage, true);
    },
    [showToast]
  );

  useEffect(() => {
    if (!toastState) return;
    const timer = window.setTimeout(() => setToastState(null), 3500);
    return () => window.clearTimeout(timer);
  }, [toastState]);

  // 1a. Verify persistent Administrative HttpOnly cookie session on mount
  useEffect(() => {
    let active = true;
    verifyAdminSession()
      .then((restored) => {
        if (!active) return;
        if (restored) {
          setAdminSession(restored);
          setShowAdminPortal(true);
          setAdminUiHint(true);
          setEntrar(true);
        } else {
          setShowAdminPortal(false);
          setAdminUiHint(false);
        }
      })
      .catch(() => {
        if (!active) return;
        setAdminUiHint(false);
      })
      .finally(() => {
        if (active) setAdminSessionChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // 1b. Firebase Auth session listener (persists automatically across reloads/PWA)
  useEffect(() => {
    let unsubUserDoc: (() => void) | undefined;

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (unsubUserDoc) {
        unsubUserDoc();
        unsubUserDoc = undefined;
      }

      if (!user) {
        setFirebaseUser(null);
        setPerfil(null);
        setAtletasRoster([]);
        setManualAtletas([]);
        setMetas([]);
        setDiario([]);
        setAnunciosTablon([]);
        setReacciones([]);
        setRespuestasHilo([]);
        setCoachNotifVistas([]);
        setReconocimientosStickers([]);
        setCoachStreamsLoaded(false);
        setCoachAtletasLoaded(false);
        setAthleteStreamsLoaded(false);
        coachNotifHydratedRef.current = false;
        seenCoachNotifKeysRef.current.clear();
        athleteStickersHydratedRef.current = false;
        unlockedStickerIdsRef.current.clear();
        setCoachSelectedAtletaId(null);
        setHighlightedTablonId(null);
        setCoachTab('plantel');
        setAtletaRecibos([]);
        setAuthReady(true);
        return;
      }

      setFirebaseUser(user);
      setProfileLoading(true);
      setAuthReady(true);

      try {
        const ensured = await ensureUserProfileOnSignIn(user);
        setPerfil(ensured);
        unsubUserDoc = subscribeToUserDoc(
          user.uid,
          (docData) => {
            if (docData) setPerfil(docData);
            setProfileLoading(false);
          },
          (err) => {
            setRuntimeError(err);
            setProfileLoading(false);
          }
        );
      } catch (err) {
        setRuntimeError(err as Error);
        setProfileLoading(false);
      }
    });

    return () => {
      unsubAuth();
      if (unsubUserDoc) unsubUserDoc();
    };
  }, []);

  // 2. Role-scoped Firestore real-time subscriptions
  const firebaseUid = firebaseUser?.uid ?? null;
  const perfilId = perfil?.id ?? null;
  const perfilRol = perfil?.rol ?? null;
  const perfilRama = perfil?.rama;
  const perfilOnboarding = perfil?.onboarding_completo ?? false;

  useEffect(() => {
    if (!firebaseUid || !perfilId || !perfilRol) return;

    if (perfilRol === 'entrenador') {
      setCoachStreamsLoaded(false);
      setCoachAtletasLoaded(false);
      coachNotifHydratedRef.current = false;
      seenCoachNotifKeysRef.current.clear();

      const loadedFlags = {
        atletas: false,
        metas: false,
        diario: false,
        tablon: false,
        reacciones: false,
        respuestas: false,
        vistas: false,
        stickers: false,
      };
      const markLoaded = (key: keyof typeof loadedFlags) => {
        if (loadedFlags[key]) return;
        loadedFlags[key] = true;
        if (Object.values(loadedFlags).every(Boolean)) {
          setCoachStreamsLoaded(true);
        }
      };

      const unsubAtletas = subscribeToAllAtletas((data) => {
        setAtletasRoster(data);
        setCoachAtletasLoaded(true);
        markLoaded('atletas');
      }, setRuntimeError);
      const unsubMetas = subscribeToAllMetas((data) => {
        setMetas(data);
        markLoaded('metas');
      }, setRuntimeError);
      const unsubDiario = subscribeToAllDiario((data) => {
        setDiario(data);
        markLoaded('diario');
      }, setRuntimeError);
      const unsubTablon = subscribeToTablonAnuncios(
        'entrenador',
        undefined,
        (data) => {
          setAnunciosTablon(data);
          markLoaded('tablon');
        },
        setRuntimeError
      );
      const unsubReacciones = subscribeToReacciones(
        'entrenador',
        perfilId,
        (data) => {
          setReacciones(data);
          markLoaded('reacciones');
        },
        setRuntimeError
      );
      const unsubRespuestas = subscribeToRespuestasHilo(
        'entrenador',
        perfilId,
        undefined,
        (data) => {
          setRespuestasHilo(data);
          markLoaded('respuestas');
        },
        setRuntimeError
      );
      const unsubVistas = subscribeToCoachNotificacionesVistas(
        (data) => {
          setCoachNotifVistas(data);
          markLoaded('vistas');
        },
        setRuntimeError
      );
      const unsubStickers = subscribeToReconocimientosStickers(
        'entrenador',
        perfilId,
        (data) => {
          setReconocimientosStickers(data);
          markLoaded('stickers');
        },
        setRuntimeError
      );
      return () => {
        unsubAtletas();
        unsubMetas();
        unsubDiario();
        unsubTablon();
        unsubReacciones();
        unsubRespuestas();
        unsubVistas();
        unsubStickers();
        setCoachStreamsLoaded(false);
        setCoachAtletasLoaded(false);
      };
    }

    setAthleteStreamsLoaded(false);
    athleteStickersHydratedRef.current = false;
    unlockedStickerIdsRef.current.clear();

    if (!perfilOnboarding) {
      setMetas([]);
      setDiario([]);
      setAnunciosTablon([]);
      setReacciones([]);
      setRespuestasHilo([]);
      setReconocimientosStickers([]);
      return;
    }

    const athleteFlags = {
      metas: false,
      diario: false,
      tablon: false,
      reacciones: false,
      respuestas: false,
      stickers: false,
    };
    const markAthleteLoaded = (key: keyof typeof athleteFlags) => {
      if (athleteFlags[key]) return;
      athleteFlags[key] = true;
      if (Object.values(athleteFlags).every(Boolean)) {
        setAthleteStreamsLoaded(true);
      }
    };

    const unsubMyMetas = subscribeToAtletaMetas(
      perfilId,
      (data) => {
        setMetas(data);
        markAthleteLoaded('metas');
      },
      setRuntimeError
    );
    const unsubMyDiario = subscribeToAtletaDiario(
      perfilId,
      (data) => {
        setDiario(data);
        markAthleteLoaded('diario');
      },
      setRuntimeError
    );
    const unsubTablon = subscribeToTablonAnuncios(
      'atleta',
      perfilRama,
      (data) => {
        setAnunciosTablon(data);
        markAthleteLoaded('tablon');
      },
      setRuntimeError
    );
    const unsubReacciones = subscribeToReacciones(
      'atleta',
      perfilId,
      (data) => {
        setReacciones(data);
        markAthleteLoaded('reacciones');
      },
      setRuntimeError
    );
    const unsubRespuestas = subscribeToRespuestasHilo(
      'atleta',
      perfilId,
      perfilRama,
      (data) => {
        setRespuestasHilo(data);
        markAthleteLoaded('respuestas');
      },
      setRuntimeError
    );
    const unsubStickers = subscribeToReconocimientosStickers(
      'atleta',
      perfilId,
      (data) => {
        setReconocimientosStickers(data);
        markAthleteLoaded('stickers');
      },
      setRuntimeError
    );
    return () => {
      unsubMyMetas();
      unsubMyDiario();
      unsubTablon();
      unsubReacciones();
      unsubRespuestas();
      unsubStickers();
      setAthleteStreamsLoaded(false);
    };
  }, [firebaseUid, perfilId, perfilRol, perfilRama, perfilOnboarding]);

  // 2b. Unified bidirectional roster sync (Firestore <-> Server <-> Admin)
  const combinedCoachAtletas = useMemo(() => {
    if (perfilRol !== 'entrenador') return [];
    const firestoreIds = new Set(atletasRoster.map((a) => a.id));
    const firestoreMapped: Usuario[] = atletasRoster.map((a) => ({
      ...a,
      origen: 'firestore',
    }));
    const manualMapped: Usuario[] = manualAtletas
      .filter((m) => !firestoreIds.has(m.id))
      .map(mapManualRecordToUsuario);
    return [...firestoreMapped, ...manualMapped].sort((a, b) =>
      a.nombre_completo.localeCompare(b.nombre_completo, 'es')
    );
  }, [perfilRol, atletasRoster, manualAtletas]);

  const refreshAtletaRecibos = useCallback(async () => {
    if (!firebaseUser || perfilRol !== 'atleta') return;
    setAtletaRecibosLoading(true);
    try {
      const idToken = await firebaseUser.getIdToken();
      const items = await fetchAthleteOwnRecibos(idToken);
      setAtletaRecibos(items);
    } catch (err) {
      console.warn('No se pudieron consultar los recibos del atleta:', err);
    } finally {
      setAtletaRecibosLoading(false);
    }
  }, [firebaseUser, perfilRol]);

  // Athlete bidirectional LWW sync + own receipts refresh (only after onboarding is complete)
  useEffect(() => {
    if (
      !firebaseUser ||
      !perfil ||
      perfil.rol !== 'atleta' ||
      !perfil.onboarding_completo
    ) {
      return;
    }
    let active = true;
    firebaseUser
      .getIdToken()
      .then(async (idToken) => {
        if (!active) return;
        const syncRes = await syncAthleteDirectoryWithServer(
          idToken,
          perfil
        ).catch(() => null);
        if (!active) return;
        if (syncRes?.action === 'pull' && syncRes.atleta) {
          await applyServerAthletePatchToFirestore(
            perfil.id,
            syncRes.atleta,
            perfil
          ).catch((err) =>
            console.warn('No se pudo aplicar actualización administrativa:', err)
          );
        }
        await refreshAtletaRecibos();
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [
    firebaseUser,
    perfil?.id,
    perfil?.rol,
    perfil?.onboarding_completo,
    perfil?.nombre_completo,
    perfil?.rama,
    perfil?.equipo,
    perfil?.entrenadores?.join('|'),
    perfil?.numero_camiseta,
    perfil?.posicion_principal,
    perfil?.fecha_nacimiento,
    perfil?.estatura_cm,
    perfil?.alcance_ataque_cm,
    perfil?.nombre_tutor,
    perfil?.telefono_tutor,
    perfil?.email,
    perfil?.fecha_actualizacion,
    refreshAtletaRecibos,
  ]);

  // Serialized Head Coach bidirectional roster reconciliation (LWW + tombstones + manual athletes)
  const reconcileCoachRoster = useCallback(async () => {
    if (!firebaseUser || perfilRol !== 'entrenador') return;
    if (reconcileInFlightRef.current) {
      reconcileQueuedRef.current = true;
      return;
    }
    reconcileInFlightRef.current = true;
    try {
      const currentRoster = atletasRosterRef.current.filter(
        (u) => !pendingCoachDeletesRef.current.has(u.id)
      );
      let syncRes;
      try {
        const idToken = await firebaseUser.getIdToken();
        syncRes = await syncCoachRosterWithServer(idToken, currentRoster, {
          fullSnapshot: true,
        });
      } catch {
        const refreshedToken = await firebaseUser.getIdToken(true);
        syncRes = await syncCoachRosterWithServer(
          refreshedToken,
          currentRoster,
          { fullSnapshot: true }
        );
      }
      setManualAtletas(syncRes.manualAthletes);

      if (syncRes.pullToFirestore.length > 0) {
        const byId = new Map(currentRoster.map((u) => [u.id, u]));
        for (const serverRec of syncRes.pullToFirestore) {
          const existingUser = byId.get(serverRec.id);
          if (!existingUser) continue;
          await applyServerAthletePatchToFirestore(
            serverRec.id,
            serverRec,
            existingUser
          ).catch((err) =>
            console.warn(
              'No se pudo aplicar cambio administrativo en Firestore:',
              err
            )
          );
        }
      }

      if (syncRes.deleteFromFirestoreIds.length > 0) {
        for (const deletedId of syncRes.deleteFromFirestoreIds) {
          await deleteAtletaAndHistoryInFirestore(
            deletedId,
            'entrenador'
          ).catch((err) =>
            console.warn(
              'No se pudo sincronizar baja administrativa en Firestore:',
              err
            )
          );
          if (coachSelectedAtletaIdRef.current === deletedId) {
            setCoachSelectedAtletaId(null);
          }
        }
      }
    } catch (err) {
      console.warn('Error en sincronización bidireccional del plantel:', err);
    } finally {
      reconcileInFlightRef.current = false;
      if (reconcileQueuedRef.current) {
        reconcileQueuedRef.current = false;
        void reconcileCoachRoster();
      }
    }
  }, [firebaseUser, perfilRol]);

  useEffect(() => {
    if (!firebaseUser || perfilRol !== 'entrenador' || !coachAtletasLoaded) {
      return;
    }
    void reconcileCoachRoster();
  }, [firebaseUser, perfilRol, coachAtletasLoaded, atletasRoster, reconcileCoachRoster]);

  // Real-time SSE live event stream + tab focus reconciliation for Head Coach
  useEffect(() => {
    if (!firebaseUser || perfilRol !== 'entrenador' || !coachAtletasLoaded) {
      return;
    }
    let debounceTimer: ReturnType<typeof setTimeout> | null = null;
    const scheduleReconcile = () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        void reconcileCoachRoster();
      }, 250);
    };

    const unsubscribe = subscribeCoachLiveEvents(
      () => firebaseUser.getIdToken(),
      (ev) => {
        if (ev.type === 'athletes:changed') {
          scheduleReconcile();
        }
      }
    );

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        scheduleReconcile();
      }
    };

    window.addEventListener('focus', scheduleReconcile);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      window.removeEventListener('focus', scheduleReconcile);
      document.removeEventListener('visibilitychange', handleVisibility);
      unsubscribe();
    };
  }, [firebaseUser, perfilRol, coachAtletasLoaded, reconcileCoachRoster]);

  const coachNotifications = useMemo(() => {
    if (perfilRol !== 'entrenador') return [];
    return buildCoachNotifications({
      atletas: combinedCoachAtletas,
      metas,
      diario,
      anunciosTablon,
      reacciones,
      respuestasHilo,
      vistas: coachNotifVistas,
    });
  }, [
    perfilRol,
    combinedCoachAtletas,
    metas,
    diario,
    anunciosTablon,
    reacciones,
    respuestasHilo,
    coachNotifVistas,
  ]);

  const handleOpenCoachNotification = useCallback(
    (item: CoachNotificationItem) => {
      if (!perfilRol) return;
      if (!item.atendida) {
        markCoachNotificationAttendedInFirestore(perfilRol, item).catch(
          (err) => setRuntimeError(err as Error)
        );
      }
      if (item.targetTablonId) {
        setCoachSelectedAtletaId(null);
        setCoachTab('tablon');
        setHighlightedTablonId(item.targetTablonId);
      } else if (item.atletaId) {
        setHighlightedTablonId(null);
        setCoachTab('plantel');
        setCoachSelectedAtletaId(item.atletaId);
      }
    },
    [perfilRol]
  );

  useEffect(() => {
    if (perfilRol !== 'entrenador' || !coachStreamsLoaded) return;

    const pendingItems = coachNotifications.filter((n) => !n.atendida);

    if (!coachNotifHydratedRef.current) {
      for (const item of pendingItems) {
        seenCoachNotifKeysRef.current.add(`${item.id}::${item.fechaEvento}`);
      }
      coachNotifHydratedRef.current = true;
      return;
    }

    const newlyArrived = pendingItems.filter(
      (item) =>
        !seenCoachNotifKeysRef.current.has(`${item.id}::${item.fechaEvento}`)
    );

    if (newlyArrived.length === 0) return;

    for (const item of newlyArrived) {
      seenCoachNotifKeysRef.current.add(`${item.id}::${item.fechaEvento}`);
    }

    showToast(
      newlyArrived.length === 1
        ? newlyArrived[0].titulo
        : `${newlyArrived.length} nuevas notificaciones de atletas`
    );

    for (const item of newlyArrived.slice(0, 3)) {
      showCoachBrowserNotification(item, () =>
        handleOpenCoachNotification(item)
      );
    }
  }, [
    perfilRol,
    coachStreamsLoaded,
    coachNotifications,
    handleOpenCoachNotification,
    showToast,
  ]);

  useEffect(() => {
    if (!highlightedTablonId) return;
    const timer = window.setTimeout(() => setHighlightedTablonId(null), 5000);
    return () => window.clearTimeout(timer);
  }, [highlightedTablonId]);

  const athleteStickersEvaluated = useMemo(() => {
    if (perfilRol !== 'atleta' || !perfilId || !perfilOnboarding) return [];
    return evaluateAtletaStickers({
      atletaId: perfilId,
      metas,
      diario,
      reacciones,
      respuestasHilo,
      reconocimientos: reconocimientosStickers,
    });
  }, [
    perfilRol,
    perfilId,
    perfilOnboarding,
    metas,
    diario,
    reacciones,
    respuestasHilo,
    reconocimientosStickers,
  ]);

  useEffect(() => {
    if (perfilRol !== 'atleta' || !athleteStreamsLoaded) return;

    const currentUnlocked = athleteStickersEvaluated.filter(
      (s) => s.desbloqueado
    );

    if (!athleteStickersHydratedRef.current) {
      unlockedStickerIdsRef.current = new Set(
        currentUnlocked.map((s) => s.catalogo.id)
      );
      athleteStickersHydratedRef.current = true;
      return;
    }

    const newlyUnlocked = currentUnlocked.filter(
      (s) => !unlockedStickerIdsRef.current.has(s.catalogo.id)
    );

    if (newlyUnlocked.length === 0) return;

    for (const s of newlyUnlocked) {
      unlockedStickerIdsRef.current.add(s.catalogo.id);
    }

    showToast(
      newlyUnlocked.length === 1
        ? `¡Nuevo sticker desbloqueado: ${newlyUnlocked[0].catalogo.titulo}!`
        : `¡Desbloqueaste ${newlyUnlocked.length} nuevos stickers de voleibol!`
    );
  }, [perfilRol, athleteStreamsLoaded, athleteStickersEvaluated, showToast]);

  // Handlers
  const handleCompleteOnboarding = async (input: UpdateAtletaPerfilInput) => {
    if (!perfil) return;
    try {
      const updatedAtIso = await saveAtletaOnboardingOrProfile(perfil.id, input);
      if (firebaseUser) {
        const idToken = await firebaseUser.getIdToken();
        await syncAthleteDirectoryWithServer(
          idToken,
          {
            ...perfil,
            nombre_completo: input.nombre_completo.trim(),
            rama:
              input.rama === 'Femenil' || input.rama === 'Varonil'
                ? input.rama
                : undefined,
            equipo: input.equipo || undefined,
            entrenadores:
              input.entrenadores && input.entrenadores.length > 0
                ? input.entrenadores
                : undefined,
            fecha_nacimiento: input.fecha_nacimiento,
            numero_camiseta: input.numero_camiseta,
            posicion_principal: input.posicion_principal,
            estatura_cm: input.estatura_cm,
            alcance_ataque_cm: input.alcance_ataque_cm,
            nombre_tutor: input.nombre_tutor.trim(),
            telefono_tutor: input.telefono_tutor,
            consentimiento_datos: input.consentimiento_datos,
            onboarding_completo: true,
            fecha_actualizacion: updatedAtIso,
          },
          { forceOverwrite: true }
        ).catch(() => undefined);
      }
      setAthleteTab('dashboard');
      showToast(
        `¡Bienvenido/a ${input.nombre_completo.split(' ')[0]} - #${input.numero_camiseta}!`
      );
    } catch (err) {
      reportActionError(err, 'No se pudo guardar tu ficha. Intenta de nuevo.');
    }
  };

  const handleUpdateAtletaPerfil = async (input: UpdateAtletaPerfilInput) => {
    if (!perfil) return;
    try {
      const updatedAtIso = await saveAtletaOnboardingOrProfile(perfil.id, input);
      if (firebaseUser) {
        const idToken = await firebaseUser.getIdToken();
        await syncAthleteDirectoryWithServer(
          idToken,
          {
            ...perfil,
            nombre_completo: input.nombre_completo.trim(),
            rama:
              input.rama === 'Femenil' || input.rama === 'Varonil'
                ? input.rama
                : undefined,
            equipo: input.equipo || undefined,
            entrenadores:
              input.entrenadores && input.entrenadores.length > 0
                ? input.entrenadores
                : undefined,
            fecha_nacimiento: input.fecha_nacimiento,
            numero_camiseta: input.numero_camiseta,
            posicion_principal: input.posicion_principal,
            estatura_cm: input.estatura_cm,
            alcance_ataque_cm: input.alcance_ataque_cm,
            nombre_tutor: input.nombre_tutor.trim(),
            telefono_tutor: input.telefono_tutor,
            consentimiento_datos: input.consentimiento_datos,
            onboarding_completo: true,
            fecha_actualizacion: updatedAtIso,
          },
          { forceOverwrite: true }
        ).catch(() => undefined);
      }
      setAthleteTab('dashboard');
      showToast('Ficha deportiva y contacto de tutor actualizados.');
    } catch (err) {
      reportActionError(err, 'No se pudo actualizar tu ficha deportiva.');
    }
  };

  const handleSaveDiario = async (input: CreateDiarioInput) => {
    try {
      await addDiarioEntradaInFirestore(input);
      setAthleteTab('dashboard');
      showToast('Check-in diario guardado correctamente.');
    } catch (err) {
      reportActionError(err, 'No se pudo guardar tu registro del diario.');
    }
  };

  const handleCreateMeta = async (input: CreateMetaInput) => {
    try {
      await createMetaInFirestore(input);
      showToast('Meta propuesta. Pendiente de revisión del entrenador.');
    } catch (err) {
      reportActionError(err, 'No se pudo crear la meta. Intenta de nuevo.');
    }
  };

  const handleUpdateAutoevaluacion = async (metaId: string, valor: number) => {
    try {
      await updateAtletaAutoevaluacionInFirestore(metaId, valor);
      showToast(`Autoevaluación actualizada (${valor}/5).`);
    } catch (err) {
      reportActionError(err, 'No se pudo actualizar la autoevaluación.');
    }
  };

  const handleEvaluateMetaAsCoach = async (
    metaId: string,
    atletaId: string,
    estado: EstadoMeta,
    feedback: string,
    video?: MetaFeedbackVideoInput,
    imagen?: AttachedImageInput,
    prevImagenId?: string
  ) => {
    if (!perfil) return;
    try {
      await evaluateMetaAsCoachInFirestore(
        metaId,
        perfil.rol,
        perfil.id,
        atletaId,
        estado,
        feedback,
        video,
        imagen,
        prevImagenId
      );
      showToast('Evaluación y retroalimentación guardadas.');
    } catch (err) {
      reportActionError(err, 'No se pudo guardar la evaluación de la meta.');
    }
  };

  const handleMarkDiarioRead = async (entradaId: string) => {
    if (!perfil) return;
    try {
      await markDiarioAsReadInFirestore(entradaId, perfil.rol);
    } catch (err) {
      reportActionError(err, 'No se pudo marcar el diario como leído.');
    }
  };

  const handleMarkMetaFeedbackRead = async (metaId: string) => {
    try {
      await markMetaFeedbackAsReadInFirestore(metaId);
      showToast('Comentario marcado como leído.');
    } catch (err) {
      reportActionError(err, 'No se pudo marcar el comentario como leído.');
    }
  };

  const handleCreateAthleteByCoach = async (
    input: UpsertBillingAthleteInput
  ) => {
    if (!perfil || !firebaseUser) return;
    try {
      const idToken = await firebaseUser.getIdToken();
      const created = await createCoachManualAthlete(idToken, input);
      setManualAtletas((prev) =>
        [...prev.filter((a) => a.id !== created.id), created].sort((a, b) =>
          a.nombre_completo.localeCompare(b.nombre_completo, 'es')
        )
      );
      showToast(
        `Atleta "${created.nombre_completo}" registrado y sincronizado con Administración.`
      );
    } catch (err) {
      reportActionError(err, 'No se pudo registrar el atleta.');
    }
  };

  const handleUpdateAtletaByCoach = async (
    atletaId: string,
    input: UpdateAtletaPerfilInput
  ) => {
    if (!perfil || !firebaseUser) return;
    const isManual =
      atletaId.startsWith('manual_') ||
      manualAtletas.some((m) => m.id === atletaId);

    try {
      const idToken = await firebaseUser.getIdToken();
      if (isManual) {
        const updated = await updateCoachUnifiedAthlete(idToken, atletaId, {
          nombre_completo: input.nombre_completo,
          rama: input.rama ?? '',
          equipo: input.equipo ?? '',
          entrenadores: input.entrenadores ?? [],
          numero_camiseta: input.numero_camiseta,
          posicion_principal: input.posicion_principal,
          fecha_nacimiento: input.fecha_nacimiento,
          estatura_cm: input.estatura_cm,
          alcance_ataque_cm: input.alcance_ataque_cm,
          nombre_tutor: input.nombre_tutor,
          telefono_tutor: input.telefono_tutor,
        });
        setManualAtletas((prev) =>
          [...prev.filter((a) => a.id !== updated.id), updated].sort((a, b) =>
            a.nombre_completo.localeCompare(b.nombre_completo, 'es')
          )
        );
      } else {
        const updatedAtIso = await updateAtletaByCoachInFirestore(
          atletaId,
          perfil.rol,
          input
        );
        await updateCoachUnifiedAthlete(idToken, atletaId, {
          nombre_completo: input.nombre_completo,
          rama: input.rama ?? '',
          equipo: input.equipo ?? '',
          entrenadores: input.entrenadores ?? [],
          numero_camiseta: input.numero_camiseta,
          posicion_principal: input.posicion_principal,
          fecha_nacimiento: input.fecha_nacimiento,
          estatura_cm: input.estatura_cm,
          alcance_ataque_cm: input.alcance_ataque_cm,
          nombre_tutor: input.nombre_tutor,
          telefono_tutor: input.telefono_tutor,
          fecha_actualizacion: updatedAtIso ?? new Date().toISOString(),
        }).catch(() => undefined);
      }
      showToast('Datos del atleta actualizados y sincronizados.');
    } catch (err) {
      reportActionError(err, 'No se pudieron actualizar los datos del atleta.');
    }
  };

  const handleDeleteAtletaByCoach = async (atletaId: string) => {
    if (!perfil || !firebaseUser) return;
    const isManual =
      atletaId.startsWith('manual_') ||
      manualAtletas.some((m) => m.id === atletaId);

    pendingCoachDeletesRef.current.add(atletaId);
    try {
      try {
        const idToken = await firebaseUser.getIdToken();
        await deleteCoachUnifiedAthlete(idToken, atletaId);
      } catch {
        const refreshedToken = await firebaseUser.getIdToken(true);
        await deleteCoachUnifiedAthlete(refreshedToken, atletaId);
      }
      if (!isManual) {
        await deleteAtletaAndHistoryInFirestore(atletaId, perfil.rol);
      }
      setManualAtletas((prev) => prev.filter((a) => a.id !== atletaId));
      setCoachSelectedAtletaId(null);
      showToast('Atleta eliminado del plantel y de Administración.');
    } catch (err) {
      reportActionError(err, 'No se pudo eliminar el expediente del atleta.');
    } finally {
      pendingCoachDeletesRef.current.delete(atletaId);
    }
  };

  const handleLinkCoachFromAdmin = useCallback(async () => {
    try {
      const cred = await signInWithGoogle();
      const email = cred.user.email ?? '';
      if (!isHeadCoachEmail(email)) {
        await signOutUser().catch(() => undefined);
        showToast(
          'Usa un correo de entrenador autorizado para sincronizar el plantel.',
          true
        );
        return;
      }
      showToast(
        'Cuenta de entrenador vinculada. Sincronizando base de datos en vivo...'
      );
    } catch (err) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: string }).code)
          : '';
      if (code !== 'auth/popup-closed-by-user') {
        showToast(
          'No se pudo conectar con Google para sincronizar entrenadores.',
          true
        );
      }
    }
  }, [showToast]);

  const handleFirestoreDirectUpdateFromAdmin = useCallback(
    async (saved: BillingAthleteRecord) => {
      if (!firebaseUser || perfilRol !== 'entrenador') return;
      const existing = atletasRosterRef.current.find((u) => u.id === saved.id);
      if (!existing) return;
      await applyServerAthletePatchToFirestore(saved.id, saved, existing);
    },
    [firebaseUser, perfilRol]
  );

  const handleFirestoreDirectDeleteFromAdmin = useCallback(
    async (athlete: BillingAthleteRecord) => {
      if (!firebaseUser || perfilRol !== 'entrenador') return;
      pendingCoachDeletesRef.current.add(athlete.id);
      try {
        await deleteAtletaAndHistoryInFirestore(athlete.id, 'entrenador');
      } finally {
        pendingCoachDeletesRef.current.delete(athlete.id);
      }
    },
    [firebaseUser, perfilRol]
  );

  const handleDeleteMetaByCoach = async (metaId: string) => {
    if (!perfil) return;
    try {
      await deleteMetaByCoachInFirestore(metaId, perfil.rol);
      showToast('Meta eliminada.');
    } catch (err) {
      reportActionError(err, 'No se pudo eliminar la meta.');
    }
  };

  const handleDeleteDiarioByCoach = async (entradaId: string) => {
    if (!perfil) return;
    try {
      await deleteDiarioEntradaByCoachInFirestore(entradaId, perfil.rol);
      showToast('Registro del diario eliminado.');
    } catch (err) {
      reportActionError(err, 'No se pudo eliminar el registro del diario.');
    }
  };

  const handleCreateAnuncioTablon = async (input: CreateAnuncioTablonInput) => {
    if (!perfil) return;
    try {
      await createAnuncioTablonInFirestore(perfil.rol, input);
      showToast('Publicación agregada al tablón del club.');
    } catch (err) {
      reportActionError(err, 'No se pudo publicar en el tablón.');
    }
  };

  const handleUpdateAnuncioTablon = async (
    anuncioId: string,
    input: UpdateAnuncioTablonInput
  ) => {
    if (!perfil) return;
    try {
      await updateAnuncioTablonInFirestore(anuncioId, perfil.rol, input);
      showToast('Publicación del tablón actualizada.');
    } catch (err) {
      reportActionError(err, 'No se pudo actualizar la publicación.');
    }
  };

  const handleToggleFijadoAnuncio = async (
    anuncioId: string,
    fijado: boolean
  ) => {
    if (!perfil) return;
    try {
      await toggleAnuncioFijadoInFirestore(anuncioId, perfil.rol, fijado);
      showToast(
        fijado
          ? 'Publicación fijada arriba en el tablón.'
          : 'Publicación desfijada.'
      );
    } catch (err) {
      reportActionError(err, 'No se pudo actualizar el fijado del aviso.');
    }
  };

  const handleSetAnuncioEnPortada = async (
    anuncio: AnuncioTablon,
    enPortada: boolean
  ) => {
    if (!perfil) return;
    try {
      await setAnuncioEnPortadaInFirestore(anuncio, perfil.rol, enPortada);
      showToast(
        enPortada
          ? 'Anuncio activado en el banner de portada.'
          : 'Anuncio retirado del banner de portada.'
      );
    } catch (err) {
      reportActionError(err, 'No se pudo actualizar el banner de portada.');
    }
  };

  const handleDeleteAnuncioTablon = async (anuncioId: string) => {
    if (!perfil) return;
    try {
      await deleteAnuncioTablonInFirestore(anuncioId, perfil.rol);
      showToast('Publicación eliminada del tablón.');
    } catch (err) {
      reportActionError(err, 'No se pudo eliminar la publicación.');
    }
  };

  const handleToggleTablonReaccion = async (
    anuncio: AnuncioTablon,
    reaccion: ReaccionTipo
  ) => {
    if (!perfil) return;
    try {
      await toggleReaccionInFirestore({
        targetTipo: 'tablon',
        targetId: anuncio.id,
        atletaId: '',
        autorId: perfil.id,
        autorNombre: perfil.nombre_completo,
        autorRol: perfil.rol,
        reaccion,
      });
    } catch (err) {
      reportActionError(
        err,
        'No se pudo guardar tu reacción en el tablón. Intenta de nuevo.'
      );
    }
  };

  const handleToggleMetaReaccion = async (
    meta: Meta,
    reaccion: ReaccionTipo
  ) => {
    if (!perfil) return;
    try {
      await toggleReaccionInFirestore({
        targetTipo: 'meta',
        targetId: meta.id,
        atletaId: meta.atleta_id,
        autorId: perfil.id,
        autorNombre: perfil.nombre_completo,
        autorRol: perfil.rol,
        reaccion,
      });
    } catch (err) {
      reportActionError(
        err,
        'No se pudo guardar tu reacción en la meta. Intenta de nuevo.'
      );
    }
  };

  const handleAddTablonRespuesta = async (
    anuncio: AnuncioTablon,
    mensaje: string,
    imagen?: CompressedImagePayload | null
  ) => {
    if (!perfil) return;
    try {
      await addRespuestaHiloInFirestore({
        targetTipo: 'tablon',
        targetId: anuncio.id,
        targetDestinatario: anuncio.destinatario,
        atletaId: '',
        autorId: perfil.id,
        autorNombre: perfil.nombre_completo,
        autorRol: perfil.rol,
        mensaje,
        imagen,
      });
      showToast('Respuesta publicada en el tablón.');
    } catch (err) {
      reportActionError(err, 'No se pudo enviar tu respuesta al tablón.');
    }
  };

  const handleAddMetaRespuesta = async (
    meta: Meta,
    mensaje: string,
    imagen?: CompressedImagePayload | null
  ) => {
    if (!perfil) return;
    try {
      await addRespuestaHiloInFirestore({
        targetTipo: 'meta',
        targetId: meta.id,
        targetDestinatario: 'Privado',
        atletaId: meta.atleta_id,
        autorId: perfil.id,
        autorNombre: perfil.nombre_completo,
        autorRol: perfil.rol,
        mensaje,
        imagen,
      });
      showToast('Respuesta publicada en el feedback.');
    } catch (err) {
      reportActionError(err, 'No se pudo enviar tu respuesta en la meta.');
    }
  };

  const handleDeleteRespuestaHilo = async (respuestaId: string) => {
    if (!perfil) return;
    try {
      await deleteRespuestaHiloByCoachInFirestore(respuestaId, perfil.rol);
      showToast('Comentario eliminado.');
    } catch (err) {
      reportActionError(err, 'No se pudo eliminar el comentario.');
    }
  };

  const handleRequestBrowserNotif = async () => {
    const result = await requestBrowserNotificationPermission();
    setBrowserNotifPermission(result);
    if (result === 'granted') {
      showToast('Avisos del navegador activados.');
    } else if (result === 'denied') {
      showToast('El navegador bloqueó los avisos.', true);
    }
  };

  const handleMarkCoachNotificationAttended = async (
    item: CoachNotificationItem
  ) => {
    if (!perfil) return;
    try {
      await markCoachNotificationAttendedInFirestore(perfil.rol, item);
      showToast('Notificación marcada como atendida.');
    } catch (err) {
      reportActionError(err, 'No se pudo marcar la notificación.');
    }
  };

  const handleMarkAllCoachNotificationsAttended = async () => {
    if (!perfil) return;
    const pending = coachNotifications.filter((n) => !n.atendida);
    if (pending.length === 0) return;
    try {
      await markAllCoachNotificationsAttendedInFirestore(perfil.rol, pending);
      showToast('Todas las notificaciones marcadas como atendidas.');
    } catch (err) {
      reportActionError(err, 'No se pudieron marcar las notificaciones.');
    }
  };

  const handleGrantSticker = async (
    atletaId: string,
    logroId: LogroStickerId,
    nota: string
  ) => {
    if (!perfil) return;
    try {
      await grantStickerReconocimientoInFirestore({
        actorRol: perfil.rol,
        atletaId,
        logroId,
        coachId: perfil.id,
        coachNombre: perfil.nombre_completo,
        nota,
      });
      showToast('Sticker y mención guardados para el atleta.');
    } catch (err) {
      reportActionError(err, 'No se pudo guardar el sticker del atleta.');
    }
  };

  const handleRevokeSticker = async (
    atletaId: string,
    logroId: LogroStickerId
  ) => {
    if (!perfil) return;
    try {
      await revokeStickerReconocimientoInFirestore(
        perfil.rol,
        atletaId,
        logroId
      );
      showToast('Mención del coach retirada.');
    } catch (err) {
      reportActionError(err, 'No se pudo retirar la mención del coach.');
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    setAthleteTab('dashboard');
    setCoachTab('plantel');
    setCoachSelectedAtletaId(null);
    setHighlightedTablonId(null);
  };

  if (!entrar) {
    const coverGreeting = perfil
      ? perfil.rol === 'entrenador'
        ? `Coach ${perfil.nombre_completo.trim().split(' ')[0] || ''}`.trim()
        : perfil.nombre_completo.trim().split(' ')[0] || null
      : null;

    return (
      <>
        <ChapultepecCover
          onEnter={() => setEntrar(true)}
          userGreeting={coverGreeting}
        />
        <OfflineIndicator />
      </>
    );
  }

  // Auth loading state (including persistent Admin session verification)
  if (
    adminSessionChecking ||
    !authReady ||
    (firebaseUser && (profileLoading || !perfil))
  ) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6">
        <ClubLogo size="lg" className="border-2 border-crimson-600" />
        <p className="mt-4 font-display text-xl font-bold text-charcoal-900">
          {APP_CONFIG.appName}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Cargando sesión segura...
        </p>
      </div>
    );
  }

  const isCoachFirestoreLinked = Boolean(
    firebaseUser && perfil?.rol === 'entrenador' && coachAtletasLoaded
  );

  // Administrative Portal Session (independent or linked live with Coach Firestore session)
  if (adminSession && showAdminPortal) {
    return (
      <>
        <AdminBillingDashboard
          session={adminSession}
          isFirestoreLinked={isCoachFirestoreLinked}
          onReturnToCoach={
            firebaseUser && perfil?.rol === 'entrenador'
              ? () => setShowAdminPortal(false)
              : undefined
          }
          onLinkCoachFirestore={
            !isCoachFirestoreLinked ? handleLinkCoachFromAdmin : undefined
          }
          onReconcileFirestoreNow={
            isCoachFirestoreLinked ? reconcileCoachRoster : undefined
          }
          onFirestoreDirectUpdate={
            isCoachFirestoreLinked
              ? handleFirestoreDirectUpdateFromAdmin
              : undefined
          }
          onFirestoreDirectDelete={
            isCoachFirestoreLinked
              ? handleFirestoreDirectDeleteFromAdmin
              : undefined
          }
          onSignOut={() => {
            void logoutAdminSession();
            setAdminUiHint(false);
            setAdminSession(null);
            setShowAdminPortal(false);
            showToast('Sesión administrativa cerrada.');
          }}
          onNotify={showToast}
        />
        {toastState && (
          <div
            role={toastState.isError ? 'alert' : 'status'}
            aria-live={toastState.isError ? 'assertive' : 'polite'}
            className={`fixed top-16 right-4 z-50 flex max-w-xs sm:max-w-sm items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-lg border ${
              toastState.isError
                ? 'bg-rose-950 border-rose-500/40'
                : 'bg-charcoal-900 border-white/10'
            }`}
          >
            {toastState.isError ? (
              <AlertTriangle
                className="h-4 w-4 text-amber-300 shrink-0"
                aria-hidden="true"
              />
            ) : (
              <CheckCircle2
                className="h-4 w-4 text-emerald-400 shrink-0"
                aria-hidden="true"
              />
            )}
            <span>{toastState.text}</span>
          </div>
        )}
        <OfflineIndicator />
      </>
    );
  }

  // Unauthenticated gate
  if (!firebaseUser || !perfil) {
    return (
      <>
        <LoginScreen
          onBackToCover={() => setEntrar(false)}
          onAdminLoginSuccess={(session) => {
            setAdminUiHint(true);
            setAdminSession(session);
            setShowAdminPortal(true);
            showToast(`Bienvenido/a ${session.username} a Administración.`);
          }}
        />
        <OfflineIndicator />
      </>
    );
  }

  const firstName = perfil.nombre_completo.trim().split(' ')[0] || 'Atleta';
  const greetingText =
    perfil.rol === 'entrenador'
      ? `Coach ${firstName}`
      : perfil.onboarding_completo && perfil.numero_camiseta > 0
        ? `Hola, ${firstName} - #${perfil.numero_camiseta}`
        : `Hola, ${firstName}`;

  const coachTargetAtleta =
    perfil.rol === 'entrenador'
      ? combinedCoachAtletas.find((a) => a.id === coachSelectedAtletaId) ?? null
      : null;

  const isMandatoryOnboarding =
    perfil.rol === 'atleta' && !perfil.onboarding_completo;
  const unreadFeedbackCount =
    perfil.rol === 'atleta' ? metas.filter(hasUnreadCoachFeedback).length : 0;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Compact Sticky Top App Bar */}
      <header className="sticky top-0 z-30 h-14 bg-charcoal-900 text-white border-b border-white/10">
        <div className="mx-auto flex h-full max-w-6xl items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6">
          {/* Zone 1: Club Crest + Brand Wordmark */}
          <button
            type="button"
            onClick={() => {
              if (perfil.rol === 'atleta') setAthleteTab('dashboard');
              else {
                setCoachTab('plantel');
                setCoachSelectedAtletaId(null);
              }
            }}
            className="flex items-center gap-2.5 text-left whitespace-nowrap shrink-0 min-w-0"
          >
            <ClubLogo size="sm" />
            <span className="font-display text-lg sm:text-xl font-bold tracking-tight text-white truncate">
              {APP_CONFIG.appName}{' '}
              <span className="hidden md:inline text-crimson-500">
                · {APP_CONFIG.platformName}
              </span>
            </span>
          </button>

          {/* Zone 2: Personalized Greeting & Desktop Navigation */}
          <div className="flex items-center gap-4 min-w-0">
            <span className="text-xs sm:text-sm font-semibold text-slate-100 truncate max-w-[150px] sm:max-w-xs tabular-nums">
              {greetingText}
            </span>
          </div>

          {/* Zone 3: Coach Bell + PWA Install + Discrete Sign Out */}
          <div className="flex items-center gap-2 shrink-0">
            {perfil.rol === 'entrenador' && (
              <CoachNotificationBell
                notifications={coachNotifications}
                browserNotifPermission={browserNotifPermission}
                onRequestBrowserNotif={handleRequestBrowserNotif}
                onOpenNotification={handleOpenCoachNotification}
                onMarkAttended={handleMarkCoachNotificationAttended}
                onMarkAllAttended={handleMarkAllCoachNotificationsAttended}
              />
            )}
            <PWAInstallButton />
            <button
              type="button"
              onClick={handleSignOut}
              title="Cerrar sesión"
              aria-label="Cerrar sesión"
              className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/15 transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Cerrar Sesión</span>
            </button>
          </div>
        </div>
      </header>

      {/* Secondary Workspace Navigation Bar (Desktop & Contextual) */}
      {!isMandatoryOnboarding && (
        <div className="border-b border-slate-200 bg-white">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2 sm:px-6">
            {perfil.rol === 'atleta' ? (
              <>
                <p className="text-xs text-slate-600 truncate">
                  Cuenta: <strong className="text-charcoal-900">{perfil.email}</strong>
                </p>
                <nav
                  className="hidden md:flex items-center gap-1"
                  aria-label="Navegación atleta"
                >
                  {(
                    [
                      { id: 'dashboard', label: 'Inicio' },
                      { id: 'checkin', label: 'Registrar Diario' },
                      { id: 'metas', label: 'Mis Metas' },
                      { id: 'tablon', label: 'Tablón' },
                      { id: 'perfil', label: 'Mi Ficha' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setAthleteTab(item.id)}
                      className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        athleteTab === item.id
                          ? 'bg-charcoal-900 text-white'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      <span>{item.label}</span>
                      {item.id === 'metas' && unreadFeedbackCount > 0 && (
                        <span
                          aria-label={`${unreadFeedbackCount} comentarios sin leer`}
                          className="inline-flex h-5 min-w-[20px] items-center justify-center rounded-md bg-crimson-600 px-1 font-mono text-[11px] font-bold text-white tabular-nums"
                        >
                          {unreadFeedbackCount > 9 ? '9+' : unreadFeedbackCount}
                        </span>
                      )}
                    </button>
                  ))}
                </nav>
              </>
            ) : (
              <div className="flex w-full items-center justify-between gap-3">
                <p className="text-xs font-medium text-slate-600 truncate">
                  Entrenador en Jefe: <strong>{perfil.email}</strong> ·{' '}
                  {APP_CONFIG.appName}
                </p>
                <div className="flex items-center gap-2 shrink-0">
                  {coachTargetAtleta && coachTab === 'plantel' && (
                    <button
                      type="button"
                      onClick={() => setCoachSelectedAtletaId(null)}
                      className="text-xs font-semibold text-crimson-600 hover:underline whitespace-nowrap shrink-0 mr-2"
                    >
                      Ver todo el equipo
                    </button>
                  )}
                  <nav
                    className="hidden md:flex items-center gap-1"
                    aria-label="Navegación entrenador"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setCoachTab('plantel');
                        setCoachSelectedAtletaId(null);
                      }}
                      className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        coachTab === 'plantel'
                          ? 'bg-charcoal-900 text-white'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      Plantel
                    </button>
                    <button
                      type="button"
                      onClick={() => setCoachTab('tablon')}
                      className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                        coachTab === 'tablon'
                          ? 'bg-charcoal-900 text-white'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      Tablón
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (adminSession) {
                          setShowAdminPortal(true);
                        } else {
                          setShowAdminUnlockModal(true);
                        }
                      }}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-charcoal-900 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
                    >
                      <ShieldCheck
                        className="h-3.5 w-3.5 text-crimson-600"
                        aria-hidden="true"
                      />
                      <span>Administración</span>
                    </button>
                  </nav>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 pb-24 md:pb-10 sm:px-6">
        {perfil.rol === 'atleta' ? (
          isMandatoryOnboarding ? (
            <AthleteOnboarding
              mode="create"
              initialData={perfil}
              onSubmit={handleCompleteOnboarding}
            />
          ) : athleteTab === 'perfil' ? (
            <div className="space-y-6">
              <AthleteReceiptsSection
                recibos={atletaRecibos}
                loading={atletaRecibosLoading}
                onRefresh={refreshAtletaRecibos}
                onNotify={showToast}
              />
              <AthleteOnboarding
                mode="edit"
                initialData={perfil}
                onSubmit={handleUpdateAtletaPerfil}
                onCancel={() => setAthleteTab('dashboard')}
              />
            </div>
          ) : athleteTab === 'checkin' ? (
            <DiaryCheckInForm
              atletaId={perfil.id}
              atletaNombre={perfil.nombre_completo}
              onSave={handleSaveDiario}
              onCancel={() => setAthleteTab('dashboard')}
            />
          ) : athleteTab === 'metas' ? (
            <AthleteGoalsView
              currentUser={perfil}
              atletaId={perfil.id}
              atletaNombre={perfil.nombre_completo}
              metas={metas}
              diario={diario}
              reacciones={reacciones}
              respuestasHilo={respuestasHilo}
              autoOpenCreateForm={autoOpenGoalForm}
              onConsumeAutoOpen={() => setAutoOpenGoalForm(false)}
              onCreateMeta={handleCreateMeta}
              onUpdateAutoevaluacion={handleUpdateAutoevaluacion}
              onMarkFeedbackRead={handleMarkMetaFeedbackRead}
              onToggleReaccion={handleToggleMetaReaccion}
              onAddRespuesta={handleAddMetaRespuesta}
            />
          ) : athleteTab === 'tablon' ? (
            <TeamBulletinBoard
              usuario={perfil}
              anuncios={anunciosTablon}
              reacciones={reacciones}
              respuestasHilo={respuestasHilo}
              onToggleReaccion={handleToggleTablonReaccion}
              onAddRespuesta={handleAddTablonRespuesta}
              onOpenProfile={() => setAthleteTab('perfil')}
            />
          ) : (
            <AthleteDashboard
              atleta={perfil}
              metas={metas}
              diario={diario}
              anunciosTablon={anunciosTablon}
              reacciones={reacciones}
              respuestasHilo={respuestasHilo}
              reconocimientos={reconocimientosStickers}
              recibos={atletaRecibos}
              onOpenCheckIn={() => setAthleteTab('checkin')}
              onOpenGoals={() => setAthleteTab('metas')}
              onOpenCreateGoal={() => {
                setAutoOpenGoalForm(true);
                setAthleteTab('metas');
              }}
              onOpenBoard={() => setAthleteTab('tablon')}
              onOpenProfile={() => setAthleteTab('perfil')}
              onMarkFeedbackRead={handleMarkMetaFeedbackRead}
              onToggleReaccion={handleToggleMetaReaccion}
              onAddRespuesta={handleAddMetaRespuesta}
            />
          )
        ) : coachTab === 'tablon' ? (
          <TeamBulletinBoard
            usuario={perfil}
            anuncios={anunciosTablon}
            reacciones={reacciones}
            respuestasHilo={respuestasHilo}
            highlightedAnuncioId={highlightedTablonId}
            onCreateAnuncio={handleCreateAnuncioTablon}
            onUpdateAnuncio={handleUpdateAnuncioTablon}
            onToggleFijado={handleToggleFijadoAnuncio}
            onSetEnPortada={handleSetAnuncioEnPortada}
            onDeleteAnuncio={handleDeleteAnuncioTablon}
            onToggleReaccion={handleToggleTablonReaccion}
            onAddRespuesta={handleAddTablonRespuesta}
            onDeleteRespuesta={handleDeleteRespuestaHilo}
          />
        ) : coachTargetAtleta ? (
          <CoachAthleteDetail
            key={coachTargetAtleta.id}
            coach={perfil}
            atleta={coachTargetAtleta}
            metas={metas
              .filter((m) => m.atleta_id === coachTargetAtleta.id)
              .sort((a, b) => b.fecha_creacion.localeCompare(a.fecha_creacion))}
            diario={diario
              .filter((d) => d.atleta_id === coachTargetAtleta.id)
              .sort((a, b) => b.fecha.localeCompare(a.fecha))}
            reacciones={reacciones}
            respuestasHilo={respuestasHilo}
            reconocimientos={reconocimientosStickers}
            onBack={() => setCoachSelectedAtletaId(null)}
            onEvaluateMeta={handleEvaluateMetaAsCoach}
            onMarkDiarioRead={handleMarkDiarioRead}
            onUpdateAtleta={handleUpdateAtletaByCoach}
            onDeleteAtleta={handleDeleteAtletaByCoach}
            onDeleteMeta={handleDeleteMetaByCoach}
            onDeleteDiario={handleDeleteDiarioByCoach}
            onToggleReaccion={handleToggleMetaReaccion}
            onAddRespuesta={handleAddMetaRespuesta}
            onDeleteRespuesta={handleDeleteRespuestaHilo}
            onGrantSticker={handleGrantSticker}
            onRevokeSticker={handleRevokeSticker}
          />
        ) : (
          <CoachDashboard
            coach={perfil}
            atletas={combinedCoachAtletas}
            metas={metas}
            diario={diario}
            notifications={coachNotifications}
            browserNotifPermission={browserNotifPermission}
            onRequestBrowserNotif={handleRequestBrowserNotif}
            onSelectAtleta={(id) => setCoachSelectedAtletaId(id)}
            onCreateAthlete={handleCreateAthleteByCoach}
            onOpenNotification={handleOpenCoachNotification}
            onMarkNotificationAttended={handleMarkCoachNotificationAttended}
            onMarkAllNotificationsAttended={
              handleMarkAllCoachNotificationsAttended
            }
          />
        )}
      </main>

      {/* Mobile Fixed Bottom Thumb Navigation Bar */}
      {!isMandatoryOnboarding && (
        <nav
          className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-safe"
          aria-label="Navegación inferior móvil"
        >
          {perfil.rol === 'atleta' ? (
            <div className="grid grid-cols-5 h-16 items-center">
              <button
                type="button"
                onClick={() => setAthleteTab('dashboard')}
                className={`flex flex-col items-center justify-center min-h-[44px] ${
                  athleteTab === 'dashboard'
                    ? 'text-crimson-600'
                    : 'text-slate-500'
                }`}
              >
                <Home className="h-5 w-5" aria-hidden="true" />
                <span className="mt-1 text-[10px] font-semibold">Inicio</span>
              </button>
              <button
                type="button"
                onClick={() => setAthleteTab('checkin')}
                className={`flex flex-col items-center justify-center min-h-[44px] ${
                  athleteTab === 'checkin'
                    ? 'text-crimson-600'
                    : 'text-slate-500'
                }`}
              >
                <BookOpenCheck className="h-5 w-5" aria-hidden="true" />
                <span className="mt-1 text-[10px] font-semibold">Diario</span>
              </button>
              <button
                type="button"
                onClick={() => setAthleteTab('metas')}
                className={`relative flex flex-col items-center justify-center min-h-[44px] ${
                  athleteTab === 'metas' ? 'text-crimson-600' : 'text-slate-500'
                }`}
              >
                <span className="relative inline-flex">
                  <Target className="h-5 w-5" aria-hidden="true" />
                  {unreadFeedbackCount > 0 && (
                    <span
                      aria-label={`${unreadFeedbackCount} comentarios sin leer`}
                      className="absolute -top-1.5 -right-2.5 flex h-4 min-w-[16px] items-center justify-center rounded-md bg-crimson-600 px-1 font-mono text-[10px] font-bold leading-none text-white tabular-nums"
                    >
                      {unreadFeedbackCount > 9 ? '9+' : unreadFeedbackCount}
                    </span>
                  )}
                </span>
                <span className="mt-1 text-[10px] font-semibold">Metas</span>
              </button>
              <button
                type="button"
                onClick={() => setAthleteTab('tablon')}
                className={`flex flex-col items-center justify-center min-h-[44px] ${
                  athleteTab === 'tablon'
                    ? 'text-crimson-600'
                    : 'text-slate-500'
                }`}
              >
                <Megaphone className="h-5 w-5" aria-hidden="true" />
                <span className="mt-1 text-[10px] font-semibold">Tablón</span>
              </button>
              <button
                type="button"
                onClick={() => setAthleteTab('perfil')}
                className={`flex flex-col items-center justify-center min-h-[44px] ${
                  athleteTab === 'perfil'
                    ? 'text-crimson-600'
                    : 'text-slate-500'
                }`}
              >
                <ClipboardList className="h-5 w-5" aria-hidden="true" />
                <span className="mt-1 text-[10px] font-semibold">
                  Mi Ficha
                </span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-3 h-16 items-center">
              <button
                type="button"
                onClick={() => {
                  setCoachTab('plantel');
                  setCoachSelectedAtletaId(null);
                }}
                className={`flex flex-col items-center justify-center min-h-[44px] ${
                  coachTab === 'plantel' ? 'text-crimson-600' : 'text-slate-500'
                }`}
              >
                <Users className="h-5 w-5" aria-hidden="true" />
                <span className="mt-1 text-[11px] font-semibold">Plantel</span>
              </button>
              <button
                type="button"
                onClick={() => setCoachTab('tablon')}
                className={`flex flex-col items-center justify-center min-h-[44px] ${
                  coachTab === 'tablon' ? 'text-crimson-600' : 'text-slate-500'
                }`}
              >
                <Megaphone className="h-5 w-5" aria-hidden="true" />
                <span className="mt-1 text-[11px] font-semibold">Tablón</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (adminSession) {
                    setShowAdminPortal(true);
                  } else {
                    setShowAdminUnlockModal(true);
                  }
                }}
                className="flex flex-col items-center justify-center min-h-[44px] text-slate-500 hover:text-charcoal-900"
              >
                <ShieldCheck className="h-5 w-5" aria-hidden="true" />
                <span className="mt-1 text-[11px] font-semibold">Admin</span>
              </button>
            </div>
          )}
        </nav>
      )}

      {showAdminUnlockModal && (
        <AdminQuickLoginModal
          onClose={() => setShowAdminUnlockModal(false)}
          onSuccess={(session) => {
            setAdminUiHint(true);
            setAdminSession(session);
            setShowAdminUnlockModal(false);
            setShowAdminPortal(true);
            showToast(`Bienvenido/a ${session.username} a Administración.`);
          }}
        />
      )}

      {/* Action Confirmation / Warning Toast */}
      {toastState && (
        <div
          role={toastState.isError ? 'alert' : 'status'}
          aria-live={toastState.isError ? 'assertive' : 'polite'}
          className={`fixed top-16 right-4 z-50 flex max-w-xs sm:max-w-sm items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white shadow-lg border ${
            toastState.isError
              ? 'bg-rose-950 border-rose-500/40'
              : 'bg-charcoal-900 border-white/10'
          }`}
        >
          {toastState.isError ? (
            <AlertTriangle
              className="h-4 w-4 text-amber-300 shrink-0"
              aria-hidden="true"
            />
          ) : (
            <CheckCircle2
              className="h-4 w-4 text-emerald-400 shrink-0"
              aria-hidden="true"
            />
          )}
          <span>{toastState.text}</span>
        </div>
      )}

      <OfflineIndicator />
    </div>
  );
}
