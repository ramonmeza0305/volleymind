import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellRing,
  BookOpenCheck,
  Check,
  CheckCheck,
  MessageCircle,
  Target,
  ThumbsDown,
} from 'lucide-react';
import type {
  CoachNotificationItem,
  CoachNotificationTipo,
} from '../types/volleymind';
import type { BrowserNotificationState } from '../utils/browserNotifications';
import { formatFechaCorta } from '../utils/volleyballHelpers';

interface CoachNotificationBellProps {
  notifications: CoachNotificationItem[];
  browserNotifPermission: BrowserNotificationState;
  onRequestBrowserNotif: () => void;
  onOpenNotification: (item: CoachNotificationItem) => void;
  onMarkAttended: (item: CoachNotificationItem) => void;
  onMarkAllAttended: () => void;
}

function getNotificationIcon(tipo: CoachNotificationTipo, prioridad: 1 | 2 | 3) {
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

function getCategoriaLabel(item: CoachNotificationItem): string {
  if (item.categoria === 'metas') return 'Metas y Feedback';
  if (item.categoria === 'tablon') return 'Tablón';
  return item.prioridad === 1 ? 'Alerta de diario' : 'Diario';
}

export const CoachNotificationBell: React.FC<CoachNotificationBellProps> = ({
  notifications,
  browserNotifPermission,
  onRequestBrowserNotif,
  onOpenNotification,
  onMarkAttended,
  onMarkAllAttended,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const pendingCount = useMemo(
    () => notifications.filter((n) => !n.atendida).length,
    [notifications]
  );

  const visibleItems = useMemo(() => {
    const pending = notifications.filter((n) => !n.atendida);
    if (pending.length > 0) {
      return pending.slice(0, 12);
    }
    return notifications.slice(0, 6);
  }, [notifications]);

  useEffect(() => {
    if (!isOpen) return;

    const handleMouseDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleMouseDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleMouseDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        aria-label={
          pendingCount > 0
            ? `Notificaciones: ${pendingCount} pendientes`
            : 'Notificaciones: sin pendientes'
        }
        className="relative inline-flex min-h-[40px] min-w-[44px] items-center justify-center rounded-lg border border-white/15 bg-white/5 px-2.5 py-1.5 text-slate-100 hover:bg-white/15 transition-colors"
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {pendingCount > 0 && (
          <span className="ml-1 inline-flex h-5 min-w-[20px] items-center justify-center rounded-md bg-crimson-600 px-1 font-mono text-[11px] font-bold leading-none text-white tabular-nums">
            {pendingCount > 99 ? '99+' : pendingCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label="Centro de notificaciones del entrenador"
          className="fixed right-3 top-14 sm:absolute sm:right-0 sm:top-full sm:mt-2 z-50 w-[calc(100vw-1.5rem)] sm:w-[400px] rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-xl overflow-hidden"
        >
          <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3 bg-slate-50">
            <div>
              <h2 className="text-sm font-bold text-charcoal-900">
                Notificaciones
              </h2>
              <p className="text-[11px] text-slate-600 tabular-nums">
                {pendingCount > 0
                  ? `${pendingCount} ${
                      pendingCount === 1
                        ? 'evento por atender'
                        : 'eventos por atender'
                    }`
                  : 'Todo al día'}
              </p>
            </div>

            {pendingCount > 0 && (
              <button
                type="button"
                onClick={onMarkAllAttended}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-charcoal-900 hover:bg-slate-100 whitespace-nowrap"
              >
                <CheckCheck className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                <span>Marcar todo</span>
              </button>
            )}
          </div>

          {browserNotifPermission !== 'unsupported' && (
            <div className="border-b border-slate-100 bg-white px-4 py-2.5 flex items-center justify-between gap-2">
              {browserNotifPermission === 'default' ? (
                <>
                  <span className="text-[11px] text-slate-600">
                    Recibe avisos incluso fuera de esta pestaña.
                  </span>
                  <button
                    type="button"
                    onClick={onRequestBrowserNotif}
                    className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg bg-charcoal-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-charcoal-800 whitespace-nowrap"
                  >
                    <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Activar avisos del navegador</span>
                  </button>
                </>
              ) : browserNotifPermission === 'granted' ? (
                <span className="text-[11px] font-medium text-emerald-700">
                  Avisos del navegador activos para nuevas respuestas y metas.
                </span>
              ) : (
                <span className="text-[11px] text-slate-500">
                  Avisos del navegador bloqueados en la configuración del sitio.
                </span>
              )}
            </div>
          )}

          <div className="max-h-[380px] overflow-y-auto divide-y divide-slate-100">
            {visibleItems.length === 0 ? (
              <div className="px-4 py-8 text-center">
                <p className="text-sm font-semibold text-slate-700">
                  No hay notificaciones recientes
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Aquí aparecerán nuevas metas, respuestas de atletas, reacciones
                  negativas y diarios sin leer.
                </p>
              </div>
            ) : (
              visibleItems.map((item) => (
                <div
                  key={item.id}
                  className={`px-4 py-3 transition-colors ${
                    item.atendida
                      ? 'bg-slate-50/60 opacity-75'
                      : item.prioridad === 1
                        ? 'bg-rose-50/40'
                        : 'bg-white'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <div className="mt-0.5">{getNotificationIcon(item.tipo, item.prioridad)}</div>
                    <div className="min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => {
                          setIsOpen(false);
                          onOpenNotification(item);
                        }}
                        className="w-full text-left group"
                      >
                        <p className="text-xs font-bold text-slate-900 group-hover:text-crimson-600 transition-colors leading-snug">
                          {item.titulo}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-600 line-clamp-2">
                          {item.detalle}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-500 tabular-nums">
                          {getCategoriaLabel(item)} ·{' '}
                          {formatFechaCorta(item.fechaEvento)}
                        </p>
                      </button>

                      <div className="mt-2 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setIsOpen(false);
                            onOpenNotification(item);
                          }}
                          className="inline-flex min-h-[34px] items-center rounded-lg bg-charcoal-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-charcoal-800"
                        >
                          Abrir
                        </button>
                        {!item.atendida && (
                          <button
                            type="button"
                            onClick={() => onMarkAttended(item)}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <Check className="h-3 w-3 text-emerald-600" aria-hidden="true" />
                            <span>Marcar atendido</span>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
