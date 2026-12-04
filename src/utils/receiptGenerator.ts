import { jsPDF } from 'jspdf';
import { APP_CONFIG } from '../config/appConfig';
import type { ReciboPagoRecord } from '../types/volleymind';

export function formatCurrencyMxn(amount: number): string {
  return new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatReceiptDate(dateStr?: string): string {
  if (!dateStr) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr);
  if (!match) return dateStr;
  const [, y, m, d] = match;
  const date = new Date(Number(y), Number(m) - 1, Number(d));
  return date.toLocaleDateString('es-MX', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function loadClubLogoImage(): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = APP_CONFIG.clubLogoPath;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.length > 0 ? lines : ['—'];
}

export async function renderReceiptCanvas(
  recibo: ReciboPagoRecord
): Promise<HTMLCanvasElement> {
  const width = 960;
  const height = 1220;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('No se pudo inicializar el lienzo del recibo.');
  }

  // Outer canvas background
  ctx.fillStyle = '#F1F5F9';
  ctx.fillRect(0, 0, width, height);

  // Main Receipt Card
  const cardX = 40;
  const cardY = 40;
  const cardW = width - 80;
  const cardH = height - 80;

  ctx.save();
  ctx.shadowColor = 'rgba(17, 19, 24, 0.12)';
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 10;
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 28);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 28);
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Header band (clipped top rounded)
  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 28);
  ctx.clip();

  ctx.fillStyle = '#111318';
  ctx.fillRect(cardX, cardY, cardW, 210);

  // Crimson top accent bar
  ctx.fillStyle = '#C81E1E';
  ctx.fillRect(cardX, cardY, cardW, 12);

  // Diagonal subtle crimson stripe in header corner
  ctx.fillStyle = 'rgba(200, 30, 30, 0.14)';
  ctx.beginPath();
  ctx.moveTo(cardX + cardW - 220, cardY + 12);
  ctx.lineTo(cardX + cardW, cardY + 12);
  ctx.lineTo(cardX + cardW, cardY + 210);
  ctx.lineTo(cardX + cardW - 120, cardY + 210);
  ctx.closePath();
  ctx.fill();

  // Club Logo Circle
  const logoCenterX = cardX + 96;
  const logoCenterY = cardY + 112;
  const logoRadius = 48;

  ctx.beginPath();
  ctx.arc(logoCenterX, logoCenterY, logoRadius + 4, 0, Math.PI * 2);
  ctx.fillStyle = '#C81E1E';
  ctx.fill();

  ctx.beginPath();
  ctx.arc(logoCenterX, logoCenterY, logoRadius, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  const logoImg = await loadClubLogoImage();
  if (logoImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(logoCenterX, logoCenterY, logoRadius - 3, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(
      logoImg,
      logoCenterX - (logoRadius - 3),
      logoCenterY - (logoRadius - 3),
      (logoRadius - 3) * 2,
      (logoRadius - 3) * 2
    );
    ctx.restore();
  } else {
    ctx.fillStyle = '#C81E1E';
    ctx.font = 'bold 34px "Barlow Condensed", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('CV', logoCenterX, logoCenterY);
  }

  // Brand Title in Header
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#FCA5A5';
  ctx.font = '600 16px "JetBrains Mono", monospace';
  ctx.fillText('CLUB DEPORTIVO OFICIAL', cardX + 166, cardY + 86);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 42px "Barlow Condensed", sans-serif';
  ctx.fillText('CHAPULTEPEC VOLEIBOL', cardX + 166, cardY + 132);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Recibo Administrativo de Cobro', cardX + 166, cardY + 166);

  // Folio Box on right of header
  const folioBoxW = 224;
  const folioBoxH = 92;
  const folioBoxX = cardX + cardW - folioBoxW - 36;
  const folioBoxY = cardY + 66;
  drawRoundedRect(ctx, folioBoxX, folioBoxY, folioBoxW, folioBoxH, 16);
  ctx.fillStyle = '#1E2028';
  ctx.fill();
  ctx.strokeStyle = '#C81E1E';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#FCA5A5';
  ctx.font = '600 14px "JetBrains Mono", monospace';
  ctx.fillText('FOLIO ÚNICO', folioBoxX + folioBoxW / 2, folioBoxY + 32);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 30px "JetBrains Mono", monospace';
  ctx.fillText(recibo.folio, folioBoxX + folioBoxW / 2, folioBoxY + 70);

  // Body Section
  const bodyX = cardX + 48;
  const bodyW = cardW - 96;
  let y = cardY + 258;

  // Status Banner Strip
  const isPaid = recibo.estado === 'Pagado';
  const isCancelled = recibo.estado === 'Cancelado';
  const statusBg = isPaid
    ? '#ECFDF5'
    : isCancelled
      ? '#FFF1F2'
      : '#FFFBEB';
  const statusBorder = isPaid
    ? '#A7F3D0'
    : isCancelled
      ? '#FECDD3'
      : '#FDE68A';
  const statusColor = isPaid
    ? '#047857'
    : isCancelled
      ? '#BE123C'
      : '#B45309';
  const statusLabel = isPaid
    ? 'PAGADO · COMPROBANTE VÁLIDO'
    : isCancelled
      ? 'RECIBO CANCELADO'
      : 'PENDIENTE DE PAGO';

  drawRoundedRect(ctx, bodyX, y, bodyW, 56, 14);
  ctx.fillStyle = statusBg;
  ctx.fill();
  ctx.strokeStyle = statusBorder;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = statusColor;
  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.fillText(statusLabel, bodyX + 22, y + 35);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#475569';
  ctx.font = '500 16px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    `Emisión: ${formatReceiptDate(recibo.fecha_emision)}`,
    bodyX + bodyW - 22,
    y + 34
  );

  y += 96;

  // Athlete Info Section
  ctx.textAlign = 'left';
  ctx.fillStyle = '#64748B';
  ctx.font = '600 15px "JetBrains Mono", monospace';
  ctx.fillText('DATOS DEL ATLETA', bodyX, y);
  y += 14;

  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(bodyX, y);
  ctx.lineTo(bodyX + bodyW, y);
  ctx.stroke();
  y += 38;

  ctx.fillStyle = '#111318';
  ctx.font = 'bold 34px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(recibo.atleta_nombre, bodyX, y);
  y += 34;

  const metaParts: string[] = [];
  if (recibo.atleta_equipo) metaParts.push(`Equipo ${recibo.atleta_equipo}`);
  if (recibo.atleta_rama) metaParts.push(`Rama ${recibo.atleta_rama}`);
  if (recibo.atleta_camiseta > 0) metaParts.push(`Dorsal #${recibo.atleta_camiseta}`);
  if (recibo.telefono_contacto) metaParts.push(`Tel. ${recibo.telefono_contacto}`);

  ctx.fillStyle = '#475569';
  ctx.font = '500 18px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    metaParts.length > 0 ? metaParts.join('  ·  ') : 'Atleta registrado en el club',
    bodyX,
    y
  );
  y += 54;

  // Payment Breakdown Box
  drawRoundedRect(ctx, bodyX, y, bodyW, 250, 18);
  ctx.fillStyle = '#F8FAFC';
  ctx.fill();
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const innerX = bodyX + 28;
  const innerW = bodyW - 56;
  let py = y + 40;

  ctx.fillStyle = '#64748B';
  ctx.font = '600 14px "JetBrains Mono", monospace';
  ctx.fillText('CONCEPTO DE PAGO', innerX, py);
  py += 34;

  ctx.fillStyle = '#111318';
  ctx.font = 'bold 26px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(recibo.concepto, innerX, py);
  py += 32;

  ctx.fillStyle = '#334155';
  ctx.font = '400 20px "Plus Jakarta Sans", sans-serif';
  const descLines = wrapTextLines(ctx, recibo.descripcion, innerW).slice(0, 2);
  for (const line of descLines) {
    ctx.fillText(line, innerX, py);
    py += 28;
  }

  // Dates inside breakdown
  py = y + 206;
  ctx.strokeStyle = '#E2E8F0';
  ctx.beginPath();
  ctx.moveTo(innerX, py - 24);
  ctx.lineTo(innerX + innerW, py - 24);
  ctx.stroke();

  ctx.fillStyle = '#475569';
  ctx.font = '500 17px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(`Fecha de emisión: ${formatReceiptDate(recibo.fecha_emision)}`, innerX, py);

  ctx.textAlign = 'right';
  ctx.fillStyle = isPaid ? '#047857' : '#64748B';
  ctx.font = isPaid
    ? '700 17px "Plus Jakarta Sans", sans-serif'
    : '500 17px "Plus Jakarta Sans", sans-serif';
  ctx.fillText(
    isPaid && recibo.fecha_pago
      ? `Fecha de pago: ${formatReceiptDate(recibo.fecha_pago)}`
      : 'Pago por confirmar',
    innerX + innerW,
    py
  );

  y += 284;

  // Total Amount Highlight Box
  drawRoundedRect(ctx, bodyX, y, bodyW, 134, 20);
  ctx.fillStyle = '#111318';
  ctx.fill();

  ctx.fillStyle = '#C81E1E';
  ctx.fillRect(bodyX + 24, y + 24, 6, 86);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#FCA5A5';
  ctx.font = '600 15px "JetBrains Mono", monospace';
  ctx.fillText('IMPORTE TOTAL', bodyX + 48, y + 48);

  ctx.fillStyle = '#CBD5E1';
  ctx.font = '400 16px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Moneda Nacional (MXN)', bodyX + 48, y + 84);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 50px "JetBrains Mono", monospace';
  ctx.fillText(formatCurrencyMxn(recibo.monto), bodyX + bodyW - 32, y + 84);

  y += 174;

  // Optional Admin Notes
  if (recibo.notas_admin) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#64748B';
    ctx.font = '600 14px "JetBrains Mono", monospace';
    ctx.fillText('OBSERVACIONES', bodyX, y);
    y += 26;

    ctx.fillStyle = '#475569';
    ctx.font = '400 17px "Plus Jakarta Sans", sans-serif';
    const noteLines = wrapTextLines(ctx, recibo.notas_admin, bodyW).slice(0, 2);
    for (const line of noteLines) {
      ctx.fillText(line, bodyX, y);
      y += 24;
    }
  }

  // Footer
  const footerY = cardY + cardH - 58;
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(bodyX, footerY - 30);
  ctx.lineTo(bodyX + bodyW, footerY - 30);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#475569';
  ctx.font = '600 15px "Plus Jakarta Sans", sans-serif';
  ctx.fillText('Administración · Chapultepec Voleibol', bodyX, footerY);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#64748B';
  ctx.font = '500 14px "JetBrains Mono", monospace';
  ctx.fillText(`Folio ${recibo.folio} · VolleyMind`, bodyX + bodyW, footerY);

  ctx.restore();
  return canvas;
}

