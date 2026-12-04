import React from 'react';
import {
  BellRing,
  CheckCheck,
  Lock,
  MessageSquareText,
  Video,
} from 'lucide-react';
import type {
  Meta,
  ReaccionItem,
  ReaccionTipo,
  RespuestaHilo,
  Usuario,
} from '../types/volleymind';
import type { CompressedImagePayload } from '../utils/imageUpload';
import {
  formatFechaCorta,
  hasApprovedCoachVideo,
  hasFeedbackImage,
  hasUnreadCoachFeedback,
} from '../utils/volleyballHelpers';
import { InteractionBarAndThread } from './InteractionBarAndThread';
import { SafeAttachmentImage } from './SafeAttachmentImage';
import { SafeYouTubePlayer } from './SafeYouTubePlayer';

interface CoachFeedbackBoxProps {
  meta: Meta;
  compact?: boolean;
  onMarkAsRead?: (metaId: string) => void;
  currentUser?: Usuario;
  reacciones?: ReaccionItem[];
  respuestas?: RespuestaHilo[];
  onToggleReaccion?: (reaccion: ReaccionTipo) => Promise<void> | void;
  onAddRespuesta?: (
    mensaje: string,
    imagen?: CompressedImagePayload | null
  ) => Promise<void>;
  onDeleteRespuesta?: (respuestaId: string) => Promise<void>;
}

export const CoachFeedbackBox: React.FC<CoachFeedbackBoxProps> = ({
  meta,
  compact = false,
  onMarkAsRead,
  currentUser,
  reacciones = [],
  respuestas = [],
  onToggleReaccion,
  onAddRespuesta,
  onDeleteRespuesta,
}) => {
  const hasFeedback = Boolean(
    meta.feedback_entrenador && meta.feedback_entrenador.trim().length > 0
  );
  const hasVideo = hasApprovedCoachVideo(meta);
  const hasImage = hasFeedbackImage(meta);
  const isUnread = hasUnreadCoachFeedback(meta);

  if (!hasFeedback && !hasVideo && !hasImage) {
    return (
      <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
        <div className="flex items-center justify-between gap-2 text-xs font-semibold text-charcoal-900">
          <span className="inline-flex items-center gap-1.5">
            <MessageSquareText
              className="h-3.5 w-3.5 text-slate-400"
              aria-hidden="true"
            />
            Retroalimentación del Entrenador en Jefe
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
            <Lock className="h-3 w-3" aria-hidden="true" />
            Solo lectura
          </span>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          Pendiente de revisión por el cuerpo técnico.
        </p>
      </div>
    );
  }

  return (
    <div
      className={`mt-4 rounded-xl border bg-gradient-to-br from-crimson-50 via-red-50/60 to-white transition-all ${
        compact ? 'p-3.5' : 'p-4'
      } ${
        isUnread
          ? 'border-crimson-500 ring-1 ring-crimson-200 shadow-sm'
          : 'border-crimson-200'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 font-display text-sm sm:text-base font-bold tracking-tight text-crimson-700">
          <MessageSquareText
            className="h-4 w-4 text-crimson-600 shrink-0"
            aria-hidden="true"
          />
          Indicaciones del Entrenador en Jefe
        </span>

        {isUnread ? (
          <span className="inline-flex items-center gap-1 text-xs font-bold text-crimson-700">
            <BellRing
              className="h-3.5 w-3.5 text-crimson-600"
              aria-hidden="true"
            />
            Nuevo comentario
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 tabular-nums">
            <Lock className="h-3 w-3" aria-hidden="true" />
            {meta.fecha_evaluacion
              ? `Leído · ${formatFechaCorta(meta.fecha_evaluacion)}`
              : 'Solo lectura'}
          </span>
        )}
      </div>

      {/* Special Athletic Display Typography Quote */}
      {hasFeedback && (
        <blockquote
          className={`mt-2.5 flex items-start gap-2 font-display font-bold tracking-tight text-charcoal-900 ${
            compact
              ? 'text-base sm:text-lg leading-snug line-clamp-3'
              : 'text-lg sm:text-xl leading-snug'
          }`}
        >
          <span
            className="text-2xl sm:text-3xl leading-none text-crimson-500 select-none shrink-0"
            aria-hidden="true"
          >
            &ldquo;
          </span>
          <span>{meta.feedback_entrenador}</span>
        </blockquote>
      )}

      {/* Technical Feedback Image */}
      {hasImage && (
        <SafeAttachmentImage
          imagenId={meta.imagen_id}
          titulo={meta.imagen_titulo}
          label="Imagen de apoyo del entrenador"
          compact={compact}
        />
      )}

      {/* Technical YouTube Video (summary in compact mode, safe embedded player in full mode) */}
      {hasVideo &&
        (compact ? (
          <p className="mt-2.5 inline-flex items-center gap-1.5 text-xs font-semibold text-charcoal-900">
            <Video
              className="h-3.5 w-3.5 text-crimson-600 shrink-0"
              aria-hidden="true"
            />
            <span>
              Incluye video técnico
              {meta.video_titulo ? `: ${meta.video_titulo}` : ' (ver en Mis Metas)'}
            </span>
          </p>
        ) : (
          <SafeYouTubePlayer
            videoId={meta.video_youtube_id}
            titulo={meta.video_titulo}
          />
        ))}

      {isUnread && onMarkAsRead && (
        <div className="mt-3 flex items-center justify-between gap-3 border-t border-crimson-200/70 pt-3">
          {meta.fecha_evaluacion ? (
            <span className="text-[11px] font-medium text-crimson-700/80 tabular-nums">
              Enviado el {formatFechaCorta(meta.fecha_evaluacion)}
            </span>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onMarkAsRead(meta.id);
            }}
            className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-crimson-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition-colors hover:bg-crimson-700 whitespace-nowrap"
          >
            <CheckCheck className="h-4 w-4" aria-hidden="true" />
            <span>Marcar como leído</span>
          </button>
        </div>
      )}

      {currentUser && onToggleReaccion && onAddRespuesta && (
        <InteractionBarAndThread
          currentUser={currentUser}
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
                r.autor_id === currentUser.id
            )?.reaccion ?? null
          }
          coachReaccionesDetalle={
            currentUser.rol === 'entrenador'
              ? reacciones.filter(
                  (r) => r.target_tipo === 'meta' && r.target_id === meta.id
                )
              : undefined
          }
          respuestas={respuestas}
          onToggleReaccion={onToggleReaccion}
          onAddRespuesta={onAddRespuesta}
          onDeleteRespuesta={onDeleteRespuesta}
          compact={compact}
        />
      )}
    </div>
  );
};
