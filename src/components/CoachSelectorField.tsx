import React from 'react';
import { Check } from 'lucide-react';
import {
  ENTRENADORES_CLUB,
  MAX_ENTRENADORES_ATLETA,
} from '../config/appConfig';
import type { EntrenadorClub } from '../types/volleymind';
import { normalizeEntrenadoresClub } from '../utils/volleyballHelpers';

interface CoachSelectorFieldProps {
  value: EntrenadorClub[];
  onChange: (next: EntrenadorClub[]) => void;
  label?: string;
  compact?: boolean;
  error?: string;
}

export const CoachSelectorField: React.FC<CoachSelectorFieldProps> = ({
  value,
  onChange,
  label = 'Nombre de tu entrenador',
  compact = false,
  error,
}) => {
  const selected = normalizeEntrenadoresClub(value);
  const limitReached = selected.length >= MAX_ENTRENADORES_ATLETA;

  const handleToggle = (coach: EntrenadorClub) => {
    if (selected.includes(coach)) {
      onChange(selected.filter((c) => c !== coach));
      return;
    }
    if (limitReached) return;
    onChange([...selected, coach]);
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          className={
            compact
              ? 'block text-xs font-semibold text-slate-700'
              : 'block text-sm font-semibold text-slate-800'
          }
        >
          {label}{' '}
          <span className="font-normal text-slate-500">
            (hasta {MAX_ENTRENADORES_ATLETA})
          </span>
        </span>
        <span className="font-mono text-xs font-semibold tabular-nums text-slate-600">
          {selected.length}/{MAX_ENTRENADORES_ATLETA} seleccionados
        </span>
      </div>

      <p className="mt-1 text-xs text-slate-500">
        {limitReached
          ? 'Límite de 2 entrenadores alcanzado. Toca uno seleccionado para cambiarlo.'
          : 'Puedes escoger uno o hasta dos entrenadores a la vez.'}
      </p>

      <div
        role="group"
        aria-label={label}
        className={`mt-2 grid grid-cols-1 sm:grid-cols-2 ${compact ? 'gap-2' : 'gap-2.5'}`}
      >
        {ENTRENADORES_CLUB.map((coach) => {
          const isSelected = selected.includes(coach);
          const isDisabled = !isSelected && limitReached;

          return (
            <button
              key={coach}
              type="button"
              disabled={isDisabled}
              aria-pressed={isSelected}
              onClick={() => handleToggle(coach)}
              className={`flex min-h-[44px] items-center justify-between gap-2.5 rounded-xl border px-3.5 py-2 text-left text-xs sm:text-sm font-semibold transition-colors ${
                isSelected
                  ? 'border-crimson-600 bg-crimson-50 text-crimson-700'
                  : isDisabled
                    ? 'border-slate-200 bg-slate-50 text-slate-400 cursor-not-allowed'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <span className="truncate">{coach}</span>
              <span
                aria-hidden="true"
                className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors ${
                  isSelected
                    ? 'border-crimson-600 bg-crimson-600 text-white'
                    : isDisabled
                      ? 'border-slate-200 bg-slate-100'
                      : 'border-slate-300 bg-white'
                }`}
              >
                {isSelected && <Check className="h-3.5 w-3.5" />}
              </span>
            </button>
          );
        })}
      </div>

      {error && (
        <p className="mt-1.5 text-xs font-medium text-rose-600">{error}</p>
      )}
    </div>
  );
};
