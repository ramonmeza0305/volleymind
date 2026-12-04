import React, { useState } from 'react';
import { EyeOff, Play, ShieldCheck, Video } from 'lucide-react';
import { buildSafeYouTubeEmbedUrl } from '../utils/volleyballHelpers';

interface SafeYouTubePlayerProps {
  videoId?: string | null;
  titulo?: string;
  defaultExpanded?: boolean;
  label?: string;
}

export const SafeYouTubePlayer: React.FC<SafeYouTubePlayerProps> = ({
  videoId,
  titulo,
  defaultExpanded = false,
  label = 'Video técnico de apoyo',
}) => {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const embedUrl = buildSafeYouTubeEmbedUrl(videoId);

  if (!embedUrl) {
    return null;
  }

  const displayTitle = titulo?.trim() || label;

  return (
    <div className="mt-3 rounded-xl border border-slate-200 bg-white p-3.5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-xs font-bold text-charcoal-900">
            <Video
              className="h-4 w-4 text-crimson-600 shrink-0"
              aria-hidden="true"
            />
            <span className="truncate">{displayTitle}</span>
          </div>
          <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Reproductor seguro sin rastreo · Apto para menores</span>
          </p>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setIsExpanded((prev) => !prev);
          }}
          className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-charcoal-900 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-charcoal-800 whitespace-nowrap"
        >
          {isExpanded ? (
            <>
              <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Ocultar video</span>
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Ver video técnico</span>
            </>
          )}
        </button>
      </div>

      {isExpanded && (
        <div className="mt-3 overflow-hidden rounded-xl border border-slate-200 bg-charcoal-950">
          <div className="aspect-video w-full">
            <iframe
              src={embedUrl}
              title={displayTitle}
              className="h-full w-full border-0"
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        </div>
      )}
    </div>
  );
};
