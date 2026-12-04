import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCheck,
  Edit3,
  MessageCircle,
  Phone,
  ShieldCheck,
  Star,
  Trash2,
  UserCog,
  Video,
  X,
} from 'lucide-react';
import {
  EQUIPOS_CLUB,
  ESTADOS_ANIMO,
  ESTADOS_META_ENTRENADOR,
  NIVELES_DOLOR,
  POSICIONES_VOLEIBOL,
  RAMAS_VOLEIBOL,
} from '../config/appConfig';
import type {
  AttachedImageInput,
  MetaFeedbackVideoInput,
  UpdateAtletaPerfilInput,
} from '../services/firestoreRepository';
import type {
  DiarioEntrada,
  EntrenadorClub,
  EquipoChapultepec,
  EstadoMeta,
  LogroStickerId,
  Meta,
  PosicionVoleibol,
  RamaVoleibol,
  ReaccionItem,
  ReaccionTipo,
  ReconocimientoSticker,
  RespuestaHilo,
  Usuario,
} from '../types/volleymind';
import type { CompressedImagePayload } from '../utils/imageUpload';
import { evaluateAtletaStickers } from '../utils/stickerCatalog';
import {
  calcularCategoria,
  calcularEdad,
  evaluarAlertaAtleta,
  extractSafeYouTubeVideoId,
  formatEquipoLabel,
  formatFechaCorta,
  formatRamaLabel,
  getWhatsAppHref,
  hasApprovedCoachVideo,
  hasCoachFeedbackContent,
  hasFeedbackImage,
  normalizeEntrenadoresClub,
  sanitizePhoneDigits,
} from '../utils/volleyballHelpers';
import { CoachSelectorField } from './CoachSelectorField';
import { EvolutionChart } from './EvolutionChart';
import { GoalStatusBadge } from './GoalStatusBadge';
import { ImageAttachmentPicker } from './ImageAttachmentPicker';
import { InteractionBarAndThread } from './InteractionBarAndThread';
import { SafeAttachmentImage } from './SafeAttachmentImage';
import { SafeYouTubePlayer } from './SafeYouTubePlayer';
import { VitrinaStickersCard } from './VitrinaStickersCard';

interface CoachAthleteDetailProps {
  coach: Usuario;
  atleta: Usuario;
  metas: Meta[];
  diario: DiarioEntrada[];
  reacciones?: ReaccionItem[];
  respuestasHilo?: RespuestaHilo[];
  reconocimientos?: ReconocimientoSticker[];
  onBack: () => void;
  onEvaluateMeta: (
    metaId: string,
    atletaId: string,
    estado: EstadoMeta,
    feedback: string,
    video?: MetaFeedbackVideoInput,
    imagen?: AttachedImageInput,
    prevImagenId?: string
  ) => Promise<void> | void;
  onMarkDiarioRead: (entradaId: string) => void;
  onUpdateAtleta: (
    atletaId: string,
    input: UpdateAtletaPerfilInput
  ) => Promise<void>;
  onDeleteAtleta: (atletaId: string) => Promise<void>;
  onDeleteMeta: (metaId: string) => Promise<void>;
  onDeleteDiario: (entradaId: string) => Promise<void>;
  onToggleReaccion?: (
    meta: Meta,
    reaccion: ReaccionTipo
  ) => Promise<void> | void;
  onAddRespuesta?: (
    meta: Meta,
    mensaje: string,
    imagen?: CompressedImagePayload | null
  ) => Promise<void>;
  onDeleteRespuesta?: (respuestaId: string) => Promise<void>;
  onGrantSticker?: (
    atletaId: string,
    logroId: LogroStickerId,
    nota: string
  ) => Promise<void>;
  onRevokeSticker?: (
    atletaId: string,
    logroId: LogroStickerId
  ) => Promise<void>;
}

