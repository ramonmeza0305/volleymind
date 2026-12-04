import React, { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Image as ImageIcon,
  Lock,
  ReceiptText,
  RefreshCw,
} from 'lucide-react';
import type { ReciboPagoRecord } from '../types/volleymind';
import {
  downloadReceiptPdf,
  downloadReceiptPng,
  formatCurrencyMxn,
  formatReceiptDate,
} from '../utils/receiptGenerator';
import { ReceiptPreviewModal } from './ReceiptPreviewModal';

interface AthleteReceiptsSectionProps {
  recibos: ReciboPagoRecord[];
  loading: boolean;
  onRefresh: () => void;
  onNotify: (msg: string, isError?: boolean) => void;
}

export const AthleteReceiptsSection: React.FC<AthleteReceiptsSectionProps> = ({
  recibos,
  loading,
  onRefresh,
  onNotify,
}) => {
  const [previewRecibo, setPreviewRecibo] = useState<ReciboPagoRecord | null>(
    null
  );
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);

  const handleDownloadPng = async (recibo: ReciboPagoRecord) => {
    if (recibo.estado !== 'Pagado') return;
    setDownloadingKey(`${recibo.id}_png`);
    try {
      await downloadReceiptPng(recibo);
      onNotify(`Recibo ${recibo.folio} descargado en imagen PNG.`);
    } catch {
      onNotify('No se pudo generar la imagen PNG del recibo.', true);
    } finally {
      setDownloadingKey(null);
    }
  };

  const handleDownloadPdf = async (recibo: ReciboPagoRecord) => {
    if (recibo.estado !== 'Pagado') return;
    setDownloadingKey(`${recibo.id}_pdf`);
    try {
      await downloadReceiptPdf(recibo);
      onNotify(`Recibo ${recibo.folio} descargado en formato PDF.`);
    } catch {
      onNotify('No se pudo generar el PDF del recibo.', true);
    } finally {
      setDownloadingKey(null);
    }
  };

  return (
    <section
      aria-labelledby="athlete-receipts-heading"
      className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-charcoal-900 text-white">
            <ReceiptText className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2
              id="athlete-receipts-heading"
              className="font-display text-xl sm:text-2xl font-bold text-charcoal-900"
            >
              Mis Recibos de Pago
            </h2>
            <p className="text-xs text-slate-600">
              Mensualidades y uniformes emitidos por Administración · Descarga
              disponible al confirmar tu pago
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-charcoal-900 hover:bg-slate-100 transition-colors disabled:opacity-60 whitespace-nowrap"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>Actualizar</span>
        </button>
      </div>

      {loading && recibos.length === 0 ? (
        <div className="mt-4 space-y-2.5">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-20 rounded-2xl border border-slate-200 bg-slate-50 animate-pulse"
            />
          ))}
        </div>
      ) : recibos.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center">
          <p className="text-sm font-semibold text-charcoal-900">
            Aún no tienes recibos registrados
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Cuando Administración genere tu recibo de mensualidad o uniforme,
            aparecerá aquí con su folio único.
          </p>
        </div>
      ) : (
        <div className="mt-4 divide-y divide-slate-200 border-t border-slate-200">
          {recibos.map((r) => {
            const isPaid = r.estado === 'Pagado';
            return (
              <article
                key={r.id}
                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-bold text-crimson-600 tabular-nums">
                      {r.folio}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-slate-700">
                      {r.concepto}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">
                      {formatReceiptDate(r.fecha_emision)}
                    </span>
                  </div>
                  <p className="mt-1 text-sm font-bold text-charcoal-900">
                    {r.descripcion}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-3">
                    <span className="font-mono text-sm font-bold text-charcoal-900 tabular-nums">
                      {formatCurrencyMxn(r.monto)}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 text-xs font-semibold ${
                        isPaid ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {isPaid ? (
                        <CheckCircle2
                          className="h-3.5 w-3.5"
                          aria-hidden="true"
                        />
                      ) : (
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                      <span>
                        {isPaid
                          ? `Pagado${r.fecha_pago ? ` · ${formatReceiptDate(r.fecha_pago)}` : ''}`
                          : 'Pendiente de confirmación'}
                      </span>
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {isPaid ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setPreviewRecibo(r)}
                        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-charcoal-900 hover:bg-slate-50 transition-colors whitespace-nowrap"
                      >
                        <Eye className="h-4 w-4" aria-hidden="true" />
                        <span>Ver recibo</span>
                      </button>

                      <button
                        type="button"
                        disabled={downloadingKey !== null}
                        onClick={() => handleDownloadPng(r)}
                        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-charcoal-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-charcoal-800 transition-colors disabled:opacity-60 whitespace-nowrap"
                      >
                        <ImageIcon className="h-4 w-4" aria-hidden="true" />
                        <span>
                          {downloadingKey === `${r.id}_png`
                            ? 'Generando...'
                            : 'Descargar PNG'}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={downloadingKey !== null}
                        onClick={() => handleDownloadPdf(r)}
                        className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-crimson-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-crimson-700 transition-colors disabled:opacity-60 whitespace-nowrap"
                      >
                        <FileText className="h-4 w-4" aria-hidden="true" />
                        <span>
                          {downloadingKey === `${r.id}_pdf`
                            ? 'Generando...'
                            : 'Descargar PDF'}
                        </span>
                      </button>
                    </>
                  ) : (
                    <span className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800">
                      <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Descarga al marcar como pagado</span>
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {previewRecibo && (
        <ReceiptPreviewModal
          recibo={previewRecibo}
          isAdmin={false}
          onClose={() => setPreviewRecibo(null)}
          onNotify={onNotify}
        />
      )}
    </section>
  );
};
