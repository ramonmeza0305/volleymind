import React, { useMemo } from 'react';
import {
  ArrowRight,
  BellRing,
  CalendarDays,
  Plus,
  ReceiptText,
  Target,
  UserCog,
} from 'lucide-react';
import { APP_CONFIG, ESTADOS_ANIMO } from '../config/appConfig';
import type {
  AnuncioTablon,
  DiarioEntrada,
  Meta,
  ReaccionItem,
  ReaccionTipo,
  ReciboPagoRecord,
  ReconocimientoSticker,
  RespuestaHilo,
  Usuario,
} from '../types/volleymind';
import type { CompressedImagePayload } from '../utils/imageUpload';
import { evaluateAtletaStickers } from '../utils/stickerCatalog';
import {
  calcularCategoria,
  calcularEdad,
  formatEquipoLabel,
  formatFechaCorta,
  formatRamaLabel,
  hasCoachFeedbackContent,
  hasUnreadCoachFeedback,
  normalizeEntrenadoresClub,
} from '../utils/volleyballHelpers';
import { ClubBoardHighlightCard } from './ClubBoardHighlightCard';
import { ClubLogo } from './ClubLogo';
import { CoachFeedbackBox } from './CoachFeedbackBox';
import { EvolutionChart } from './EvolutionChart';
import { GoalAlertsAndTipsCard } from './GoalAlertsAndTipsCard';
import { GoalStatusBadge } from './GoalStatusBadge';
import { VitrinaStickersCard } from './VitrinaStickersCard';

