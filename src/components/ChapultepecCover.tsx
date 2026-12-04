import React, { useEffect, useState } from 'react';
import { ArrowRight, ArrowUpRight, Megaphone, Pause, Play } from 'lucide-react';
import studioEquipoMixtoImg from '../assets/images/studio_equipo_mixto_scene_1796276668602.jpg';
import studioBloqueoMujerImg from '../assets/images/studio_equipo_scene_1796267181719.jpg';
import studioRemateHombreImg from '../assets/images/studio_remate_varonil_scene_1796276669225.jpg';
import { subscribeToPortadaBanner } from '../services/firestoreRepository';
import type { PortadaBannerConfig } from '../types/volleymind';
import { ClubLogo } from './ClubLogo';

export interface ChapultepecCoverProps {
  onEnter?: () => void;
  appUrl?: string;
  userGreeting?: string | null;
}

interface CoverScene {
  id: string;
  numero: string;
  titulo: string;
  subtitle: string;
  imageSrc: string;
  imageAlt: string;
  objectPositionClass: string;
}

const SCENE_DURATION_MS = 6500;

const COVER_SCENES: CoverScene[] = [
  {
    id: 'remate-varonil',
    numero: '01',
    titulo: 'El remate',
    subtitle:
      'Entrena con intención. Compite en equipo. Lleva tu juego al siguiente nivel.',
    imageSrc: studioRemateHombreImg,
    imageAlt:
      'Jugador varonil de voleibol suspendido en el aire ejecutando un remate sobre la red bajo iluminación carmesí',
    objectPositionClass: 'object-[58%_28%] sm:object-center',
  },
  {
    id: 'bloqueo-femenil',
    numero: '02',
    titulo: 'El bloqueo',
    subtitle:
      'Metas claras junto a tu entrenador y respaldo constante dentro y fuera de cancha.',
    imageSrc: studioBloqueoMujerImg,
    imageAlt:
      'Dos jugadoras femeniles de voleibol saltando sincronizadas en bloqueo sobre la red bajo luz de estudio',
    objectPositionClass: 'object-[52%_28%] sm:object-center',
  },
  {
    id: 'equipo-mixto',
    numero: '03',
    titulo: 'El equipo',
    subtitle:
      'Rama varonil y femenil creciendo juntas con check-in diario y seguimiento privado.',
    imageSrc: studioEquipoMixtoImg,
    imageAlt:
      'Atletas hombres y mujeres del Club Chapultepec Voleibol reunidos junto a la red con uniformes negros y carmesí',
    objectPositionClass: 'object-[70%_25%] sm:object-center',
  },
];

