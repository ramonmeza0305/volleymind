import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  BookOpenCheck,
  Check,
  CheckCheck,
  CheckCircle2,
  ChevronRight,
  MessageCircle,
  Target,
  ThumbsDown,
} from 'lucide-react';
import type {
  CoachNotificationCategoria,
  CoachNotificationItem,
  CoachNotificationTipo,
} from '../types/volleymind';
import type { BrowserNotificationState } from '../utils/browserNotifications';
import { formatFechaCorta } from '../utils/volleyballHelpers';

interface CoachNotificationInboxProps {
  notifications: CoachNotificationItem[];
  browserNotifPermission: BrowserNotificationState;
  onRequestBrowserNotif: () => void;
  onOpenNotification: (item: CoachNotificationItem) => void;
  onMarkAttended: (item: CoachNotificationItem) => void;
  onMarkAllAttended: () => void;
}

type InboxFilter = 'todas' | CoachNotificationCategoria;

function getItemIcon(tipo: CoachNotificationTipo, prioridad: 1 | 2 | 3) {
  switch (tipo) {
    case 'dislike_meta':
    case 'dislike_tablon':
      return (
        <ThumbsDown className="h-4 w-4 text-rose-600 shrink-0" aria-hidden="true" />
      );
    case 'respuesta_meta':
    case 'respuesta_tablon':
      return (
        <MessageCircle
          className="h-4 w-4 text-crimson-600 shrink-0"
          aria-hidden="true"
        />
      );
    case 'meta_pendiente':
      return (
        <Target className="h-4 w-4 text-amber-600 shrink-0" aria-hidden="true" />
      );
    case 'diario_sin_leer':
      return prioridad === 1 ? (
        <AlertTriangle
          className="h-4 w-4 text-rose-600 shrink-0"
          aria-hidden="true"
        />
      ) : (
        <BookOpenCheck
          className="h-4 w-4 text-slate-600 shrink-0"
          aria-hidden="true"
        />
      );
  }
}

function getCategoryText(item: CoachNotificationItem): string {
  if (item.categoria === 'metas') return 'Metas y Feedback';
  if (item.categoria === 'tablon') return 'Tablón del club';
  return item.prioridad === 1 ? 'Alerta en diario' : 'Diario sin leer';
}

export const CoachNotificationInbox: React.FC<CoachNotificationInboxProps> = ({
  notifications,
  browserNotifPermission,
  onRequestBrowserNotif,
  onOpenNotification,
  onMarkAttended,
  onMarkAllAttended,
}) => {
  const [filter, setFilter] = useState<InboxFilter>('todas');
  const [showAttended, setShowAttended] = useState(false);

  const pendingNotifications = useMemo(
    () => notifications.filter((n) => !n.atendida),
    [notifications]
  );

  const attendedNotifications = useMemo(
    () => notifications.filter((n) => n.atendida),
    [notifications]
  );

  const counts = useMemo(() => {
    let metas = 0;
    let tablon = 0;
    let diario = 0;
    for (const item of pendingNotifications) {
      if (item.categoria === 'metas') metas += 1;
      else if (item.categoria === 'tablon') tablon += 1;
      else diario += 1;
    }
    return {
      todas: pendingNotifications.length,
      metas,
      tablon,
      diario,
    };
  }, [pendingNotifications]);

  const displayedItems = useMemo(() => {
    const base = showAttended ? notifications : pendingNotifications;
    if (filter === 'todas') return base;
    return base.filter((n) => n.categoria === filter);
  }, [filter, notifications, pendingNotifications, showAttended]);

  return (
    <section
      aria-labelledby="bandeja-entrenador-heading"
      className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2
            id="bandeja-entrenador-heading"
            className="text-base sm:text-lg font-bold text-charcoal-900 tabular-nums"
          >
            Bandeja de seguimiento ({counts.todas} pendientes)
          </h2>
          <p className="text-xs text-slate-500">
            Metas propuestas, comentarios de atletas, reacciones negativas y
            diarios por revisar.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {browserNotifPermission === 'default' && (
            <button
              type="button"
              onClick={onRequestBrowserNotif}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-charcoal-900 hover:bg-slate-100 whitespace-nowrap"
            >
              <BellRing className="h-4 w-4 text-crimson-600" aria-hidden="true" />
              <span>Activar avisos del navegador</span>
            </button>
          )}

          {counts.todas > 0 && (
            <button
              type="button"
              onClick={onMarkAllAttended}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <CheckCheck className="h-4 w-4 text-emerald-600" aria-hidden="true" />
              <span>Marcar todo atendido</span>
            </button>
          )}
        </div>
      </div>

      {/* Category Filters */}
      <div
        className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-1"
        role="group"
        aria-label="Filtrar notificaciones por área"
      >
        {(
          [
            { id: 'todas', label: 'Todas', count: counts.todas },
            { id: 'metas', label: 'Metas y Feedback', count: counts.metas },
            { id: 'tablon', label: 'Tablón', count: counts.tablon },
            { id: 'diario', label: 'Diarios y Alertas', count: counts.diario },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilter(tab.id)}
            className={`min-h-[40px] rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 tabular-nums ${
              filter === tab.id
                ? 'bg-charcoal-900 text-white'
                : 'border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            {tab.label} ({tab.count})
          </button>
        ))}

        {attendedNotifications.length > 0 && (
          <button
            type="button"
            onClick={() => setShowAttended((prev) => !prev)}
            className="ml-auto min-h-[40px] rounded-xl px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 whitespace-nowrap shrink-0 tabular-nums"
          >
            {showAttended
              ? 'Ocultar atendidas'
              : `Ver atendidas (${attendedNotifications.length})`}
          </button>
        )}
      </div>

      {/* Notification List */}
      {displayedItems.length === 0 ? (
        <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 flex items-center gap-2.5 text-xs sm:text-sm font-medium text-emerald-900">
          <CheckCircle2
            className="h-4 w-4 text-emerald-600 shrink-0"
            aria-hidden="true"
          />
          <span>
            {counts.todas === 0
              ? 'Todo al día: no tienes notificaciones pendientes por atender.'
              : 'Sin notificaciones pendientes en esta categoría.'}
          </span>
        </div>
      ) : (
        <div className="mt-3 space-y-2.5">
          {displayedItems.map((item) => (
            <div
              key={item.id}
              className={`rounded-xl border p-3.5 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                item.atendida
                  ? 'border-slate-200 bg-slate-50/70 opacity-75'
                  : item.prioridad === 1
                    ? 'border-rose-200 bg-rose-50/40'
                    : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex items-start gap-3 min-w-0">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100">
                  {getItemIcon(item.tipo, item.prioridad)}
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 leading-snug">
                    {item.titulo}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600 line-clamp-2">
                    {item.detalle}
                  </p>
                  <p className="mt-1 text-[11px] font-medium text-slate-500 tabular-nums">
                    {getCategoryText(item)} ·{' '}
                    {formatFechaCorta(item.fechaEvento)}
                    {item.atendida ? ' · Atendido' : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 sm:pl-2">
                {!item.atendida && (
                  <button
                    type="button"
                    onClick={() => onMarkAttended(item)}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                  >
                    <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    <span>Marcar atendido</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onOpenNotification(item)}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-xl bg-charcoal-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-charcoal-800 whitespace-nowrap"
                >
                  <span>Atender</span>
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
