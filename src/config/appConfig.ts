import type {
  CategoriaTablon,
  CumplioMeta,
  DestinatarioTablon,
  EntrenadorClub,
  EquipoChapultepec,
  EstadoMeta,
  HorizonteMeta,
  PosicionVoleibol,
  RamaVoleibol,
  ReaccionTipo,
  TipoMeta,
} from '../types/volleymind';

export const APP_CONFIG = {
  appName: 'Chapultepec Voleibol',
  platformName: 'VolleyMind',
  headCoachEmail: 'rmezag@bcedu.mx',
  coachEmails: [
    'rmezag@bcedu.mx',
    'betomendez67@gmail.com',
    'cholonef@gmail.com',
  ] as readonly string[],
  clubLogoPath:
    '/assets/aistudio/616821769_1349591493638684_5024770218807297324_n_5312b7a1.webp',
  minAge: 12,
  maxAge: 19,
  maxNoteLength: 200,
  maxReplyLength: 280,
} as const;

export const RAMAS_VOLEIBOL: RamaVoleibol[] = ['Femenil', 'Varonil'];

export const EQUIPOS_CLUB: EquipoChapultepec[] = [
  'Chap. Prepa',
  'Chap A',
  'Chap B',
  'Chap C',
  'Chap D',
  'Chap E',
  'Chap F',
  'Chap G',
  'Chap H',
];

export const ENTRENADORES_CLUB: EntrenadorClub[] = [
  'Alberto Mendez',
  'Neftali Ceballos',
  'Lulú Pimentel',
  'Ramon Meza',
  'Ruben Padilla',
];

export const MAX_ENTRENADORES_ATLETA = 2;

export const CATEGORIAS_TABLON: CategoriaTablon[] = [
  'Anuncio',
  'Meta Común',
  'Reglas de Convivencia',
];

export const DESTINATARIOS_TABLON: DestinatarioTablon[] = [
  'Todo el club',
  'Femenil',
  'Varonil',
];

export const POSICIONES_VOLEIBOL: PosicionVoleibol[] = [
  'Armador',
  'Punta',
  'Central',
  'Opuesto',
  'Líbero',
];

export const TIPOS_META: TipoMeta[] = ['Proceso', 'Rendimiento', 'Resultado'];

export const HORIZONTES_META: HorizonteMeta[] = [
  'Microciclo (Mensual)',
  'Temporada',
];

export const ESTADOS_META_ENTRENADOR: EstadoMeta[] = [
  'Pendiente',
  'En progreso',
  'Lograda',
  'Requiere ajuste',
];

export const OPCIONES_CUMPLIO_META: CumplioMeta[] = ['Sí', 'A medias', 'No'];

export const ESTADOS_ANIMO = [
  { value: 1, emoji: '😫', label: 'Muy bajo' },
  { value: 2, emoji: '😕', label: 'Bajo' },
  { value: 3, emoji: '😐', label: 'Normal' },
  { value: 4, emoji: '🙂', label: 'Bien' },
  { value: 5, emoji: '🔥', label: 'Excelente' },
] as const;

export const NIVELES_DOLOR = [
  { value: 1, label: 'Sin dolor', colorClass: 'text-emerald-700', bgClass: 'bg-emerald-50 border-emerald-200' },
  { value: 2, label: 'Fatiga leve', colorClass: 'text-lime-700', bgClass: 'bg-lime-50 border-lime-200' },
  { value: 3, label: 'Molestia moderada', colorClass: 'text-amber-700', bgClass: 'bg-amber-50 border-amber-200' },
  { value: 4, label: 'Dolor alto', colorClass: 'text-orange-700', bgClass: 'bg-orange-50 border-orange-200' },
  { value: 5, label: 'Dolor agudo / riesgo', colorClass: 'text-rose-700', bgClass: 'bg-rose-50 border-rose-200' },
] as const;

export interface ReaccionConfigItem {
  tipo: ReaccionTipo;
  emoji: string;
  label: string;
  esPrincipal: boolean;
}

export const REACCIONES_CATALOGO: ReaccionConfigItem[] = [
  { tipo: 'like', emoji: '👍', label: 'Me gusta', esPrincipal: true },
  { tipo: 'dislike', emoji: '👎', label: 'No me gusta', esPrincipal: true },
  { tipo: 'fire', emoji: '🔥', label: 'Con todo', esPrincipal: false },
  { tipo: 'volleyball', emoji: '🏐', label: 'En cancha', esPrincipal: false },
  { tipo: 'clap', emoji: '👏', label: 'Excelente', esPrincipal: false },
  { tipo: 'muscle', emoji: '💪', label: 'Fuerza', esPrincipal: false },
  { tipo: 'pray', emoji: '🙏', label: 'Gracias', esPrincipal: false },
];
