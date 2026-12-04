import React, { useState } from 'react';
import {
  Award,
  CheckCircle2,
  Lock,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AtletaStickerEstado,
  LogroStickerId,
} from '../types/volleymind';
import { formatFechaCorta } from '../utils/volleyballHelpers';

interface VitrinaStickersCardProps {
  atletaNombre: string;
  stickers: AtletaStickerEstado[];
  isCoach?: boolean;
  onGrantSticker?: (logroId: LogroStickerId, nota: string) => Promise<void>;
  onRevokeSticker?: (logroId: LogroStickerId) => Promise<void>;
}

function getProgressWidthClass(actual: number, meta: number): string {
  if (meta <= 0 || actual <= 0) return 'w-0';
  const ratio = Math.min(1, Math.max(0, actual / meta));
  if (ratio >= 1) return 'w-full';
  if (ratio >= 0.8) return 'w-4/5';
  if (ratio >= 0.75) return 'w-3/4';
  if (ratio >= 0.66) return 'w-2/3';
  if (ratio >= 0.6) return 'w-3/5';
  if (ratio >= 0.5) return 'w-1/2';
  if (ratio >= 0.4) return 'w-2/5';
  if (ratio >= 0.33) return 'w-1/3';
  if (ratio >= 0.25) return 'w-1/4';
  if (ratio >= 0.16) return 'w-1/6';
  return 'w-1/12';
}