export const ChapultepecCover: React.FC<ChapultepecCoverProps> = ({
  onEnter,
  appUrl = 'https://clubchapultepecvolleyball.ai.studio/',
  userGreeting = null,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [bannerAnuncio, setBannerAnuncio] =
    useState<PortadaBannerConfig | null>(null);
  const [isBannerPaused, setIsBannerPaused] = useState(false);

  useEffect(() => {
    if (isPaused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % COVER_SCENES.length);
    }, SCENE_DURATION_MS);
    return () => window.clearInterval(timer);
  }, [isPaused]);

  useEffect(() => {
    const unsub = subscribeToPortadaBanner((banner) => {
      setBannerAnuncio(banner);
    });
    return () => unsub();
  }, []);

  const activeScene = COVER_SCENES[activeIndex] ?? COVER_SCENES[0];

  const renderTopAction = () => {
    const label = userGreeting ? 'CONTINUAR' : 'IR A LA APP';
    const className =
      'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-sm border border-white/25 bg-black/40 px-4 py-2 font-mono text-[11px] sm:text-xs font-semibold tracking-[0.16em] text-white hover:bg-white/10 hover:border-white/40 transition-colors whitespace-nowrap shrink-0';

    if (onEnter) {
      return (
        <button type="button" onClick={onEnter} className={className}>
          <span>{label}</span>
          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      );
    }

    return (
      <a href={appUrl} className={className}>
        <span>{label}</span>
        <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
      </a>
    );
  };

  const renderHeroAction = () => {
    const label = userGreeting
      ? `CONTINUAR (${userGreeting.toUpperCase()})`
      : 'ENTRAR A LA APP';
    const className =
      'inline-flex min-h-[48px] items-center justify-center gap-3 rounded-sm bg-rose-600 px-6 py-3.5 text-xs sm:text-sm font-bold tracking-[0.14em] text-white shadow-lg shadow-rose-950/50 hover:bg-rose-500 transition-colors whitespace-nowrap shrink-0';

    if (onEnter) {
      return (
        <button type="button" onClick={onEnter} className={className}>
          <span>{label}</span>
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
      );
    }

    return (
      <a href={appUrl} className={className}>
        <span>{label}</span>
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </a>
    );
  };

  return (
    <div className="relative min-h-[100dvh] sm:h-[100dvh] w-full overflow-x-hidden overflow-y-auto sm:overflow-hidden bg-[#090A0D] text-white flex flex-col justify-between">
      {/* Full-bleed dark studio backdrop layers */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden bg-[#090A0D]">
        {/* Subtle court SVG fallback */}
        <svg
          viewBox="0 0 1200 900"
          aria-hidden="true"
          className="absolute inset-0 h-full w-full object-cover opacity-20"
        >
          <radialGradient id="vm-glow" cx="65%" cy="45%" r="55%">
            <stop offset="0%" stopColor="#e11d48" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#090a0d" stopOpacity="0" />
          </radialGradient>
          <rect width="1200" height="900" fill="url(#vm-glow)" />
          <line
            x1="120"
            y1="540"
            x2="1080"
            y2="460"
            stroke="#ffffff"
            strokeOpacity="0.35"
            strokeWidth="2"
          />
        </svg>

        {COVER_SCENES.map((scene, index) => {
          const isCurrent = index === activeIndex;
          if (failedImages[scene.id]) return null;
          return (
            <img
              key={scene.id}
              src={scene.imageSrc}
              alt={isCurrent ? scene.imageAlt : ''}
              aria-hidden={!isCurrent}
              referrerPolicy="no-referrer"
              onError={() =>
                setFailedImages((prev) => ({ ...prev, [scene.id]: true }))
              }
              className={`absolute inset-0 h-full w-full object-cover ${scene.objectPositionClass} transition-opacity duration-700 ${
                isCurrent ? 'opacity-100' : 'opacity-0'
              } ${isCurrent ? 'vm-scene-motion' : ''} ${
                isPaused ? 'vm-scene-motion-paused' : ''
              }`}
            />
          );
        })}

        {/* Measured contrast scrims ensuring >= 4.5:1 text legibility */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#090A0D]/90 via-[#090A0D]/55 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#090A0D] via-[#090A0D]/35 to-[#090A0D]/65" />
      </div>

      {/* Top Minimal Brand Header */}
      <header className="relative z-10 mx-auto w-full max-w-6xl px-5 pt-5 pb-3 sm:px-8 sm:pt-7 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 whitespace-nowrap shrink-0">
          <ClubLogo
            size="md"
            className="h-11 w-11 sm:h-12 sm:w-12 border-2 border-rose-500/80 shadow-lg"
          />
          <div>
            <span className="block font-display text-lg sm:text-xl font-bold tracking-wider text-white leading-none">
              CHAPULTEPEC
            </span>
            <span className="mt-1 block font-mono text-[10px] font-semibold tracking-[0.26em] text-rose-500 leading-none">
              VOLEIBOL
            </span>
          </div>
        </div>

        {renderTopAction()}
      </header>

      {/* Full-Width Horizontal Announcement Banner directly below header */}
      {bannerAnuncio && (
        <div className="relative z-10 w-full border-y border-white/10 bg-[#090A0D]/80 backdrop-blur-md">
          <button
            type="button"
            onClick={() => setIsBannerPaused((prev) => !prev)}
            aria-pressed={isBannerPaused}
            aria-label={
              isBannerPaused
                ? `Reanudar anuncio en portada: ${bannerAnuncio.titulo}`
                : `Pausar anuncio en portada: ${bannerAnuncio.titulo}`
            }
            className={`vm-cover-marquee-root relative flex min-h-[44px] w-full items-center overflow-hidden text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 ${
              isBannerPaused ? 'vm-cover-marquee-paused' : ''
            }`}
          >
            <div
              key={`${bannerAnuncio.anuncio_id}-${bannerAnuncio.fecha_actualizacion}`}
              className="vm-cover-marquee-track gap-2.5 px-4 py-2 text-xs sm:text-sm whitespace-nowrap"
            >
              <Megaphone
                className="h-3.5 w-3.5 shrink-0 text-rose-500"
                aria-hidden="true"
              />
              <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-rose-400">
                {bannerAnuncio.categoria}
              </span>
              <span className="text-slate-500" aria-hidden="true">
                ·
              </span>
              <span className="font-semibold text-white">
                {bannerAnuncio.titulo}
              </span>
              {bannerAnuncio.resumen && (
                <>
                  <span className="text-slate-500" aria-hidden="true">
                    ·
                  </span>
                  <span className="text-slate-300">
                    {bannerAnuncio.resumen}
                  </span>
                </>
              )}
            </div>

            {isBannerPaused && (
              <span className="pointer-events-none absolute right-0 top-0 bottom-0 flex items-center gap-1.5 bg-gradient-to-l from-[#090A0D] via-[#090A0D]/95 to-transparent pl-6 pr-4 font-mono text-[10px] tracking-[0.16em] text-rose-400">
                <Pause className="h-3 w-3" aria-hidden="true" />
                <span>PAUSADO</span>
              </span>
            )}
          </button>
        </div>
      )}

      {/* Main Editorial Hero Stack */}
      <main className="relative z-10 mx-auto w-full max-w-6xl flex-1 flex flex-col justify-end px-5 pb-6 sm:px-8 sm:pb-8">
        <div className="max-w-xl">
          <div className="flex items-center gap-3">
            <span
              className="inline-block h-0.5 w-6 bg-rose-500 shrink-0"
              aria-hidden="true"
            />
            <p className="font-mono text-[11px] sm:text-xs font-medium tracking-[0.18em] text-slate-300 tabular-nums">
              VARONIL Y FEMENIL / 12–19 AÑOS
            </p>
          </div>

          <h1 className="mt-4 font-display italic font-bold uppercase tracking-tight leading-[0.9] text-[clamp(3.25rem,12vw,6.25rem)] text-balance">
            <span className="block text-white">JUEGA</span>
            <span className="block text-rose-500">MÁS ALTO.</span>
          </h1>

          <p className="mt-4 max-w-md text-sm sm:text-base leading-relaxed text-slate-200">
            {activeScene.subtitle}
          </p>

          <div className="mt-6">{renderHeroAction()}</div>
        </div>
      </main>

      {/* Bottom 3-Scene Switcher & Quiet Attribution Strip */}
      <footer className="relative z-10 mx-auto w-full max-w-6xl px-5 pb-5 sm:px-8 sm:pb-7">
        <div className="flex items-center justify-between font-mono text-[11px] tracking-[0.2em] text-slate-400">
          <span>EN LA CANCHA</span>
          <span className="tabular-nums">
            <span className="font-semibold text-rose-500">
              {activeScene.numero}
            </span>{' '}
            / 03
          </span>
        </div>

        <div className="mt-2.5 flex items-stretch gap-3">
          <button
            type="button"
            onClick={() => setIsPaused((prev) => !prev)}
            aria-label={
              isPaused
                ? 'Reanudar cambio automático de escenas'
                : 'Pausar cambio automático de escenas'
            }
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-md border border-white/20 bg-black/50 text-white hover:bg-white/10 transition-colors"
          >
            {isPaused ? (
              <Play className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Pause className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <div
            role="tablist"
            aria-label="Seleccionar escena de la portada"
            className="grid flex-1 grid-cols-3 gap-2.5 sm:gap-4"
          >
            {COVER_SCENES.map((scene, index) => {
              const isActive = index === activeIndex;
              return (
                <button
                  key={scene.id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveIndex(index)}
                  className="group min-h-[44px] flex flex-col justify-start text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 rounded-sm"
                >
                  <span className="block h-[2px] w-full overflow-hidden bg-white/20">
                    {isActive && (
                      <span
                        key={`${scene.id}-${activeIndex}`}
                        className={`block h-full w-full origin-left bg-rose-500 ${
                          isPaused
                            ? 'scale-x-100'
                            : 'vm-scene-progress-active'
                        }`}
                      />
                    )}
                  </span>
                  <span className="mt-2 flex items-baseline gap-1.5 text-xs sm:text-sm truncate">
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        isActive ? 'text-rose-500 font-semibold' : 'text-slate-500'
                      }`}
                    >
                      {scene.numero}
                    </span>
                    <span
                      className={`font-medium truncate transition-colors ${
                        isActive
                          ? 'text-white'
                          : 'text-slate-400 group-hover:text-slate-200'
                      }`}
                    >
                      {scene.titulo}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 font-mono text-[10px] sm:text-[11px] tracking-[0.16em] text-slate-400">
          <span>CLUB CHAPULTEPEC VOLEIBOL</span>
          <span>
            IMPULSADO POR{' '}
            <strong className="font-semibold text-white">VOLLEYMIND</strong>
          </span>
        </div>
      </footer>
    </div>
  );
};

export default ChapultepecCover;
