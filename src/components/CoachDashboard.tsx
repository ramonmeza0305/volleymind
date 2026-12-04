import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  MessageCircle,
  Phone,
  Search,
  ShieldAlert,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  APP_CONFIG,
  ENTRENADORES_CLUB,
  EQUIPOS_CLUB,
  POSICIONES_VOLEIBOL,
  RAMAS_VOLEIBOL,
} from '../config/appConfig';
import type { UpsertBillingAthleteInput } from '../services/billingApi';
import type {
  CategoriaVoleibol,
  CoachNotificationItem,
  DiarioEntrada,
  EntrenadorClub,
  EquipoChapultepec,
  Meta,
  PosicionVoleibol,
  RamaVoleibol,
  Usuario,
} from '../types/volleymind';
import type { BrowserNotificationState } from '../utils/browserNotifications';
import {
  calcularCategoria,
  calcularEdad,
  evaluarAlertaAtleta,
  formatEquipoLabel,
  formatFechaCorta,
  formatRamaLabel,
  getWhatsAppHref,
  normalizeEntrenadoresClub,
  sanitizePhoneDigits,
} from '../utils/volleyballHelpers';
import { AdminAthleteFormModal } from './AdminAthleteFormModal';
import { ClubLogo } from './ClubLogo';
import { CoachNotificationInbox } from './CoachNotificationInbox';

interface CoachDashboardProps {
  coach: Usuario;
  atletas: Usuario[];
  metas: Meta[];
  diario: DiarioEntrada[];
  notifications: CoachNotificationItem[];
  browserNotifPermission: BrowserNotificationState;
  onRequestBrowserNotif: () => void;
  onSelectAtleta: (atletaId: string) => void;
  onCreateAthlete?: (input: UpsertBillingAthleteInput) => Promise<void>;
  onOpenNotification: (item: CoachNotificationItem) => void;
  onMarkNotificationAttended: (item: CoachNotificationItem) => void;
  onMarkAllNotificationsAttended: () => void;
}

const CATEGORIAS: CategoriaVoleibol[] = [
  'Sub-13',
  'Sub-15',
  'Sub-17',
  'Sub-19',
];

