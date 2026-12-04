import type { ImagenMimeType } from '../types/volleymind';

export interface CompressedImagePayload {
  dataUrl: string;
  mimeType: ImagenMimeType;
  ancho: number;
  alto: number;
}

const MAX_DATA_URL_LENGTH = 270000;
const MAX_INPUT_BYTES = 20 * 1024 * 1024;
const SAFE_DATA_URL_REGEX =
  /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/=]+$/;

export function isSafeImageDataUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  if (url.length < 30 || url.length > 280000) return false;
  return SAFE_DATA_URL_REGEX.test(url);
}

async function decodeImageDimensions(
  file: File
): Promise<{
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        draw: (ctx, w, h) => ctx.drawImage(bitmap, 0, 0, w, h),
        width: bitmap.width,
        height: bitmap.height,
        cleanup: () => bitmap.close(),
      };
    } catch {
      // Fall back to HTMLImageElement decoding below
    }
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () =>
        reject(new Error('No se pudo leer el archivo de imagen seleccionado.'));
      el.src = objectUrl;
    });

    return {
      draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
      width: img.naturalWidth || img.width,
      height: img.naturalHeight || img.height,
      cleanup: () => URL.revokeObjectURL(objectUrl),
    };
  } catch (err) {
    URL.revokeObjectURL(objectUrl);
    throw err;
  }
}

function encodeCanvas(
  canvas: HTMLCanvasElement,
  mimeType: ImagenMimeType,
  quality: number
): { dataUrl: string; mimeType: ImagenMimeType } {
  const dataUrl = canvas.toDataURL(mimeType, quality);
  if (
    mimeType === 'image/webp' &&
    dataUrl.startsWith('data:image/webp;base64,')
  ) {
    return { dataUrl, mimeType: 'image/webp' };
  }
  const jpegUrl = canvas.toDataURL('image/jpeg', quality);
  return { dataUrl: jpegUrl, mimeType: 'image/jpeg' };
}

export async function compressImageFile(
  file: File
): Promise<CompressedImagePayload> {
  if (!file.type || !file.type.startsWith('image/')) {
    throw new Error('Selecciona un archivo de imagen válido (JPG, PNG o WebP).');
  }
  if (file.size > MAX_INPUT_BYTES) {
    throw new Error('La imagen es demasiado pesada (máximo 20 MB antes de comprimir).');
  }

  const decoded = await decodeImageDimensions(file);
  try {
    if (decoded.width <= 0 || decoded.height <= 0) {
      throw new Error('La imagen no tiene dimensiones válidas.');
    }

    const attempts: { maxDim: number; qualities: number[] }[] = [
      { maxDim: 1280, qualities: [0.84, 0.72, 0.6] },
      { maxDim: 960, qualities: [0.68, 0.54] },
      { maxDim: 720, qualities: [0.52, 0.4] },
    ];

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('El navegador no pudo procesar la imagen.');
    }

    for (const attempt of attempts) {
      const scale = Math.min(
        1,
        attempt.maxDim / Math.max(decoded.width, decoded.height)
      );
      const targetW = Math.max(1, Math.min(2048, Math.round(decoded.width * scale)));
      const targetH = Math.max(1, Math.min(2048, Math.round(decoded.height * scale)));

      canvas.width = targetW;
      canvas.height = targetH;
      ctx.clearRect(0, 0, targetW, targetH);
      decoded.draw(ctx, targetW, targetH);

      for (const quality of attempt.qualities) {
        const encoded = encodeCanvas(canvas, 'image/webp', quality);
        if (
          encoded.dataUrl.length <= MAX_DATA_URL_LENGTH &&
          isSafeImageDataUrl(encoded.dataUrl)
        ) {
          return {
            dataUrl: encoded.dataUrl,
            mimeType: encoded.mimeType,
            ancho: targetW,
            alto: targetH,
          };
        }
      }
    }

    throw new Error(
      'No se pudo comprimir la imagen lo suficiente. Prueba con otra foto más ligera.'
    );
  } finally {
    decoded.cleanup();
  }
}
