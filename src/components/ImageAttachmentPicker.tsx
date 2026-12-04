import React, { useId, useRef, useState } from 'react';
import { ImagePlus, Trash2, Upload } from 'lucide-react';
import {
  compressImageFile,
  type CompressedImagePayload,
} from '../utils/imageUpload';
import { SafeAttachmentImage } from './SafeAttachmentImage';

interface ImageAttachmentPickerProps {
  existingImagenId: string;
  nuevoArchivo: CompressedImagePayload | null;
  tituloDraft: string;
  label?: string;
  onChangeArchivo: (archivo: CompressedImagePayload | null) => void;
  onChangeTitulo: (titulo: string) => void;
  onClearAll: () => void;
}

export const ImageAttachmentPicker: React.FC<ImageAttachmentPickerProps> = ({
  existingImagenId,
  nuevoArchivo,
  tituloDraft,
  label = 'Imagen o diagrama de apoyo (opcional)',
  onChangeArchivo,
  onChangeTitulo,
  onClearAll,
}) => {
  const inputId = useId();
  const titleId = useId();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const hasImage = Boolean(nuevoArchivo || existingImagenId);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setErrorMsg('');
    setIsProcessing(true);
    try {
      const compressed = await compressImageFile(file);
      onChangeArchivo(compressed);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'No se pudo procesar la imagen seleccionada.'
      );
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ImagePlus
            className="h-4 w-4 text-crimson-600 shrink-0"
            aria-hidden="true"
          />
          <span className="text-sm font-semibold text-slate-800">{label}</span>
        </div>

        {hasImage && (
          <button
            type="button"
            onClick={() => {
              setErrorMsg('');
              onClearAll();
            }}
            className="inline-flex min-h-[36px] items-center gap-1 text-xs font-semibold text-rose-700 hover:underline"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Quitar imagen</span>
          </button>
        )}
      </div>

      <input
        ref={fileInputRef}
        id={inputId}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/*"
        onChange={handleFileChange}
        className="sr-only"
      />

      <div className="flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          disabled={isProcessing}
          onClick={() => fileInputRef.current?.click()}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-charcoal-900 transition-colors hover:bg-slate-100 disabled:opacity-60"
        >
          <Upload className="h-4 w-4 text-crimson-600 shrink-0" aria-hidden="true" />
          <span>
            {isProcessing
              ? 'Optimizando imagen...'
              : hasImage
                ? 'Cambiar imagen'
                : 'Subir foto o captura'}
          </span>
        </button>

        <span className="text-[11px] text-slate-500">
          JPG, PNG o WebP · Se optimiza automáticamente
        </span>
      </div>

      {errorMsg && (
        <p className="text-xs font-medium text-rose-600" role="alert">
          {errorMsg}
        </p>
      )}

      {nuevoArchivo ? (
        <div className="space-y-2.5">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
            <img
              src={nuevoArchivo.dataUrl}
              alt={tituloDraft.trim() || 'Vista previa de imagen seleccionada'}
              referrerPolicy="no-referrer"
              className="max-h-56 w-full object-cover bg-slate-100"
            />
          </div>
          <p className="text-[11px] text-emerald-700 font-medium tabular-nums">
            Lista para guardar ({nuevoArchivo.ancho} × {nuevoArchivo.alto} px)
          </p>
        </div>
      ) : existingImagenId ? (
        <SafeAttachmentImage
          imagenId={existingImagenId}
          titulo={tituloDraft}
          label="Imagen actual"
          compact
        />
      ) : null}

      {hasImage && (
        <div>
          <div className="flex items-center justify-between mb-1">
            <label
              htmlFor={titleId}
              className="block text-xs font-semibold text-slate-800"
            >
              Pie de foto o nota breve (opcional)
            </label>
            <span className="text-[11px] font-mono tabular-nums text-slate-500">
              {tituloDraft.length}/120
            </span>
          </div>
          <input
            id={titleId}
            type="text"
            maxLength={120}
            value={tituloDraft}
            onChange={(e) => onChangeTitulo(e.target.value)}
            placeholder="Ej. Ubicación en rotación 1 o horario de torneo"
            className="w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs sm:text-sm text-slate-900 focus:border-charcoal-900 focus:outline-none"
          />
        </div>
      )}
    </div>
  );
};