export const CoachDashboard: React.FC<CoachDashboardProps> = ({
  coach,
  atletas,
  metas,
  diario,
  notifications,
  browserNotifPermission,
  onRequestBrowserNotif,
  onSelectAtleta,
  onCreateAthlete,
  onOpenNotification,
  onMarkNotificationAttended,
  onMarkAllNotificationsAttended,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [savingNewAthlete, setSavingNewAthlete] = useState(false);
  const [filterRama, setFilterRama] = useState<
    'Todas' | RamaVoleibol | 'Sin asignar'
  >('Todas');
  const [filterEquipo, setFilterEquipo] = useState<
    'Todos' | EquipoChapultepec | 'Sin asignar'
  >('Todos');
  const [filterEntrenador, setFilterEntrenador] = useState<
    'Todos' | EntrenadorClub | 'Sin asignar'
  >('Todos');
  const [filterPosicion, setFilterPosicion] = useState<
    'Todas' | PosicionVoleibol
  >('Todas');
  const [filterCategoria, setFilterCategoria] = useState<
    'Todas' | CategoriaVoleibol
  >('Todas');

  const athleteSummaries = useMemo(() => {
    return atletas.map((atleta) => {
      const entradas = diario
        .filter((d) => d.atleta_id === atleta.id)
        .sort((a, b) => b.fecha.localeCompare(a.fecha));
      const ultimaEntrada = entradas[0];
      const alerta = evaluarAlertaAtleta(ultimaEntrada);
      const unreadCount = entradas.filter((d) => !d.leido_por_entrenador).length;
      const atletaMetas = metas.filter((m) => m.atleta_id === atleta.id);
      const pendingMetas = atletaMetas.filter(
        (m) => m.estado_entrenador === 'Pendiente'
      ).length;
      const categoria = calcularCategoria(atleta.fecha_nacimiento);
      const edad = calcularEdad(atleta.fecha_nacimiento);

      return {
        atleta,
        categoria,
        edad,
        ultimaEntrada,
        alerta,
        unreadCount,
        totalMetas: atletaMetas.length,
        pendingMetas,
      };
    });
  }, [atletas, diario, metas]);

  const atletasConAlerta = useMemo(
    () => athleteSummaries.filter((s) => s.alerta.nivel === 'alerta'),
    [athleteSummaries]
  );

  const filteredSummaries = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return athleteSummaries.filter((item) => {
      if (filterRama === 'Sin asignar') {
        if (item.atleta.rama) return false;
      } else if (
        filterRama !== 'Todas' &&
        item.atleta.rama !== filterRama
      ) {
        return false;
      }
      if (filterEquipo === 'Sin asignar') {
        if (item.atleta.equipo) return false;
      } else if (
        filterEquipo !== 'Todos' &&
        item.atleta.equipo !== filterEquipo
      ) {
        return false;
      }
      const coaches = normalizeEntrenadoresClub(item.atleta.entrenadores);
      if (filterEntrenador === 'Sin asignar') {
        if (coaches.length > 0) return false;
      } else if (
        filterEntrenador !== 'Todos' &&
        !coaches.includes(filterEntrenador)
      ) {
        return false;
      }
      if (
        filterPosicion !== 'Todas' &&
        item.atleta.posicion_principal !== filterPosicion
      ) {
        return false;
      }
      if (filterCategoria !== 'Todas' && item.categoria !== filterCategoria) {
        return false;
      }
      if (
        q &&
        !item.atleta.nombre_completo.toLowerCase().includes(q) &&
        !coaches.some((c) => c.toLowerCase().includes(q))
      ) {
        return false;
      }
      return true;
    });
  }, [
    athleteSummaries,
    filterCategoria,
    filterEntrenador,
    filterEquipo,
    filterPosicion,
    filterRama,
    searchQuery,
  ]);

  const totalUnread = useMemo(
    () => athleteSummaries.reduce((acc, s) => acc + s.unreadCount, 0),
    [athleteSummaries]
  );

  return (
    <div className="space-y-6">
      {/* Coach Welcome Header with Club Crest */}
      <section className="rounded-2xl bg-charcoal-900 p-5 sm:p-6 text-white border border-charcoal-800">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start gap-4">
            <ClubLogo size="md" className="border-2 border-crimson-600" />
            <div>
              <p className="text-xs font-medium text-red-300">
                {APP_CONFIG.appName} · Panel de Entrenador en Jefe
              </p>
              <h1 className="mt-0.5 font-display text-2xl sm:text-3xl font-bold tracking-tight">
                {coach.nombre_completo}
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-slate-300 tabular-nums">
                {atletas.length} atletas registrados · {atletasConAlerta.length}{' '}
                alertas activas · {totalUnread} diarios sin leer
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4 border-t sm:border-t-0 border-white/10 pt-4 sm:pt-0">
            <div>
              <span className="block text-[11px] text-slate-300">Plantel</span>
              <span className="font-mono text-xl font-bold tabular-nums">
                {atletas.length}
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-300">Alertas</span>
              <span
                className={`font-mono text-xl font-bold tabular-nums ${
                  atletasConAlerta.length > 0
                    ? 'text-red-400'
                    : 'text-emerald-300'
                }`}
              >
                {atletasConAlerta.length}
              </span>
            </div>
            <div>
              <span className="block text-[11px] text-slate-300">
                Sin leer
              </span>
              <span className="font-mono text-xl font-bold tabular-nums">
                {totalUnread}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Bandeja de Notificaciones del Entrenador */}
      <CoachNotificationInbox
        notifications={notifications}
        browserNotifPermission={browserNotifPermission}
        onRequestBrowserNotif={onRequestBrowserNotif}
        onOpenNotification={onOpenNotification}
        onMarkAttended={onMarkNotificationAttended}
        onMarkAllAttended={onMarkAllNotificationsAttended}
      />

      {/* Sistema de Alertas Tempranas */}
      <section aria-labelledby="alertas-tempranas-heading">
        {atletasConAlerta.length > 0 ? (
          <div className="rounded-2xl border border-rose-200 bg-rose-50/80 p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white">
                  <ShieldAlert className="h-5 w-5" aria-hidden="true" />
                </div>
                <div>
                  <h2
                    id="alertas-tempranas-heading"
                    className="text-base font-bold text-rose-950"
                  >
                    Alertas tempranas ({atletasConAlerta.length})
                  </h2>
                  <p className="text-xs text-rose-800">
                    Atletas con dolor físico ≥ 4/5 o estado de ánimo ≤ 2/5 en su
                    último check-in.
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
              {atletasConAlerta.map(
                ({ atleta, categoria, alerta, ultimaEntrada }) => {
                  const isRed = alerta.dolorAlto;
                  return (
                    <div
                      key={atleta.id}
                      className={`rounded-xl border p-4 bg-white transition-colors ${
                        isRed ? 'border-rose-300' : 'border-amber-300'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold ${
                                isRed
                                  ? 'bg-rose-100 text-rose-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              <AlertTriangle
                                className="h-3 w-3"
                                aria-hidden="true"
                              />
                              {isRed ? 'Riesgo físico' : 'Alerta emocional'}
                            </span>
                            <span className="text-xs font-mono text-slate-500 tabular-nums">
                              #{atleta.numero_camiseta} · {categoria}
                            </span>
                          </div>
                          <h3 className="mt-1.5 text-sm font-bold text-slate-900">
                            {atleta.nombre_completo}
                          </h3>
                          <p className="mt-0.5 text-xs font-medium text-slate-700">
                            {alerta.motivos.join(' · ')}
                          </p>
                          {ultimaEntrada?.nota_mejora && (
                            <p className="mt-1.5 text-xs text-slate-600 line-clamp-2">
                              &ldquo;{ultimaEntrada.nota_mejora}&rdquo;
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => onSelectAtleta(atleta.id)}
                          className="min-h-[40px] rounded-xl bg-charcoal-900 px-3 py-2 text-xs font-semibold text-white hover:bg-charcoal-800 whitespace-nowrap shrink-0"
                        >
                          Revisar
                        </button>
                      </div>
                    </div>
                  );
                }
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 flex items-center gap-3">
            <CheckCircle2
              className="h-5 w-5 text-emerald-700 shrink-0"
              aria-hidden="true"
            />
            <div>
              <h2
                id="alertas-tempranas-heading"
                className="text-sm font-bold text-emerald-950"
              >
                Sin alertas tempranas activas
              </h2>
              <p className="text-xs text-emerald-800">
                Ningún jugador reportó dolor elevado (≥ 4) ni ánimo bajo (≤ 2) en
                su último registro.
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Directorio del Equipo */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg font-bold text-charcoal-900">
            <Users className="h-5 w-5 text-crimson-600" aria-hidden="true" />
            <span>Directorio del Equipo</span>
          </h2>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 w-full sm:w-auto">
            <div className="relative w-full sm:w-64">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar jugador..."
                className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 focus:border-charcoal-900 focus:outline-none"
              />
            </div>

            {onCreateAthlete && (
              <button
                type="button"
                onClick={() => setIsCreateModalOpen(true)}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-crimson-600 px-4 py-2 text-xs sm:text-sm font-bold text-white hover:bg-crimson-700 transition-colors whitespace-nowrap shrink-0"
              >
                <UserPlus className="h-4 w-4" aria-hidden="true" />
                <span>Registrar atleta</span>
              </button>
            )}
          </div>
        </div>

        {/* Filter Bar */}
        <div className="flex flex-col gap-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {(['Todas', ...RAMAS_VOLEIBOL, 'Sin asignar'] as const).map(
                (ramaOpt) => (
                  <button
                    key={ramaOpt}
                    type="button"
                    onClick={() => setFilterRama(ramaOpt)}
                    className={`min-h-[40px] rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      filterRama === ramaOpt
                        ? 'bg-charcoal-900 text-white'
                        : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    {ramaOpt === 'Todas'
                      ? 'Todas las ramas'
                      : ramaOpt === 'Sin asignar'
                        ? 'Sin asignar'
                        : `Rama ${ramaOpt}`}
                  </button>
                )
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <div className="flex items-center gap-2">
                <label
                  htmlFor="coach-filter-equipo"
                  className="text-xs font-semibold text-slate-600 whitespace-nowrap"
                >
                  Equipo:
                </label>
                <select
                  id="coach-filter-equipo"
                  value={filterEquipo}
                  onChange={(e) =>
                    setFilterEquipo(
                      e.target.value as 'Todos' | EquipoChapultepec | 'Sin asignar'
                    )
                  }
                  className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-charcoal-900 focus:border-charcoal-900 focus:outline-none"
                >
                  <option value="Todos">Todos los equipos</option>
                  <option value="Sin asignar">Sin asignar</option>
                  {EQUIPOS_CLUB.map((eq) => (
                    <option key={eq} value={eq}>
                      {eq}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <label
                  htmlFor="coach-filter-entrenador"
                  className="text-xs font-semibold text-slate-600 whitespace-nowrap"
                >
                  Entrenador:
                </label>
                <select
                  id="coach-filter-entrenador"
                  value={filterEntrenador}
                  onChange={(e) =>
                    setFilterEntrenador(
                      e.target.value as 'Todos' | EntrenadorClub | 'Sin asignar'
                    )
                  }
                  className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-charcoal-900 focus:border-charcoal-900 focus:outline-none"
                >
                  <option value="Todos">Todos</option>
                  <option value="Sin asignar">Sin asignar</option>
                  {ENTRENADORES_CLUB.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {(['Todas', ...CATEGORIAS] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFilterCategoria(cat)}
                  className={`min-h-[40px] rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    filterCategoria === cat
                      ? 'bg-charcoal-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {cat === 'Todas' ? 'Todas las categorías' : cat}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {(['Todas', ...POSICIONES_VOLEIBOL] as const).map((pos) => (
                <button
                  key={pos}
                  type="button"
                  onClick={() => setFilterPosicion(pos)}
                  className={`min-h-[40px] rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    filterPosicion === pos
                      ? 'bg-crimson-600 text-white'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {pos === 'Todas' ? 'Todas las posiciones' : pos}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Athlete List */}
        {filteredSummaries.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            No se encontraron atletas con los filtros aplicados.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            {filteredSummaries.map(
              ({
                atleta,
                categoria,
                edad,
                ultimaEntrada,
                alerta,
                unreadCount,
                totalMetas,
              }) => {
                const phoneDigits = sanitizePhoneDigits(atleta.telefono_tutor);
                return (
                  <div
                    key={atleta.id}
                    onClick={() => onSelectAtleta(atleta.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        onSelectAtleta(atleta.id);
                      }
                    }}
                    className="group cursor-pointer rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 transition-colors hover:border-charcoal-700"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3.5 min-w-0">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-charcoal-900 font-display text-xl font-bold text-white tabular-nums">
                          #{atleta.numero_camiseta}
                        </div>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-bold text-slate-900 truncate">
                              {atleta.nombre_completo}
                            </h3>
                            {alerta.nivel === 'alerta' ? (
                              <span className="inline-flex items-center gap-1 rounded-md bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-800">
                                <AlertTriangle
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />
                                Alerta
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                                <CheckCircle2
                                  className="h-3 w-3"
                                  aria-hidden="true"
                                />
                                Óptimo
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-xs text-slate-600 tabular-nums">
                            {categoria} ({edad} años) ·{' '}
                            <span
                              className={
                                !atleta.rama
                                  ? 'font-semibold text-amber-700'
                                  : undefined
                              }
                            >
                              Rama {formatRamaLabel(atleta.rama)}
                            </span>{' '}
                            ·{' '}
                            <span
                              className={
                                atleta.equipo
                                  ? 'font-semibold text-charcoal-900'
                                  : 'text-slate-500'
                              }
                            >
                              Equipo {formatEquipoLabel(atleta.equipo)}
                            </span>{' '}
                            · {atleta.posicion_principal} · {atleta.estatura_cm}{' '}
                            cm · Alcance {atleta.alcance_ataque_cm} cm
                          </p>
                          {(() => {
                            const coaches = normalizeEntrenadoresClub(
                              atleta.entrenadores
                            );
                            if (coaches.length === 0) return null;
                            return (
                              <p className="mt-0.5 text-xs text-slate-600">
                                {coaches.length > 1
                                  ? 'Entrenadores:'
                                  : 'Entrenador:'}{' '}
                                <strong className="font-semibold text-charcoal-900">
                                  {coaches.join(' · ')}
                                </strong>
                              </p>
                            );
                          })()}
                          <p className="mt-1 text-xs text-slate-500 tabular-nums">
                            {totalMetas} metas ·{' '}
                            {ultimaEntrada
                              ? `Último diario: ${formatFechaCorta(ultimaEntrada.fecha)}`
                              : 'Sin diarios'}
                            {unreadCount > 0 && (
                              <span className="font-semibold text-crimson-600">
                                {' '}
                                · {unreadCount} sin leer
                              </span>
                            )}
                            {atleta.origen === 'manual' && (
                              <span className="font-medium text-slate-500">
                                {' '}
                                · Registro administrativo
                              </span>
                            )}
                          </p>
                        </div>
                      </div>

                      <ChevronRight
                        className="h-5 w-5 text-slate-400 group-hover:text-charcoal-900 shrink-0 mt-1"
                        aria-hidden="true"
                      />
                    </div>

                    {/* Emergency Tutor Direct Actions */}
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
                      <span className="text-xs text-slate-600 truncate">
                        Tutor:{' '}
                        <strong>{atleta.nombre_tutor || 'Sin registrar'}</strong>
                      </span>
                      {phoneDigits && (
                        <div className="flex items-center gap-2 shrink-0">
                          <a
                            href={`tel:+${phoneDigits}`}
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                          >
                            <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Llamar</span>
                          </a>
                          <a
                            href={getWhatsAppHref(
                              phoneDigits,
                              atleta.nombre_completo
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            <MessageCircle
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            <span>WhatsApp</span>
                          </a>
                        </div>
                      )}
                    </div>
                  </div>
                );
              }
            )}
          </div>
        )}
      </section>

      {isCreateModalOpen && onCreateAthlete && (
        <AdminAthleteFormModal
          mode="create"
          subtitle="Base de datos sincronizada del club"
          saving={savingNewAthlete}
          onClose={() => setIsCreateModalOpen(false)}
          onSave={async (payload) => {
            setSavingNewAthlete(true);
            try {
              await onCreateAthlete(payload);
              setIsCreateModalOpen(false);
            } finally {
              setSavingNewAthlete(false);
            }
          }}
        />
      )}
    </div>
  );
};
