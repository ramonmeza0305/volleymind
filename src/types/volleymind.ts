export type RolUsuario = 'atleta' | 'entrenador';

export type RamaVoleibol = 'Femenil' | 'Varonil';

export type EquipoChapultepec =
  | 'Chap. Prepa'
  | 'Chap A'
  | 'Chap B'
  | 'Chap C'
  | 'Chap D'
  | 'Chap E'
  | 'Chap F'
  | 'Chap G'
  | 'Chap H';

export type EntrenadorClub =
  | 'Alberto Mendez'
  | 'Neftali Ceballos'
  | 'Lulú Pimentel'
  | 'Ramon Meza'
  | 'Ruben Padilla';

export type PosicionVoleibol =
  | 'Armador'
  | 'Punta'
  | 'Central'
  | 'Opuesto'
  | 'Líbero';

export type CategoriaVoleibol = 'Sub-13' | 'Sub-15' | 'Sub-17' | 'Sub-19';

export type TipoMeta = 'Proceso' | 'Rendimiento' | 'Resultado';

export type HorizonteMeta = 'Microciclo (Mensual)' | 'Temporada';

export type EstadoMeta =
  | 'Pendiente'
  | 'En progreso'
  | 'Lograda'
  | 'Requiere ajuste';

export type TipoSesion = 'Entrenamiento' | 'Partido';

export type CumplioMeta = 'Sí' | 'A medias' | 'No';

export interface Usuario {
  id: string;
  rol: RolUsuario;
  rama?: RamaVoleibol;
  equipo?: EquipoChapultepec;
  entrenadores?: EntrenadorClub[];
  email: string;
  photo_url?: string;
  nombre_completo: string;
  fecha_nacimiento: string; // YYYY-MM-DD
  numero_camiseta: number;
  posicion_principal: PosicionVoleibol;
  estatura_cm: number;
  alcance_ataque_cm: number;
  nombre_tutor: string;
  telefono_tutor: string;
  consentimiento_datos: boolean;
  fecha_registro: string; // ISO timestamp
  fecha_actualizacion?: string; // ISO timestamp for LWW bidirectional sync
  onboarding_completo: boolean;
  origen?: 'firestore' | 'manual';
}

export interface Meta {
  id: string;
  atleta_id: string;
  titulo: string;
  tipo: TipoMeta;
  horizonte: HorizonteMeta;
  autoevaluacion_atleta: number; // 1 - 5
  estado_entrenador: EstadoMeta;
  feedback_entrenador: string;
  fecha_creacion: string; // ISO timestamp
  fecha_limite: string; // YYYY-MM-DD
  fecha_evaluacion?: string; // ISO timestamp
  feedback_leido_atleta?: boolean;
  video_youtube_id?: string;
  video_titulo?: string;
  video_apto_menores?: boolean;
  imagen_id?: string;
  imagen_titulo?: string;
  reacciones_conteo?: ReaccionConteoMap;
}

export interface DiarioEntrada {
  id: string;
  atleta_id: string;
  fecha: string; // YYYY-MM-DD
  tipo_sesion: TipoSesion;
  estado_animo: number; // 1 - 5
  nivel_dolor_fisico: number; // 1 - 5
  esfuerzo_percibido_rpe: number; // 1 - 10
  cumplio_meta_proceso: CumplioMeta;
  nota_positiva: string;
  nota_mejora: string;
  leido_por_entrenador: boolean;
}

export interface AlertaAtleta {
  nivel: 'alerta' | 'optimo';
  dolorAlto: boolean;
  animoBajo: boolean;
  motivos: string[];
}

export type CategoriaTablon =
  | 'Anuncio'
  | 'Meta Común'
  | 'Reglas de Convivencia';

export type DestinatarioTablon = 'Todo el club' | RamaVoleibol;

export type ReaccionTipo =
  | 'like'
  | 'dislike'
  | 'fire'
  | 'volleyball'
  | 'clap'
  | 'muscle'
  | 'pray';

export type ReaccionTargetTipo = 'tablon' | 'meta';

export type ReaccionConteoMap = Partial<Record<ReaccionTipo, number>>;

export interface ReaccionItem {
  id: string;
  target_tipo: ReaccionTargetTipo;
  target_id: string;
  atleta_id: string;
  autor_id: string;
  autor_nombre: string;
  autor_rol: RolUsuario;
  reaccion: ReaccionTipo;
  fecha_actualizacion: string;
}

export interface RespuestaHilo {
  id: string;
  target_tipo: ReaccionTargetTipo;
  target_id: string;
  target_destinatario: DestinatarioTablon | 'Privado';
  atleta_id: string;
  autor_id: string;
  autor_nombre: string;
  autor_rol: RolUsuario;
  mensaje: string;
  imagen_id?: string;
  imagen_titulo?: string;
  fecha_creacion: string;
}