export const VitrinaStickersCard: React.FC<VitrinaStickersCardProps> = ({
  atletaNombre,
  stickers,
  isCoach = false,
  onGrantSticker,
  onRevokeSticker,
}) => {
  const [selectedLogroId, setSelectedLogroId] = useState<LogroStickerId | null>(
    null
  );
  const [notaDraft, setNotaDraft] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const unlockedCount = stickers.filter((s) => s.desbloqueado).length;
  const selectedSticker =
    stickers.find((s) => s.catalogo.id === selectedLogroId) ?? null;

  const openModal = (item: AtletaStickerEstado) => {
    setSelectedLogroId(item.catalogo.id);
    setNotaDraft(item.reconocimientoCoach?.nota ?? '');
  };

  const closeModal = () => {
    if (isSubmitting) return;
    setSelectedLogroId(null);
    setNotaDraft('');
  };

  const handleGrantSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSticker || !onGrantSticker) return;
    setIsSubmitting(true);
    try {
      await onGrantSticker(selectedSticker.catalogo.id, notaDraft);
      setSelectedLogroId(null);
      setNotaDraft('');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRevoke = async () => {
    if (!selectedSticker || !onRevokeSticker) return;
    setIsSubmitting(true);
    try {
      await onRevokeSticker(selectedSticker.catalogo.id);
      setSelectedLogroId(null);
      setNotaDraft('');
    } finally {
      setIsSubmitting(false);
    }
  };

  const renderPatchArt = (
    item: AtletaStickerEstado,
    sizeClass: string,
    iconSizeClass: string
  ) => {
    const failed = Boolean(failedImages[item.catalogo.id]);
    return (
      <div
        className={`relative ${sizeClass} shrink-0 rounded-full p-1 transition-all ${
          item.desbloqueado
            ? 'bg-charcoal-900 ring-2 ring-crimson-600/80 shadow-md'
            : 'bg-slate-200 ring-1 ring-slate-300'
        }`}
      >
        {failed ? (
          <div
            className={`flex h-full w-full items-center justify-center rounded-full ${
              item.desbloqueado
                ? 'bg-charcoal-900 text-crimson-500'
                : 'bg-slate-100 text-slate-400'
            }`}
          >
            <Award className={iconSizeClass} aria-hidden="true" />
          </div>
        ) : (
          <img
            src={item.catalogo.imageSrc}
            alt={item.catalogo.imageAlt}
            referrerPolicy="no-referrer"
            onError={() =>
              setFailedImages((prev) => ({ ...prev, [item.catalogo.id]: true }))
            }
            className={`h-full w-full rounded-full object-cover transition-all ${
              item.desbloqueado ? '' : 'grayscale opacity-45'
            }`}
          />
        )}

        <span
          aria-hidden="true"
          className={`absolute -bottom-0.5 -right-0.5 flex h-6 w-6 items-center justify-center rounded-full border-2 border-white shadow-sm ${
            item.desbloqueado
              ? 'bg-emerald-600 text-white'
              : 'bg-slate-600 text-white'
          }`}
        >
          {item.desbloqueado ? (
            <CheckCircle2 className="h-3.5 w-3.5" />
          ) : (
            <Lock className="h-3 w-3" />
          )}
        </span>
      </div>
    );
  };

  return (
    <section
      aria-label="Vitrina privada de stickers de voleibol"
      className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"
    >
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-4 border-b border-slate-100">
        <div>
          <p className="text-xs font-semibold text-crimson-600">
            {isCoach
              ? `Reconocimientos y parches · ${atletaNombre}`
              : 'Colección privada · Club Chapultepec'}
          </p>
          <h2 className="mt-0.5 flex items-center gap-2 font-display text-xl sm:text-2xl font-bold text-charcoal-900">
            <Award className="h-5 w-5 text-crimson-600 shrink-0" aria-hidden="true" />
            <span>Vitrina de stickers</span>
          </h2>
        </div>

        <p className="text-xs sm:text-sm font-medium text-slate-600 tabular-nums">
          <strong className="font-mono text-base font-bold text-charcoal-900">
            {unlockedCount} / {stickers.length}
          </strong>{' '}
          obtenidos
          {isCoach ? ' · Toca un parche para premiar o revisar' : ''}
        </p>
      </div>

      <div className="mt-4 grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-4">
        {stickers.map((item) => {
          const widthClass = getProgressWidthClass(
            item.desbloqueado ? item.progresoMeta : item.progresoActual,
            item.progresoMeta
          );
          const origenTexto = item.desbloqueadoPorEntrenador
            ? 'Mención del coach'
            : item.desbloqueadoAutomatico
              ? 'Logro automático'
              : item.catalogo.exclusivoEntrenador
                ? 'Mención especial'
                : 'En progreso';

          return (
            <button
              key={item.catalogo.id}
              type="button"
              onClick={() => openModal(item)}
              className={`group flex min-h-[44px] flex-col items-center rounded-2xl border p-3.5 sm:p-4 text-center transition-colors ${
                item.desbloqueado
                  ? 'border-charcoal-900/15 bg-slate-50/70 hover:border-crimson-600/50 hover:bg-crimson-50/30'
                  : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
              }`}
            >
              {renderPatchArt(item, 'h-20 w-20 sm:h-24 sm:w-24', 'h-8 w-8')}

              <p className="mt-3 font-display text-sm sm:text-base font-bold leading-tight text-charcoal-900">
                {item.catalogo.titulo}
              </p>

              <p className="mt-1 text-[11px] font-medium text-slate-500">
                {item.catalogo.subtitulo} ·{' '}
                <span
                  className={
                    item.desbloqueado
                      ? 'font-semibold text-emerald-700'
                      : 'text-slate-500'
                  }
                >
                  {origenTexto}
                </span>
              </p>

              <div className="mt-3 w-full">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className={`h-full rounded-full transition-all ${
                      item.desbloqueado ? 'bg-emerald-600' : 'bg-crimson-600'
                    } ${widthClass}`}
                  />
                </div>
                <p className="mt-1.5 text-[11px] font-mono tabular-nums text-slate-600 truncate">
                  {item.progresoTexto}
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Modal de Detalle del Sticker (y Otorgamiento por Coach) */}
      {selectedSticker && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 p-3 sm:p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="sticker-modal-title"
        >
          <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <p className="text-xs font-semibold text-crimson-600">
                  {selectedSticker.catalogo.subtitulo} ·{' '}
                  {selectedSticker.desbloqueado
                    ? 'Sticker desbloqueado'
                    : 'Por desbloquear'}
                </p>
                <h3
                  id="sticker-modal-title"
                  className="mt-0.5 font-display text-xl font-bold text-charcoal-900"
                >
                  {selectedSticker.catalogo.titulo}
                </h3>
              </div>

              <button
                type="button"
                onClick={closeModal}
                disabled={isSubmitting}
                className="min-h-[44px] min-w-[44px] -mr-2 -mt-2 flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100"
                aria-label="Cerrar detalle de sticker"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-5 flex flex-col items-center text-center">
              {renderPatchArt(selectedSticker, 'h-32 w-32', 'h-12 w-12')}

              <p className="mt-4 text-sm text-slate-700 leading-relaxed">
                {selectedSticker.catalogo.criterio}
              </p>

              <div className="mt-4 w-full rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-left">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-slate-600">Avance</span>
                  <span className="font-mono font-bold tabular-nums text-charcoal-900">
                    {selectedSticker.progresoTexto}
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className={`h-full rounded-full ${
                      selectedSticker.desbloqueado
                        ? 'bg-emerald-600'
                        : 'bg-crimson-600'
                    } ${getProgressWidthClass(
                      selectedSticker.desbloqueado
                        ? selectedSticker.progresoMeta
                        : selectedSticker.progresoActual,
                      selectedSticker.progresoMeta
                    )}`}
                  />
                </div>
                {selectedSticker.fechaObtenido && (
                  <p className="mt-2 text-[11px] text-slate-500 tabular-nums">
                    Fecha de registro:{' '}
                    {formatFechaCorta(selectedSticker.fechaObtenido)}
                  </p>
                )}
              </div>

              {selectedSticker.reconocimientoCoach && (
                <div className="mt-3 w-full rounded-xl border border-crimson-200 bg-crimson-50/60 p-3.5 text-left">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-crimson-700">
                    <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>
                      Mención de {selectedSticker.reconocimientoCoach.otorgado_por_nombre}
                    </span>
                  </p>
                  {selectedSticker.reconocimientoCoach.nota ? (
                    <p className="mt-1.5 text-xs sm:text-sm text-charcoal-900">
                      “{selectedSticker.reconocimientoCoach.nota}”
                    </p>
                  ) : (
                    <p className="mt-1 text-xs text-slate-600">
                      Reconocimiento otorgado directamente por tu entrenador.
                    </p>
                  )}
                </div>
              )}
            </div>

            {isCoach && onGrantSticker && (
              <form
                onSubmit={handleGrantSubmit}
                className="mt-5 border-t border-slate-100 pt-4 space-y-3"
              >
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor="sticker-coach-nota"
                      className="text-xs font-semibold text-slate-800"
                    >
                      Dedicatoria o motivo del coach (opcional)
                    </label>
                    <span className="text-[11px] font-mono tabular-nums text-slate-500">
                      {notaDraft.length}/160
                    </span>
                  </div>
                  <textarea
                    id="sticker-coach-nota"
                    rows={2}
                    maxLength={160}
                    value={notaDraft}
                    onChange={(e) => setNotaDraft(e.target.value)}
                    placeholder="Ej. Gran liderazgo en recepción y apoyo al equipo durante toda la semana."
                    className="w-full rounded-xl border border-slate-300 bg-white p-2.5 text-xs sm:text-sm text-slate-900 focus:border-charcoal-900 focus:outline-none resize-none"
                  />
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="min-h-[44px] flex-1 rounded-xl bg-crimson-600 px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-crimson-700 disabled:opacity-60"
                  >
                    {isSubmitting
                      ? 'Guardando...'
                      : selectedSticker.desbloqueadoPorEntrenador
                        ? 'Actualizar mención'
                        : 'Otorgar sticker'}
                  </button>

                  {selectedSticker.desbloqueadoPorEntrenador && onRevokeSticker && (
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={handleRevoke}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Retirar mención</span>
                    </button>
                  )}
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </section>
  );
};
