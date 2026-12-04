import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Edit3,
  Eye,
  MessageCircle,
  Plus,
  ReceiptText,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import type {
  BillingAthleteRecord,
  ReciboPagoRecord,
} from '../types/volleymind';
import {
  buildWhatsAppReceiptHref,
  formatCurrencyMxn,
  formatReceiptDate,
} from '../utils/receiptGenerator';
import {
  calcularCategoria,
  normalizeEntrenadoresClub,
} from '../utils/volleyballHelpers';

interface AdminAthleteDetailModalProps {
  athlete: BillingAthleteRecord;
  recibos: ReciboPagoRecord[];
  busyReciboId: string | null;
  deletingAthlete?: boolean;
  onClose: () => void;
  onEditAthlete: (athlete: BillingAthleteRecord) => void;
  onDeleteAthlete?: (athlete: BillingAthleteRecord) => void | Promise<void>;
  onQuickEmitReceipt: (athlete: BillingAthleteRecord) => void;
  onToggleReciboEstado: (recibo: ReciboPagoRecord) => void;
  onPreviewRecibo: (recibo: ReciboPagoRecord) => void;
}

function buildDirectWhatsAppHref(phone: string, athleteName: string): string | null {
  const digits = phone.replace(/\D+/g, '');
  if (digits.length < 8) return null;
  const normalized = digits.length === 10 ? `52${digits}` : digits;
  const text = encodeURIComponent(
    `Hola, te escribimos de Administración de Chapultepec Voleibol respecto a ${athleteName}.`
  );
  return `https://wa.me/${normalized}?text=${text}`;
}

