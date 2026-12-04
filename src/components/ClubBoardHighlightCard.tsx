import React from 'react';
import { ArrowRight, ImageIcon, Megaphone, Pin, Video } from 'lucide-react';
import type {
  AnuncioTablon,
  RamaVoleibol,
  RespuestaHilo,
} from '../types/volleymind';
import {
  formatDestinatarioTablonLabel,
  formatFechaCorta,
  getTotalReaccionesCount,
  hasApprovedTablonVideo,
  hasTablonImage,
} from '../utils/volleyballHelpers';

interface ClubBoardHighlightCardProps {
  anuncios: AnuncioTablon[];
  respuestasHilo?: RespuestaHilo[];
  atletaRama?: RamaVoleibol;
  onOpenBoard: () => void;
  onOpenProfile?: () => void;
}

export const ClubBoardHighlightCard: React.FC<ClubBoardHighlightCardProps> = ({
  anuncios,
  respuestasHilo = [],
  atletaRama,
  onOpenBoard,
  onOpenProfile,
}) => {
  const destacados = anuncios.slice(0, 3);
  const fijadosCount = anuncios.filter((a) => a.fijado).length;

  return (
    <section
      aria-labelledby="tablon-inicio-heading"
      className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-charcoal-900 text-white">
            <Megaphone className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2
              id="tablon-inicio-heading"
              className="font-display text-xl font-bold tracking-tight text-charcoal-900"
            >
              Tablón del Club
            </h2>
            <p className="text-xs text-slate-600 tabular-nums">
              Avisos oficiales, metas comunes y reglas de convivencia ·{' '}
              {anuncios.length}{' '}
              {anuncios.length === 1 ? 'publicación' : 'publicaciones'}
              {fijadosCount > 0 ? ` · ${fijadosCount} fijadas` : ''}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenBoard}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-charcoal-900 transition-colors hover:bg-slate-100 whitespace-nowrap"
        >
          <span>Ver tablón completo</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {!atletaRama && (
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900">
          <span>
            Tu rama aparece como <strong>Sin asignar</strong>. Selecciona Femenil
            o Varonil en Mi Ficha para recibir avisos exclusivos de tu rama.
          </span>
          {onOpenProfile && (
            <button
              type="button"
              onClick={onOpenProfile}
              className="min-h-[36px] font-semibold text-amber-950 underline hover:no-underline whitespace-nowrap shrink-0"
            >
              Elegir rama
            </button>
          )}
        </div>
      )}

      {destacados.length === 0 ? (
        <div className="mt-4 rounded-xl bg-slate-50 px-4 py-5 text-center text-xs sm:text-sm text-slate-500">
          El Entrenador en Jefe aún no ha publicado anuncios o reglas en el
          tablón.
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
          {destacados.map((item) => (
            <article
              key={item.id}
              className={`rounded-xl border p-3.5 flex flex-col justify-between transition-colors ${
                item.fijado
                  ? 'border-crimson-200 bg-crimson-50/40'
                  : 'border-slate-200 bg-slate-50/60'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-slate-500 tabular-nums">
                  <span className="truncate">
                    {item.categoria} ·{' '}
                    {formatDestinatarioTablonLabel(item.destinatario)}
                  </span>
                  {item.fijado && (
                    <span className="inline-flex items-center gap-1 font-semibold text-crimson-700 shrink-0">
                      <Pin className="h-3 w-3" aria-hidden="true" />
                      Fijado
                    </span>
                  )}
                </div>
                <h3 className="mt-1.5 text-sm font-bold text-charcoal-900 line-clamp-2">
                  {item.titulo}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600 line-clamp-3 whitespace-pre-line">
                  {item.contenido}
                </p>
                {hasTablonImage(item) && (
                  <p className="mt-2 inline-flex items-center gap-1.5 text-[11px] font-semibold text-charcoal-900">
                    <ImageIcon
                      className="h-3.5 w-3.5 text-crimson-600 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="truncate">
                      {item.imagen_titulo?.trim() || 'Incluye imagen adjunta'}
                    </span>
                  </p>
                )}
                {hasApprovedTablonVideo(item) && (
                  <p className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold text-crimson-700">
                    <Video className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {item.video_titulo?.trim() || 'Incluye video técnico'}
                    </span>
                  </p>
                )}
              </div>

              <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-200/70 pt-2 text-[11px] text-slate-500 tabular-nums">
                <span className="truncate">
                  {formatFechaCorta(
                    item.fecha_actualizacion || item.fecha_creacion
                  )}
                  {(() => {
                    const totalReac = getTotalReaccionesCount(
                      item.reacciones_conteo
                    );
                    const totalResp = respuestasHilo.filter(
                      (r) =>
                        r.target_tipo === 'tablon' && r.target_id === item.id
                    ).length;
                    const parts: string[] = [];
                    if (totalReac > 0) {
                      parts.push(
                        `${totalReac} ${totalReac === 1 ? 'reacción' : 'reacciones'}`
                      );
                    }
                    if (totalResp > 0) {
                      parts.push(
                        `${totalResp} ${totalResp === 1 ? 'respuesta' : 'respuestas'}`
                      );
                    }
                    return parts.length > 0 ? ` · ${parts.join(' · ')}` : '';
                  })()}
                </span>
                <button
                  type="button"
                  onClick={onOpenBoard}
                  className="font-semibold text-crimson-700 hover:underline whitespace-nowrap shrink-0"
                >
                  Leer más
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
};
