import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Edit3,
  Megaphone,
  MonitorPlay,
  Pin,
  PinOff,
  Plus,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import {
  APP_CONFIG,
  CATEGORIAS_TABLON,
  DESTINATARIOS_TABLON,
} from '../config/appConfig';
import type {
  CreateAnuncioTablonInput,
  UpdateAnuncioTablonInput,
} from '../services/firestoreRepository';
import type {
  AnuncioTablon,
  CategoriaTablon,
  DestinatarioTablon,
  RamaVoleibol,
  ReaccionItem,
  ReaccionTipo,
  RespuestaHilo,
  Usuario,
} from '../types/volleymind';
import type { CompressedImagePayload } from '../utils/imageUpload';
import {
  extractSafeYouTubeVideoId,
  formatDestinatarioTablonLabel,
  formatFechaCorta,
  hasApprovedTablonVideo,
  hasTablonImage,
} from '../utils/volleyballHelpers';
import { ImageAttachmentPicker } from './ImageAttachmentPicker';
import { InteractionBarAndThread } from './InteractionBarAndThread';
import { SafeAttachmentImage } from './SafeAttachmentImage';
import { SafeYouTubePlayer } from './SafeYouTubePlayer';

interface TeamBulletinBoardProps {
  usuario: Usuario;
  anuncios: AnuncioTablon[];
  reacciones?: ReaccionItem[];
  respuestasHilo?: RespuestaHilo[];
  onCreateAnuncio?: (
    input: CreateAnuncioTablonInput
  ) => Promise<void>;
  onUpdateAnuncio?: (
    anuncioId: string,
    input: UpdateAnuncioTablonInput
  ) => Promise<void>;
  onToggleFijado?: (anuncioId: string, fijado: boolean) => Promise<void>;
  onSetEnPortada?: (
    anuncio: AnuncioTablon,
    enPortada: boolean
  ) => Promise<void>;
  onDeleteAnuncio?: (anuncioId: string) => Promise<void>;
  onToggleReaccion?: (
    anuncio: AnuncioTablon,
    reaccion: ReaccionTipo
  ) => Promise<void> | void;
  onAddRespuesta?: (
    anuncio: AnuncioTablon,
    mensaje: string,
    imagen?: CompressedImagePayload | null
  ) => Promise<void>;
  onDeleteRespuesta?: (respuestaId: string) => Promise<void>;
  onOpenProfile?: () => void;
  highlightedAnuncioId?: string | null;
}