export interface AnuncioTablon {
  id: string;
  titulo: string;
  contenido: string;
  categoria: CategoriaTablon;
  destinatario: DestinatarioTablon;
  fijado: boolean;
  en_portada?: boolean;
  publicado: boolean;
  autor_id: string;
  autor_nombre: string;
  fecha_creacion: string; // ISO timestamp
  fecha_actualizacion: string; // ISO timestamp
  video_youtube_id?: string;
  video_titulo?: string;
  video_apto_menores?: boolean;
  imagen_id?: string;
  imagen_titulo?: string;
  reacciones_conteo?: ReaccionConteoMap;
}

export interface PortadaBannerConfig {
  id: 'banner_activo';
  activo: boolean;
  anuncio_id: string;
  categoria: CategoriaTablon;
  titulo: string;
  resumen: string;
  fecha_actualizacion: string;
}

export type ImagenMimeType = 'image/webp' | 'image/jpeg' | 'image/png';

export interface ImagenAdjunta {
  id: string;
  target_tipo: ReaccionTargetTipo;
  target_destinatario: DestinatarioTablon | 'Privado';
  atleta_id: string;
  autor_id: string;
  autor_rol: RolUsuario;
  mime_type: ImagenMimeType;
  data_url: string;
  ancho: number;
  alto: number;
  fecha_creacion: string;
}

export type CoachNotificationTipo =
  | 'meta_pendiente'
  | 'respuesta_meta'
  | 'respuesta_tablon'
  | 'dislike_meta'
  | 'dislike_tablon'
  | 'diario_sin_leer';

export type CoachNotificationCategoria = 'metas' | 'tablon' | 'diario';

export interface EntrenadorNotificacionVista {
  id: string;
  tipo: CoachNotificationTipo;
  evento_ts: string;
  atendido_en: string;
  atleta_id: string;
}

export interface CoachNotificationItem {
  id: string;
  tipo: CoachNotificationTipo;
  categoria: CoachNotificationCategoria;
  prioridad: 1 | 2 | 3;
  titulo: string;
  detalle: string;
  atletaId: string;
  atletaNombre: string;
  targetTablonId?: string;
  targetMetaId?: string;
  targetDiarioId?: string;
  fechaEvento: string;
  atendida: boolean;
}

export type LogroStickerId =
  | 'participativo'
  | 'esfuerzo_metas'
  | 'racha_imparable'
  | 'entrega_cancha'
  | 'espiritu_equipo'
  | 'mentalidad_fuerte';

export interface ReconocimientoSticker {
  id: string;
  atleta_id: string;
  logro_id: LogroStickerId;
  otorgado_por_id: string;
  otorgado_por_nombre: string;
  nota: string;
  fecha_otorgado: string;
}

export interface StickerCatalogoItem {
  id: LogroStickerId;
  titulo: string;
  subtitulo: string;
  criterio: string;
  imageSrc: string;
  imageAlt: string;
  exclusivoEntrenador: boolean;
}

export interface AtletaStickerEstado {
  catalogo: StickerCatalogoItem;
  desbloqueado: boolean;
  desbloqueadoAutomatico: boolean;
  desbloqueadoPorEntrenador: boolean;
  progresoActual: number;
  progresoMeta: number;
  progresoTexto: string;
  reconocimientoCoach?: ReconocimientoSticker;
  fechaObtenido?: string;
}

export type ConceptoPago = 'Mensualidad' | 'Uniforme' | 'Otro';

export type EstadoRecibo = 'Pendiente' | 'Pagado' | 'Cancelado';

export interface BillingAthleteRecord {
  id: string;
  nombre_completo: string;
  rama?: RamaVoleibol;
  equipo?: EquipoChapultepec;
  entrenadores?: EntrenadorClub[];
  numero_camiseta: number;
  posicion_principal?: PosicionVoleibol;
  fecha_nacimiento?: string;
  estatura_cm?: number;
  alcance_ataque_cm?: number;
  nombre_tutor: string;
  telefono_tutor: string;
  email: string;
  origen: 'firestore' | 'manual';
  actualizado_en: string;
}

export interface ReciboPagoRecord {
  id: string;
  folio: string;
  atleta_id: string;
  atleta_nombre: string;
  atleta_rama?: RamaVoleibol;
  atleta_equipo?: EquipoChapultepec;
  atleta_camiseta: number;
  telefono_contacto: string;
  concepto: ConceptoPago;
  descripcion: string;
  monto: number;
  fecha_emision: string;
  estado: EstadoRecibo;
  fecha_pago?: string;
  notas_admin?: string;
  creado_por: string;
  fecha_creacion: string;
  fecha_actualizacion: string;
}

export interface AdminAuthStatus {
  configuredViaEnv: boolean;
  claimed: boolean;
  usernameHint: string;
}

export interface AdminSessionState {
  username: string;
  token?: string;
  expiresAt: string;
}