export const CoachAthleteDetail: React.FC<CoachAthleteDetailProps> = ({
  coach,
  atleta,
  metas,
  diario,
  reacciones = [],
  respuestasHilo = [],
  reconocimientos = [],
  onBack,
  onEvaluateMeta,
  onMarkDiarioRead,
  onUpdateAtleta,
  onDeleteAtleta,
  onDeleteMeta,
  onDeleteDiario,
  onToggleReaccion,
  onAddRespuesta,
  onDeleteRespuesta,
  onGrantSticker,
  onRevokeSticker,
}) => {
  // Meta evaluation modal state
  const [editingMeta, setEditingMeta] = useState<Meta | null>(null);
  const [estadoDraft, setEstadoDraft] = useState<EstadoMeta>('En progreso');
  const [feedbackDraft, setFeedbackDraft] = useState('');
  const [videoUrlDraft, setVideoUrlDraft] = useState('');
  const [videoTituloDraft, setVideoTituloDraft] = useState('');
  const [videoAptoDraft, setVideoAptoDraft] = useState(false);
  const [existingImagenIdDraft, setExistingImagenIdDraft] = useState('');
  const [imagenArchivoDraft, setImagenArchivoDraft] =
    useState<CompressedImagePayload | null>(null);
  const [imagenTituloDraft, setImagenTituloDraft] = useState('');
  const [isSavingEvaluation, setIsSavingEvaluation] = useState(false);
  const [evalError, setEvalError] = useState('');

  // Edit athlete profile modal state
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [nombreDraft, setNombreDraft] = useState(atleta.nombre_completo);
  const [ramaDraft, setRamaDraft] = useState<RamaVoleibol | ''>(
    atleta.rama ?? ''
  );
  const [equipoDraft, setEquipoDraft] = useState<EquipoChapultepec | ''>(
    atleta.equipo ?? ''
  );
  const [entrenadoresDraft, setEntrenadoresDraft] = useState<EntrenadorClub[]>(
    () => normalizeEntrenadoresClub(atleta.entrenadores)
  );
  const [fechaNacDraft, setFechaNacDraft] = useState(atleta.fecha_nacimiento);
  const [dorsalDraft, setDorsalDraft] = useState(
    String(atleta.numero_camiseta)
  );
  const [posicionDraft, setPosicionDraft] = useState<PosicionVoleibol>(
    atleta.posicion_principal
  );
  const [estaturaDraft, setEstaturaDraft] = useState(
    String(atleta.estatura_cm)
  );
  const [alcanceDraft, setAlcanceDraft] = useState(
    String(atleta.alcance_ataque_cm)
  );
  const [nombreTutorDraft, setNombreTutorDraft] = useState(atleta.nombre_tutor);
  const [telefonoTutorDraft, setTelefonoTutorDraft] = useState(
    atleta.telefono_tutor
  );
  const [consentimientoDraft, setConsentimientoDraft] = useState(
    atleta.consentimiento_datos
  );
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>(
    {}
  );
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Delete athlete modal & inline item delete confirmation states
  const [isDeleteAtletaOpen, setIsDeleteAtletaOpen] = useState(false);
  const [isDeletingAtleta, setIsDeletingAtleta] = useState(false);
  const [confirmDeleteMetaId, setConfirmDeleteMetaId] = useState<string | null>(
    null
  );
  const [confirmDeleteDiarioId, setConfirmDeleteDiarioId] = useState<
    string | null
  >(null);
  const [deletingItemId, setDeletingItemId] = useState<string | null>(null);

  const categoria = calcularCategoria(atleta.fecha_nacimiento);
  const edad = calcularEdad(atleta.fecha_nacimiento);
  const phoneDigits = sanitizePhoneDigits(atleta.telefono_tutor);
  const ultimaEntrada = diario[0];
  const alerta = evaluarAlertaAtleta(ultimaEntrada);

  const draftEdad = useMemo(
    () => calcularEdad(fechaNacDraft),
    [fechaNacDraft]
  );
  const draftCategoria = useMemo(
    () => calcularCategoria(fechaNacDraft),
    [fechaNacDraft]
  );

  const parsedVideoId = useMemo(
    () => extractSafeYouTubeVideoId(videoUrlDraft),
    [videoUrlDraft]
  );

  const stickersEstado = useMemo(
    () =>
      evaluateAtletaStickers({
        atletaId: atleta.id,
        metas,
        diario,
        reacciones,
        respuestasHilo,
        reconocimientos,
      }),
    [atleta.id, metas, diario, reacciones, respuestasHilo, reconocimientos]
  );

  const openEvaluationModal = (meta: Meta) => {
    setEditingMeta(meta);
    setEstadoDraft(meta.estado_entrenador);
    setFeedbackDraft(meta.feedback_entrenador);
    setVideoUrlDraft(
      meta.video_youtube_id
        ? `https://youtu.be/${meta.video_youtube_id}`
        : ''
    );
    setVideoTituloDraft(meta.video_titulo ?? '');
    setVideoAptoDraft(Boolean(meta.video_apto_menores));
    setExistingImagenIdDraft(meta.imagen_id ?? '');
    setImagenArchivoDraft(null);
    setImagenTituloDraft(meta.imagen_titulo ?? '');
    setEvalError('');
  };

  const handleSaveEvaluation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMeta) return;

    const trimmedUrl = videoUrlDraft.trim();
    if (trimmedUrl.length > 0 && !parsedVideoId) {
      setEvalError(
        'Ingresa un enlace válido de YouTube (youtube.com o youtu.be). Otros sitios están bloqueados por seguridad.'
      );
      return;
    }

    if (parsedVideoId && !videoAptoDraft) {
      setEvalError(
        'Confirma que revisaste el video y que su contenido es apto para menores de edad.'
      );
      return;
    }

    setEvalError('');
    setIsSavingEvaluation(true);
    try {
      await onEvaluateMeta(
        editingMeta.id,
        editingMeta.atleta_id,
        estadoDraft,
        feedbackDraft,
        {
          youtubeId: parsedVideoId ?? '',
          titulo: videoTituloDraft.trim(),
          aptoMenores: Boolean(parsedVideoId && videoAptoDraft),
        },
        {
          existingImagenId: existingImagenIdDraft || undefined,
          titulo: imagenTituloDraft.trim(),
          nuevoArchivo: imagenArchivoDraft,
        },
        editingMeta.imagen_id ?? ''
      );
      setEditingMeta(null);
    } finally {
      setIsSavingEvaluation(false);
    }
  };

  const openEditProfileModal = () => {
    setNombreDraft(atleta.nombre_completo);
    setRamaDraft(atleta.rama ?? '');
    setEquipoDraft(atleta.equipo ?? '');
    setEntrenadoresDraft(normalizeEntrenadoresClub(atleta.entrenadores));
    setFechaNacDraft(atleta.fecha_nacimiento);
    setDorsalDraft(String(atleta.numero_camiseta));
    setPosicionDraft(atleta.posicion_principal);
    setEstaturaDraft(String(atleta.estatura_cm));
    setAlcanceDraft(String(atleta.alcance_ataque_cm));
    setNombreTutorDraft(atleta.nombre_tutor);
    setTelefonoTutorDraft(atleta.telefono_tutor);
    setConsentimientoDraft(atleta.consentimiento_datos);
    setProfileErrors({});
    setIsEditProfileOpen(true);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};

    if (nombreDraft.trim().length < 2) {
      nextErrors.nombre = 'El nombre debe tener al menos 2 caracteres.';
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaNacDraft)) {
      nextErrors.fechaNacimiento = 'Selecciona una fecha de nacimiento válida.';
    } else if (draftEdad < 10 || draftEdad > 25) {
      nextErrors.fechaNacimiento = 'Verifica que el año de nacimiento sea válido.';
    }
    const dorsal = Number(dorsalDraft);
    if (!Number.isInteger(dorsal) || dorsal < 0 || dorsal > 99) {
      nextErrors.dorsal = 'Ingresa un dorsal entero entre 0 y 99.';
    }
    const estatura = Number(estaturaDraft);
    if (Number.isNaN(estatura) || estatura < 100 || estatura > 230) {
      nextErrors.estatura = 'Estatura válida entre 100 y 230 cm.';
    }
    const alcance = Number(alcanceDraft);
    if (Number.isNaN(alcance) || alcance < 120 || alcance > 380) {
      nextErrors.alcance = 'Alcance válido entre 120 y 380 cm.';
    }
    const cleanDigits = sanitizePhoneDigits(telefonoTutorDraft);
    if (cleanDigits.length > 0 && (cleanDigits.length < 8 || cleanDigits.length > 15)) {
      nextErrors.telefonoTutor =
        'Si capturas teléfono, debe tener entre 8 y 15 dígitos.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setProfileErrors(nextErrors);
      return;
    }

    setIsSavingProfile(true);
    try {
      await onUpdateAtleta(atleta.id, {
        nombre_completo: nombreDraft.trim(),
        rama:
          ramaDraft === 'Femenil' || ramaDraft === 'Varonil' ? ramaDraft : '',
        equipo: equipoDraft || '',
        entrenadores: entrenadoresDraft,
        fecha_nacimiento: fechaNacDraft,
        numero_camiseta: dorsal,
        posicion_principal: posicionDraft,
        estatura_cm: estatura,
        alcance_ataque_cm: alcance,
        nombre_tutor: nombreTutorDraft.trim(),
        telefono_tutor: cleanDigits,
        consentimiento_datos: consentimientoDraft,
      });
      setIsEditProfileOpen(false);
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleConfirmDeleteAtleta = async () => {
    setIsDeletingAtleta(true);
    try {
      await onDeleteAtleta(atleta.id);
      setIsDeleteAtletaOpen(false);
    } finally {
      setIsDeletingAtleta(false);
    }
  };

  const handleConfirmDeleteMeta = async (metaId: string) => {
    setDeletingItemId(metaId);
    try {
      await onDeleteMeta(metaId);
      setConfirmDeleteMetaId(null);
    } finally {
      setDeletingItemId(null);
    }
  };

  const handleConfirmDeleteDiario = async (entradaId: string) => {
    setDeletingItemId(entradaId);
    try {
      await onDeleteDiario(entradaId);
      setConfirmDeleteDiarioId(null);
    } finally {
      setDeletingItemId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Volver al equipo</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openEditProfileModal}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-charcoal-900 hover:bg-slate-50"
          >
            <UserCog className="h-4 w-4" aria-hidden="true" />
            <span>Editar ficha</span>
          </button>
          <button
            type="button"
            onClick={() => setIsDeleteAtletaOpen(true)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-xs sm:text-sm font-semibold text-rose-700 hover:bg-rose-100"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>Eliminar atleta</span>
          </button>
        </div>
      </div>

      {/* Expediente Físico y Contacto de Emergencia */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="flex items-start gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-charcoal-900 font-display text-3xl font-bold text-white tabular-nums">
              #{atleta.numero_camiseta}
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-display text-2xl sm:text-3xl font-bold text-charcoal-900">
                  {atleta.nombre_completo}
                </h1>
                {alerta.nivel === 'alerta' && (
                  <span className="inline-flex items-center gap-1 rounded-lg bg-rose-100 px-2.5 py-1 text-xs font-bold text-rose-800">
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    {alerta.motivos.join(' · ')}
                  </span>
                )}
              </div>
              <p className="mt-1 text-sm text-slate-600 tabular-nums">
                {categoria} ({edad} años) · Rama{' '}
                <strong
                  className={
                    !atleta.rama ? 'text-amber-700' : 'text-charcoal-900'
                  }
                >
                  {formatRamaLabel(atleta.rama)}
                </strong>{' '}
                · Equipo{' '}
                <strong
                  className={
                    !atleta.equipo ? 'text-slate-500' : 'text-charcoal-900'
                  }
                >
                  {formatEquipoLabel(atleta.equipo)}
                </strong>{' '}
                · Posición: <strong>{atleta.posicion_principal}</strong> ·
                Estatura <strong>{atleta.estatura_cm} cm</strong> · Alcance de
                ataque <strong>{atleta.alcance_ataque_cm} cm</strong>
              </p>
              {(() => {
                const coaches = normalizeEntrenadoresClub(atleta.entrenadores);
                return (
                  <p className="mt-1 text-xs sm:text-sm text-slate-600">
                    {coaches.length > 1 ? 'Entrenadores:' : 'Entrenador:'}{' '}
                    <strong
                      className={
                        coaches.length > 0
                          ? 'text-charcoal-900'
                          : 'font-medium text-slate-500'
                      }
                    >
                      {coaches.length > 0 ? coaches.join(' · ') : 'Sin asignar'}
                    </strong>
                  </p>
                );
              })()}
              <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                {atleta.consentimiento_datos
                  ? `Consentimiento de tutor verificado (Registro ${formatFechaCorta(atleta.fecha_registro)})`
                  : `Consentimiento pendiente (Registro ${formatFechaCorta(atleta.fecha_registro)})`}
              </p>
            </div>
          </div>

          {/* Emergency Tutor Box */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 lg:min-w-[300px]">
            <p className="text-xs font-semibold text-slate-500">
              Contacto de emergencia (Padre / Tutor)
            </p>
            <p className="mt-0.5 text-sm font-bold text-slate-900">
              {atleta.nombre_tutor || 'Sin tutor registrado'}
            </p>
            <p className="text-xs font-mono tabular-nums text-slate-600">
              {phoneDigits ? `+${phoneDigits}` : 'Sin teléfono registrado'}
            </p>
            {phoneDigits && (
              <div className="mt-3 flex items-center gap-2">
                <a
                  href={`tel:+${phoneDigits}`}
                  className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                >
                  <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Llamar</span>
                </a>
                <a
                  href={getWhatsAppHref(phoneDigits, atleta.nombre_completo)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[40px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                >
                  <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>WhatsApp</span>
                </a>
              </div>
            )}
          </div>
        </div>
      </section>

      {atleta.origen === 'manual' && (
        <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3.5 text-xs text-slate-600">
          <strong className="text-charcoal-900">
            Registro administrativo sincronizado:
          </strong>{' '}
          Puedes editar su ficha, asignar equipo o darlo de baja y los cambios
          se reflejarán automáticamente en Administración. Sus metas, diario y
          stickers se habilitarán automáticamente cuando inicie sesión con
          Google
          {atleta.email ? ` usando ${atleta.email}` : ' con su correo'}.
        </div>
      )}

      {/* Evolution Chart */}
      <EvolutionChart entradas={diario} />

      {/* Two columns: Metas para evaluar & Historial de Diario */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Metas & Coach Evaluation */}
        <section className="lg:col-span-6 space-y-3">
          <h2 className="text-base font-bold text-charcoal-900">
            Evaluación de Metas ({metas.length})
          </h2>

          {metas.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
              Este atleta aún no ha propuesto metas.
            </div>
          ) : (
            <div className="space-y-3">
              {metas.map((meta) => (
                <article
                  key={meta.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="text-sm sm:text-base font-bold text-slate-900">
                        {meta.titulo}
                      </h3>
                      <p className="mt-1 text-xs text-slate-500 tabular-nums">
                        {meta.tipo} · {meta.horizonte} · Límite{' '}
                        {formatFechaCorta(meta.fecha_limite)}
                      </p>
                    </div>
                    <GoalStatusBadge estado={meta.estado_entrenador} />
                  </div>

                  {/* Read-only Athlete Self-rating */}
                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
                    <span className="text-xs font-medium text-slate-600">
                      Autoevaluación del atleta:
                    </span>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((s) => (
                        <Star
                          key={s}
                          className={`h-4 w-4 ${
                            s <= meta.autoevaluacion_atleta
                              ? 'fill-crimson-600 text-crimson-600'
                              : 'text-slate-200'
                          }`}
                        />
                      ))}
                      <span className="ml-1 text-xs font-mono font-semibold tabular-nums text-slate-700">
                        {meta.autoevaluacion_atleta}/5
                      </span>
                    </div>
                  </div>

                  {/* Coach Feedback & Trigger */}
                  <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                    <p className="text-xs font-semibold text-charcoal-900">
                      Tu retroalimentación oficial:
                    </p>
                    <p className="mt-1 text-xs sm:text-sm text-slate-700">
                      {meta.feedback_entrenador
                        ? meta.feedback_entrenador
                        : 'Sin comentarios registrados todavía.'}
                    </p>
                    {hasFeedbackImage(meta) && (
                      <SafeAttachmentImage
                        imagenId={meta.imagen_id}
                        titulo={meta.imagen_titulo}
                        label="Imagen de apoyo del entrenador"
                      />
                    )}
                    {hasApprovedCoachVideo(meta) && (
                      <SafeYouTubePlayer
                        videoId={meta.video_youtube_id}
                        titulo={meta.video_titulo}
                      />
                    )}
                    {hasCoachFeedbackContent(meta) &&
                      onToggleReaccion &&
                      onAddRespuesta && (
                        <InteractionBarAndThread
                          currentUser={coach}
                          targetTipo="meta"
                          targetId={meta.id}
                          targetDestinatario="Privado"
                          atletaId={meta.atleta_id}
                          reaccionesConteo={meta.reacciones_conteo}
                          myReaccion={
                            reacciones.find(
                              (r) =>
                                r.target_tipo === 'meta' &&
                                r.target_id === meta.id &&
                                r.autor_id === coach.id
                            )?.reaccion ?? null
                          }
                          coachReaccionesDetalle={reacciones.filter(
                            (r) =>
                              r.target_tipo === 'meta' &&
                              r.target_id === meta.id
                          )}
                          respuestas={respuestasHilo.filter(
                            (resp) =>
                              resp.target_tipo === 'meta' &&
                              resp.target_id === meta.id
                          )}
                          onToggleReaccion={(reaccion) =>
                            onToggleReaccion(meta, reaccion)
                          }
                          onAddRespuesta={(mensaje, imagen) =>
                            onAddRespuesta(meta, mensaje, imagen)
                          }
                          onDeleteRespuesta={onDeleteRespuesta}
                        />
                      )}
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => openEvaluationModal(meta)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-charcoal-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-charcoal-800"
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Evaluar / Dar feedback</span>
                      </button>

                      {confirmDeleteMetaId === meta.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={deletingItemId === meta.id}
                            onClick={() => handleConfirmDeleteMeta(meta.id)}
                            className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              {deletingItemId === meta.id
                                ? 'Borrando...'
                                : 'Confirmar'}
                            </span>
                          </button>
                          <button
                            type="button"
                            disabled={deletingItemId === meta.id}
                            onClick={() => setConfirmDeleteMetaId(null)}
                            className="inline-flex min-h-[40px] items-center rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteMetaId(meta.id)}
                          className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Eliminar</span>
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Historial del Diario */}
        <section className="lg:col-span-6 space-y-3">
          <h2 className="text-base font-bold text-charcoal-900">
            Historial del Diario ({diario.length})
          </h2>

          {diario.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
              Este atleta aún no tiene entradas en su diario.
            </div>
          ) : (
            <div className="space-y-3">
              {diario.map((entry) => {
                const mood = ESTADOS_ANIMO.find(
                  (m) => m.value === entry.estado_animo
                );
                const pain = NIVELES_DOLOR.find(
                  (p) => p.value === entry.nivel_dolor_fisico
                );
                const hasRisk =
                  entry.nivel_dolor_fisico >= 4 || entry.estado_animo <= 2;

                return (
                  <article
                    key={entry.id}
                    className={`rounded-2xl border bg-white p-4 sm:p-5 ${
                      hasRisk ? 'border-rose-200' : 'border-slate-200'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-slate-900 tabular-nums">
                          {formatFechaCorta(entry.fecha)}
                        </span>
                        <span className="text-xs font-medium text-slate-500">
                          · {entry.tipo_sesion}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {entry.leido_por_entrenador ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
                            <CheckCheck className="h-3.5 w-3.5 text-emerald-600" />
                            Leído
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onMarkDiarioRead(entry.id)}
                            className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-crimson-50 px-2.5 py-1 text-xs font-semibold text-crimson-700 hover:bg-crimson-100"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Nuevo · Marcar leído</span>
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-xs tabular-nums">
                      <div>
                        <span className="block text-slate-500">Ánimo</span>
                        <span className="font-semibold text-slate-900">
                          {mood?.emoji} {entry.estado_animo}/5
                        </span>
                      </div>
                      <div>
                        <span className="block text-slate-500">
                          Dolor físico
                        </span>
                        <span
                          className={`font-semibold ${
                            entry.nivel_dolor_fisico >= 4
                              ? 'text-rose-700'
                              : 'text-slate-900'
                          }`}
                        >
                          {entry.nivel_dolor_fisico}/5 ({pain?.label})
                        </span>
                      </div>
                      <div>
                        <span className="block text-slate-500">RPE</span>
                        <span className="font-semibold text-slate-900">
                          {entry.esfuerzo_percibido_rpe}/10
                        </span>
                      </div>
                    </div>

                    <div className="mt-3 space-y-1.5 text-xs sm:text-sm">
                      <p className="text-slate-600">
                        <strong>Meta de proceso:</strong>{' '}
                        {entry.cumplio_meta_proceso}
                      </p>
                      {entry.nota_positiva && (
                        <p className="text-slate-800">
                          <strong className="text-emerald-700">
                            Bien hoy:
                          </strong>{' '}
                          {entry.nota_positiva}
                        </p>
                      )}
                      {entry.nota_mejora && (
                        <p className="text-slate-800">
                          <strong className="text-amber-700">
                            Costó trabajo:
                          </strong>{' '}
                          {entry.nota_mejora}
                        </p>
                      )}
                    </div>

                    <div className="mt-3 flex justify-end border-t border-slate-100 pt-2.5">
                      {confirmDeleteDiarioId === entry.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={deletingItemId === entry.id}
                            onClick={() => handleConfirmDeleteDiario(entry.id)}
                            className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              {deletingItemId === entry.id
                                ? 'Borrando...'
                                : 'Confirmar borrado'}
                            </span>
                          </button>
                          <button
                            type="button"
                            disabled={deletingItemId === entry.id}
                            onClick={() => setConfirmDeleteDiarioId(null)}
                            className="inline-flex min-h-[38px] items-center rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteDiarioId(entry.id)}
                          className="inline-flex min-h-[38px] items-center gap-1 rounded-xl px-2.5 py-1 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Eliminar registro</span>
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

      {/* Vitrina de Stickers y Otorgamiento de Menciones del Coach */}
      {atleta.origen !== 'manual' && (
        <VitrinaStickersCard
          atletaNombre={atleta.nombre_completo}
          stickers={stickersEstado}
          isCoach
          onGrantSticker={
            onGrantSticker
              ? (logroId, nota) => onGrantSticker(atleta.id, logroId, nota)
              : undefined
          }
          onRevokeSticker={
            onRevokeSticker
              ? (logroId) => onRevokeSticker(atleta.id, logroId)
              : undefined
          }
        />
      )}

      {/* Modal de Evaluación Oficial del Entrenador */}
      {editingMeta && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 p-3 sm:p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-eval-title"
        >
          <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <p className="text-xs font-semibold text-crimson-600">
                  Evaluación exclusiva del Entrenador en Jefe
                </p>
                <h3
                  id="modal-eval-title"
                  className="mt-0.5 text-lg font-bold text-charcoal-900"
                >
                  {editingMeta.titulo}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingMeta(null)}
                className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
                aria-label="Cerrar evaluación"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEvaluation} className="mt-4 space-y-4">
              <div>
                <span className="block text-sm font-semibold text-slate-800 mb-2">
                  Estado oficial de la meta
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {ESTADOS_META_ENTRENADOR.map((est) => (
                    <button
                      key={est}
                      type="button"
                      onClick={() => setEstadoDraft(est)}
                      className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs sm:text-sm font-semibold transition-colors ${
                        estadoDraft === est
                          ? 'border-charcoal-900 bg-charcoal-900 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {est}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label
                    htmlFor="vm-coach-feedback"
                    className="block text-sm font-semibold text-slate-800"
                  >
                    Retroalimentación pedagógica y técnica
                  </label>
                  <span className="text-xs font-mono tabular-nums text-slate-500">
                    {feedbackDraft.length}/500
                  </span>
                </div>
                <textarea
                  id="vm-coach-feedback"
                  rows={4}
                  maxLength={500}
                  value={feedbackDraft}
                  onChange={(e) => setFeedbackDraft(e.target.value)}
                  placeholder="Escribe observaciones técnicas claras y accionables para el jugador..."
                  className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 focus:border-charcoal-900 focus:outline-none resize-none"
                />
              </div>

              {/* Technical YouTube Video Attachment (1 focused video per meta) */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Video
                      className="h-4 w-4 text-crimson-600 shrink-0"
                      aria-hidden="true"
                    />
                    <label
                      htmlFor="vm-coach-video-url"
                      className="text-sm font-semibold text-slate-800"
                    >
                      Video técnico de YouTube (opcional)
                    </label>
                  </div>
                  {videoUrlDraft.trim().length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setVideoUrlDraft('');
                        setVideoTituloDraft('');
                        setVideoAptoDraft(false);
                        setEvalError('');
                      }}
                      className="text-xs font-semibold text-rose-700 hover:underline"
                    >
                      Quitar video
                    </button>
                  )}
                </div>

                <input
                  id="vm-coach-video-url"
                  type="url"
                  maxLength={300}
                  value={videoUrlDraft}
                  onChange={(e) => {
                    const val = e.target.value;
                    setVideoUrlDraft(val);
                    if (!val.trim()) {
                      setVideoAptoDraft(false);
                    }
                    setEvalError('');
                  }}
                  placeholder="Pega enlace de youtube.com/watch?v=... o youtu.be/..."
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-charcoal-900 focus:outline-none"
                />
                <p className="text-[11px] text-slate-600">
                  Se reproducirá dentro de la app usando el modo sin rastreo
                  (youtube-nocookie) sin abrir enlaces externos para el menor.
                </p>

                {parsedVideoId && (
                  <div className="space-y-3 pt-1">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label
                          htmlFor="vm-coach-video-title"
                          className="block text-xs font-semibold text-slate-800"
                        >
                          Qué observar en el video (opcional)
                        </label>
                        <span className="text-[11px] font-mono tabular-nums text-slate-500">
                          {videoTituloDraft.length}/120
                        </span>
                      </div>
                      <input
                        id="vm-coach-video-title"
                        type="text"
                        maxLength={120}
                        value={videoTituloDraft}
                        onChange={(e) => setVideoTituloDraft(e.target.value)}
                        placeholder="Ej. Postura de brazos y flexión en recepción"
                        className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-charcoal-900 focus:outline-none"
                      />
                    </div>

                    <SafeYouTubePlayer
                      key={parsedVideoId}
                      videoId={parsedVideoId}
                      titulo={
                        videoTituloDraft.trim() ||
                        'Vista previa para verificación del entrenador'
                      }
                      defaultExpanded
                    />

                    <label className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={videoAptoDraft}
                        onChange={(e) => {
                          setVideoAptoDraft(e.target.checked);
                          setEvalError('');
                        }}
                        className="mt-0.5 h-5 w-5 rounded border-slate-300 text-crimson-600 focus:ring-crimson-500 shrink-0"
                      />
                      <span className="text-xs leading-relaxed text-emerald-950">
                        <strong>Declaración de aptitud para menores:</strong>{' '}
                        Confirmo que revisé este video y su contenido es
                        exclusivamente técnico, formativo y adecuado para
                        atletas menores de edad.
                      </span>
                    </label>
                  </div>
                )}
              </div>

              <ImageAttachmentPicker
                existingImagenId={existingImagenIdDraft}
                nuevoArchivo={imagenArchivoDraft}
                tituloDraft={imagenTituloDraft}
                label="Imagen o diagrama técnico (opcional)"
                onChangeArchivo={(archivo) => {
                  setImagenArchivoDraft(archivo);
                  setEvalError('');
                }}
                onChangeTitulo={setImagenTituloDraft}
                onClearAll={() => {
                  setExistingImagenIdDraft('');
                  setImagenArchivoDraft(null);
                  setImagenTituloDraft('');
                }}
              />

              {evalError && (
                <p className="text-xs font-medium text-rose-600">{evalError}</p>
              )}

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={isSavingEvaluation}
                  onClick={() => setEditingMeta(null)}
                  className="min-h-[44px] rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingEvaluation}
                  className="min-h-[44px] rounded-xl bg-crimson-600 px-5 py-2 text-sm font-semibold text-white hover:bg-crimson-700 disabled:opacity-60"
                >
                  {isSavingEvaluation
                    ? 'Guardando...'
                    : 'Guardar evaluación oficial'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Edición Completa del Atleta por el Entrenador */}
      {isEditProfileOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 p-3 sm:p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-edit-athlete-title"
        >
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <p className="text-xs font-semibold text-crimson-600">
                  Edición administrativa del Entrenador en Jefe
                </p>
                <h3
                  id="modal-edit-athlete-title"
                  className="mt-0.5 text-lg font-bold text-charcoal-900"
                >
                  Editar datos del atleta
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsEditProfileOpen(false)}
                className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
                aria-label="Cerrar edición de atleta"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleSaveProfile}
              className="mt-4 space-y-4"
              noValidate
            >
              <div>
                <label
                  htmlFor="coach-edit-nombre"
                  className="block text-sm font-semibold text-slate-800"
                >
                  Nombre completo
                </label>
                <input
                  id="coach-edit-nombre"
                  type="text"
                  maxLength={120}
                  value={nombreDraft}
                  onChange={(e) => setNombreDraft(e.target.value)}
                  className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-charcoal-900 focus:outline-none"
                />
                {profileErrors.nombre && (
                  <p className="mt-1 text-xs font-medium text-rose-600">
                    {profileErrors.nombre}
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="block text-sm font-semibold text-slate-800">
                    Rama deportiva
                  </span>
                  {!ramaDraft && (
                    <span className="text-xs font-semibold text-amber-700">
                      Actual: Sin asignar
                    </span>
                  )}
                </div>
                <div className="mt-2 grid grid-cols-2 gap-3">
                  {RAMAS_VOLEIBOL.map((opcion) => (
                    <button
                      key={opcion}
                      type="button"
                      onClick={() => setRamaDraft(opcion)}
                      aria-pressed={ramaDraft === opcion}
                      className={`min-h-[44px] rounded-xl border px-4 py-2 text-sm font-semibold transition-colors ${
                        ramaDraft === opcion
                          ? 'border-crimson-600 bg-crimson-50 text-crimson-700'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      Rama {opcion}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="coach-edit-equipo"
                  className="block text-sm font-semibold text-slate-800"
                >
                  Nombre del equipo{' '}
                  <span className="font-normal text-slate-500">(opcional)</span>
                </label>
                <select
                  id="coach-edit-equipo"
                  value={equipoDraft}
                  onChange={(e) =>
                    setEquipoDraft(e.target.value as EquipoChapultepec | '')
                  }
                  className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-charcoal-900 focus:outline-none"
                >
                  <option value="">Sin asignar</option>
                  {EQUIPOS_CLUB.map((eq) => (
                    <option key={eq} value={eq}>
                      {eq}
                    </option>
                  ))}
                </select>
              </div>

              <CoachSelectorField
                value={entrenadoresDraft}
                onChange={setEntrenadoresDraft}
                label="Nombre del entrenador"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="coach-edit-nacimiento"
                    className="block text-sm font-semibold text-slate-800"
                  >
                    Fecha de nacimiento
                  </label>
                  <input
                    id="coach-edit-nacimiento"
                    type="date"
                    value={fechaNacDraft}
                    onChange={(e) => setFechaNacDraft(e.target.value)}
                    className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-charcoal-900 focus:outline-none"
                  />
                  <p className="mt-1 text-xs text-slate-600 tabular-nums">
                    Categoría: <strong>{draftCategoria}</strong> · {draftEdad}{' '}
                    años
                  </p>
                  {profileErrors.fechaNacimiento && (
                    <p className="mt-1 text-xs font-medium text-rose-600">
                      {profileErrors.fechaNacimiento}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="coach-edit-dorsal"
                    className="block text-sm font-semibold text-slate-800"
                  >
                    Número de camiseta
                  </label>
                  <input
                    id="coach-edit-dorsal"
                    type="number"
                    min={0}
                    max={99}
                    value={dorsalDraft}
                    onChange={(e) => setDorsalDraft(e.target.value)}
                    className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-charcoal-900 focus:outline-none"
                  />
                  {profileErrors.dorsal && (
                    <p className="mt-1 text-xs font-medium text-rose-600">
                      {profileErrors.dorsal}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <span className="block text-sm font-semibold text-slate-800">
                  Posición principal
                </span>
                <div className="mt-2 grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {POSICIONES_VOLEIBOL.map((pos) => (
                    <button
                      key={pos}
                      type="button"
                      onClick={() => setPosicionDraft(pos)}
                      className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs sm:text-sm font-semibold transition-colors ${
                        posicionDraft === pos
                          ? 'border-crimson-600 bg-crimson-50 text-crimson-700'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {pos}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="coach-edit-estatura"
                    className="block text-sm font-semibold text-slate-800"
                  >
                    Estatura (cm)
                  </label>
                  <input
                    id="coach-edit-estatura"
                    type="number"
                    min={100}
                    max={230}
                    value={estaturaDraft}
                    onChange={(e) => setEstaturaDraft(e.target.value)}
                    className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-charcoal-900 focus:outline-none"
                  />
                  {profileErrors.estatura && (
                    <p className="mt-1 text-xs font-medium text-rose-600">
                      {profileErrors.estatura}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="coach-edit-alcance"
                    className="block text-sm font-semibold text-slate-800"
                  >
                    Alcance de ataque (cm)
                  </label>
                  <input
                    id="coach-edit-alcance"
                    type="number"
                    min={120}
                    max={380}
                    value={alcanceDraft}
                    onChange={(e) => setAlcanceDraft(e.target.value)}
                    className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-charcoal-900 focus:outline-none"
                  />
                  {profileErrors.alcance && (
                    <p className="mt-1 text-xs font-medium text-rose-600">
                      {profileErrors.alcance}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="coach-edit-tutor"
                    className="block text-sm font-semibold text-slate-800"
                  >
                    Nombre del padre / tutor
                  </label>
                  <input
                    id="coach-edit-tutor"
                    type="text"
                    maxLength={120}
                    value={nombreTutorDraft}
                    onChange={(e) => setNombreTutorDraft(e.target.value)}
                    className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-charcoal-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="coach-edit-telefono"
                    className="block text-sm font-semibold text-slate-800"
                  >
                    Teléfono del tutor
                  </label>
                  <input
                    id="coach-edit-telefono"
                    type="tel"
                    inputMode="numeric"
                    maxLength={20}
                    value={telefonoTutorDraft}
                    onChange={(e) =>
                      setTelefonoTutorDraft(
                        e.target.value.replace(/[^\d+\s-]/g, '')
                      )
                    }
                    className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-charcoal-900 focus:outline-none"
                  />
                  {profileErrors.telefonoTutor && (
                    <p className="mt-1 text-xs font-medium text-rose-600">
                      {profileErrors.telefonoTutor}
                    </p>
                  )}
                </div>
              </div>

              <label className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentimientoDraft}
                  onChange={(e) => setConsentimientoDraft(e.target.checked)}
                  className="h-5 w-5 rounded border-slate-300 text-crimson-600 focus:ring-crimson-500 shrink-0"
                />
                <span className="text-xs sm:text-sm font-medium text-slate-700">
                  Consentimiento de uso de datos deportivos verificado
                </span>
              </label>

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  disabled={isSavingProfile}
                  onClick={() => setIsEditProfileOpen(false)}
                  className="min-h-[44px] rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSavingProfile}
                  className="min-h-[44px] rounded-xl bg-crimson-600 px-5 py-2 text-sm font-semibold text-white hover:bg-crimson-700 disabled:opacity-60"
                >
                  {isSavingProfile ? 'Guardando...' : 'Guardar cambios'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Confirmación para Eliminar Atleta e Historial Completo */}
      {isDeleteAtletaOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-delete-athlete-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-rose-200 bg-white p-5 sm:p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
                <Trash2 className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h3
                  id="modal-delete-athlete-title"
                  className="text-lg font-bold text-charcoal-900"
                >
                  Eliminar atleta e historial
                </h3>
                <p className="mt-1 text-sm text-slate-600">
                  Esta acción eliminará de forma permanente el expediente de{' '}
                  <strong className="text-slate-900">
                    {atleta.nombre_completo} (#{atleta.numero_camiseta})
                  </strong>
                  .
                </p>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50/70 p-3.5 text-xs sm:text-sm text-rose-950 space-y-1 tabular-nums">
              <p className="font-semibold">
                Registros que se eliminarán permanentemente:
              </p>
              <p>• Ficha deportiva y datos de contacto del atleta</p>
              <p>• {metas.length} meta(s) y su retroalimentación</p>
              <p>• {diario.length} entrada(s) del diario de entrenamiento</p>
            </div>

            <div className="mt-5 flex flex-col-reverse sm:flex-row justify-end gap-2.5">
              <button
                type="button"
                disabled={isDeletingAtleta}
                onClick={() => setIsDeleteAtletaOpen(false)}
                className="min-h-[44px] rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={isDeletingAtleta}
                onClick={handleConfirmDeleteAtleta}
                className="min-h-[44px] rounded-xl bg-rose-600 px-5 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {isDeletingAtleta
                  ? 'Eliminando...'
                  : 'Sí, eliminar atleta e historial'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
