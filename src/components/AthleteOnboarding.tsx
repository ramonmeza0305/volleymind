import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import {
  EQUIPOS_CLUB,
  POSICIONES_VOLEIBOL,
  RAMAS_VOLEIBOL,
} from '../config/appConfig';
import type { UpdateAtletaPerfilInput } from '../services/firestoreRepository';
import type {
  EntrenadorClub,
  EquipoChapultepec,
  PosicionVoleibol,
  RamaVoleibol,
  Usuario,
} from '../types/volleymind';
import {
  calcularCategoria,
  calcularEdad,
  formatEquipoLabel,
  formatRamaLabel,
  normalizeEntrenadoresClub,
  sanitizePhoneDigits,
} from '../utils/volleyballHelpers';
import { CoachSelectorField } from './CoachSelectorField';

interface AthleteOnboardingProps {
  mode: 'create' | 'edit';
  initialData?: Usuario;
  onSubmit: (data: UpdateAtletaPerfilInput) => void;
  onCancel?: () => void;
}

export const AthleteOnboarding: React.FC<AthleteOnboardingProps> = ({
  mode,
  initialData,
  onSubmit,
  onCancel,
}) => {
  const [step, setStep] = useState<1 | 2>(1);
  const [nombreCompleto, setNombreCompleto] = useState(
    initialData?.nombre_completo ?? ''
  );
  const [rama, setRama] = useState<RamaVoleibol | ''>(
    initialData?.rama ?? ''
  );
  const [equipo, setEquipo] = useState<EquipoChapultepec | ''>(
    initialData?.equipo ?? ''
  );
  const [entrenadores, setEntrenadores] = useState<EntrenadorClub[]>(() =>
    normalizeEntrenadoresClub(initialData?.entrenadores)
  );
  const [fechaNacimiento, setFechaNacimiento] = useState(
    initialData?.fecha_nacimiento ?? '2011-06-15'
  );
  const [numeroCamiseta, setNumeroCamiseta] = useState(
    initialData?.numero_camiseta ? String(initialData.numero_camiseta) : '10'
  );
  const [posicion, setPosicion] = useState<PosicionVoleibol>(
    initialData?.posicion_principal ?? 'Punta'
  );
  const [estaturaCm, setEstaturaCm] = useState(
    initialData?.estatura_cm ? String(initialData.estatura_cm) : '170'
  );
  const [alcanceAtaqueCm, setAlcanceAtaqueCm] = useState(
    initialData?.alcance_ataque_cm
      ? String(initialData.alcance_ataque_cm)
      : '275'
  );

  const [nombreTutor, setNombreTutor] = useState(
    initialData?.nombre_tutor ?? ''
  );
  const [telefonoTutor, setTelefonoTutor] = useState(
    initialData?.telefono_tutor ?? ''
  );
  const [consentimiento, setConsentimiento] = useState(
    initialData?.consentimiento_datos ?? false
  );

  const [errors, setErrors] = useState<Record<string, string>>({});

  const edadCalculada = useMemo(
    () => calcularEdad(fechaNacimiento),
    [fechaNacimiento]
  );
  const categoriaCalculada = useMemo(
    () => calcularCategoria(fechaNacimiento),
    [fechaNacimiento]
  );

  const validateStep1 = (): boolean => {
    const nextErrors: Record<string, string> = {};
    if (nombreCompleto.trim().length < 3) {
      nextErrors.nombreCompleto = 'Ingresa el nombre completo del atleta.';
    }
    if (rama !== 'Femenil' && rama !== 'Varonil') {
      nextErrors.rama = 'Selecciona la rama deportiva (Femenil o Varonil).';
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaNacimiento)) {
      nextErrors.fechaNacimiento = 'Selecciona una fecha de nacimiento válida.';
    } else if (edadCalculada < 10 || edadCalculada > 21) {
      nextErrors.fechaNacimiento =
        'La edad debe estar dentro del rango juvenil formativo (12 a 19 años).';
    }
    const dorsal = Number(numeroCamiseta);
    if (!Number.isInteger(dorsal) || dorsal < 1 || dorsal > 99) {
      nextErrors.numeroCamiseta = 'Ingresa un dorsal entre 1 y 99.';
    }
    const estatura = Number(estaturaCm);
    if (Number.isNaN(estatura) || estatura < 120 || estatura > 225) {
      nextErrors.estaturaCm = 'Estatura válida entre 120 y 225 cm.';
    }
    const alcance = Number(alcanceAtaqueCm);
    if (Number.isNaN(alcance) || alcance < 160 || alcance > 370) {
      nextErrors.alcanceAtaqueCm = 'Alcance válido entre 160 y 370 cm.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const validateStep2 = (): boolean => {
    const nextErrors: Record<string, string> = {};
    if (nombreTutor.trim().length < 3) {
      nextErrors.nombreTutor = 'Ingresa el nombre del padre, madre o tutor.';
    }
    const digits = sanitizePhoneDigits(telefonoTutor);
    if (digits.length < 8 || digits.length > 15) {
      nextErrors.telefonoTutor =
        'Ingresa un número telefónico válido (8 a 15 dígitos numéricos).';
    }
    if (!consentimiento) {
      nextErrors.consentimiento =
        'Es obligatorio aceptar el consentimiento de privacidad para menores de edad.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleNextStep = () => {
    if (validateStep1()) {
      setStep(2);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (step === 1) {
      handleNextStep();
      return;
    }
    if (!validateStep2()) return;

    onSubmit({
      nombre_completo: nombreCompleto.trim(),
      rama: rama === 'Femenil' || rama === 'Varonil' ? rama : undefined,
      equipo: equipo || '',
      entrenadores,
      fecha_nacimiento: fechaNacimiento,
      numero_camiseta: Number(numeroCamiseta),
      posicion_principal: posicion,
      estatura_cm: Number(estaturaCm),
      alcance_ataque_cm: Number(alcanceAtaqueCm),
      nombre_tutor: nombreTutor.trim(),
      telefono_tutor: sanitizePhoneDigits(telefonoTutor),
      consentimiento_datos: consentimiento,
    });
  };

  return (
    <div className="mx-auto max-w-2xl">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-8">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-5">
          <div>
            <p className="text-xs font-semibold tracking-wide text-crimson-600">
              {mode === 'create'
                ? 'Registro inicial del deportista'
                : 'Expediente del deportista'}
            </p>
            <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-charcoal-900">
              {mode === 'create'
                ? 'Completa tu ficha deportiva'
                : 'Actualizar ficha y tutor'}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Esta información es privada y solo será visible para ti y el
              Entrenador en Jefe.
            </p>
          </div>
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[44px] rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              Cancelar
            </button>
          )}
        </div>

        {/* Progress Stepper */}
        <div className="mt-5 grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => setStep(1)}
            className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs sm:text-sm font-semibold transition-colors ${
              step === 1
                ? 'border-charcoal-900 bg-charcoal-900 text-white'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <UserCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>1. Datos Deportivos</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (validateStep1()) setStep(2);
            }}
            className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs sm:text-sm font-semibold transition-colors ${
              step === 2
                ? 'border-charcoal-900 bg-charcoal-900 text-white'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
            }`}
          >
            <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>2. Seguridad y Tutor</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
          {step === 1 ? (
            <>
              <div>
                <label
                  htmlFor="vm-nombre"
                  className="block text-sm font-semibold text-slate-800"
                >
                  Nombre completo
                </label>
                <input
                  id="vm-nombre"
                  type="text"
                  maxLength={120}
                  value={nombreCompleto}
                  onChange={(e) => setNombreCompleto(e.target.value)}
                  placeholder="Ej. Sofía Morales Vega"
                  className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-charcoal-900 focus:outline-none"
                />
                {errors.nombreCompleto && (
                  <p className="mt-1 text-xs font-medium text-rose-600">
                    {errors.nombreCompleto}
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="block text-sm font-semibold text-slate-800">
                    Rama
                  </span>
                  {!rama && (
                    <span className="text-xs font-semibold text-amber-700">
                      Estado actual: {formatRamaLabel(initialData?.rama)}
                    </span>
                  )}
                </div>
                <div className="mt-2 grid grid-cols-2 gap-3">
                  {RAMAS_VOLEIBOL.map((opcion) => (
                    <button
                      key={opcion}
                      type="button"
                      onClick={() => {
                        setRama(opcion);
                        setErrors((prev) => {
                          if (!prev.rama) return prev;
                          const { rama: _removed, ...rest } = prev;
                          return rest;
                        });
                      }}
                      aria-pressed={rama === opcion}
                      className={`min-h-[44px] rounded-xl border px-4 py-2 text-sm font-semibold transition-colors ${
                        rama === opcion
                          ? 'border-crimson-600 bg-crimson-50 text-crimson-700'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      Rama {opcion}
                    </button>
                  ))}
                </div>
                {errors.rama && (
                  <p className="mt-1 text-xs font-medium text-rose-600">
                    {errors.rama}
                  </p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="vm-equipo"
                    className="block text-sm font-semibold text-slate-800"
                  >
                    Nombre del equipo{' '}
                    <span className="font-normal text-slate-500">
                      (opcional)
                    </span>
                  </label>
                  {!equipo && (
                    <span className="text-xs font-medium text-slate-500">
                      {formatEquipoLabel(initialData?.equipo)}
                    </span>
                  )}
                </div>
                <select
                  id="vm-equipo"
                  value={equipo}
                  onChange={(e) =>
                    setEquipo(e.target.value as EquipoChapultepec | '')
                  }
                  className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-charcoal-900 focus:outline-none"
                >
                  <option value="">Sin asignar (elegir después)</option>
                  {EQUIPOS_CLUB.map((eq) => (
                    <option key={eq} value={eq}>
                      {eq}
                    </option>
                  ))}
                </select>
              </div>

              <CoachSelectorField
                value={entrenadores}
                onChange={setEntrenadores}
                label="Nombre de tu entrenador"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="vm-nacimiento"
                    className="block text-sm font-semibold text-slate-800"
                  >
                    Fecha de nacimiento
                  </label>
                  <input
                    id="vm-nacimiento"
                    type="date"
                    value={fechaNacimiento}
                    onChange={(e) => setFechaNacimiento(e.target.value)}
                    className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 font-mono tabular-nums focus:border-charcoal-900 focus:outline-none"
                  />
                  <p className="mt-1.5 text-xs text-slate-600 tabular-nums">
                    Categoría asignada:{' '}
                    <strong className="text-charcoal-900">
                      {categoriaCalculada}
                    </strong>{' '}
                    · {edadCalculada} años
                  </p>
                  {errors.fechaNacimiento && (
                    <p className="mt-1 text-xs font-medium text-rose-600">
                      {errors.fechaNacimiento}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="vm-dorsal"
                    className="block text-sm font-semibold text-slate-800"
                  >
                    Número de camiseta
                  </label>
                  <input
                    id="vm-dorsal"
                    type="number"
                    min={1}
                    max={99}
                    value={numeroCamiseta}
                    onChange={(e) => setNumeroCamiseta(e.target.value)}
                    className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 font-mono tabular-nums focus:border-charcoal-900 focus:outline-none"
                  />
                  {errors.numeroCamiseta && (
                    <p className="mt-1 text-xs font-medium text-rose-600">
                      {errors.numeroCamiseta}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <span className="block text-sm font-semibold text-slate-800">
                  Posición principal
                </span>
                <div className="mt-2 grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {POSICIONES_VOLEIBOL.map((pos) => (
                    <button
                      key={pos}
                      type="button"
                      onClick={() => setPosicion(pos)}
                      className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs sm:text-sm font-semibold transition-colors ${
                        posicion === pos
                          ? 'border-crimson-600 bg-crimson-50 text-crimson-700'
                          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {pos}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="vm-estatura"
                    className="block text-sm font-semibold text-slate-800"
                  >
                    Estatura (cm)
                  </label>
                  <input
                    id="vm-estatura"
                    type="number"
                    min={120}
                    max={225}
                    value={estaturaCm}
                    onChange={(e) => setEstaturaCm(e.target.value)}
                    className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 font-mono tabular-nums focus:border-charcoal-900 focus:outline-none"
                  />
                  {errors.estaturaCm && (
                    <p className="mt-1 text-xs font-medium text-rose-600">
                      {errors.estaturaCm}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="vm-alcance"
                    className="block text-sm font-semibold text-slate-800"
                  >
                    Alcance de ataque (cm)
                  </label>
                  <input
                    id="vm-alcance"
                    type="number"
                    min={160}
                    max={370}
                    value={alcanceAtaqueCm}
                    onChange={(e) => setAlcanceAtaqueCm(e.target.value)}
                    className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 font-mono tabular-nums focus:border-charcoal-900 focus:outline-none"
                  />
                  {errors.alcanceAtaqueCm && (
                    <p className="mt-1 text-xs font-medium text-rose-600">
                      {errors.alcanceAtaqueCm}
                    </p>
                  )}
                </div>
              </div>

              <div className="pt-2 flex justify-end">
                <button
                  type="button"
                  onClick={handleNextStep}
                  className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-charcoal-900 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-charcoal-800"
                >
                  <span>Continuar a Seguridad</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs sm:text-sm text-slate-700">
                Contacto de emergencia exclusivo para el Entrenador en Jefe en
                caso de lesión, fatiga extrema o alerta de bienestar.
              </div>

              <div>
                <label
                  htmlFor="vm-tutor"
                  className="block text-sm font-semibold text-slate-800"
                >
                  Nombre completo del padre, madre o tutor
                </label>
                <input
                  id="vm-tutor"
                  type="text"
                  maxLength={120}
                  value={nombreTutor}
                  onChange={(e) => setNombreTutor(e.target.value)}
                  placeholder="Ej. Laura Vega Navarro"
                  className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-charcoal-900 focus:outline-none"
                />
                {errors.nombreTutor && (
                  <p className="mt-1 text-xs font-medium text-rose-600">
                    {errors.nombreTutor}
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="vm-telefono"
                  className="block text-sm font-semibold text-slate-800"
                >
                  Teléfono del tutor (solo números, con código de país o área)
                </label>
                <input
                  id="vm-telefono"
                  type="tel"
                  inputMode="numeric"
                  maxLength={20}
                  value={telefonoTutor}
                  onChange={(e) =>
                    setTelefonoTutor(e.target.value.replace(/[^\d+\s-]/g, ''))
                  }
                  placeholder="Ej. 525548921034"
                  className="mt-1.5 w-full min-h-[44px] rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 font-mono tabular-nums focus:border-charcoal-900 focus:outline-none"
                />
                {errors.telefonoTutor && (
                  <p className="mt-1 text-xs font-medium text-rose-600">
                    {errors.telefonoTutor}
                  </p>
                )}
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <label className="flex items-start gap-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentimiento}
                    onChange={(e) => setConsentimiento(e.target.checked)}
                    className="mt-0.5 h-5 w-5 rounded border-slate-300 text-crimson-600 focus:ring-crimson-500 shrink-0"
                  />
                  <span className="text-xs sm:text-sm leading-relaxed text-slate-700">
                    <strong>Consentimiento de uso deportivo para menores:</strong>{' '}
                    Autorizo que estos datos físicos y diarios de entrenamiento
                    sean tratados en un entorno cerrado exclusivamente con fines
                    formativos y de prevención de lesiones por el Entrenador en
                    Jefe de Chapultepec Voleibol.
                  </span>
                </label>
                {errors.consentimiento && (
                  <p className="mt-2 text-xs font-medium text-rose-600">
                    {errors.consentimiento}
                  </p>
                )}
              </div>

              <div className="pt-2 flex flex-col-reverse sm:flex-row items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Volver al Paso 1</span>
                </button>
                <button
                  type="submit"
                  className="inline-flex min-h-[48px] w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-crimson-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-crimson-700"
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>
                    {mode === 'create'
                      ? 'Finalizar registro'
                      : 'Guardar cambios'}
                  </span>
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
};
