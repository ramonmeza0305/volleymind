import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Dumbbell,
  Flame,
  MinusCircle,
  Smile,
  Trophy,
  XCircle,
} from 'lucide-react';
import { ESTADOS_ANIMO, NIVELES_DOLOR } from '../config/appConfig';
import type { CumplioMeta, DiarioEntrada } from '../types/volleymind';
import { formatDiaMes, formatFechaCorta, getRpeDescriptor } from '../utils/volleyballHelpers';

interface EvolutionChartProps {
  entradas: DiarioEntrada[];
}

type BarMetricMode = 'todas' | 'rpe' | 'animo' | 'dolor';

interface MetricRingProps {
  label: string;
  valueText: string;
  subValueText?: string;
  progress: number; // 0 to 1
  strokeColor: string;
  trackColor?: string;
  descriptor: string;
  descriptorToneClass?: string;
  topRightNode?: React.ReactNode;
  alertIcon?: boolean;
}

const MetricRingCard: React.FC<MetricRingProps> = ({
  label,
  valueText,
  subValueText,
  progress,
  strokeColor,
  trackColor = '#E2E8F0',
  descriptor,
  descriptorToneClass = 'text-slate-600',
  topRightNode,
  alertIcon = false,
}) => {
  const size = 68;
  const strokeWidth = 6;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0.04, Math.min(1, progress));
  const dashOffset = circumference * (1 - clamped);

  return (
    <div className="flex flex-col items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-center">
      <div className="flex w-full items-center justify-between gap-1">
        <span className="text-[11px] font-semibold text-slate-600 truncate">
          {label}
        </span>
        {topRightNode}
      </div>

      <div className="relative my-2 flex items-center justify-center">
        <svg
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          className="-rotate-90"
          aria-hidden="true"
        >
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={trackColor}
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className="transition-all duration-300"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center leading-none">
          <span className="font-mono text-sm font-bold text-charcoal-900 tabular-nums">
            {valueText}
          </span>
          {subValueText && (
            <span className="mt-0.5 font-mono text-[10px] font-medium text-slate-500 tabular-nums">
              {subValueText}
            </span>
          )}
        </div>
      </div>

      <p
        className={`inline-flex max-w-full items-center justify-center gap-1 text-[11px] font-semibold truncate ${descriptorToneClass}`}
      >
        {alertIcon && (
          <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
        )}
        <span className="truncate">{descriptor}</span>
      </p>
    </div>
  );
};

function getMetaScore(cumplio: CumplioMeta): number {
  if (cumplio === 'Sí') return 1;
  if (cumplio === 'A medias') return 0.5;
  return 0;
}

function getDolorColorHex(dolor: number): string {
  if (dolor >= 4) return '#DC2626';
  if (dolor >= 3) return '#D97706';
  return '#059669';
}

function getDolorBarBg(dolor: number): string {
  if (dolor >= 4) return 'bg-rose-600';
  if (dolor >= 3) return 'bg-amber-500';
  return 'bg-emerald-600';
}

function renderMetaGlyph(cumplio: CumplioMeta, sizeClass = 'h-3.5 w-3.5') {
  if (cumplio === 'Sí') {
    return (
      <CheckCircle2
        className={`${sizeClass} text-emerald-600 shrink-0`}
        aria-hidden="true"
      />
    );
  }
  if (cumplio === 'A medias') {
    return (
      <MinusCircle
        className={`${sizeClass} text-amber-600 shrink-0`}
        aria-hidden="true"
      />
    );
  }
  return (
    <XCircle
      className={`${sizeClass} text-rose-600 shrink-0`}
      aria-hidden="true"
    />
  );
}