export const TeamBulletinBoard: React.FC<TeamBulletinBoardProps> = ({
  usuario,
  anuncios,
  reacciones = [],
  respuestasHilo = [],
  onCreateAnuncio,
  onUpdateAnuncio,
  onToggleFijado,
  onSetEnPortada,
  onDeleteAnuncio,
  onToggleReaccion,
  onAddRespuesta,
  onDeleteRespuesta,
  onOpenProfile,
  highlightedAnuncioId = null,
}) => {
  const isCoach = usuario.rol === 'entrenador';

  const [filterCategoria, setFilterCategoria] = useState<
    'Todas' | CategoriaTablon
  >('Todas');
  const [filterDestinatario, setFilterDestinatario] = useState<
    'Todos' | DestinatarioTablon
  >('Todos');

  // Create / Edit modal state (Coach)
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingAnuncio, setEditingAnuncio] = useState<AnuncioTablon | null>(
    null
  );
  const [tituloDraft, setTituloDraft] = useState('');
  const [contenidoDraft, setContenidoDraft] = useState('');
  const [categoriaDraft, setCategoriaDraft] =
    useState<CategoriaTablon>('Anuncio');
  const [destinatarioDraft, setDestinatarioDraft] =
    useState<DestinatarioTablon>('Todo el club');
  const [fijadoDraft, setFijadoDraft] = useState(false);
  const [enPortadaDraft, setEnPortadaDraft] = useState(false);
  const [videoUrlDraft, setVideoUrlDraft] = useState('');
  const [videoTituloDraft, setVideoTituloDraft] = useState('');
  const [videoAptoDraft, setVideoAptoDraft] = useState(false);
  const [existingImagenIdDraft, setExistingImagenIdDraft] = useState('');
  const [imagenArchivoDraft, setImagenArchivoDraft] =
    useState<CompressedImagePayload | null>(null);
  const [imagenTituloDraft, setImagenTituloDraft] = useState('');
  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);

  const parsedVideoId = useMemo(
    () => extractSafeYouTubeVideoId(videoUrlDraft),
    [videoUrlDraft]
  );

  // Action feedback states
  const [togglingPinId, setTogglingPinId] = useState<string | null>(null);
  const [togglingPortadaId, setTogglingPortadaId] = useState<string | null>(
    null
  );
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    if (!highlightedAnuncioId) return;
    setFilterCategoria('Todas');
    setFilterDestinatario('Todos');
    const timer = window.setTimeout(() => {
      const targetEl = document.getElementById(
        `tablon-card-${highlightedAnuncioId}`
      );
      targetEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 80);
    return () => window.clearTimeout(timer);
  }, [highlightedAnuncioId]);

  const visibleAudienceOptions: ('Todos' | DestinatarioTablon)[] = useMemo(() => {
    if (isCoach) {
      return ['Todos', ...DESTINATARIOS_TABLON];
    }
    if (usuario.rama) {
      return ['Todos', 'Todo el club', usuario.rama];
    }
    return ['Todos', 'Todo el club'];
  }, [isCoach, usuario.rama]);

  const filteredAnuncios = useMemo(() => {
    return anuncios.filter((item) => {
      if (filterCategoria !== 'Todas' && item.categoria !== filterCategoria) {
        return false;
      }
      if (
        filterDestinatario !== 'Todos' &&
        item.destinatario !== filterDestinatario
      ) {
        return false;
      }
      return true;
    });
  }, [anuncios, filterCategoria, filterDestinatario]);

  const fijadosCount = useMemo(
    () => anuncios.filter((a) => a.fijado).length,
    [anuncios]
  );

  const anuncioEnPortada = useMemo(
    () => anuncios.find((a) => Boolean(a.en_portada)) ?? null,
    [anuncios]
  );

  const openCreateModal = () => {
    setEditingAnuncio(null);
    setTituloDraft('');
    setContenidoDraft('');
    setCategoriaDraft('Anuncio');
    setDestinatarioDraft('Todo el club');
    setFijadoDraft(false);
    setEnPortadaDraft(false);
    setVideoUrlDraft('');
    setVideoTituloDraft('');
    setVideoAptoDraft(false);
    setExistingImagenIdDraft('');
    setImagenArchivoDraft(null);
    setImagenTituloDraft('');
    setFormErrors({});
    setIsModalOpen(true);
  };

  const openEditModal = (anuncio: AnuncioTablon) => {
    setEditingAnuncio(anuncio);
    setTituloDraft(anuncio.titulo);
    setContenidoDraft(anuncio.contenido);
    setCategoriaDraft(anuncio.categoria);
    setDestinatarioDraft(anuncio.destinatario);
    setFijadoDraft(anuncio.fijado);
    setEnPortadaDraft(Boolean(anuncio.en_portada));
    setVideoUrlDraft(
      anuncio.video_youtube_id
        ? `https://youtu.be/${anuncio.video_youtube_id}`
        : ''
    );
    setVideoTituloDraft(anuncio.video_titulo ?? '');
    setVideoAptoDraft(Boolean(anuncio.video_apto_menores));
    setExistingImagenIdDraft(anuncio.imagen_id ?? '');
    setImagenArchivoDraft(null);
    setImagenTituloDraft(anuncio.imagen_titulo ?? '');
    setFormErrors({});
    setIsModalOpen(true);
  };

  const handleSubmitModal = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: Record<string, string> = {};

    if (tituloDraft.trim().length < 3) {
      nextErrors.titulo = 'El título debe tener al menos 3 caracteres.';
    }
    if (contenidoDraft.trim().length < 5) {
      nextErrors.contenido =
        'Describe el aviso, meta común o regla (mínimo 5 caracteres).';
    }

    const trimmedVideoInput = videoUrlDraft.trim();
    if (trimmedVideoInput.length > 0 && !parsedVideoId) {
      nextErrors.video =
        'Pega un enlace válido de YouTube (youtube.com o youtu.be). No se admiten otros sitios.';
    } else if (parsedVideoId && !videoAptoDraft) {
      nextErrors.video =
        'Debes confirmar la declaración de aptitud para menores antes de adjuntar un video.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFormErrors(nextErrors);
      return;
    }

    const videoPayload = parsedVideoId
      ? {
          youtubeId: parsedVideoId,
          titulo: videoTituloDraft.trim(),
          aptoMenores: videoAptoDraft,
        }
      : {
          youtubeId: '',
          titulo: '',
          aptoMenores: false,
        };

    const imagenPayload = {
      existingImagenId: existingImagenIdDraft,
      titulo: imagenTituloDraft.trim(),
      nuevoArchivo: imagenArchivoDraft,
    };

    setIsSaving(true);
    try {
      if (editingAnuncio && onUpdateAnuncio) {
        await onUpdateAnuncio(editingAnuncio.id, {
          titulo: tituloDraft.trim(),
          contenido: contenidoDraft.trim(),
          categoria: categoriaDraft,
          destinatario: destinatarioDraft,
          fijado: fijadoDraft,
          en_portada: enPortadaDraft,
          autor_id: usuario.id,
          autor_nombre: usuario.nombre_completo,
          video: videoPayload,
          imagen: imagenPayload,
          prevImagenId: editingAnuncio.imagen_id ?? '',
        });
      } else if (onCreateAnuncio) {
        await onCreateAnuncio({
          titulo: tituloDraft.trim(),
          contenido: contenidoDraft.trim(),
          categoria: categoriaDraft,
          destinatario: destinatarioDraft,
          fijado: fijadoDraft,
          en_portada: enPortadaDraft,
          autor_id: usuario.id,
          autor_nombre: usuario.nombre_completo,
          video: videoPayload,
          imagen: imagenPayload,
        });
      }
      setIsModalOpen(false);
    } finally {
      setIsSaving(false);
    }
  };

  const handleTogglePin = async (anuncio: AnuncioTablon) => {
    if (!onToggleFijado) return;
    setTogglingPinId(anuncio.id);
    try {
      await onToggleFijado(anuncio.id, !anuncio.fijado);
    } finally {
      setTogglingPinId(null);
    }
  };

  const handleTogglePortada = async (anuncio: AnuncioTablon) => {
    if (!onSetEnPortada) return;
    setTogglingPortadaId(anuncio.id);
    try {
      await onSetEnPortada(anuncio, !anuncio.en_portada);
    } finally {
      setTogglingPortadaId(null);
    }
  };

  const handleConfirmDelete = async (anuncioId: string) => {
    if (!onDeleteAnuncio) return;
    setDeletingId(anuncioId);
    try {
      await onDeleteAnuncio(anuncioId);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <section className="rounded-2xl bg-charcoal-900 p-5 sm:p-6 text-white border border-charcoal-800">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-crimson-600 text-white">
              <Megaphone className="h-6 w-6" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs font-medium text-red-300">
                {APP_CONFIG.appName} · Comunicación oficial
              </p>
              <h1 className="mt-0.5 font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Tablón de Anuncios del Club
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-slate-300 tabular-nums">
                Anuncios generales, metas en común y reglas de convivencia ·{' '}
                {anuncios.length}{' '}
                {anuncios.length === 1 ? 'publicación' : 'publicaciones'}
                {fijadosCount > 0 ? ` · ${fijadosCount} fijadas` : ''}
              </p>
            </div>
          </div>

          {isCoach && onCreateAnuncio && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-xl bg-crimson-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-crimson-700 whitespace-nowrap"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Publicar aviso</span>
            </button>
          )}
        </div>
      </section>

      {/* Active Cover Marquee Banner Summary (Coach Only) */}
      {isCoach && onSetEnPortada && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3.5">
          <div className="flex items-start sm:items-center gap-3 min-w-0">
            <MonitorPlay
              className={`h-5 w-5 shrink-0 ${
                anuncioEnPortada ? 'text-crimson-600' : 'text-slate-400'
              }`}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-charcoal-900">
                Banner horizontal de portada
              </p>
              <p className="text-xs text-slate-600 truncate">
                {anuncioEnPortada
                  ? `Activo: ${anuncioEnPortada.categoria} · ${anuncioEnPortada.titulo}`
                  : 'Sin anuncio activo. Toca «Poner en portada» en cualquier aviso para mostrarlo.'}
              </p>
            </div>
          </div>

          {anuncioEnPortada && (
            <button
              type="button"
              disabled={togglingPortadaId === anuncioEnPortada.id}
              onClick={() => handleTogglePortada(anuncioEnPortada)}
              className="inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-1.5 text-xs font-semibold text-charcoal-900 hover:bg-slate-100 disabled:opacity-60 whitespace-nowrap"
            >
              {togglingPortadaId === anuncioEnPortada.id
                ? 'Actualizando...'
                : 'Quitar de portada'}
            </button>
          )}
        </div>
      )}

      {/* Notice for athletes without assigned branch */}
      {!isCoach && !(usuario.rama as RamaVoleibol | undefined) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs sm:text-sm text-amber-950">
          <span>
            Tu rama deportiva aparece como <strong>Sin asignar</strong>. Por ahora
            ves los comunicados para todo el club; elige tu rama en Mi Ficha para
            ver también los de Femenil o Varonil.
          </span>
          {onOpenProfile && (
            <button
              type="button"
              onClick={onOpenProfile}
              className="min-h-[40px] rounded-xl bg-amber-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-950 whitespace-nowrap shrink-0"
            >
              Ir a Mi Ficha
            </button>
          )}
        </div>
      )}

      {/* Filter Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div
          className="flex items-center gap-1.5 overflow-x-auto pb-1"
          role="group"
          aria-label="Filtrar por categoría"
        >
          {(['Todas', ...CATEGORIAS_TABLON] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilterCategoria(cat)}
              className={`min-h-[40px] rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                filterCategoria === cat
                  ? 'bg-charcoal-900 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {cat === 'Todas' ? 'Todas las categorías' : cat}
            </button>
          ))}
        </div>

        <div
          className="flex items-center gap-1.5 overflow-x-auto pb-1"
          role="group"
          aria-label="Filtrar por destinatario"
        >
          {visibleAudienceOptions.map((dest) => (
            <button
              key={dest}
              type="button"
              onClick={() => setFilterDestinatario(dest)}
              className={`min-h-[40px] rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                filterDestinatario === dest
                  ? 'bg-crimson-600 text-white'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {dest === 'Todos'
                ? 'Todos los alcances'
                : formatDestinatarioTablonLabel(dest)}
            </button>
          ))}
        </div>
      </div>

      {/* Announcements List */}
      {filteredAnuncios.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm font-semibold text-slate-700">
            {anuncios.length === 0
              ? 'Aún no hay publicaciones en el tablón del club.'
              : 'No hay publicaciones que coincidan con los filtros seleccionados.'}
          </p>
          {isCoach && anuncios.length === 0 && onCreateAnuncio && (
            <button
              type="button"
              onClick={openCreateModal}
              className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-charcoal-900 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-charcoal-800"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Crear primera publicación</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredAnuncios.map((item) => (
            <article
              key={item.id}
              id={`tablon-card-${item.id}`}
              className={`rounded-2xl border p-5 flex flex-col justify-between transition-all ${
                item.fijado
                  ? 'border-crimson-200 bg-crimson-50/35'
                  : 'border-slate-200 bg-white'
              } ${
                highlightedAnuncioId === item.id
                  ? 'ring-2 ring-crimson-500 ring-offset-2'
                  : ''
              }`}
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-medium text-slate-500 tabular-nums">
                    <span className="font-semibold text-charcoal-900">
                      {item.categoria}
                    </span>{' '}
                    · {formatDestinatarioTablonLabel(item.destinatario)} ·{' '}
                    {formatFechaCorta(
                      item.fecha_actualizacion || item.fecha_creacion
                    )}
                  </p>

                  {(item.en_portada || item.fijado) && (
                    <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                      {item.en_portada && (
                        <span className="inline-flex items-center gap-1 text-charcoal-900">
                          <MonitorPlay
                            className="h-3.5 w-3.5 text-crimson-600"
                            aria-hidden="true"
                          />
                          En portada
                        </span>
                      )}
                      {item.en_portada && item.fijado && (
                        <span className="text-slate-300" aria-hidden="true">
                          ·
                        </span>
                      )}
                      {item.fijado && (
                        <span className="inline-flex items-center gap-1 text-crimson-700">
                          <Pin className="h-3.5 w-3.5" aria-hidden="true" />
                          Fijado arriba
                        </span>
                      )}
                    </div>
                  )}
                </div>

                <h2 className="mt-2 font-display text-xl sm:text-2xl font-bold text-charcoal-900 leading-snug">
                  {item.titulo}
                </h2>

                <p className="mt-2.5 text-sm leading-relaxed text-slate-700 whitespace-pre-line">
                  {item.contenido}
                </p>

                {hasTablonImage(item) && (
                  <SafeAttachmentImage
                    imagenId={item.imagen_id}
                    titulo={item.imagen_titulo}
                    label={item.titulo}
                  />
                )}

                {hasApprovedTablonVideo(item) && (
                  <SafeYouTubePlayer
                    videoId={item.video_youtube_id}
                    titulo={item.video_titulo}
                    label="Video compartido por el entrenador"
                  />
                )}

                {onToggleReaccion && onAddRespuesta && (
                  <InteractionBarAndThread
                    currentUser={usuario}
                    targetTipo="tablon"
                    targetId={item.id}
                    targetDestinatario={item.destinatario}
                    atletaId=""
                    reaccionesConteo={item.reacciones_conteo}
                    myReaccion={
                      reacciones.find(
                        (r) =>
                          r.target_tipo === 'tablon' &&
                          r.target_id === item.id &&
                          r.autor_id === usuario.id
                      )?.reaccion ?? null
                    }
                    coachReaccionesDetalle={
                      isCoach
                        ? reacciones.filter(
                            (r) =>
                              r.target_tipo === 'tablon' &&
                              r.target_id === item.id
                          )
                        : undefined
                    }
                    respuestas={respuestasHilo.filter(
                      (resp) =>
                        resp.target_tipo === 'tablon' &&
                        resp.target_id === item.id
                    )}
                    onToggleReaccion={(reaccion) =>
                      onToggleReaccion(item, reaccion)
                    }
                    onAddRespuesta={(mensaje, imagen) =>
                      onAddRespuesta(item, mensaje, imagen)
                    }
                    onDeleteRespuesta={
                      isCoach ? onDeleteRespuesta : undefined
                    }
                  />
                )}
              </div>

              <div className="mt-4 border-t border-slate-200/70 pt-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-slate-500">
                  Publicado por <strong>{item.autor_nombre}</strong>
                </p>

                {isCoach && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    {onSetEnPortada && (
                      <button
                        type="button"
                        disabled={togglingPortadaId === item.id}
                        onClick={() => handleTogglePortada(item)}
                        aria-pressed={Boolean(item.en_portada)}
                        className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-60 whitespace-nowrap ${
                          item.en_portada
                            ? 'border-charcoal-900 bg-charcoal-900 text-white hover:bg-charcoal-800'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        <MonitorPlay className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>
                          {togglingPortadaId === item.id
                            ? 'Guardando...'
                            : item.en_portada
                              ? 'En portada'
                              : 'Poner en portada'}
                        </span>
                      </button>
                    )}

                    {onToggleFijado && (
                      <button
                        type="button"
                        disabled={togglingPinId === item.id}
                        onClick={() => handleTogglePin(item)}
                        className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors disabled:opacity-60 ${
                          item.fijado
                            ? 'border-crimson-200 bg-white text-crimson-700 hover:bg-crimson-50'
                            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {item.fijado ? (
                          <>
                            <PinOff className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Desfijar</span>
                          </>
                        ) : (
                          <>
                            <Pin className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Fijar</span>
                          </>
                        )}
                      </button>
                    )}

                    {onUpdateAnuncio && (
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-charcoal-900 hover:bg-slate-50"
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Editar</span>
                      </button>
                    )}

                    {onDeleteAnuncio &&
                      (confirmDeleteId === item.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={deletingId === item.id}
                            onClick={() => handleConfirmDelete(item.id)}
                            className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              {deletingId === item.id
                                ? 'Borrando...'
                                : 'Confirmar'}
                            </span>
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === item.id}
                            onClick={() => setConfirmDeleteId(null)}
                            className="inline-flex min-h-[40px] items-center rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(item.id)}
                          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Eliminar</span>
                        </button>
                      ))}
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Create / Edit Modal (Coach Only) */}
      {isCoach && isModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 p-3 sm:p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-tablon-title"
        >
          <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <p className="text-xs font-semibold text-crimson-600">
                  Tablón oficial del club
                </p>
                <h3
                  id="modal-tablon-title"
                  className="mt-0.5 font-display text-xl font-bold text-charcoal-900"
                >
                  {editingAnuncio
                    ? 'Editar publicación del tablón'
                    : 'Publicar en el tablón'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
                aria-label="Cerrar formulario"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleSubmitModal}
              className="mt-4 space-y-4"
              noValidate
            >
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor="tablon-titulo"
                    className="block text-sm font-semibold text-slate-800"
                  >
                    Título
                  </label>
                  <span className="text-xs font-mono tabular-nums text-slate-500">
                    {tituloDraft.length}/120
                  </span>
                </div>
                <input
                  id="tablon-titulo"
                  type="text"
                  maxLength={120}
                  value={tituloDraft}
                  onChange={(e) => setTituloDraft(e.target.value)}
                  placeholder="Ej. Puntualidad y uniforme de entrenamiento"
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-charcoal-900 focus:outline-none"
                />
                {formErrors.titulo && (
                  <p className="mt-1 text-xs font-medium text-rose-600">
                    {formErrors.titulo}
                  </p>
                )}
              </div>

              <div>
                <span className="block text-sm font-semibold text-slate-800 mb-2">
                  Categoría
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {CATEGORIAS_TABLON.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setCategoriaDraft(cat)}
                      className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs sm:text-sm font-semibold transition-colors ${
                        categoriaDraft === cat
                          ? 'border-charcoal-900 bg-charcoal-900 text-white'
                          : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-sm font-semibold text-slate-800 mb-2">
                  Dirigido a
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {DESTINATARIOS_TABLON.map((dest) => (
                    <button
                      key={dest}
                      type="button"
                      onClick={() => setDestinatarioDraft(dest)}
                      className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs sm:text-sm font-semibold transition-colors ${
                        destinatarioDraft === dest
                          ? 'border-crimson-600 bg-crimson-50 text-crimson-700'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {formatDestinatarioTablonLabel(dest)}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label
                    htmlFor="tablon-contenido"
                    className="block text-sm font-semibold text-slate-800"
                  >
                    Mensaje completo
                  </label>
                  <span className="text-xs font-mono tabular-nums text-slate-500">
                    {contenidoDraft.length}/1500
                  </span>
                </div>
                <textarea
                  id="tablon-contenido"
                  rows={5}
                  maxLength={1500}
                  value={contenidoDraft}
                  onChange={(e) => setContenidoDraft(e.target.value)}
                  placeholder="Escribe los detalles del anuncio, objetivos comunes de la semana o acuerdos de convivencia..."
                  className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 focus:border-charcoal-900 focus:outline-none resize-y"
                />
                {formErrors.contenido && (
                  <p className="mt-1 text-xs font-medium text-rose-600">
                    {formErrors.contenido}
                  </p>
                )}
              </div>

              <label className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={fijadoDraft}
                  onChange={(e) => setFijadoDraft(e.target.checked)}
                  className="h-5 w-5 rounded border-slate-300 text-crimson-600 focus:ring-crimson-500 shrink-0"
                />
                <span className="text-xs sm:text-sm font-medium text-slate-700">
                  Fijar arriba en el tablón y destacar en Inicio
                </span>
              </label>

              <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={enPortadaDraft}
                  onChange={(e) => setEnPortadaDraft(e.target.checked)}
                  className="mt-0.5 h-5 w-5 rounded border-slate-300 text-crimson-600 focus:ring-crimson-500 shrink-0"
                />
                <span className="text-xs sm:text-sm text-slate-700">
                  <strong className="font-semibold text-slate-900">
                    Mostrar en el banner de portada
                  </strong>
                  <span className="block text-[11px] text-slate-500 mt-0.5">
                    Se desplazará horizontalmente en la pantalla principal. Solo
                    un anuncio permanece activo a la vez.
                  </span>
                </span>
              </label>

              {/* Child-safe YouTube Video Attachment */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Video
                      className="h-4 w-4 text-crimson-600 shrink-0"
                      aria-hidden="true"
                    />
                    <label
                      htmlFor="tablon-video-url"
                      className="text-sm font-semibold text-slate-800"
                    >
                      Video técnico o informativo de YouTube (opcional)
                    </label>
                  </div>
                  {videoUrlDraft.trim().length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setVideoUrlDraft('');
                        setVideoTituloDraft('');
                        setVideoAptoDraft(false);
                        setFormErrors((prev) => {
                          const { video: _ignored, ...rest } = prev;
                          return rest;
                        });
                      }}
                      className="text-xs font-semibold text-rose-700 hover:underline"
                    >
                      Quitar video
                    </button>
                  )}
                </div>

                <input
                  id="tablon-video-url"
                  type="url"
                  maxLength={300}
                  value={videoUrlDraft}
                  onChange={(e) => {
                    const val = e.target.value;
                    setVideoUrlDraft(val);
                    if (!val.trim()) {
                      setVideoAptoDraft(false);
                    }
                    setFormErrors((prev) => {
                      const { video: _ignored, ...rest } = prev;
                      return rest;
                    });
                  }}
                  placeholder="Pega enlace de youtube.com/watch?v=... o youtu.be/..."
                  className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-charcoal-900 focus:outline-none"
                />
                <p className="text-[11px] text-slate-600">
                  Se reproducirá dentro del tablón en modo sin rastreo
                  (youtube-nocookie) sin abrir enlaces externos para los
                  menores.
                </p>

                {parsedVideoId && (
                  <div className="space-y-3 pt-1">
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label
                          htmlFor="tablon-video-title"
                          className="block text-xs font-semibold text-slate-800"
                        >
                          Título o foco del video (opcional)
                        </label>
                        <span className="text-[11px] font-mono tabular-nums text-slate-500">
                          {videoTituloDraft.length}/120
                        </span>
                      </div>
                      <input
                        id="tablon-video-title"
                        type="text"
                        maxLength={120}
                        value={videoTituloDraft}
                        onChange={(e) => setVideoTituloDraft(e.target.value)}
                        placeholder="Ej. Calentamiento articular y mecánica de salto"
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
                          setFormErrors((prev) => {
                            const { video: _ignored, ...rest } = prev;
                            return rest;
                          });
                        }}
                        className="mt-0.5 h-5 w-5 rounded border-slate-300 text-crimson-600 focus:ring-crimson-500 shrink-0"
                      />
                      <span className="text-xs leading-relaxed text-emerald-950">
                        <strong>Declaración de aptitud para menores:</strong>{' '}
                        Confirmo que revisé este video y su contenido es
                        exclusivamente formativo, deportivo y adecuado para
                        atletas menores de edad.
                      </span>
                    </label>
                  </div>
                )}

                {formErrors.video && (
                  <p className="text-xs font-medium text-rose-600">
                    {formErrors.video}
                  </p>
                )}
              </div>

              <ImageAttachmentPicker
                existingImagenId={existingImagenIdDraft}
                nuevoArchivo={imagenArchivoDraft}
                tituloDraft={imagenTituloDraft}
                label="Imagen o captura para el tablón (opcional)"
                onChangeArchivo={setImagenArchivoDraft}
                onChangeTitulo={setImagenTituloDraft}
                onClearAll={() => {
                  setExistingImagenIdDraft('');
                  setImagenArchivoDraft(null);
                  setImagenTituloDraft('');
                }}
              />

              <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => setIsModalOpen(false)}
                  className="min-h-[44px] rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="min-h-[44px] rounded-xl bg-crimson-600 px-5 py-2 text-sm font-semibold text-white hover:bg-crimson-700 disabled:opacity-60"
                >
                  {isSaving
                    ? 'Guardando...'
                    : editingAnuncio
                      ? 'Guardar cambios'
                      : 'Publicar en el tablón'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