interface AthleteDashboardProps {
  atleta: Usuario;
  metas: Meta[];
  diario: DiarioEntrada[];
  anunciosTablon: AnuncioTablon[];
  reacciones?: ReaccionItem[];
  respuestasHilo?: RespuestaHilo[];
  reconocimientos?: ReconocimientoSticker[];
  recibos?: ReciboPagoRecord[];
  onOpenCheckIn: () => void;
  onOpenGoals: () => void;
  onOpenCreateGoal: () => void;
  onOpenBoard: () => void;
  onOpenProfile: () => void;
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

export const AthleteDashboard: React.FC<AthleteDashboardProps> = ({
  atleta,
  metas,
  diario,
  anunciosTablon,
  reacciones = [],
  respuestasHilo = [],
  reconocimientos = [],
  recibos = [],
  onOpenCheckIn,
  onOpenGoals,
  onOpenCreateGoal,
  onOpenBoard,
  onOpenProfile,
  onMarkFeedbackRead,
  onToggleReaccion,
  onAddRespuesta,
}) => {
  const categoria = calcularCategoria(atleta.fecha_nacimiento);
  const edad = calcularEdad(atleta.fecha_nacimiento);
  const ultimaEntrada = diario[0];
  const metasActivas = metas
    .filter((m) => m.estado_entrenador !== 'Lograda')
    .sort(
      (a, b) =>
        Number(hasUnreadCoachFeedback(b)) - Number(hasUnreadCoachFeedback(a))
    );
  const metasLogradas = metas.filter((m) => m.estado_entrenador === 'Lograda');

  const animoObj = ultimaEntrada
    ? ESTADOS_ANIMO.find((e) => e.value === ultimaEntrada.estado_animo)
    : undefined;
  const metasConFeedbackNuevo = metas.filter(hasUnreadCoachFeedback);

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

  return (
    <div className="space-y-6">
      {/* Unread Coach Feedback Notification Banner */}
      {metasConFeedbackNuevo.length > 0 && (
        <section
          role="region"
          aria-label="Notificación de retroalimentación del entrenador"
          className="rounded-2xl border border-crimson-400 bg-gradient-to-r from-crimson-50 via-red-50/80 to-white p-4 sm:p-5 shadow-sm"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-crimson-600 text-white shadow-sm">
                <BellRing className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="font-display text-lg sm:text-xl font-bold text-charcoal-900 leading-tight">
                  {metasConFeedbackNuevo.length === 1
                    ? 'Nuevo feedback del Entrenador en Jefe'
                    : `${metasConFeedbackNuevo.length} comentarios nuevos del Entrenador en Jefe`}
                </p>
                <p className="mt-1 text-xs sm:text-sm text-slate-700">
                  {metasConFeedbackNuevo
                    .slice(0, 2)
                    .map((m) => `“${m.titulo}”`)
                    .join(' · ')}
                  {metasConFeedbackNuevo.length > 2
                    ? ` y ${metasConFeedbackNuevo.length - 2} más`
                    : ''}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenGoals}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl bg-crimson-600 px-4 py-2.5 text-xs sm:text-sm font-bold text-white shadow-sm transition-colors hover:bg-crimson-700 whitespace-nowrap"
            >
              <span>Revisar en Mis Metas</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </section>
      )}

      {/* Hero Identity & Club Crest + Primary CTA */}
      <section className="rounded-2xl bg-charcoal-900 p-5 sm:p-7 text-white border border-charcoal-800">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-5">
          <div className="flex items-start gap-4">
            <div className="relative shrink-0">
              <ClubLogo size="lg" className="border-2 border-crimson-600" />
              <span className="absolute -bottom-1.5 -right-1.5 rounded-lg bg-crimson-600 px-1.5 py-0.5 font-mono text-[11px] font-bold text-white tabular-nums shadow-sm">
                #{atleta.numero_camiseta}
              </span>
            </div>
            <div>
              <p className="text-xs font-medium text-red-300">
                {APP_CONFIG.appName} · Espacio privado del atleta
              </p>
              <h1 className="mt-0.5 font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                {atleta.nombre_completo}
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-slate-300 tabular-nums">
                {categoria} ({edad} años) · Rama {formatRamaLabel(atleta.rama)} ·{' '}
                Equipo {formatEquipoLabel(atleta.equipo)} ·{' '}
                {atleta.posicion_principal} · {atleta.estatura_cm} cm · Alcance{' '}
                {atleta.alcance_ataque_cm} cm
              </p>
              {(() => {
                const coaches = normalizeEntrenadoresClub(atleta.entrenadores);
                return (
                  <p className="mt-1 text-xs text-slate-300">
                    <span className="text-slate-400">
                      {coaches.length > 1 ? 'Entrenadores:' : 'Entrenador:'}
                    </span>{' '}
                    <span
                      className={
                        coaches.length > 0
                          ? 'font-semibold text-white'
                          : 'text-slate-400'
                      }
                    >
                      {coaches.length > 0 ? coaches.join(' · ') : 'Sin asignar'}
                    </span>
                  </p>
                );
              })()}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenCheckIn}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-crimson-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-crimson-700 whitespace-nowrap"
            >
              <Plus className="h-5 w-5" aria-hidden="true" />
              <span>+ Registrar Diario</span>
            </button>
            <button
              type="button"
              onClick={onOpenProfile}
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-3 text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-white/15 whitespace-nowrap"
            >
              {recibos.some((r) => r.estado === 'Pagado') ? (
                <ReceiptText className="h-4 w-4 text-emerald-300" aria-hidden="true" />
              ) : (
                <UserCog className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {recibos.length > 0
                  ? `Mi Ficha y Recibos (${recibos.length})`
                  : 'Mi Ficha'}
              </span>
            </button>
          </div>
        </div>

        {/* Summary Metrics Row */}
        <div className="mt-6 grid grid-cols-3 gap-3 border-t border-white/10 pt-5">
          <div>
            <p className="text-xs text-slate-300">Metas activas</p>
            <p className="mt-1 font-mono text-xl sm:text-2xl font-bold tabular-nums text-white">
              {metasActivas.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-300">Metas logradas</p>
            <p className="mt-1 font-mono text-xl sm:text-2xl font-bold tabular-nums text-emerald-300">
              {metasLogradas.length}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-300">Último check-in</p>
            <p className="mt-1 font-mono text-sm sm:text-base font-semibold tabular-nums text-white">
              {ultimaEntrada
                ? `${animoObj?.emoji ?? ''} RPE ${ultimaEntrada.esfuerzo_percibido_rpe}/10`
                : 'Sin registros'}
            </p>
          </div>
        </div>
      </section>

      {/* Alerts for New Goals, Streak Motivation & Practical Coaching Tips */}
      <GoalAlertsAndTipsCard
        metas={metas}
        diario={diario}
        nombreJugador={atleta.nombre_completo}
        onCreateNewGoal={onOpenCreateGoal}
        onOpenCheckIn={onOpenCheckIn}
      />

      {/* Club Bulletin Board Highlights */}
      <ClubBoardHighlightCard
        anuncios={anunciosTablon}
        respuestasHilo={respuestasHilo}
        atletaRama={atleta.rama}
        onOpenBoard={onOpenBoard}
        onOpenProfile={onOpenProfile}
      />

      {/* Main Responsive Two-Column Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Metas Activas */}
        <section className="lg:col-span-6 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-charcoal-900">
              <Target
                className="h-4 w-4 text-crimson-600"
                aria-hidden="true"
              />
              <span>Metas activas</span>
            </h2>
            <button
              type="button"
              onClick={onOpenGoals}
              className="inline-flex min-h-[40px] items-center gap-1 text-xs font-semibold text-crimson-600 hover:text-crimson-700"
            >
              <span>Ver todas ({metas.length})</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          {metasActivas.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center">
              <p className="text-sm font-medium text-slate-700">
                {metasLogradas.length > 0
                  ? 'Todas tus metas propuestas están logradas.'
                  : 'Aún no tienes metas activas.'}
              </p>
              <button
                type="button"
                onClick={onOpenCreateGoal}
                className="mt-3 min-h-[44px] rounded-xl bg-charcoal-900 px-4 py-2 text-xs font-semibold text-white hover:bg-charcoal-800"
              >
                Crear nueva meta
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {metasActivas.slice(0, 3).map((meta) => (
                <article
                  key={meta.id}
                  className="rounded-2xl border border-slate-200 bg-white p-4 transition-colors hover:border-slate-300"
                >
                  <button
                    type="button"
                    onClick={onOpenGoals}
                    className="flex w-full items-start justify-between gap-3 text-left"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900">
                        {meta.titulo}
                      </p>
                      <p className="mt-1 text-xs text-slate-500 tabular-nums">
                        {meta.tipo} · Autoevaluación {meta.autoevaluacion_atleta}
                        /5 · Límite {formatFechaCorta(meta.fecha_limite)}
                      </p>
                    </div>
                    <GoalStatusBadge estado={meta.estado_entrenador} />
                  </button>
                  {hasCoachFeedbackContent(meta) && (
                    <CoachFeedbackBox
                      meta={meta}
                      compact
                      onMarkAsRead={onMarkFeedbackRead}
                      currentUser={atleta}
                      reacciones={reacciones}
                      respuestas={respuestasHilo.filter(
                        (r) =>
                          r.target_tipo === 'meta' && r.target_id === meta.id
                      )}
                      onToggleReaccion={
                        onToggleReaccion
                          ? (reaccion) => onToggleReaccion(meta, reaccion)
                          : undefined
                      }
                      onAddRespuesta={
                        onAddRespuesta
                          ? (mensaje, imagen) =>
                              onAddRespuesta(meta, mensaje, imagen)
                          : undefined
                      }
                    />
                  )}
                </article>
              ))}
            </div>
          )}
        </section>

        {/* Right: Evolución y Últimas Entradas del Diario */}
        <section className="lg:col-span-6 space-y-4">
          <EvolutionChart entradas={diario} />

          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="flex items-center gap-2 text-base font-bold text-charcoal-900">
                <CalendarDays
                  className="h-4 w-4 text-crimson-600"
                  aria-hidden="true"
                />
                <span>Bitácora reciente</span>
              </h2>
              <button
                type="button"
                onClick={onOpenCheckIn}
                className="min-h-[40px] text-xs font-semibold text-charcoal-900 hover:underline"
              >
                + Nuevo registro
              </button>
            </div>

            {diario.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
                Todavía no registras ningún entrenamiento o partido.
              </div>
            ) : (
              <div className="space-y-2.5">
                {diario.slice(0, 3).map((entry) => {
                  const mood = ESTADOS_ANIMO.find(
                    (e) => e.value === entry.estado_animo
                  );
                  return (
                    <div
                      key={entry.id}
                      className="rounded-2xl border border-slate-200 bg-white p-4"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-slate-900 tabular-nums">
                          {formatFechaCorta(entry.fecha)} · {entry.tipo_sesion}
                        </p>
                        <p className="text-xs font-mono tabular-nums text-slate-600">
                          {mood?.emoji} Ánimo {entry.estado_animo}/5 · Dolor{' '}
                          {entry.nivel_dolor_fisico}/5 · RPE{' '}
                          {entry.esfuerzo_percibido_rpe}/10
                        </p>
                      </div>
                      {entry.nota_positiva && (
                        <p className="mt-2 text-xs text-slate-700">
                          <strong className="text-emerald-700">Logro:</strong>{' '}
                          {entry.nota_positiva}
                        </p>
                      )}
                      {entry.nota_mejora && (
                        <p className="mt-1 text-xs text-slate-600">
                          <strong className="text-amber-700">Foco:</strong>{' '}
                          {entry.nota_mejora}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Private Volleyball Sticker Showcase */}
      <VitrinaStickersCard
        atletaNombre={atleta.nombre_completo}
        stickers={stickersEstado}
      />
    </div>
  );
};