function buildReceiptFilenameBase(recibo: ReciboPagoRecord): string {
  const safeName = recibo.atleta_nombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 32);
  return `Recibo_${recibo.folio}_${safeName || 'Atleta'}`;
}

export async function downloadReceiptPng(recibo: ReciboPagoRecord): Promise<void> {
  const canvas = await renderReceiptCanvas(recibo);
  const dataUrl = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = `${buildReceiptFilenameBase(recibo)}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function downloadReceiptPdf(recibo: ReciboPagoRecord): Promise<void> {
  const canvas = await renderReceiptCanvas(recibo);
  const dataUrl = canvas.toDataURL('image/png');
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'letter',
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 36;
  const maxW = pageWidth - margin * 2;
  const maxH = pageHeight - margin * 2;
  const aspect = canvas.height / canvas.width;

  let drawW = maxW;
  let drawH = drawW * aspect;
  if (drawH > maxH) {
    drawH = maxH;
    drawW = drawH / aspect;
  }
  const offsetX = (pageWidth - drawW) / 2;
  const offsetY = (pageHeight - drawH) / 2;

  pdf.addImage(dataUrl, 'PNG', offsetX, offsetY, drawW, drawH);
  pdf.save(`${buildReceiptFilenameBase(recibo)}.pdf`);
}

export function normalizeWhatsAppDigits(phone: string): string {
  const digits = phone.replace(/\D+/g, '');
  if (!digits) return '';
  if (digits.length === 10) {
    return `52${digits}`;
  }
  return digits;
}

export function buildWhatsAppReceiptText(recibo: ReciboPagoRecord): string {
  const estadoTexto =
    recibo.estado === 'Pagado'
      ? `PAGADO${recibo.fecha_pago ? ` (${formatReceiptDate(recibo.fecha_pago)})` : ''}`
      : recibo.estado === 'Cancelado'
        ? 'CANCELADO'
        : 'PENDIENTE DE PAGO';

  const lines = [
    `*CHAPULTEPEC VOLEIBOL · RECIBO OFICIAL*`,
    `Folio único: *${recibo.folio}*`,
    `Atleta: ${recibo.atleta_nombre}${recibo.atleta_equipo ? ` (${recibo.atleta_equipo})` : ''}`,
    `Concepto: ${recibo.concepto} — ${recibo.descripcion}`,
    `Fecha: ${formatReceiptDate(recibo.fecha_emision)}`,
    `Importe: *${formatCurrencyMxn(recibo.monto)}*`,
    `Estado: *${estadoTexto}*`,
  ];

  if (recibo.estado === 'Pagado') {
    lines.push(
      'Tu recibo oficial ya está habilitado para descargar en PNG o PDF dentro de tu perfil en VolleyMind (Mi Ficha).'
    );
  } else {
    lines.push(
      'Una vez confirmado tu pago en Administración, podrás descargar tu comprobante oficial en VolleyMind.'
    );
  }
  return lines.join('\n');
}

export function buildWhatsAppReceiptHref(recibo: ReciboPagoRecord): string | null {
  const waDigits = normalizeWhatsAppDigits(recibo.telefono_contacto);
  if (!waDigits || waDigits.length < 10) return null;
  const message = encodeURIComponent(buildWhatsAppReceiptText(recibo));
  return `https://wa.me/${waDigits}?text=${message}`;
}

export async function shareReceiptImageOnMobile(
  recibo: ReciboPagoRecord
): Promise<'shared' | 'unsupported'> {
  if (typeof navigator === 'undefined' || !navigator.share) {
    return 'unsupported';
  }
  try {
    const canvas = await renderReceiptCanvas(recibo);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((b) => resolve(b), 'image/png')
    );
    if (!blob) return 'unsupported';

    const file = new File(
      [blob],
      `${buildReceiptFilenameBase(recibo)}.png`,
      { type: 'image/png' }
    );
    if (navigator.canShare && !navigator.canShare({ files: [file] })) {
      return 'unsupported';
    }
    await navigator.share({
      title: `Recibo ${recibo.folio} · Chapultepec Voleibol`,
      text: buildWhatsAppReceiptText(recibo),
      files: [file],
    });
    return 'shared';
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return 'shared';
    }
    return 'unsupported';
  }
}
