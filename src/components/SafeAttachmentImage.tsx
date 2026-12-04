import React, { useEffect, useState } from 'react';
import { Expand, ImageIcon, X } from 'lucide-react';
import { getImagenAdjuntaFromFirestore } from '../services/firestoreRepository';
import type { ImagenAdjunta } from '../types/volleymind';
import { isSafeImageDataUrl } from '../utils/imageUpload';

interface SafeAttachmentImageProps {
  imagenId?: string | null;
  titulo?: string;
  label?: string;
  compact?: boolean;
}

export const SafeAttachmentImage: React.FC<SafeAttachmentImageProps> = ({
  imagenId,
  titulo,
  label = 'Imagen adjunta',
  compact = false,
}) => {
  const [imagen, setImagen] = useState<ImagenAdjunta | null>(null);
  const [loading, setLoading] = useState(Boolean(imagenId));
  const [failed, setFailed] = useState(false);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);

  useEffect(() => {
    let active = true;
    if (!imagenId) {
      setImagen(null);
      setLoading(false);
      setFailed(false);
      return;
    }

    setLoading(true);
    setFailed(false);
    getImagenAdjuntaFromFirestore(imagenId)
      .then((res) => {
        if (!active) return;
        if (!res || !isSafeImageDataUrl(res.data_url)) {
          setFailed(true);
          setImagen(null);
        } else {
          setImagen(res);
        }
      })
      .catch(() => {
        if (!active) return;
        setFailed(true);
        setImagen(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [imagenId]);

  useEffect(() => {
    if (!isLightboxOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsLightboxOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isLightboxOpen]);

  if (!imagenId) return null;

  const altText = titulo?.trim() || label;

  if (loading) {
    return (
      <div
        className={`mt-2.5 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-3 text-xs text-slate-500 ${
          compact ? 'max-w-xs' : 'w-full'
        }`}
      >
        <ImageIcon className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
        <span>Cargando imagen...</span>
      </div>
    );
  }

  if (failed || !imagen) {
    return (
      <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs text-slate-500">
        <ImageIcon className="h-4 w-4 text-slate-400 shrink-0" aria-hidden="true" />
        <span>No se pudo cargar la imagen adjunta ({altText}).</span>
      </div>
    );
  }

  return (
    <>
      <figure
        className={`mt-2.5 overflow-hidden rounded-xl border border-slate-200 bg-white ${
          compact ? 'max-w-[260px]' : 'w-full'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={() => setIsLightboxOpen(true)}
          aria-label={`Ampliar imagen: ${altText}`}
          className="group relative block w-full overflow-hidden bg-slate-100 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-crimson-600"
        >
          <img
            src={imagen.data_url}
            alt={altText}
            referrerPolicy="no-referrer"
            loading="lazy"
            className={`w-full object-cover transition-transform duration-200 group-hover:scale-[1.01] ${
              compact ? 'max-h-40' : 'max-h-72 sm:max-h-80'
            }`}
          />
          <span className="absolute bottom-2 right-2 inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-charcoal-950/80 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
            <Expand className="h-3 w-3" aria-hidden="true" />
            <span>Ampliar</span>
          </span>
        </button>
        {titulo?.trim() && (
          <figcaption className="border-t border-slate-100 px-3 py-2 text-xs text-slate-600">
            {titulo.trim()}
          </figcaption>
        )}
      </figure>

      {isLightboxOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal-950/90 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label={altText}
          onClick={() => setIsLightboxOpen(false)}
        >
          <div
            className="relative flex max-h-[92vh] max-w-4xl flex-col items-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setIsLightboxOpen(false)}
              aria-label="Cerrar imagen ampliada"
              className="self-end inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-1.5 rounded-xl bg-white/15 px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/25 transition-colors"
            >
              <X className="h-4 w-4" aria-hidden="true" />
              <span>Cerrar</span>
            </button>

            <img
              src={imagen.data_url}
              alt={altText}
              referrerPolicy="no-referrer"
              className="max-h-[78vh] w-auto max-w-full rounded-xl border border-white/15 object-contain shadow-2xl"
            />

            {titulo?.trim() && (
              <p className="rounded-xl bg-charcoal-900/90 px-4 py-2 text-xs sm:text-sm font-medium text-white text-center">
                {titulo.trim()}
              </p>
            )}
          </div>
        </div>
      )}
    </>
  );
};
