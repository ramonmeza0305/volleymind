import React, { useEffect, useState } from 'react';
import { BellRing, Plus, Star, X } from 'lucide-react';
import { HORIZONTES_META, TIPOS_META } from '../config/appConfig';
import type { CreateMetaInput } from '../services/firestoreRepository';
import type {
  DiarioEntrada,
  HorizonteMeta,
  Meta,
  ReaccionItem,
  ReaccionTipo,
  RespuestaHilo,
  TipoMeta,
  Usuario,
} from '../types/volleymind';
import type { CompressedImagePayload } from '../utils/imageUpload';
import {
  formatFechaCorta,
  getTodayISO,
  hasUnreadCoachFeedback,
} from '../utils/volleyballHelpers';
import { CoachFeedbackBox } from './CoachFeedbackBox';
import { GoalAlertsAndTipsCard } from './GoalAlertsAndTipsCard';
import { GoalStatusBadge } from './GoalStatusBadge';

interface AthleteGoalsViewProps {
  currentUser: Usuario;
  atletaId: string;
  atletaNombre?: string;
  metas: Meta[];
  diario: DiarioEntrada[];
  reacciones?: ReaccionItem[];
  respuestasHilo?: RespuestaHilo[];
  autoOpenCreateForm?: boolean;
  onConsumeAutoOpen?: () => void;
  onCreateMeta: (input: CreateMetaInput) => void;
  onUpdateAutoevaluacion: (metaId: string, valor: number) => void;
  onMarkFeedbackRead: (metaId: string) => void;
  onToggleReaccion?: (
    meta: Meta,
    reaccion: ReaccionTipo
  ) => Promise<void> | void;
  onAddRespuesta?: (
    meta: Meta,
    mensaje: string,
    imagen?: CompressedImagePayload | null
  ) => Promise<void>;
}

