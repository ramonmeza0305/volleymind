import React, { useMemo, useState } from 'react';
import {
  Cloud,
  Edit3,
  Eye,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { ENTRENADORES_CLUB, EQUIPOS_CLUB } from '../config/appConfig';
import type {
  BillingAthleteRecord,
  EntrenadorClub,
  EquipoChapultepec,
  RamaVoleibol,
  ReciboPagoRecord,
} from '../types/volleymind';
import {
  formatCurrencyMxn,
  formatReceiptDate,
} from '../utils/receiptGenerator';
import {
  calcularCategoria,
  normalizeEntrenadoresClub,
} from '../utils/volleyballHelpers';

type PaymentStatusFilter =
  | 'Todos'
  | 'Con pagos'
  | 'Con pendientes'
  | 'Sin recibos';

interface AthleteBillingStats {
  totalPagado: number;
  totalPendiente: number;
  recibosCount: number;
  ultimoRecibo?: ReciboPagoRecord;
}

interface AdminAthletesDirectoryProps {
  atletas: BillingAthleteRecord[];
  recibos: ReciboPagoRecord[];
  loading: boolean;
  refreshing?: boolean;
  isFirestoreLinked?: boolean;
  linkingCoach?: boolean;
  deletingAthleteId?: string | null;
  onRefresh?: () => void;
  onLinkCoachFirestore?: () => void;
  onCreateAthlete: () => void;
  onEditAthlete: (athlete: BillingAthleteRecord) => void;
  onDeleteAthlete?: (athlete: BillingAthleteRecord) => void | Promise<void>;
  onSelectAthleteDetail: (athlete: BillingAthleteRecord) => void;
  onQuickEmitReceipt: (athlete: BillingAthleteRecord) => void;
}

function buildDirectWhatsAppUrl(phone: string, nombre: string): string | null {
  const digits = phone.replace(/\D+/g, '');
  if (digits.length < 8) return null;
  const normalized = digits.length === 10 ? `52${digits}` : digits;
  const text = encodeURIComponent(
    `Hola, te escribimos de Administración de Chapultepec Voleibol respecto a ${nombre}.`
  );
  return `https://wa.me/${normalized}?text=${text}`;
}

export const AdminAthletesDirectory: React.FC<AdminAthletesDirectoryProps> = ({
  atletas,
  recibos,
  loading,
  refreshing = false,
  isFirestoreLinked = false,
  linkingCoach = false,
  deletingAthleteId = null,
  onRefresh,
  onLinkCoachFirestore,
  onCreateAthlete,
  onEditAthlete,
  onDeleteAthlete,
  onSelectAthleteDetail,
  onQuickEmitReceipt,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [equipoFilter, setEquipoFilter] = useState<
    'Todos' | EquipoChapultepec | 'Sin asignar'
  >('Todos');
  const [entrenadorFilter, setEntrenadorFilter] = useState<
    'Todos' | EntrenadorClub | 'Sin asignar'
  >('Todos');
  const [ramaFilter, setRamaFilter] = useState<'Todas' | RamaVoleibol>('Todas');
  const [paymentFilter, setPaymentFilter] =
    useState<PaymentStatusFilter>('Todos');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const statsByAthleteId = useMemo(() => {
    const map = new Map<string, AthleteBillingStats>();
    for (const r of recibos) {
      const existing = map.get(r.atleta_id) ?? {
        totalPagado: 0,
        totalPendiente: 0,
        recibosCount: 0,
      };
      existing.recibosCount += 1;
      if (r.estado === 'Pagado') {
        existing.totalPagado += r.monto;
      } else if (r.estado === 'Pendiente') {
        existing.totalPendiente += r.monto;
      }
      if (
        !existing.ultimoRecibo ||
        r.fecha_creacion.localeCompare(existing.ultimoRecibo.fecha_creacion) > 0
      ) {
        existing.ultimoRecibo = r;
      }
      map.set(r.atleta_id, existing);
    }
    return map;
  }, [recibos]);

  const filteredAthletes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return atletas.filter((a) => {
      if (equipoFilter === 'Sin asignar') {
        if (a.equipo) return false;
      } else if (equipoFilter !== 'Todos' && a.equipo !== equipoFilter) {
        return false;
      }

      const coaches = normalizeEntrenadoresClub(a.entrenadores);
      if (entrenadorFilter === 'Sin asignar') {
        if (coaches.length > 0) return false;
      } else if (
        entrenadorFilter !== 'Todos' &&
        !coaches.includes(entrenadorFilter)
      ) {
        return false;
      }

      if (ramaFilter !== 'Todas' && a.rama !== ramaFilter) {
        return false;
      }

      const stats = statsByAthleteId.get(a.id);
      if (paymentFilter === 'Con pagos' && (!stats || stats.totalPagado <= 0)) {
        return false;
      }
      if (
        paymentFilter === 'Con pendientes' &&
        (!stats || stats.totalPendiente <= 0)
      ) {
        return false;
      }
      if (
        paymentFilter === 'Sin recibos' &&
        stats &&
        stats.recibosCount > 0
      ) {
        return false;
      }

      if (!q) return true;
      return (
        a.nombre_completo.toLowerCase().includes(q) ||
        (a.equipo ?? '').toLowerCase().includes(q) ||
        coaches.some((c) => c.toLowerCase().includes(q)) ||
        (a.nombre_tutor ?? '').toLowerCase().includes(q) ||
        (a.telefono_tutor ?? '').toLowerCase().includes(q) ||
        (a.email ?? '').toLowerCase().includes(q) ||
        (a.numero_camiseta > 0 ? `#${a.numero_camiseta}` : '').includes(q)
      );
    });
  }, [
    atletas,
    searchQuery,
    equipoFilter,
    entrenadorFilter,
    ramaFilter,
    paymentFilter,
    statsByAthleteId,
  ]);

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    equipoFilter !== 'Todos' ||
    entrenadorFilter !== 'Todos' ||
    ramaFilter !== 'Todas' ||
    paymentFilter !== 'Todos';

  const resetFilters = () => {
    setSearchQuery('');
    setEquipoFilter('Todos');
    setEntrenadorFilter('Todos');
    setRamaFilter('Todas');
    setPaymentFilter('Todos');
  };

  return (
    <section
      aria-label="Base de datos de atletas"
      className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 space-y-5"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-charcoal-900">
            Base de datos de atletas
          </h1>
          <p className="text-xs text-slate-500">
            Control del padrón del club, asignación de equipo, contacto de tutor
            e historial de pagos
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!isFirestoreLinked && onLinkCoachFirestore && (
            <button
              type="button"
              disabled={linkingCoach}
              onClick={onLinkCoachFirestore}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 text-xs sm:text-sm font-semibold text-charcoal-900 hover:bg-slate-100 transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              <Cloud className="h-4 w-4 text-crimson-600" aria-hidden="true" />
              <span>
                {linkingCoach ? 'Conectando...' : 'Sincronizar con Coach'}
              </span>
            </button>
          )}
          {onRefresh && (
            <button
              type="button"
              disabled={refreshing}
              onClick={onRefresh}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs sm:text-sm font-semibold text-charcoal-900 hover:bg-slate-50 transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              <RefreshCw
                className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{refreshing ? 'Actualizando...' : 'Actualizar'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onCreateAthlete}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-crimson-600 px-4 py-2 text-xs sm:text-sm font-bold text-white hover:bg-crimson-700 transition-colors whitespace-nowrap shrink-0"
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            <span>Nuevo atleta</span>
          </button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative w-full lg:w-80">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar atleta, tutor, WhatsApp o dorsal..."
            aria-label="Buscar atletas en la base de datos"
            className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-xs sm:text-sm focus:border-crimson-600 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1">
            {(['Todas', 'Femenil', 'Varonil'] as const).map((rama) => (
              <button
                key={rama}
                type="button"
                onClick={() => setRamaFilter(rama)}
                className={`min-h-[36px] rounded-lg px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                  ramaFilter === rama
                    ? 'bg-white text-charcoal-900 shadow-xs'
                    : 'text-slate-600 hover:text-charcoal-900'
                }`}
              >
                {rama}
              </button>
            ))}
          </div>

          <select
            aria-label="Filtrar atletas por equipo"
            value={equipoFilter}
            onChange={(e) =>
              setEquipoFilter(
                e.target.value as 'Todos' | EquipoChapultepec | 'Sin asignar'
              )
            }
            className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-charcoal-900 focus:border-crimson-600 focus:outline-none"
          >
            <option value="Todos">Equipo: Todos</option>
            <option value="Sin asignar">Sin asignar</option>
            {EQUIPOS_CLUB.map((eq) => (
              <option key={eq} value={eq}>
                {eq}
              </option>
            ))}
          </select>

          <select
            aria-label="Filtrar atletas por entrenador"
            value={entrenadorFilter}
            onChange={(e) =>
              setEntrenadorFilter(
                e.target.value as 'Todos' | EntrenadorClub | 'Sin asignar'
              )
            }
            className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-charcoal-900 focus:border-crimson-600 focus:outline-none"
          >
            <option value="Todos">Entrenador: Todos</option>
            <option value="Sin asignar">Sin asignar</option>
            {ENTRENADORES_CLUB.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label="Filtrar atletas por estado de pagos"
            value={paymentFilter}
            onChange={(e) =>
              setPaymentFilter(e.target.value as PaymentStatusFilter)
            }
            className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-charcoal-900 focus:border-crimson-600 focus:outline-none"
          >
            <option value="Todos">Pagos: Todos</option>
            <option value="Con pagos">Con pagos</option>
            <option value="Con pendientes">Con pendientes</option>
            <option value="Sin recibos">Sin recibos</option>
          </select>
        </div>
      </div>

      {/* Directory Meta Counter */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span className="tabular-nums">
          Mostrando <strong className="text-charcoal-900">{filteredAthletes.length}</strong>{' '}
          de <strong className="text-charcoal-900">{atletas.length}</strong>{' '}
          atletas registrados
        </span>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={resetFilters}
            className="font-semibold text-crimson-600 hover:underline underline-offset-4"
          >
            Limpiar filtros
          </button>
        )}
      </div>

      {/* Directory Content */}
      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((n) => (
            <div
              key={n}
              className="h-20 rounded-2xl border border-slate-200 bg-slate-50 animate-pulse"
            />
          ))}
        </div>
      ) : atletas.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
          <Users
            className="mx-auto h-8 w-8 text-slate-400"
            aria-hidden="true"
          />
          <p className="mt-2 text-sm font-semibold text-charcoal-900">
            Aún no hay atletas en la base administrativa
          </p>
          <p className="mt-1 text-xs text-slate-500 max-w-md mx-auto">
            Los atletas se sincronizan automáticamente cuando el entrenador o los
            jugadores ingresan a la plataforma, o puedes registrarlos aquí
            directamente.
          </p>
          <button
            type="button"
            onClick={onCreateAthlete}
            className="mt-4 inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl bg-crimson-600 px-4 py-2 text-xs font-bold text-white hover:bg-crimson-700 transition-colors"
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            <span>Registrar primer atleta</span>
          </button>
        </div>
      ) : filteredAthletes.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
          <Users
            className="mx-auto h-8 w-8 text-slate-400"
            aria-hidden="true"
          />
          <p className="mt-2 text-sm font-semibold text-charcoal-900">
            Sin coincidencias con los filtros actuales
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Prueba cambiando el equipo, rama o texto de búsqueda.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 inline-flex min-h-[40px] items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-charcoal-900 hover:bg-slate-50 transition-colors"
          >
            Mostrar todos los atletas
          </button>
        </div>
      ) : (
        <div className="divide-y divide-slate-200 border-t border-b border-slate-200">
          {filteredAthletes.map((athlete) => {
            const stats = statsByAthleteId.get(athlete.id);
            const totalPagado = stats?.totalPagado ?? 0;
            const totalPendiente = stats?.totalPendiente ?? 0;
            const recibosCount = stats?.recibosCount ?? 0;
            const ultimoRecibo = stats?.ultimoRecibo;
            const categoria = athlete.fecha_nacimiento
              ? calcularCategoria(athlete.fecha_nacimiento)
              : null;
            const waHref = buildDirectWhatsAppUrl(
              athlete.telefono_tutor,
              athlete.nombre_completo
            );

            return (
              <article
                key={athlete.id}
                className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors px-1 sm:px-2"
              >
                {/* Left: Athlete Identity & Contact */}
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span
                      className={
                        athlete.equipo
                          ? 'font-bold text-crimson-600'
                          : 'font-medium text-slate-400'
                      }
                    >
                      {athlete.equipo || 'Sin equipo asignado'}
                    </span>
                    {athlete.rama && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{athlete.rama}</span>
                      </>
                    )}
                    {categoria && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{categoria}</span>
                      </>
                    )}
                    {athlete.posicion_principal && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{athlete.posicion_principal}</span>
                      </>
                    )}
                    {athlete.numero_camiseta > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono font-semibold text-charcoal-900 tabular-nums">
                          #{athlete.numero_camiseta}
                        </span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>
                      {athlete.origen === 'firestore'
                        ? 'Club'
                        : 'Alta admin'}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectAthleteDetail(athlete)}
                    className="text-left font-display text-lg font-bold text-charcoal-900 hover:text-crimson-600 transition-colors block truncate max-w-full"
                  >
                    {athlete.nombre_completo}
                  </button>

                  <p className="text-xs text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span>
                      Tutor:{' '}
                      <strong className="font-medium text-charcoal-900">
                        {athlete.nombre_tutor || 'Sin registrar'}
                      </strong>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">
                      Tel: {athlete.telefono_tutor || 'Sin teléfono'}
                    </span>
                    {athlete.email && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate max-w-[240px]">
                          {athlete.email}
                        </span>
                      </>
                    )}
                  </p>
                  {(() => {
                    const coaches = normalizeEntrenadoresClub(
                      athlete.entrenadores
                    );
                    if (coaches.length === 0) return null;
                    return (
                      <p className="text-xs text-slate-600">
                        {coaches.length > 1 ? 'Entrenadores:' : 'Entrenador:'}{' '}
                        <strong className="font-medium text-charcoal-900">
                          {coaches.join(' · ')}
                        </strong>
                      </p>
                    );
                  })()}
                </div>

                {/* Middle: Financial Summary */}
                <div className="flex flex-wrap sm:flex-nowrap items-center justify-between lg:justify-end gap-4 shrink-0">
                  <div className="text-left lg:text-right min-w-[155px]">
                    <p className="font-mono text-base font-bold text-emerald-700 tabular-nums">
                      {formatCurrencyMxn(totalPagado)}
                    </p>
                    <p className="text-xs text-slate-500 tabular-nums">
                      {recibosCount}{' '}
                      {recibosCount === 1 ? 'recibo' : 'recibos'}
                      {totalPendiente > 0
                        ? ` · Pend. ${formatCurrencyMxn(totalPendiente)}`
                        : ''}
                    </p>
                    {ultimoRecibo && (
                      <p className="text-[11px] text-slate-400 tabular-nums">
                        Último: {ultimoRecibo.concepto} ·{' '}
                        {formatReceiptDate(ultimoRecibo.fecha_emision)}
                      </p>
                    )}
                  </div>

                  {/* Right: Quick Actions */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSelectAthleteDetail(athlete)}
                      className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-charcoal-900 hover:bg-slate-100 transition-colors whitespace-nowrap"
                    >
                      <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Ver ficha</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onEditAthlete(athlete)}
                      className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-charcoal-900 hover:bg-slate-100 transition-colors whitespace-nowrap"
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Editar</span>
                    </button>

                    {waHref && (
                      <a
                        href={waHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Enviar WhatsApp a ${athlete.nombre_completo}`}
                        className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors"
                      >
                        <MessageCircle
                          className="h-4 w-4"
                          aria-hidden="true"
                        />
                      </a>
                    )}

                    <button
                      type="button"
                      onClick={() => onQuickEmitReceipt(athlete)}
                      className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-charcoal-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-charcoal-800 transition-colors whitespace-nowrap"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Emitir recibo</span>
                    </button>

                    {onDeleteAthlete &&
                      (confirmDeleteId === athlete.id ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={deletingAthleteId === athlete.id}
                            onClick={async () => {
                              await onDeleteAthlete(athlete);
                              setConfirmDeleteId(null);
                            }}
                            className="inline-flex min-h-[38px] items-center justify-center rounded-xl bg-rose-600 px-3 py-1 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60 whitespace-nowrap"
                          >
                            {deletingAthleteId === athlete.id
                              ? 'Eliminando...'
                              : 'Confirmar baja'}
                          </button>
                          <button
                            type="button"
                            disabled={deletingAthleteId === athlete.id}
                            onClick={() => setConfirmDeleteId(null)}
                            className="inline-flex min-h-[38px] items-center justify-center rounded-xl border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(athlete.id)}
                          aria-label={`Eliminar atleta ${athlete.nombre_completo}`}
                          className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 transition-colors"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      ))}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
