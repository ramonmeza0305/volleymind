import React, { useState } from 'react';
import {
  Flame,
  Lightbulb,
  Plus,
  RefreshCw,
  Target,
  Trophy,
} from 'lucide-react';
import type { DiarioEntrada, Meta } from '../types/volleymind';
import { generarGuiaMotivacional } from '../utils/volleyballHelpers';

interface GoalAlertsAndTipsCardProps {
  metas: Meta[];
  diario: DiarioEntrada[];
  nombreJugador?: string;
  onCreateNewGoal: () => void;
  onOpenCheckIn?: () => void;
}

export const GoalAlertsAndTipsCard: React.FC<GoalAlertsAndTipsCardProps> = ({
  metas,
  diario,
  nombreJugador,
  onCreateNewGoal,
  onOpenCheckIn,
}) => {
  const [tipOffset, setTipOffset] = useState(0);
  const guia = generarGuiaMotivacional(metas, diario, nombreJugador);
  const metasLogradasCount = metas.filter(
    (m) => m.estado_entrenador === 'Lograda'
  ).length;
  const metasActivasCount = metas.length - metasLogradasCount;

  const visibleTips =
    guia.consejos.length <= 2
      ? guia.consejos
      : [
          guia.consejos[tipOffset % guia.consejos.length],
          guia.consejos[(tipOffset + 1) % guia.consejos.length],
        ];

  const handleNextTips = () => {
    if (guia.consejos.length <= 2) return;
    setTipOffset((prev) => (prev + 2) % guia.consejos.length);
  };

  return (
    <div className="space-y-4">
      {/* 1. Actionable Alert: Create New Goal (when no active goals or all achieved) */}
      {guia.tipoAlertaNuevaMeta && (
        <section
          role="region"
          aria-label="Alerta para crear nueva meta"
          className={`rounded-2xl border p-4 sm:p-5 ${
            guia.tipoAlertaNuevaMeta === 'todas_logradas'
              ? 'border-emerald-300 bg-gradient-to-r from-emerald-50 via-emerald-50/50 to-white'
              : 'border-crimson-300 bg-gradient-to-r from-crimson-50 via-red-50/60 to-white'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-white shadow-sm ${
                  guia.tipoAlertaNuevaMeta === 'todas_logradas'
                    ? 'bg-emerald-600'
                    : 'bg-crimson-600'
                }`}
              >
                {guia.tipoAlertaNuevaMeta === 'todas_logradas' ? (
                  <Trophy className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Target className="h-5 w-5" aria-hidden="true" />
                )}
              </div>

              <div className="min-w-0">
                <p
                  className={`text-xs font-bold ${
                    guia.tipoAlertaNuevaMeta === 'todas_logradas'
                      ? 'text-emerald-800'
                      : 'text-crimson-700'
                  }`}
                >
                  {guia.tipoAlertaNuevaMeta === 'todas_logradas'
                    ? `¡Objetivos cumplidos (${metasLogradasCount})!`
                    : 'Alerta formativa · Siguiente paso'}
                </p>
                <h2 className="mt-0.5 font-display text-lg sm:text-xl font-bold text-charcoal-900 leading-tight">
                  {guia.tipoAlertaNuevaMeta === 'todas_logradas'
                    ? 'Ya lograste todas tus metas: es momento de crear una nueva meta'
                    : 'Aún no tienes metas activas: crea una nueva meta hoy'}
                </h2>
                <p className="mt-1 text-xs sm:text-sm text-slate-700">
                  {guia.tipoAlertaNuevaMeta === 'todas_logradas'
                    ? 'Sostén tu progreso eligiendo un nuevo reto técnico, táctico o actitudinal para el siguiente microciclo.'
                    : 'Definir al menos un objetivo claro enfoca tu atención en cada entrenamiento y te ayuda a medir tu avance real.'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onCreateNewGoal}
              className={`inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-sm transition-colors whitespace-nowrap ${
                guia.tipoAlertaNuevaMeta === 'todas_logradas'
                  ? 'bg-emerald-600 hover:bg-emerald-700'
                  : 'bg-crimson-600 hover:bg-crimson-700'
              }`}
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Crear nueva meta</span>
            </button>
          </div>
        </section>
      )}

      {/* 2. Motivational Streak & Practical Tips Card */}
      <section
        aria-label="Motivación y consejos para lograr tus metas"
        className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-charcoal-900 text-white">
              <Flame className="h-5 w-5 text-crimson-500" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 tabular-nums">
                <span className="font-semibold text-crimson-700">
                  {guia.etiquetaEstado}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {guia.racha.rachaDias > 0
                    ? `Racha de ${guia.racha.rachaDias} ${
                        guia.racha.rachaDias === 1 ? 'día' : 'días'
                      }`
                    : `${guia.racha.sesionesSemana} ${
                        guia.racha.sesionesSemana === 1 ? 'sesión' : 'sesiones'
                      } esta semana`}
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {metasLogradasCount}{' '}
                  {metasLogradasCount === 1 ? 'meta lograda' : 'metas logradas'}
                </span>
                {metasActivasCount > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{metasActivasCount} en curso</span>
                  </>
                )}
              </div>

              <h3 className="mt-1 font-display text-lg sm:text-xl font-bold text-charcoal-900 leading-snug">
                {guia.tituloImpulso}
              </h3>
              <p className="mt-1 text-xs sm:text-sm leading-relaxed text-slate-600">
                {guia.mensajeImpulso}
              </p>
            </div>
          </div>

          {onOpenCheckIn && guia.racha.rachaDias === 0 && (
            <button
              type="button"
              onClick={onOpenCheckIn}
              className="inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-charcoal-900 hover:bg-slate-100 whitespace-nowrap"
            >
              Registrar sesión hoy
            </button>
          )}
        </div>

        {/* Practical Tips Grid */}
        <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-charcoal-900">
              <Lightbulb
                className="h-4 w-4 text-crimson-600 shrink-0"
                aria-hidden="true"
              />
              Consejos prácticos para lograr tus objetivos
            </span>

            {guia.consejos.length > 2 && (
              <button
                type="button"
                onClick={handleNextTips}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Ver otro consejo</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {visibleTips.map((tip) => (
              <div
                key={tip.titulo}
                className="rounded-xl border border-slate-200 bg-white p-3.5"
              >
                <p className="text-[11px] font-semibold text-crimson-700">
                  {tip.enfoque}
                </p>
                <p className="mt-0.5 text-sm font-bold text-charcoal-900 leading-snug">
                  {tip.titulo}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">
                  {tip.detalle}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