export const AthleteGoalsView: React.FC<AthleteGoalsViewProps> = ({
  currentUser,
  atletaId,
  atletaNombre,
  metas,
  diario,
  reacciones = [],
  respuestasHilo = [],
  autoOpenCreateForm = false,
  onConsumeAutoOpen,
  onCreateMeta,
  onUpdateAutoevaluacion,
  onMarkFeedbackRead,
  onToggleReaccion,
  onAddRespuesta,
}) => {
  const [showCreateForm, setShowCreateForm] = useState(autoOpenCreateForm);
  const [titulo, setTitulo] = useState('');
  const [tipo, setTipo] = useState<TipoMeta>('Proceso');
  const [horizonte, setHorizonte] = useState<HorizonteMeta>(
    'Microciclo (Mensual)'
  );
  const [fechaLimite, setFechaLimite] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 21);
    return d.toISOString().slice(0, 10);
  });
  const [filterTipo, setFilterTipo] = useState<'Todas' | TipoMeta>('Todas');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (autoOpenCreateForm) {
      setShowCreateForm(true);
      onConsumeAutoOpen?.();
    }
  }, [autoOpenCreateForm, onConsumeAutoOpen]);

  const unreadMetas = metas.filter(hasUnreadCoachFeedback);

  const filteredMetas = metas
    .filter((m) => (filterTipo === 'Todas' ? true : m.tipo === filterTipo))
    .sort((a, b) => {
      const aUnread = hasUnreadCoachFeedback(a) ? 1 : 0;
      const bUnread = hasUnreadCoachFeedback(b) ? 1 : 0;
      return bUnread - aUnread;
    });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (titulo.trim().length < 5) {
      setFormError('Describe tu meta con al menos 5 caracteres.');
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaLimite)) {
      setFormError('Selecciona una fecha límite válida.');
      return;
    }
    setFormError('');
    onCreateMeta({
      atleta_id: atletaId,
      titulo: titulo.trim(),
      tipo,
      horizonte,
      fecha_limite: fechaLimite,
    });
    setTitulo('');
    setShowCreateForm(false);
  };

  return (
    <div className="space-y-6">
      {/* Header & CTA */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-charcoal-900">
            Mis Metas Formativas
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Propón tus objetivos y autoevalúa tu avance. Solo el Entrenador en
            Jefe valida el estado oficial.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreateForm((prev) => !prev)}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-crimson-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-crimson-700 whitespace-nowrap shrink-0"
        >
          {showCreateForm ? (
            <>
              <X className="h-4 w-4" aria-hidden="true" />
              <span>Cerrar formulario</span>
            </>
          ) : (
            <>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Proponer nueva meta</span>
            </>
          )}
        </button>
      </div>

      {/* Unread Coach Feedback Notification Banner */}
      {unreadMetas.length > 0 && (
        <div
          role="status"
          aria-live="polite"
          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-crimson-300 bg-gradient-to-r from-crimson-50 via-red-50/70 to-white p-4"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-crimson-600 text-white">
              <BellRing className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="font-display text-base sm:text-lg font-bold text-charcoal-900 leading-tight">
                {unreadMetas.length === 1
                  ? 'Tienes 1 comentario nuevo del Entrenador en Jefe'
                  : `Tienes ${unreadMetas.length} comentarios nuevos del Entrenador en Jefe`}
              </p>
              <p className="mt-0.5 text-xs text-slate-600">
                Lee las indicaciones destacadas abajo y toca &ldquo;Marcar como
                leído&rdquo; para confirmar.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Alerts for New Goals, Streak Motivation & Practical Coaching Tips */}
      {!showCreateForm && (
        <GoalAlertsAndTipsCard
          metas={metas}
          diario={diario}
          nombreJugador={atletaNombre}
          onCreateNewGoal={() => setShowCreateForm(true)}
        />
      )}

      {/* Create Goal Form */}
      {showCreateForm && (
        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4"
        >
          <h2 className="text-base font-bold text-charcoal-900">
            Nueva propuesta de meta
          </h2>

          <div>
            <label
              htmlFor="vm-meta-titulo"
              className="block text-sm font-semibold text-slate-800"
            >
              Título del objetivo
            </label>
            <input
              id="vm-meta-titulo"
              type="text"
              maxLength={160}
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              placeholder="Ej. Lograr 70% de recepción positiva en zona 6"
              className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-charcoal-900 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <span className="block text-sm font-semibold text-slate-800 mb-1.5">
                Tipo de meta
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {TIPOS_META.map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTipo(t)}
                    className={`min-h-[44px] rounded-xl border px-2 py-2 text-xs font-semibold transition-colors ${
                      tipo === t
                        ? 'border-charcoal-900 bg-charcoal-900 text-white'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="vm-meta-horizonte"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                Horizonte
              </label>
              <select
                id="vm-meta-horizonte"
                value={horizonte}
                onChange={(e) => setHorizonte(e.target.value as HorizonteMeta)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-charcoal-900 focus:outline-none"
              >
                {HORIZONTES_META.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="vm-meta-limite"
                className="block text-sm font-semibold text-slate-800 mb-1.5"
              >
                Fecha límite
              </label>
              <input
                id="vm-meta-limite"
                type="date"
                min={getTodayISO()}
                value={fechaLimite}
                onChange={(e) => setFechaLimite(e.target.value)}
                className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-charcoal-900 focus:outline-none"
              />
            </div>
          </div>

          {formError && (
            <p className="text-xs font-medium text-rose-600">{formError}</p>
          )}

          <div className="flex justify-end gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="min-h-[44px] rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="min-h-[44px] rounded-xl bg-charcoal-900 px-5 py-2 text-sm font-semibold text-white hover:bg-charcoal-800"
            >
              Guardar meta
            </button>
          </div>
        </form>
      )}

      {/* Segmented Filter */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(['Todas', ...TIPOS_META] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilterTipo(tab)}
            className={`min-h-[40px] rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              filterTipo === tab
                ? 'bg-charcoal-900 text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Goal Cards */}
      {filteredMetas.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm font-semibold text-slate-800">
            No tienes metas registradas en esta categoría.
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Toca &ldquo;Proponer nueva meta&rdquo; para establecer tu próximo
            objetivo técnico o actitudinal.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filteredMetas.map((meta) => (
            <article
              key={meta.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="text-base font-bold text-slate-900 leading-snug">
                      {meta.titulo}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500 tabular-nums">
                      {meta.tipo} · {meta.horizonte} · Límite{' '}
                      {formatFechaCorta(meta.fecha_limite)}
                    </p>
                  </div>
                  <GoalStatusBadge estado={meta.estado_entrenador} />
                </div>

                {/* Athlete Self-Evaluation (1-5 stars) */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                  <div>
                    <span className="block text-xs font-semibold text-slate-700">
                      Tu autoevaluación de avance
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {meta.estado_entrenador === 'Lograda'
                        ? 'Meta completada y cerrada por el entrenador'
                        : 'Toca las estrellas para actualizar tu percepción'}
                    </span>
                  </div>
                  <div
                    className="flex items-center gap-1"
                    role="group"
                    aria-label="Autoevaluación de 1 a 5 estrellas"
                  >
                    {[1, 2, 3, 4, 5].map((star) => {
                      const filled = star <= meta.autoevaluacion_atleta;
                      const locked = meta.estado_entrenador === 'Lograda';
                      return (
                        <button
                          key={star}
                          type="button"
                          disabled={locked}
                          onClick={() => onUpdateAutoevaluacion(meta.id, star)}
                          className="min-h-[40px] min-w-[36px] flex items-center justify-center rounded-lg hover:bg-crimson-50 disabled:opacity-75 disabled:hover:bg-transparent transition-colors"
                          aria-label={`Calificar con ${star} de 5`}
                        >
                          <Star
                            className={`h-5 w-5 ${
                              filled
                                ? 'fill-crimson-600 text-crimson-600'
                                : 'text-slate-300'
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Official Coach Feedback Box */}
              <CoachFeedbackBox
                meta={meta}
                onMarkAsRead={onMarkFeedbackRead}
                currentUser={currentUser}
                reacciones={reacciones}
                respuestas={respuestasHilo.filter(
                  (r) => r.target_tipo === 'meta' && r.target_id === meta.id
                )}
                onToggleReaccion={
                  onToggleReaccion
                    ? (reaccion) => onToggleReaccion(meta, reaccion)
                    : undefined
                }
                onAddRespuesta={
                  onAddRespuesta
                    ? (mensaje, imagen) => onAddRespuesta(meta, mensaje, imagen)
                    : undefined
                }
              />
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