export const EvolutionChart: React.FC<EvolutionChartProps> = ({ entradas }) => {
  const ultimas = [...entradas]
    .sort((a, b) => a.fecha.localeCompare(b.fecha))
    .slice(-7);

  const [barMetric, setBarMetric] = useState<BarMetricMode>('todas');
  const [selectedId, setSelectedId] = useState<string | null>(
    ultimas.length > 0 ? ultimas[ultimas.length - 1].id : null
  );

  const latestId = ultimas.length > 0 ? ultimas[ultimas.length - 1].id : null;

  useEffect(() => {
    setSelectedId(latestId);
  }, [latestId, ultimas.length]);

  if (ultimas.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center">
        <p className="text-sm font-semibold text-slate-800">
          Sin registros recientes todavía
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Al guardar el primer check-in post-sesión aparecerán aquí los anillos
          de resumen y barras diarias.
        </p>
      </div>
    );
  }

  const total = ultimas.length;
  const promAnimo =
    ultimas.reduce((acc, item) => acc + item.estado_animo, 0) / total;
  const promDolor =
    ultimas.reduce((acc, item) => acc + item.nivel_dolor_fisico, 0) / total;
  const promRpe =
    ultimas.reduce((acc, item) => acc + item.esfuerzo_percibido_rpe, 0) / total;
  const pctMeta = Math.round(
    (ultimas.reduce((acc, item) => acc + getMetaScore(item.cumplio_meta_proceso), 0) /
      total) *
      100
  );
  const metasCumplidasSi = ultimas.filter(
    (item) => item.cumplio_meta_proceso === 'Sí'
  ).length;

  const animoRedondeado = Math.max(1, Math.min(5, Math.round(promAnimo)));
  const animoMetaObj = ESTADOS_ANIMO.find((m) => m.value === animoRedondeado);
  const dolorRedondeado = Math.max(1, Math.min(5, Math.round(promDolor)));
  const dolorMetaObj = NIVELES_DOLOR.find((d) => d.value === dolorRedondeado);

  const selectedEntry =
    ultimas.find((item) => item.id === selectedId) ?? ultimas[ultimas.length - 1];

  const selectedMood = ESTADOS_ANIMO.find(
    (m) => m.value === selectedEntry.estado_animo
  );
  const selectedPain = NIVELES_DOLOR.find(
    (d) => d.value === selectedEntry.nivel_dolor_fisico
  );
  const selectedHasAlert =
    selectedEntry.nivel_dolor_fisico >= 4 || selectedEntry.estado_animo <= 2;

  const headerSubtitle =
    total === 1
      ? 'Resumen de 1 sesión registrada'
      : `Promedios de las últimas ${total} sesiones`;

  return (
    <section
      className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5 space-y-5"
      aria-label="Resumen de bienestar y carga"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-charcoal-900">
            Bienestar y carga reciente
          </h3>
          <p className="text-xs text-slate-500 tabular-nums">{headerSubtitle}</p>
        </div>

        {/* Segmented Filter for Daily Bars */}
        <div
          className="inline-flex items-center gap-1 rounded-xl bg-slate-100 p-1"
          role="group"
          aria-label="Indicador en barras diarias"
        >
          {(
            [
              { id: 'todas', label: 'Todas' },
              { id: 'rpe', label: 'RPE' },
              { id: 'animo', label: 'Ánimo' },
              { id: 'dolor', label: 'Dolor' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setBarMetric(tab.id)}
              aria-pressed={barMetric === tab.id}
              className={`min-h-[34px] rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap ${
                barMetric === tab.id
                  ? 'bg-white text-charcoal-900 shadow-sm'
                  : 'text-slate-600 hover:text-charcoal-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* 4 Weekly Summary Rings */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
        <MetricRingCard
          label="Ánimo"
          valueText={promAnimo.toFixed(1)}
          subValueText="/ 5"
          progress={promAnimo / 5}
          strokeColor={promAnimo <= 2.2 ? '#DC2626' : '#111318'}
          descriptor={animoMetaObj?.label ?? 'Normal'}
          descriptorToneClass={
            promAnimo <= 2.2 ? 'text-rose-700' : 'text-slate-700'
          }
          alertIcon={promAnimo <= 2.2}
          topRightNode={
            <span className="text-sm leading-none" aria-hidden="true">
              {animoMetaObj?.emoji}
            </span>
          }
        />

        <MetricRingCard
          label="Dolor físico"
          valueText={promDolor.toFixed(1)}
          subValueText="/ 5"
          progress={promDolor / 5}
          strokeColor={getDolorColorHex(promDolor)}
          descriptor={dolorMetaObj?.label ?? 'Controlado'}
          descriptorToneClass={
            promDolor >= 3.5
              ? 'text-rose-700'
              : promDolor >= 2.6
              ? 'text-amber-700'
              : 'text-emerald-700'
          }
          alertIcon={promDolor >= 3.5}
          topRightNode={
            <Flame
              className="h-3.5 w-3.5 text-slate-400 shrink-0"
              aria-hidden="true"
            />
          }
        />

        <MetricRingCard
          label="Esfuerzo RPE"
          valueText={promRpe.toFixed(1)}
          subValueText="/ 10"
          progress={promRpe / 10}
          strokeColor="#C81E1E"
          descriptor={getRpeDescriptor(Math.round(promRpe)).split(' / ')[0]}
          descriptorToneClass="text-crimson-700"
          topRightNode={
            <Dumbbell
              className="h-3.5 w-3.5 text-crimson-600 shrink-0"
              aria-hidden="true"
            />
          }
        />

        <MetricRingCard
          label="Meta proceso"
          valueText={`${pctMeta}%`}
          subValueText={`${metasCumplidasSi}/${total}`}
          progress={pctMeta / 100}
          strokeColor={
            pctMeta >= 75 ? '#059669' : pctMeta >= 45 ? '#D97706' : '#DC2626'
          }
          descriptor={
            pctMeta >= 75
              ? 'Constante'
              : pctMeta >= 45
              ? 'En progreso'
              : 'Por reforzar'
          }
          descriptorToneClass={
            pctMeta >= 75
              ? 'text-emerald-700'
              : pctMeta >= 45
              ? 'text-amber-700'
              : 'text-rose-700'
          }
          topRightNode={
            <Trophy
              className="h-3.5 w-3.5 text-emerald-600 shrink-0"
              aria-hidden="true"
            />
          }
        />
      </div>

      {/* Daily Interactive Bars */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-3 sm:p-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-semibold text-slate-700">
            Barras por día · Toca una sesión para ver su detalle
          </p>

          <div className="flex flex-wrap items-center gap-3 text-[11px] font-medium text-slate-600">
            {(barMetric === 'todas' || barMetric === 'animo') && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-charcoal-900" />
                Ánimo (1–5)
              </span>
            )}
            {(barMetric === 'todas' || barMetric === 'dolor') && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" />
                Dolor (1–5)
              </span>
            )}
            {(barMetric === 'todas' || barMetric === 'rpe') && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-crimson-600" />
                RPE (1–10)
              </span>
            )}
          </div>
        </div>

        <div className="overflow-x-auto pb-1">
          <div
            className={`grid gap-2 ${
              ultimas.length === 1
                ? 'grid-cols-1 max-w-[160px] mx-auto'
                : ultimas.length <= 4
                ? 'grid-flow-col auto-cols-fr'
                : 'grid-flow-col auto-cols-[minmax(54px,1fr)] sm:grid-cols-7'
            }`}
          >
            {ultimas.map((entry) => {
              const isSelected = entry.id === selectedEntry.id;
              const animoPct = Math.max(14, (entry.estado_animo / 5) * 100);
              const dolorPct = Math.max(
                14,
                (entry.nivel_dolor_fisico / 5) * 100
              );
              const rpePct = Math.max(
                12,
                (entry.esfuerzo_percibido_rpe / 10) * 100
              );
              const hasRisk =
                entry.nivel_dolor_fisico >= 4 || entry.estado_animo <= 2;

              return (
                <button
                  key={entry.id}
                  type="button"
                  onClick={() => setSelectedId(entry.id)}
                  aria-pressed={isSelected}
                  aria-label={`Sesión del ${formatFechaCorta(
                    entry.fecha
                  )}, ánimo ${entry.estado_animo} de 5, dolor ${
                    entry.nivel_dolor_fisico
                  } de 5, esfuerzo RPE ${entry.esfuerzo_percibido_rpe} de 10, meta ${
                    entry.cumplio_meta_proceso
                  }`}
                  className={`group flex min-h-[44px] flex-col items-center rounded-xl border px-1.5 py-2.5 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-crimson-600 ${
                    isSelected
                      ? 'border-charcoal-900 bg-white shadow-sm'
                      : 'border-transparent bg-transparent hover:border-slate-200 hover:bg-white/70'
                  }`}
                >
                  {/* Bar Plot Area */}
                  <div className="flex h-28 w-full items-end justify-center gap-1.5">
                    {barMetric === 'todas' ? (
                      <>
                        {/* Ánimo Bar */}
                        <div className="flex h-full flex-col items-center justify-end">
                          <span className="mb-1 font-mono text-[10px] font-bold leading-none text-charcoal-900 tabular-nums">
                            {entry.estado_animo}
                          </span>
                          <div className="flex h-20 w-3 items-end rounded-t-md bg-slate-200/70 overflow-hidden">
                            <div
                              style={{ height: `${animoPct}%` }}
                              className="w-full rounded-t-md bg-charcoal-900 transition-all duration-200"
                            />
                          </div>
                        </div>

                        {/* Dolor Bar */}
                        <div className="flex h-full flex-col items-center justify-end">
                          <span
                            className={`mb-1 font-mono text-[10px] font-bold leading-none tabular-nums ${
                              entry.nivel_dolor_fisico >= 4
                                ? 'text-rose-700'
                                : 'text-slate-700'
                            }`}
                          >
                            {entry.nivel_dolor_fisico}
                          </span>
                          <div className="flex h-20 w-3 items-end rounded-t-md bg-slate-200/70 overflow-hidden">
                            <div
                              style={{ height: `${dolorPct}%` }}
                              className={`w-full rounded-t-md transition-all duration-200 ${getDolorBarBg(
                                entry.nivel_dolor_fisico
                              )}`}
                            />
                          </div>
                        </div>

                        {/* RPE Bar */}
                        <div className="flex h-full flex-col items-center justify-end">
                          <span className="mb-1 font-mono text-[10px] font-bold leading-none text-crimson-700 tabular-nums">
                            {entry.esfuerzo_percibido_rpe}
                          </span>
                          <div className="flex h-20 w-3 items-end rounded-t-md bg-slate-200/70 overflow-hidden">
                            <div
                              style={{ height: `${rpePct}%` }}
                              className="w-full rounded-t-md bg-crimson-600 transition-all duration-200"
                            />
                          </div>
                        </div>
                      </>
                    ) : (
                      (() => {
                        const singleCfg =
                          barMetric === 'rpe'
                            ? {
                                val: `${entry.esfuerzo_percibido_rpe}`,
                                pct: rpePct,
                                barClass: 'bg-crimson-600',
                                textClass: 'text-crimson-700',
                              }
                            : barMetric === 'animo'
                            ? {
                                val: `${entry.estado_animo}`,
                                pct: animoPct,
                                barClass: 'bg-charcoal-900',
                                textClass: 'text-charcoal-900',
                              }
                            : {
                                val: `${entry.nivel_dolor_fisico}`,
                                pct: dolorPct,
                                barClass: getDolorBarBg(entry.nivel_dolor_fisico),
                                textClass:
                                  entry.nivel_dolor_fisico >= 4
                                    ? 'text-rose-700'
                                    : 'text-slate-800',
                              };
                        return (
                          <div className="flex h-full flex-col items-center justify-end">
                            <span
                              className={`mb-1 font-mono text-xs font-bold leading-none tabular-nums ${singleCfg.textClass}`}
                            >
                              {singleCfg.val}
                            </span>
                            <div className="flex h-20 w-7 items-end rounded-t-lg bg-slate-200/70 overflow-hidden">
                              <div
                                style={{ height: `${singleCfg.pct}%` }}
                                className={`w-full rounded-t-lg transition-all duration-200 ${singleCfg.barClass}`}
                              />
                            </div>
                          </div>
                        );
                      })()
                    )}
                  </div>

                  {/* Goal + Date Footer */}
                  <div className="mt-2 flex flex-col items-center gap-1 border-t border-slate-200/80 pt-1.5 w-full">
                    <div className="flex items-center justify-center gap-1">
                      {renderMetaGlyph(entry.cumplio_meta_proceso)}
                      {hasRisk && (
                        <AlertTriangle
                          className="h-3 w-3 text-rose-600 shrink-0"
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <span
                      className={`font-mono text-[10px] tabular-nums whitespace-nowrap ${
                        isSelected
                          ? 'font-bold text-charcoal-900'
                          : 'font-medium text-slate-500'
                      }`}
                    >
                      {formatDiaMes(entry.fecha)}
                    </span>
                    <span className="text-[10px] text-slate-400 leading-none">
                      {entry.tipo_sesion === 'Partido' ? 'Partido' : 'Entreno'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Selected Day Interactive Detail Card */}
      <div
        className={`rounded-xl border p-4 transition-colors ${
          selectedHasAlert
            ? 'border-rose-200 bg-rose-50/40'
            : 'border-slate-200 bg-white'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-charcoal-900 tabular-nums">
            <Smile className="h-4 w-4 text-crimson-600 shrink-0" aria-hidden="true" />
            <span>
              {formatFechaCorta(selectedEntry.fecha)} · {selectedEntry.tipo_sesion}
            </span>
          </div>

          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            {renderMetaGlyph(selectedEntry.cumplio_meta_proceso, 'h-4 w-4')}
            <span>Meta de proceso: {selectedEntry.cumplio_meta_proceso}</span>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2 text-xs tabular-nums">
          <div className="rounded-lg bg-slate-50 p-2.5">
            <span className="block text-[11px] text-slate-500">Ánimo</span>
            <span className="mt-0.5 block font-semibold text-charcoal-900">
              {selectedMood?.emoji} {selectedEntry.estado_animo}/5 ·{' '}
              {selectedMood?.label}
            </span>
          </div>
          <div className="rounded-lg bg-slate-50 p-2.5">
            <span className="block text-[11px] text-slate-500">Dolor físico</span>
            <span
              className={`mt-0.5 block font-semibold ${
                selectedEntry.nivel_dolor_fisico >= 4
                  ? 'text-rose-700'
                  : 'text-charcoal-900'
              }`}
            >
              {selectedEntry.nivel_dolor_fisico}/5 · {selectedPain?.label}
            </span>
          </div>
          <div className="rounded-lg bg-slate-50 p-2.5">
            <span className="block text-[11px] text-slate-500">Esfuerzo RPE</span>
            <span className="mt-0.5 block font-semibold text-crimson-700">
              {selectedEntry.esfuerzo_percibido_rpe}/10 ·{' '}
              {getRpeDescriptor(selectedEntry.esfuerzo_percibido_rpe).split(' / ')[0]}
            </span>
          </div>
        </div>

        {(selectedEntry.nota_positiva || selectedEntry.nota_mejora) && (
          <div className="mt-3 space-y-1 border-t border-slate-100 pt-2.5 text-xs text-slate-700">
            {selectedEntry.nota_positiva && (
              <p>
                <strong className="text-emerald-700">Bien hoy:</strong>{' '}
                {selectedEntry.nota_positiva}
              </p>
            )}
            {selectedEntry.nota_mejora && (
              <p>
                <strong className="text-amber-700">Por mejorar:</strong>{' '}
                {selectedEntry.nota_mejora}
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
