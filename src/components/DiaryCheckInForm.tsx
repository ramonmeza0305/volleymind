import React, { useState } from 'react';
import { Check, Dumbbell, Trophy } from 'lucide-react';
import {
  APP_CONFIG,
  ESTADOS_ANIMO,
  NIVELES_DOLOR,
  OPCIONES_CUMPLIO_META,
} from '../config/appConfig';
import type { CreateDiarioInput } from '../services/firestoreRepository';
import type { CumplioMeta, TipoSesion } from '../types/volleymind';
import { getRpeDescriptor, getTodayISO } from '../utils/volleyballHelpers';

interface DiaryCheckInFormProps {
  atletaId: string;
  atletaNombre: string;
  onSave: (input: CreateDiarioInput) => void;
  onCancel: () => void;
}

export const DiaryCheckInForm: React.FC<DiaryCheckInFormProps> = ({
  atletaId,
  atletaNombre,
  onSave,
  onCancel,
}) => {
  const [fecha, setFecha] = useState(getTodayISO());
  const [tipoSesion, setTipoSesion] = useState<TipoSesion>('Entrenamiento');
  const [estadoAnimo, setEstadoAnimo] = useState<number>(4);
  const [nivelDolor, setNivelDolor] = useState<number>(2);
  const [rpe, setRpe] = useState<number>(6);
  const [cumplioMeta, setCumplioMeta] = useState<CumplioMeta>('Sí');
  const [notaPositiva, setNotaPositiva] = useState('');
  const [notaMejora, setNotaMejora] = useState('');
  const [error, setError] = useState('');

  const dolorInfo =
    NIVELES_DOLOR.find((n) => n.value === nivelDolor) ?? NIVELES_DOLOR[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) {
      setError('Selecciona una fecha válida para el registro.');
      return;
    }
    if (!notaPositiva.trim() && !notaMejora.trim()) {
      setError(
        'Escribe al menos una breve reflexión sobre qué hiciste bien o qué te costó trabajo.'
      );
      return;
    }
    setError('');
    onSave({
      atleta_id: atletaId,
      fecha,
      tipo_sesion: tipoSesion,
      estado_animo: estadoAnimo,
      nivel_dolor_fisico: nivelDolor,
      esfuerzo_percibido_rpe: rpe,
      cumplio_meta_proceso: cumplioMeta,
      nota_positiva: notaPositiva.trim(),
      nota_mejora: notaMejora.trim(),
    });
  };

  return (
    <div className="mx-auto max-w-2xl pb-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-7">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <p className="text-xs font-semibold text-crimson-600">
              Check-in rápido post-sesión
            </p>
            <h1 className="mt-0.5 font-display text-2xl sm:text-3xl font-bold text-charcoal-900">
              Diario de {atletaNombre.split(' ')[0]}
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-600">
              Toma menos de 60 segundos. Tus respuestas llegan en privado al
              Entrenador en Jefe.
            </p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="min-h-[44px] rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            Volver
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-6">
          {/* Tipo de sesión y Fecha */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <span className="block text-sm font-semibold text-slate-800 mb-2">
                Tipo de sesión
              </span>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setTipoSesion('Entrenamiento')}
                  className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors ${
                    tipoSesion === 'Entrenamiento'
                      ? 'border-charcoal-900 bg-charcoal-900 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Dumbbell className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Entrenamiento</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTipoSesion('Partido')}
                  className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition-colors ${
                    tipoSesion === 'Partido'
                      ? 'border-crimson-600 bg-crimson-600 text-white'
                      : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <Trophy className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Partido</span>
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="vm-diario-fecha"
                className="block text-sm font-semibold text-slate-800 mb-2"
              >
                Fecha
              </label>
              <input
                id="vm-diario-fecha"
                type="date"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                className="w-full min-h-[48px] rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:border-charcoal-900 focus:outline-none"
              />
            </div>
          </div>

          {/* Estado de ánimo (1-5 con emojis interactivos) */}
          <div>
            <span className="block text-sm font-semibold text-slate-800 mb-2">
              ¿Cómo te sentiste emocionalmente hoy?
            </span>
            <div className="grid grid-cols-5 gap-2">
              {ESTADOS_ANIMO.map((item) => {
                const active = estadoAnimo === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setEstadoAnimo(item.value)}
                    className={`flex flex-col items-center justify-center min-h-[68px] rounded-xl border p-2 transition-all ${
                      active
                        ? 'border-charcoal-900 bg-charcoal-900 text-white shadow-sm scale-[1.02]'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span className="text-2xl leading-none" aria-hidden="true">
                      {item.emoji}
                    </span>
                    <span className="mt-1.5 text-[11px] font-medium leading-tight text-center">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Nivel de dolor / fatiga física (Slider 1-5 verde a rojo) */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <label
                htmlFor="vm-dolor-slider"
                className="text-sm font-semibold text-slate-800"
              >
                Nivel de dolor o fatiga física
              </label>
              <span
                className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-xs font-semibold tabular-nums ${dolorInfo.bgClass} ${dolorInfo.colorClass}`}
              >
                {nivelDolor}/5 · {dolorInfo.label}
              </span>
            </div>

            <input
              id="vm-dolor-slider"
              type="range"
              min={1}
              max={5}
              step={1}
              value={nivelDolor}
              onChange={(e) => setNivelDolor(Number(e.target.value))}
              style={{
                background:
                  'linear-gradient(90deg, #10b981 0%, #84cc16 25%, #f59e0b 50%, #f97316 75%, #ef4444 100%)',
              }}
              className="vm-slider w-full cursor-pointer"
            />

            <div className="mt-2.5 grid grid-cols-5 gap-1.5">
              {NIVELES_DOLOR.map((n) => (
                <button
                  key={n.value}
                  type="button"
                  onClick={() => setNivelDolor(n.value)}
                  className={`min-h-[36px] rounded-lg text-xs font-mono font-semibold tabular-nums transition-colors ${
                    nivelDolor === n.value
                      ? 'bg-charcoal-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {n.value}
                </button>
              ))}
            </div>
          </div>

          {/* Esfuerzo percibido RPE (Slider 1-10) */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
              <label
                htmlFor="vm-rpe-slider"
                className="text-sm font-semibold text-slate-800"
              >
                Esfuerzo percibido (RPE)
              </label>
              <span className="text-xs font-semibold text-charcoal-900 tabular-nums">
                {rpe}/10 · {getRpeDescriptor(rpe)}
              </span>
            </div>

            <input
              id="vm-rpe-slider"
              type="range"
              min={1}
              max={10}
              step={1}
              value={rpe}
              onChange={(e) => setRpe(Number(e.target.value))}
              style={{
                background: `linear-gradient(90deg, #111318 0%, #c81e1e ${((rpe - 1) / 9) * 100}%, #e2e8f0 ${((rpe - 1) / 9) * 100}%)`,
              }}
              className="vm-slider w-full cursor-pointer"
            />

            <div className="mt-2 flex justify-between text-[11px] font-mono tabular-nums text-slate-500">
              <span>1 (Muy suave)</span>
              <span>5 (Moderado)</span>
              <span>10 (Máximo)</span>
            </div>
          </div>

          {/* ¿Cumpliste tu meta de proceso hoy? */}
          <div>
            <span className="block text-sm font-semibold text-slate-800 mb-2">
              ¿Cumpliste tu meta de proceso hoy?
            </span>
            <div className="grid grid-cols-3 gap-2.5">
              {OPCIONES_CUMPLIO_META.map((opcion) => {
                const active = cumplioMeta === opcion;
                return (
                  <button
                    key={opcion}
                    type="button"
                    onClick={() => setCumplioMeta(opcion)}
                    className={`min-h-[48px] rounded-xl border px-3 py-2.5 text-sm font-semibold transition-colors ${
                      active
                        ? 'border-crimson-600 bg-crimson-600 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {opcion}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Reflexiones breves (máx 200 caracteres) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="vm-bien"
                  className="text-sm font-semibold text-slate-800"
                >
                  ¿Qué hice bien hoy?
                </label>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  {notaPositiva.length}/{APP_CONFIG.maxNoteLength}
                </span>
              </div>
              <textarea
                id="vm-bien"
                rows={3}
                maxLength={APP_CONFIG.maxNoteLength}
                value={notaPositiva}
                onChange={(e) => setNotaPositiva(e.target.value)}
                placeholder="Ej. Mantuve la postura baja en defensa y comuniqué cada recepción."
                className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 focus:border-charcoal-900 focus:outline-none resize-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="vm-mejora"
                  className="text-sm font-semibold text-slate-800"
                >
                  ¿Qué me costó trabajo?
                </label>
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  {notaMejora.length}/{APP_CONFIG.maxNoteLength}
                </span>
              </div>
              <textarea
                id="vm-mejora"
                rows={3}
                maxLength={APP_CONFIG.maxNoteLength}
                value={notaMejora}
                onChange={(e) => setNotaMejora(e.target.value)}
                placeholder="Ej. Me apresuré en el último paso del ataque tras recepción alta."
                className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm text-slate-900 focus:border-charcoal-900 focus:outline-none resize-none"
              />
            </div>
          </div>

          {error && (
            <p className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </p>
          )}

          <div className="flex flex-col-reverse sm:flex-row justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onCancel}
              className="min-h-[48px] rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-crimson-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-crimson-700"
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>Guardar Check-in del Día</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