export const AdminAthleteDetailModal: React.FC<AdminAthleteDetailModalProps> = ({
  athlete,
  recibos,
  busyReciboId,
  deletingAthlete = false,
  onClose,
  onEditAthlete,
  onDeleteAthlete,
  onQuickEmitReceipt,
  onToggleReciboEstado,
  onPreviewRecibo,
}) => {
  const [confirmDelete, setConfirmDelete] = useState(false);
  let totalPagado = 0;
  let totalPendiente = 0;
  for (const r of recibos) {
    if (r.estado === 'Pagado') totalPagado += r.monto;
    else if (r.estado === 'Pendiente') totalPendiente += r.monto;
  }

  const categoria = athlete.fecha_nacimiento
    ? calcularCategoria(athlete.fecha_nacimiento)
    : null;
  const directWaHref = buildDirectWhatsAppHref(
    athlete.telefono_tutor,
    athlete.nombre_completo
  );

  const metaParts = [
    athlete.equipo || 'Sin equipo asignado',
    athlete.rama || null,
    categoria,
    athlete.posicion_principal || null,
    athlete.numero_camiseta > 0 ? `#${athlete.numero_camiseta}` : null,
  ].filter(Boolean);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-athlete-detail-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal-950/75 p-4 backdrop-blur-xs overflow-y-auto"
    >
      <div className="my-auto w-full max-w-3xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl">
        {/* Header */}
        <div className="bg-charcoal-900 px-6 py-5 text-white border-b border-white/10">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-red-300">
                Ficha administrativa del atleta ·{' '}
                {athlete.origen === 'firestore'
                  ? 'Sincronizado del club'
                  : 'Alta administrativa'}
              </p>
              <h2
                id="admin-athlete-detail-title"
                className="mt-1 font-display text-2xl sm:text-3xl font-bold text-white truncate"
              >
                {athlete.nombre_completo}
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-slate-300">
                {metaParts.join(' · ')}
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar ficha del atleta"
              className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-200 hover:bg-white/15 transition-colors"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onQuickEmitReceipt(athlete)}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-crimson-600 px-4 py-2 text-xs font-bold text-white hover:bg-crimson-700 transition-colors whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Emitir recibo</span>
            </button>
            <button
              type="button"
              onClick={() => onEditAthlete(athlete)}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/20 transition-colors whitespace-nowrap"
            >
              <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Editar datos / equipo</span>
            </button>
            {directWaHref && (
              <a
                href={directWaHref}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-600/20 px-4 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-600/30 transition-colors whitespace-nowrap"
              >
                <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>WhatsApp tutor</span>
              </a>
            )}
            {onDeleteAthlete && (
              <button
                type="button"
                onClick={() => setConfirmDelete((prev) => !prev)}
                className="ml-auto inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl border border-rose-400/30 bg-rose-500/15 px-3.5 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/25 transition-colors whitespace-nowrap"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Eliminar atleta</span>
              </button>
            )}
          </div>
        </div>

        <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
          {confirmDelete && onDeleteAthlete && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="text-xs text-rose-900 space-y-0.5">
                <p className="font-bold">
                  ¿Dar de baja a {athlete.nombre_completo} de la base sincronizada?
                </p>
                <p className="text-rose-800">
                  Se eliminará tanto de Administración como del panel del Entrenador.{' '}
                  {recibos.length > 0
                    ? `Sus ${recibos.length} recibos históricos permanecerán guardados en contabilidad.`
                    : 'Esta acción se sincroniza automáticamente.'}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={deletingAthlete}
                  onClick={() => setConfirmDelete(false)}
                  className="inline-flex min-h-[38px] items-center justify-center rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={deletingAthlete}
                  onClick={() => onDeleteAthlete(athlete)}
                  className="inline-flex min-h-[38px] items-center justify-center rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-60 whitespace-nowrap"
                >
                  {deletingAthlete ? 'Eliminando...' : 'Confirmar baja'}
                </button>
              </div>
            </div>
          )}

          {/* Individual KPI Strip */}
          <div className="grid grid-cols-3 gap-3">
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
              <p className="text-xs font-medium text-slate-500">Total pagado</p>
              <p className="mt-1 font-mono text-lg sm:text-xl font-bold text-emerald-700 tabular-nums">
                {formatCurrencyMxn(totalPagado)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
              <p className="text-xs font-medium text-slate-500">Por cobrar</p>
              <p className="mt-1 font-mono text-lg sm:text-xl font-bold text-amber-700 tabular-nums">
                {formatCurrencyMxn(totalPendiente)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
              <p className="text-xs font-medium text-slate-500">Recibos</p>
              <p className="mt-1 font-mono text-lg sm:text-xl font-bold text-charcoal-900 tabular-nums">
                {recibos.length}
              </p>
            </div>
          </div>

          {/* Contact & Sporting Info */}
          <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 border-y border-slate-200 py-4 text-sm">
            <div>
              <dt className="text-xs font-medium text-slate-500">Equipo</dt>
              <dd className="mt-0.5 font-semibold text-charcoal-900">
                {athlete.equipo || 'Sin asignar'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">
                Rama y dorsal
              </dt>
              <dd className="mt-0.5 font-semibold text-charcoal-900 tabular-nums">
                {athlete.rama || 'Sin especificar'}
                {athlete.numero_camiseta > 0
                  ? ` · #${athlete.numero_camiseta}`
                  : ''}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">
                Posición y categoría
              </dt>
              <dd className="mt-0.5 font-semibold text-charcoal-900">
                {[athlete.posicion_principal, categoria]
                  .filter(Boolean)
                  .join(' · ') || 'Sin especificar'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">
                Entrenador(es)
              </dt>
              <dd className="mt-0.5 font-semibold text-charcoal-900">
                {(() => {
                  const coaches = normalizeEntrenadoresClub(
                    athlete.entrenadores
                  );
                  return coaches.length > 0
                    ? coaches.join(' · ')
                    : 'Sin asignar';
                })()}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Tutor</dt>
              <dd className="mt-0.5 font-semibold text-charcoal-900">
                {athlete.nombre_tutor || 'Sin tutor registrado'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">
                Teléfono WhatsApp
              </dt>
              <dd className="mt-0.5 font-mono font-semibold text-charcoal-900 tabular-nums">
                {athlete.telefono_tutor || 'Sin teléfono'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-medium text-slate-500">Correo</dt>
              <dd className="mt-0.5 text-xs sm:text-sm font-medium text-charcoal-900 break-all">
                {athlete.email || 'Sin correo'}
              </dd>
            </div>
          </dl>

          {/* Athlete Receipts History */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <h3 className="font-display text-xl font-bold text-charcoal-900">
                  Historial de recibos del atleta
                </h3>
                <p className="text-xs text-slate-500">
                  Comprobantes emitidos, descarga en PNG/PDF y estado de cobro
                </p>
              </div>
            </div>

            {recibos.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
                <ReceiptText
                  className="mx-auto h-7 w-7 text-slate-400"
                  aria-hidden="true"
                />
                <p className="mt-2 text-sm font-semibold text-charcoal-900">
                  Aún no tiene recibos emitidos
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Emite su primer recibo de mensualidad o uniforme para verlo
                  reflejado aquí.
                </p>
                <button
                  type="button"
                  onClick={() => onQuickEmitReceipt(athlete)}
                  className="mt-4 inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-crimson-600 px-4 py-2 text-xs font-bold text-white hover:bg-crimson-700 transition-colors"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Emitir primer recibo</span>
                </button>
              </div>
            ) : (
              <div className="divide-y divide-slate-200 border-t border-b border-slate-200">
                {recibos.map((r) => {
                  const isPaid = r.estado === 'Pagado';
                  const isCancelled = r.estado === 'Cancelado';
                  const waHref = buildWhatsAppReceiptHref(r);
                  const isBusy = busyReciboId === r.id;

                  return (
                    <div
                      key={r.id}
                      className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono font-bold text-crimson-600 tabular-nums">
                            {r.folio}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-charcoal-900">
                            {r.concepto}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {formatReceiptDate(r.fecha_emision)}
                          </span>
                        </div>
                        <p className="mt-0.5 text-sm text-slate-700 truncate">
                          {r.descripcion}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 sm:justify-end shrink-0">
                        <div className="mr-2 text-left sm:text-right">
                          <p className="font-mono text-base font-bold text-charcoal-900 tabular-nums">
                            {formatCurrencyMxn(r.monto)}
                          </p>
                          <p
                            className={`inline-flex items-center gap-1 text-xs font-semibold ${
                              isPaid
                                ? 'text-emerald-700'
                                : isCancelled
                                  ? 'text-rose-700'
                                  : 'text-amber-700'
                            }`}
                          >
                            {isPaid ? (
                              <CheckCircle2
                                className="h-3 w-3"
                                aria-hidden="true"
                              />
                            ) : isCancelled ? (
                              <XCircle className="h-3 w-3" aria-hidden="true" />
                            ) : (
                              <Clock className="h-3 w-3" aria-hidden="true" />
                            )}
                            <span>{r.estado}</span>
                          </p>
                        </div>

                        {!isCancelled && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => onToggleReciboEstado(r)}
                            className={`inline-flex min-h-[38px] items-center justify-center rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                              isPaid
                                ? 'border-amber-200 bg-amber-50 text-amber-800 hover:bg-amber-100'
                                : 'border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700'
                            } disabled:opacity-60`}
                          >
                            {isPaid ? 'Pasar a Pendiente' : 'Marcar ya pagó'}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => onPreviewRecibo(r)}
                          className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-charcoal-900 hover:bg-slate-50 transition-colors whitespace-nowrap"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>PNG / PDF</span>
                        </button>

                        {waHref && (
                          <a
                            href={waHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[38px] items-center justify-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 transition-colors whitespace-nowrap"
                          >
                            <MessageCircle
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                            <span>WhatsApp</span>
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
