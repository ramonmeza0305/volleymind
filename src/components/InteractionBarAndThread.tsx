import React, { useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  ImagePlus,
  MessageCircle,
  Send,
  SmilePlus,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { APP_CONFIG, REACCIONES_CATALOGO } from '../config/appConfig';
import type {
  DestinatarioTablon,
  ReaccionConteoMap,
  ReaccionItem,
  ReaccionTargetTipo,
  ReaccionTipo,
  RespuestaHilo,
  Usuario,
} from '../types/volleymind';
import {
  compressImageFile,
  type CompressedImagePayload,
} from '../utils/imageUpload';
import {
  formatFechaCorta,
  getActiveEmojiReacciones,
} from '../utils/volleyballHelpers';
import { SafeAttachmentImage } from './SafeAttachmentImage';

interface InteractionBarAndThreadProps {
  currentUser: Usuario;
  targetTipo: ReaccionTargetTipo;
  targetId: string;
  targetDestinatario: DestinatarioTablon | 'Privado';
  atletaId: string;
  reaccionesConteo?: ReaccionConteoMap;
  myReaccion?: ReaccionTipo | null;
  coachReaccionesDetalle?: ReaccionItem[];
  respuestas: RespuestaHilo[];
  onToggleReaccion: (reaccion: ReaccionTipo) => Promise<void> | void;
  onAddRespuesta: (
    mensaje: string,
    imagen?: CompressedImagePayload | null
  ) => Promise<void>;
  onDeleteRespuesta?: (respuestaId: string) => Promise<void>;
  compact?: boolean;
}

export const InteractionBarAndThread: React.FC<InteractionBarAndThreadProps> = ({
  currentUser,
  reaccionesConteo,
  myReaccion = null,
  coachReaccionesDetalle,
  respuestas,
  onToggleReaccion,
  onAddRespuesta,
  onDeleteRespuesta,
  compact = false,
}) => {
  const isCoach = currentUser.rol === 'entrenador';
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [isThreadOpen, setIsThreadOpen] = useState(false);
  const [showCoachDetails, setShowCoachDetails] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [replyImage, setReplyImage] = useState<CompressedImagePayload | null>(
    null
  );
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [replyError, setReplyError] = useState('');
  const [isSubmittingReaction, setIsSubmittingReaction] = useState(false);
  const [isSendingReply, setIsSendingReply] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const likeCount = Number(reaccionesConteo?.like ?? 0);
  const dislikeCount = Number(reaccionesConteo?.dislike ?? 0);
  const activeEmojis = useMemo(
    () => getActiveEmojiReacciones(reaccionesConteo),
    [reaccionesConteo]
  );

  const quickEmojisCatalog = useMemo(
    () => REACCIONES_CATALOGO.filter((r) => !r.esPrincipal),
    []
  );

  const myQuickEmojiItem = useMemo(() => {
    if (!myReaccion || myReaccion === 'like' || myReaccion === 'dislike') {
      return null;
    }
    return REACCIONES_CATALOGO.find((r) => r.tipo === myReaccion) ?? null;
  }, [myReaccion]);

  const displayedEmojis = useMemo(() => {
    const map = new Map<ReaccionTipo, number>();
    for (const item of activeEmojis) {
      map.set(item.tipo, item.count);
    }
    if (myQuickEmojiItem && !map.has(myQuickEmojiItem.tipo)) {
      map.set(myQuickEmojiItem.tipo, 1);
    }
    return quickEmojisCatalog
      .filter((cfg) => map.has(cfg.tipo))
      .map((cfg) => ({
        ...cfg,
        count: map.get(cfg.tipo) ?? 0,
      }));
  }, [activeEmojis, myQuickEmojiItem, quickEmojisCatalog]);

  const groupedCoachReactions = useMemo(() => {
    if (!isCoach || !coachReaccionesDetalle || coachReaccionesDetalle.length === 0) {
      return [];
    }
    const byType = new Map<ReaccionTipo, ReaccionItem[]>();
    for (const item of coachReaccionesDetalle) {
      const list = byType.get(item.reaccion) ?? [];
      list.push(item);
      byType.set(item.reaccion, list);
    }
    return REACCIONES_CATALOGO.filter((cfg) => byType.has(cfg.tipo)).map(
      (cfg) => ({
        ...cfg,
        items: byType.get(cfg.tipo) ?? [],
      })
    );
  }, [coachReaccionesDetalle, isCoach]);

  const handleSelectReaction = async (tipo: ReaccionTipo) => {
    if (isSubmittingReaction) return;
    setIsSubmittingReaction(true);
    setShowEmojiPicker(false);
    try {
      await onToggleReaccion(tipo);
    } finally {
      setIsSubmittingReaction(false);
    }
  };

  const handlePickReplyImage = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setReplyError('');
    setIsProcessingImage(true);
    try {
      const compressed = await compressImageFile(file);
      setReplyImage(compressed);
      setIsThreadOpen(true);
    } catch (err) {
      setReplyError(
        err instanceof Error
          ? err.message
          : 'No se pudo procesar la imagen seleccionada.'
      );
    } finally {
      setIsProcessingImage(false);
    }
  };

  const handleSubmitReply = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = replyDraft.trim();
    if (clean.length < 2 && !replyImage) {
      setReplyError(
        'Escribe un comentario corto o adjunta una imagen antes de enviar.'
      );
      return;
    }
    setReplyError('');
    setIsSendingReply(true);
    try {
      await onAddRespuesta(clean, replyImage);
      setReplyDraft('');
      setReplyImage(null);
      setIsThreadOpen(true);
    } finally {
      setIsSendingReply(false);
    }
  };

  const handleConfirmDelete = async (respuestaId: string) => {
    if (!onDeleteRespuesta) return;
    setDeletingId(respuestaId);
    try {
      await onDeleteRespuesta(respuestaId);
      setConfirmDeleteId(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div
      className={`${
        compact ? 'mt-3 pt-3' : 'mt-4 pt-3.5'
      } border-t border-slate-200/80 space-y-2.5`}
      onClick={(e) => e.stopPropagation()}
    >
      {/* Reaction Controls Row */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          disabled={isSubmittingReaction}
          onClick={() => handleSelectReaction('like')}
          aria-pressed={myReaccion === 'like'}
          aria-label={`Me gusta (${likeCount})`}
          className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 ${
            myReaccion === 'like'
              ? 'border-crimson-600 bg-crimson-50 text-crimson-700'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <ThumbsUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Me gusta</span>
          {likeCount > 0 && (
            <span className="font-mono tabular-nums">{likeCount}</span>
          )}
        </button>

        <button
          type="button"
          disabled={isSubmittingReaction}
          onClick={() => handleSelectReaction('dislike')}
          aria-pressed={myReaccion === 'dislike'}
          aria-label={`No me gusta (${dislikeCount})`}
          className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 ${
            myReaccion === 'dislike'
              ? 'border-charcoal-900 bg-charcoal-900 text-white'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <ThumbsDown className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {!compact && <span>No me gusta</span>}
          {dislikeCount > 0 && (
            <span className="font-mono tabular-nums">{dislikeCount}</span>
          )}
        </button>

        {/* Active quick emoji reactions */}
        {displayedEmojis.map((entry) => {
          const isMine = myReaccion === entry.tipo;
          return (
            <button
              key={entry.tipo}
              type="button"
              disabled={isSubmittingReaction}
              onClick={() => handleSelectReaction(entry.tipo)}
              aria-pressed={isMine}
              aria-label={`${entry.label} (${entry.count})`}
              title={entry.label}
              className={`inline-flex min-h-[44px] items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 ${
                isMine
                  ? 'border-crimson-600 bg-crimson-50 text-crimson-700'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span aria-hidden="true" className="text-sm leading-none">
                {entry.emoji}
              </span>
              <span className="font-mono tabular-nums">{entry.count}</span>
            </button>
          );
        })}

        {/* Quick Emoji Picker Toggle */}
        <button
          type="button"
          disabled={isSubmittingReaction}
          onClick={() => setShowEmojiPicker((prev) => !prev)}
          aria-expanded={showEmojiPicker}
          aria-label="Elegir emoji rápido"
          className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            showEmojiPicker
              ? 'border-charcoal-900 bg-charcoal-900 text-white'
              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
          }`}
        >
          <SmilePlus className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="sr-only sm:not-sr-only">Emoji</span>
        </button>

        {/* Reply Thread Toggle */}
        <button
          type="button"
          onClick={() => setIsThreadOpen((prev) => !prev)}
          aria-expanded={isThreadOpen}
          className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
            isThreadOpen
              ? 'border-charcoal-900 bg-slate-100 text-charcoal-900'
              : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          <MessageCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>Responder</span>
          {respuestas.length > 0 && (
            <span className="font-mono tabular-nums text-crimson-700">
              {respuestas.length}
            </span>
          )}
        </button>

        {/* Coach-only Reaction Details Toggle */}
        {isCoach &&
          coachReaccionesDetalle &&
          coachReaccionesDetalle.length > 0 && (
            <button
              type="button"
              onClick={() => setShowCoachDetails((prev) => !prev)}
              aria-expanded={showCoachDetails}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-charcoal-900 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0"
            >
              <Users className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="tabular-nums">
                Detalle ({coachReaccionesDetalle.length})
              </span>
              {showCoachDetails ? (
                <ChevronUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown
                  className="h-3.5 w-3.5 shrink-0"
                  aria-hidden="true"
                />
              )}
            </button>
          )}
      </div>

      {/* Quick Emoji Selector Tray */}
      {showEmojiPicker && (
        <div
          role="group"
          aria-label="Reacciones rápidas con emoji"
          className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-2"
        >
          {quickEmojisCatalog.map((item) => {
            const isMine = myReaccion === item.tipo;
            return (
              <button
                key={item.tipo}
                type="button"
                disabled={isSubmittingReaction}
                onClick={() => handleSelectReaction(item.tipo)}
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  isMine
                    ? 'border-crimson-600 bg-crimson-50 text-crimson-700'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                <span aria-hidden="true" className="text-base leading-none">
                  {item.emoji}
                </span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Coach-only Nominal Reaction Breakdown */}
      {isCoach && showCoachDetails && groupedCoachReactions.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
          <p className="text-[11px] font-semibold text-slate-600">
            Detalle visible solo para el Entrenador en Jefe
          </p>
          <div className="space-y-1.5">
            {groupedCoachReactions.map((group) => (
              <p
                key={group.tipo}
                className="text-xs leading-relaxed text-slate-700 tabular-nums"
              >
                <span className="font-semibold text-charcoal-900">
                  {group.emoji} {group.label} ({group.items.length}):
                </span>{' '}
                {group.items
                  .map((r) =>
                    r.autor_rol === 'entrenador'
                      ? `${r.autor_nombre} (Coach)`
                      : r.autor_nombre
                  )
                  .join(', ')}
              </p>
            ))}
          </div>
        </div>
      )}

      {/* Threaded Short Replies */}
      {isThreadOpen && (
        <div className="rounded-xl border border-slate-200 bg-slate-50/90 p-3.5 space-y-3">
          {respuestas.length === 0 ? (
            <p className="text-xs text-slate-500">
              Aún no hay respuestas en este hilo. Escribe la primera nota corta.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {respuestas.map((resp) => (
                <li
                  key={resp.id}
                  className="border-b border-slate-200/70 pb-2.5 last:border-b-0 last:pb-0"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        <strong className="font-semibold text-charcoal-900">
                          {resp.autor_nombre}
                        </strong>
                        {resp.autor_rol === 'entrenador' && (
                          <>
                            {' '}
                            ·{' '}
                            <span className="font-semibold text-crimson-700">
                              Entrenador en Jefe
                            </span>
                          </>
                        )}{' '}
                        · {formatFechaCorta(resp.fecha_creacion)}
                      </p>
                      {resp.mensaje && (
                        <p className="mt-1 text-xs sm:text-sm leading-relaxed text-slate-800 whitespace-pre-line break-words">
                          {resp.mensaje}
                        </p>
                      )}
                      {resp.imagen_id && (
                        <SafeAttachmentImage
                          imagenId={resp.imagen_id}
                          titulo={resp.imagen_titulo}
                          label={`Imagen compartida por ${resp.autor_nombre}`}
                          compact
                        />
                      )}
                    </div>

                    {isCoach &&
                      onDeleteRespuesta &&
                      (confirmDeleteId === resp.id ? (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={deletingId === resp.id}
                            onClick={() => handleConfirmDelete(resp.id)}
                            className="inline-flex min-h-[40px] items-center gap-1 rounded-xl bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-700 disabled:opacity-60 whitespace-nowrap"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>
                              {deletingId === resp.id
                                ? 'Borrando...'
                                : 'Confirmar'}
                            </span>
                          </button>
                          <button
                            type="button"
                            disabled={deletingId === resp.id}
                            onClick={() => setConfirmDeleteId(null)}
                            className="inline-flex min-h-[40px] items-center rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 whitespace-nowrap"
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(resp.id)}
                          aria-label={`Eliminar comentario de ${resp.autor_nombre}`}
                          className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-rose-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-rose-700 hover:bg-rose-50 shrink-0 whitespace-nowrap"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Eliminar</span>
                        </button>
                      ))}
                  </div>
                </li>
              ))}
            </ul>
          )}

          {/* Reply Input Form */}
          <form onSubmit={handleSubmitReply} className="space-y-2" noValidate>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/*"
              onChange={handlePickReplyImage}
              className="sr-only"
            />

            {replyImage && (
              <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-2">
                <img
                  src={replyImage.dataUrl}
                  alt="Imagen seleccionada para enviar"
                  referrerPolicy="no-referrer"
                  className="h-14 w-14 rounded-lg object-cover bg-slate-100 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-charcoal-900 truncate">
                    Imagen lista para enviar
                  </p>
                  <p className="text-[11px] text-slate-500 tabular-nums">
                    {replyImage.ancho} × {replyImage.alto} px
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setReplyImage(null)}
                  aria-label="Quitar imagen seleccionada"
                  className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-rose-700 hover:bg-rose-50 shrink-0"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            )}

            <div className="flex items-stretch gap-2">
              <button
                type="button"
                disabled={isProcessingImage || isSendingReply}
                onClick={() => fileInputRef.current?.click()}
                aria-label="Adjuntar imagen en la respuesta"
                title="Adjuntar imagen"
                className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-slate-300 bg-white text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-60"
              >
                <ImagePlus className="h-4 w-4 text-crimson-600" aria-hidden="true" />
              </button>
              <input
                type="text"
                maxLength={APP_CONFIG.maxReplyLength}
                value={replyDraft}
                onChange={(e) => {
                  setReplyDraft(e.target.value);
                  if (replyError) setReplyError('');
                }}
                placeholder={
                  replyImage
                    ? 'Agrega una nota opcional...'
                    : 'Escribe una respuesta o sube una foto...'
                }
                aria-label="Escribe una respuesta corta"
                className="min-w-0 flex-1 min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-charcoal-900 focus:outline-none"
              />
              <button
                type="submit"
                disabled={isSendingReply || isProcessingImage}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-charcoal-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-charcoal-800 disabled:opacity-60 whitespace-nowrap"
              >
                <Send className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {isProcessingImage
                    ? 'Cargando...'
                    : isSendingReply
                      ? 'Enviando...'
                      : 'Enviar'}
                </span>
              </button>
            </div>
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="text-rose-600 font-medium">{replyError}</span>
              <span className="font-mono tabular-nums text-slate-500">
                {replyDraft.length}/{APP_CONFIG.maxReplyLength}
              </span>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
