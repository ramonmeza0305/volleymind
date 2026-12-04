import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  FileText,
  Image as ImageIcon,
  MessageCircle,
  Share2,
  X,
  XCircle,
} from 'lucide-react';
import {
  buildWhatsAppReceiptHref,
  buildWhatsAppReceiptText,
  downloadReceiptPdf,
  downloadReceiptPng,
  formatCurrencyMxn,
  formatReceiptDate,
  shareReceiptImageOnMobile,
} from '../utils/receiptGenerator';
import type { ReciboPagoRecord } from '../types/volleymind';
import { ClubLogo } from './ClubLogo';

interface ReceiptPreviewModalProps {
  recibo: ReciboPagoRecord;
  isAdmin?: boolean;
  onClose: () => void;
  onNotify?: (msg: string, isError?: boolean) => void;
}

export const ReceiptPreviewModal: React.FC<ReceiptPreviewModalProps> = ({
  recibo,
  isAdmin = false,
  onClose,
  onNotify,
}) => {
  const [busyFormat, setBusyFormat] = useState<'png' | 'pdf' | 'share' | null>(
    null
  );
  const [copied, setCopied] = useState(false);

  const canDownload = isAdmin || recibo.estado === 'Pagado';
  const waHref = buildWhatsAppReceiptHref(recibo);

  const handleDownloadPng = async () => {
    if (!canDownload) return;
    setBusyFormat('png');
    try {
      await downloadReceiptPng(recibo);
      onNotify?.(`Recibo ${recibo.folio} descargado en PNG.`);
    } catch {
      onNotify?.('No se pudo generar la imagen PNG del recibo.', true);
    } finally {
      setBusyFormat(null);
    }
  };

  const handleDownloadPdf = async () => {
    if (!canDownload) return;
    setBusyFormat('pdf');
    try {
      await downloadReceiptPdf(recibo);
      onNotify?.(`Recibo ${recibo.folio} descargado en PDF.`);
    } catch {
      onNotify?.('No se pudo generar el archivo PDF del recibo.', true);
    } finally {
      setBusyFormat(null);
    }
  };

  const handleMobileShare = async () => {
    if (!canDownload) return;
    setBusyFormat('share');
    try {
      const outcome = await shareReceiptImageOnMobile(recibo);
      if (outcome === 'unsupported') {
        onNotify?.(
          'Tu navegador no permite compartir archivos directamente; descarga el PNG o usa el enlace de WhatsApp.'
        );
      }
    } finally {
      setBusyFormat(null);
    }
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(buildWhatsAppReceiptText(recibo));
      setCopied(true);
      onNotify?.('Resumen del recibo copiado.');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify?.('No se pudo copiar al portapapeles.', true);
    }
  };

  const isPaid = recibo.estado === 'Pagado';
  const isCancelled = recibo.estado === 'Cancelado';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal-950/75 p-4 backdrop-blur-xs overflow-y-auto"
    >
      <div className="my-auto w-full max-w-xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl">
        {/* Official Club Header */}
        <div className="relative bg-charcoal-900 px-6 py-5 text-white border-t-4 border-crimson-600">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <ClubLogo size="md" className="border-2 border-crimson-600" />
              <div className="min-w-0">
                <p className="font-mono text-[11px] font-semibold tracking-[0.16em] text-red-300">
                  COMPROBANTE OFICIAL
                </p>
                <h2
                  id="receipt-modal-title"
                  className="font-display text-2xl font-bold tracking-tight text-white truncate"
                >
                  Chapultepec Voleibol
                </h2>
                <p className="text-xs text-slate-300">
                  Recibo Administrativo de Cobro
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar vista previa del recibo"
              className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-200 hover:bg-white/15 transition-colors"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-crimson-600/60 bg-charcoal-800 px-4 py-3">
            <div>
              <p className="font-mono text-[10px] tracking-[0.18em] text-red-300">
                FOLIO ÚNICO
              </p>
              <p className="font-mono text-xl font-bold text-white tabular-nums">
                {recibo.folio}
              </p>
            </div>
            <div className="text-right">
              <p className="font-mono text-[10px] tracking-[0.18em] text-slate-400">
                IMPORTE TOTAL
              </p>
              <p className="font-mono text-xl font-bold text-white tabular-nums">
                {formatCurrencyMxn(recibo.monto)}
              </p>
            </div>
          </div>
        </div>

        {/* Receipt Body */}
        <div className="p-6 space-y-5">
          <div
            className={`flex flex-wrap items-center justify-between gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold ${
              isPaid
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : isCancelled
                  ? 'border-rose-200 bg-rose-50 text-rose-800'
                  : 'border-amber-200 bg-amber-50 text-amber-800'
            }`}
          >
            <span className="inline-flex items-center gap-1.5">
              {isPaid ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : isCancelled ? (
                <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <Clock className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>
                {isPaid
                  ? 'Pagado · Comprobante válido'
                  : isCancelled
                    ? 'Recibo cancelado'
                    : 'Pendiente de pago'}
              </span>
            </span>
            <span className="font-mono text-[11px] tabular-nums">
              Emisión: {formatReceiptDate(recibo.fecha_emision)}
            </span>
          </div>

          {/* Structured Data */}
          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <dt className="text-xs font-medium text-slate-500">Atleta</dt>
              <dd className="mt-0.5 font-bold text-charcoal-900">
                {recibo.atleta_nombre}
              </dd>
              <dd className="mt-0.5 text-xs text-slate-600">
                {[
                  recibo.atleta_equipo
                    ? `Equipo ${recibo.atleta_equipo}`
                    : null,
                  recibo.atleta_rama ? `Rama ${recibo.atleta_rama}` : null,
                  recibo.atleta_camiseta > 0
                    ? `Dorsal #${recibo.atleta_camiseta}`
                    : null,
                ]
                  .filter(Boolean)
                  .join(' · ') || 'Atleta registrado'}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-medium text-slate-500">
                Teléfono de envío
              </dt>
              <dd className="mt-0.5 font-mono text-sm font-semibold text-charcoal-900 tabular-nums">
                {recibo.telefono_contacto || 'Sin teléfono registrado'}
              </dd>
              <dd className="mt-0.5 text-xs text-slate-600">
                {isPaid && recibo.fecha_pago
                  ? `Pagado el ${formatReceiptDate(recibo.fecha_pago)}`
                  : 'Pago por confirmar en Administración'}
              </dd>
            </div>

            <div className="sm:col-span-2 rounded-2xl border border-slate-200 bg-slate-50 p-4">
              <dt className="text-xs font-medium text-slate-500">
                Concepto y detalle
              </dt>
              <dd className="mt-1 font-bold text-charcoal-900">
                {recibo.concepto}
              </dd>
              <dd className="mt-0.5 text-sm text-slate-700">
                {recibo.descripcion}
              </dd>
              {recibo.notas_admin && (
                <dd className="mt-2 border-t border-slate-200 pt-2 text-xs text-slate-600">
                  Nota administrativa: {recibo.notas_admin}
                </dd>
              )}
            </div>
          </dl>

          {/* Actions */}
          {!canDownload ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
              La descarga oficial en PNG y PDF se habilitará automáticamente en
              cuanto la administración marque este recibo como{' '}
              <strong>Pagado</strong>.
            </div>
          ) : (
            <div className="space-y-3 pt-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  disabled={busyFormat !== null}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-charcoal-900 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-charcoal-800 transition-colors disabled:opacity-60 whitespace-nowrap"
                >
                  <ImageIcon className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {busyFormat === 'png' ? 'Generando PNG...' : 'Descargar PNG'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadPdf}
                  disabled={busyFormat !== null}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-crimson-600 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-crimson-700 transition-colors disabled:opacity-60 whitespace-nowrap"
                >
                  <FileText className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {busyFormat === 'pdf' ? 'Generando PDF...' : 'Descargar PDF'}
                  </span>
                </button>
              </div>

              {isAdmin && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {waHref && (
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-emerald-600 bg-emerald-600 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white hover:bg-emerald-700 transition-colors whitespace-nowrap"
                    >
                      <MessageCircle className="h-4 w-4" aria-hidden="true" />
                      <span>Enviar por WhatsApp</span>
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={handleMobileShare}
                    disabled={busyFormat !== null}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
                  >
                    <Share2 className="h-4 w-4" aria-hidden="true" />
                    <span>Compartir imagen</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCopyText}
                    className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
                  >
                    {copied ? (
                      <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                    ) : (
                      <Copy className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>{copied ? 'Copiado' : 'Copiar texto'}</span>
                  </button>
                </div>
              )}

              {!isAdmin && (
                <button
                  type="button"
                  onClick={handleMobileShare}
                  disabled={busyFormat !== null}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Guardar o compartir comprobante en mi celular</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
