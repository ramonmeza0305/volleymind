import React, { useState } from 'react';
import { Save, UserPlus, X } from 'lucide-react';
import { EQUIPOS_CLUB, POSICIONES_VOLEIBOL } from '../config/appConfig';
import type { UpsertBillingAthleteInput } from '../services/billingApi';
import type {
  BillingAthleteRecord,
  EntrenadorClub,
  EquipoChapultepec,
  PosicionVoleibol,
  RamaVoleibol,
} from '../types/volleymind';
import { normalizeEntrenadoresClub } from '../utils/volleyballHelpers';
import { CoachSelectorField } from './CoachSelectorField';

interface AdminAthleteFormModalProps {
  mode: 'create' | 'edit';
  initialAthlete?: BillingAthleteRecord | null;
  subtitle?: string;
  saving?: boolean;
  onClose: () => void;
  onSave: (payload: UpsertBillingAthleteInput, existingId?: string) => Promise<void>;
}

export const AdminAthleteFormModal: React.FC<AdminAthleteFormModalProps> = ({
  mode,
  initialAthlete,
  subtitle = 'Base de datos de atletas',
  saving = false,
  onClose,
  onSave,
}) => {
  const [nombre, setNombre] = useState(
    () => initialAthlete?.nombre_completo ?? ''
  );
  const [rama, setRama] = useState<RamaVoleibol | ''>(
    () => initialAthlete?.rama ?? 'Femenil'
  );
  const [equipo, setEquipo] = useState<EquipoChapultepec | ''>(
    () => initialAthlete?.equipo ?? ''
  );
  const [entrenadores, setEntrenadores] = useState<EntrenadorClub[]>(() =>
    normalizeEntrenadoresClub(initialAthlete?.entrenadores)
  );
  const [camiseta, setCamiseta] = useState(() =>
    initialAthlete && initialAthlete.numero_camiseta > 0
      ? String(initialAthlete.numero_camiseta)
      : ''
  );
  const [posicion, setPosicion] = useState<PosicionVoleibol | ''>(
    () => initialAthlete?.posicion_principal ?? ''
  );
  const [fechaNacimiento, setFechaNacimiento] = useState(
    () => initialAthlete?.fecha_nacimiento ?? ''
  );
  const [tutor, setTutor] = useState(() => initialAthlete?.nombre_tutor ?? '');
  const [telefono, setTelefono] = useState(
    () => initialAthlete?.telefono_tutor ?? ''
  );
  const [email, setEmail] = useState(() => initialAthlete?.email ?? '');
  const [localError, setLocalError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    const trimmedName = nombre.trim();
    if (trimmedName.length < 2) {
      setLocalError('Ingresa el nombre completo del atleta.');
      return;
    }

    const dorsalNum = camiseta.trim() ? Number(camiseta.trim()) : 0;
    if (!Number.isInteger(dorsalNum) || dorsalNum < 0 || dorsalNum > 99) {
      setLocalError('El dorsal debe ser un número entero entre 0 y 99.');
      return;
    }

    await onSave(
      {
        id: initialAthlete?.id,
        nombre_completo: trimmedName,
        rama,
        equipo,
        entrenadores,
        numero_camiseta: dorsalNum,
        posicion_principal: posicion,
        fecha_nacimiento: fechaNacimiento.trim(),
        nombre_tutor: tutor.trim(),
        telefono_tutor: telefono.trim(),
        email: email.trim(),
      },
      initialAthlete?.id
    );
  };

  const isEdit = mode === 'edit' && Boolean(initialAthlete);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="admin-athlete-form-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal-950/75 p-4 backdrop-blur-xs overflow-y-auto"
    >
      <div className="my-auto w-full max-w-xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-start justify-between gap-4 bg-charcoal-900 px-6 py-5 text-white border-b border-white/10">
          <div>
            <p className="text-xs font-semibold text-red-300">
              {subtitle}
            </p>
            <h2
              id="admin-athlete-form-title"
              className="mt-0.5 font-display text-2xl font-bold text-white"
            >
              {isEdit ? 'Editar ficha del atleta' : 'Registrar nuevo atleta'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar formulario de atleta"
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/5 text-slate-200 hover:bg-white/15 transition-colors"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="p-6 space-y-4 max-h-[78vh] overflow-y-auto"
        >
          <div>
            <label
              htmlFor="admin-athlete-name"
              className="block text-xs font-semibold text-slate-700"
            >
              Nombre completo del atleta
            </label>
            <input
              id="admin-athlete-name"
              type="text"
              required
              maxLength={120}
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej. Sofía Ramírez López"
              className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-charcoal-900 focus:border-crimson-600 focus:outline-none focus:ring-2 focus:ring-crimson-600/20"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label
                htmlFor="admin-athlete-rama"
                className="block text-xs font-semibold text-slate-700"
              >
                Rama
              </label>
              <select
                id="admin-athlete-rama"
                value={rama}
                onChange={(e) => setRama(e.target.value as RamaVoleibol | '')}
                className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-charcoal-900 focus:border-crimson-600 focus:outline-none focus:ring-2 focus:ring-crimson-600/20"
              >
                <option value="">Sin especificar</option>
                <option value="Femenil">Femenil</option>
                <option value="Varonil">Varonil</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="admin-athlete-equipo"
                className="block text-xs font-semibold text-slate-700"
              >
                Nombre del equipo
              </label>
              <select
                id="admin-athlete-equipo"
                value={equipo}
                onChange={(e) =>
                  setEquipo(e.target.value as EquipoChapultepec | '')
                }
                className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-charcoal-900 focus:border-crimson-600 focus:outline-none focus:ring-2 focus:ring-crimson-600/20"
              >
                <option value="">Sin asignar</option>
                {EQUIPOS_CLUB.map((eq) => (
                  <option key={eq} value={eq}>
                    {eq}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="admin-athlete-dorsal"
                className="block text-xs font-semibold text-slate-700"
              >
                Dorsal (0–99)
              </label>
              <input
                id="admin-athlete-dorsal"
                type="number"
                min={0}
                max={99}
                value={camiseta}
                onChange={(e) => setCamiseta(e.target.value)}
                placeholder="12"
                className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-mono tabular-nums text-charcoal-900 focus:border-crimson-600 focus:outline-none focus:ring-2 focus:ring-crimson-600/20"
              />
            </div>
          </div>

          <CoachSelectorField
            compact
            value={entrenadores}
            onChange={setEntrenadores}
            label="Nombre del entrenador"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="admin-athlete-posicion"
                className="block text-xs font-semibold text-slate-700"
              >
                Posición (opcional)
              </label>
              <select
                id="admin-athlete-posicion"
                value={posicion}
                onChange={(e) =>
                  setPosicion(e.target.value as PosicionVoleibol | '')
                }
                className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-charcoal-900 focus:border-crimson-600 focus:outline-none focus:ring-2 focus:ring-crimson-600/20"
              >
                <option value="">Sin especificar</option>
                {POSICIONES_VOLEIBOL.map((pos) => (
                  <option key={pos} value={pos}>
                    {pos}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="admin-athlete-birthdate"
                className="block text-xs font-semibold text-slate-700"
              >
                Fecha de nacimiento (opcional)
              </label>
              <input
                id="admin-athlete-birthdate"
                type="date"
                value={fechaNacimiento}
                onChange={(e) => setFechaNacimiento(e.target.value)}
                className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-mono tabular-nums text-charcoal-900 focus:border-crimson-600 focus:outline-none focus:ring-2 focus:ring-crimson-600/20"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="admin-athlete-tutor"
                className="block text-xs font-semibold text-slate-700"
              >
                Nombre del tutor (opcional)
              </label>
              <input
                id="admin-athlete-tutor"
                type="text"
                maxLength={120}
                value={tutor}
                onChange={(e) => setTutor(e.target.value)}
                placeholder="Padre, madre o tutor"
                className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-charcoal-900 focus:border-crimson-600 focus:outline-none focus:ring-2 focus:ring-crimson-600/20"
              />
            </div>

            <div>
              <label
                htmlFor="admin-athlete-phone"
                className="block text-xs font-semibold text-slate-700"
              >
                Teléfono WhatsApp
              </label>
              <input
                id="admin-athlete-phone"
                type="tel"
                maxLength={20}
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                placeholder="5512345678"
                className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-mono tabular-nums text-charcoal-900 focus:border-crimson-600 focus:outline-none focus:ring-2 focus:ring-crimson-600/20"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="admin-athlete-email"
              className="block text-xs font-semibold text-slate-700"
            >
              Correo electrónico (opcional)
            </label>
            <input
              id="admin-athlete-email"
              type="email"
              maxLength={160}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="atleta@ejemplo.com"
              className="mt-1 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm text-charcoal-900 focus:border-crimson-600 focus:outline-none focus:ring-2 focus:ring-crimson-600/20"
            />
          </div>

          {localError && (
            <p
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-700"
            >
              {localError}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-crimson-600 px-5 py-2 text-xs sm:text-sm font-bold text-white hover:bg-crimson-700 transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              {isEdit ? (
                <Save className="h-4 w-4" aria-hidden="true" />
              ) : (
                <UserPlus className="h-4 w-4" aria-hidden="true" />
              )}
              <span>
                {saving
                  ? 'Guardando...'
                  : isEdit
                    ? 'Guardar cambios'
                    : 'Registrar atleta'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
