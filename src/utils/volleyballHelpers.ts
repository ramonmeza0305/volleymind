import {
  ENTRENADORES_CLUB,
  EQUIPOS_CLUB,
  MAX_ENTRENADORES_ATLETA,
} from '../config/appConfig';
import type {
  AlertaAtleta,
  AnuncioTablon,
  CategoriaVoleibol,
  CoachNotificationItem,
  DestinatarioTablon,
  DiarioEntrada,
  EntrenadorClub,
  EntrenadorNotificacionVista,
  EquipoChapultepec,
  Meta,
  RamaVoleibol,
  ReaccionConteoMap,
  ReaccionItem,
  ReaccionTargetTipo,
  ReaccionTipo,
  RespuestaHilo,
  Usuario,
} from '../types/volleymind';

export function buildCoachNotifications(params: {
  atletas: Usuario[];
  metas: Meta[];
  diario: DiarioEntrada[];
  anunciosTablon: AnuncioTablon[];
  reacciones: ReaccionItem[];
  respuestasHilo: RespuestaHilo[];
  vistas: EntrenadorNotificacionVista[];
}): CoachNotificationItem[] {
  const {
    atletas,
    metas,
    diario,
    anunciosTablon,
    reacciones,
    respuestasHilo,
    vistas,
  } = params;

  const atletaMap = new Map<string, Usuario>();
  for (const a of atletas) {
    atletaMap.set(a.id, a);
  }
  const metaMap = new Map<string, Meta>();
  for (const m of metas) {
    metaMap.set(m.id, m);
  }
  const anuncioMap = new Map<string, AnuncioTablon>();
  for (const an of anunciosTablon) {
    anuncioMap.set(an.id, an);
  }
  const vistaMap = new Map<string, EntrenadorNotificacionVista>();
  for (const v of vistas) {
    vistaMap.set(v.id, v);
  }

  const isAttended = (id: string, fechaEvento: string): boolean => {
    const vista = vistaMap.get(id);
    if (!vista) return false;
    return vista.evento_ts >= fechaEvento;
  };

  const items: CoachNotificationItem[] = [];

  // 1. Pending metas created by athletes
  for (const meta of metas) {
    if (meta.estado_entrenador !== 'Pendiente') continue;
    const atleta = atletaMap.get(meta.atleta_id);
    if (!atleta) continue;
    const id = `meta_pendiente_${meta.id}`;
    items.push({
      id,
      tipo: 'meta_pendiente',
      categoria: 'metas',
      prioridad: 2,
      titulo: `${atleta.nombre_completo} propuso una meta nueva`,
      detalle: `${meta.titulo} (${meta.tipo})`,
      atletaId: atleta.id,
      atletaNombre: atleta.nombre_completo,
      targetMetaId: meta.id,
      fechaEvento: meta.fecha_creacion,
      atendida: isAttended(id, meta.fecha_creacion),
    });
  }

  // 2. Athlete replies in feedback threads or club bulletin board
  for (const resp of respuestasHilo) {
    if (resp.autor_rol !== 'atleta') continue;
    if (resp.target_tipo === 'meta') {
      const meta = metaMap.get(resp.target_id);
      if (!meta) continue;
      const atleta = atletaMap.get(meta.atleta_id);
      const atletaNombre = atleta?.nombre_completo || resp.autor_nombre;
      const id = `resp_meta_${resp.id}`;
      items.push({
        id,
        tipo: 'respuesta_meta',
        categoria: 'metas',
        prioridad: 2,
        titulo: `${atletaNombre} respondió en su feedback`,
        detalle: `“${resp.mensaje}” · Meta: ${meta.titulo}`,
        atletaId: meta.atleta_id,
        atletaNombre,
        targetMetaId: meta.id,
        fechaEvento: resp.fecha_creacion,
        atendida: isAttended(id, resp.fecha_creacion),
      });
    } else if (resp.target_tipo === 'tablon') {
      const anuncio = anuncioMap.get(resp.target_id);
      if (!anuncio) continue;
      const id = `resp_tablon_${resp.id}`;
      items.push({
        id,
        tipo: 'respuesta_tablon',
        categoria: 'tablon',
        prioridad: 2,
        titulo: `${resp.autor_nombre} comentó en el Tablón`,
        detalle: `“${resp.mensaje}” · Aviso: ${anuncio.titulo}`,
        atletaId: resp.autor_id,
        atletaNombre: resp.autor_nombre,
        targetTablonId: anuncio.id,
        fechaEvento: resp.fecha_creacion,
        atendida: isAttended(id, resp.fecha_creacion),
      });
    }
  }

  // 3. Athlete 'No me gusta' (dislike) reactions in tablon or meta feedback
  for (const reacc of reacciones) {
    if (reacc.autor_rol !== 'atleta' || reacc.reaccion !== 'dislike') {
      continue;
    }
    if (reacc.target_tipo === 'meta') {
      const meta = metaMap.get(reacc.target_id);
      if (!meta) continue;
      const atleta = atletaMap.get(meta.atleta_id);
      const atletaNombre = atleta?.nombre_completo || reacc.autor_nombre;
      const id = `dislike_meta_${reacc.id}`;
      items.push({
        id,
        tipo: 'dislike_meta',
        categoria: 'metas',
        prioridad: 1,
        titulo: `${atletaNombre} marcó "No me gusta" en su feedback`,
        detalle: `Meta: ${meta.titulo} · Puede requerir aclaración`,
        atletaId: meta.atleta_id,
        atletaNombre,
        targetMetaId: meta.id,
        fechaEvento: reacc.fecha_actualizacion,
        atendida: isAttended(id, reacc.fecha_actualizacion),
      });
    } else if (reacc.target_tipo === 'tablon') {
      const anuncio = anuncioMap.get(reacc.target_id);
      if (!anuncio) continue;
      const id = `dislike_tablon_${reacc.id}`;
      items.push({
        id,
        tipo: 'dislike_tablon',
        categoria: 'tablon',
        prioridad: 1,
        titulo: `${reacc.autor_nombre} marcó "No me gusta" en el Tablón`,
        detalle: `Aviso: ${anuncio.titulo}`,
        atletaId: reacc.autor_id,
        atletaNombre: reacc.autor_nombre,
        targetTablonId: anuncio.id,
        fechaEvento: reacc.fecha_actualizacion,
        atendida: isAttended(id, reacc.fecha_actualizacion),
      });
    }
  }

  // 4. Unread athlete diary entries & physical/emotional alerts
  for (const entry of diario) {
    if (entry.leido_por_entrenador) continue;
    const atleta = atletaMap.get(entry.atleta_id);
    if (!atleta) continue;
    const alerta = evaluarAlertaAtleta(entry);
    const id = `diario_${entry.id}`;
    const fechaSort = `${entry.fecha}T23:59:59`;
    items.push({
      id,
      tipo: 'diario_sin_leer',
      categoria: 'diario',
      prioridad: alerta.nivel === 'alerta' ? 1 : 3,
      titulo:
        alerta.nivel === 'alerta'
          ? `Alerta en diario de ${atleta.nombre_completo}`
          : `Diario sin leer de ${atleta.nombre_completo}`,
      detalle:
        alerta.nivel === 'alerta'
          ? `${alerta.motivos.join(' · ')} (${entry.tipo_sesion})`
          : `${entry.tipo_sesion} · Ánimo ${entry.estado_animo}/5 · RPE ${entry.esfuerzo_percibido_rpe}/10`,
      atletaId: atleta.id,
      atletaNombre: atleta.nombre_completo,
      targetDiarioId: entry.id,
      fechaEvento: fechaSort,
      atendida: isAttended(id, fechaSort),
    });
  }

  return items.sort((a, b) => {
    if (a.atendida !== b.atendida) {
      return a.atendida ? 1 : -1;
    }
    if (a.prioridad !== b.prioridad) {
      return a.prioridad - b.prioridad;
    }
    return b.fechaEvento.localeCompare(a.fechaEvento);
  });
}

export function buildReaccionDocId(
  targetTipo: ReaccionTargetTipo,
  targetId: string,
  autorId: string
): string {
  return `${targetTipo}_${targetId}_${autorId}`;
}

export function getTotalReaccionesCount(conteo?: ReaccionConteoMap): number {
  if (!conteo) return 0;
  return Object.values(conteo).reduce((sum, n) => sum + (Number(n) || 0), 0);
}

export function getActiveEmojiReacciones(
  conteo?: ReaccionConteoMap
): { tipo: ReaccionTipo; count: number }[] {
  if (!conteo) return [];
  const quickTypes: ReaccionTipo[] = [
    'fire',
    'volleyball',
    'clap',
    'muscle',
    'pray',
  ];
  return quickTypes
    .map((tipo) => ({ tipo, count: Number(conteo[tipo] ?? 0) }))
    .filter((entry) => entry.count > 0);
}

export function sortRespuestasHilo(items: RespuestaHilo[]): RespuestaHilo[] {
  return [...items].sort((a, b) =>
    a.fecha_creacion.localeCompare(b.fecha_creacion)
  );
}

export function groupReaccionesByTarget(
  reacciones: ReaccionItem[]
): Record<string, ReaccionItem[]> {
  const map: Record<string, ReaccionItem[]> = {};
  for (const item of reacciones) {
    const key = `${item.target_tipo}:${item.target_id}`;
    if (!map[key]) {
      map[key] = [];
    }
    map[key].push(item);
  }
  return map;
}

export function formatRamaLabel(rama?: RamaVoleibol): string {
  return rama ?? 'Sin asignar';
}

export function normalizeEquipoClub(
  value: unknown
): EquipoChapultepec | undefined {
  if (typeof value !== 'string') return undefined;
  return EQUIPOS_CLUB.find((eq) => eq === value);
}

export function formatEquipoLabel(equipo?: EquipoChapultepec | ''): string {
  return equipo && equipo.trim().length > 0 ? equipo : 'Sin asignar';
}

export function normalizeEntrenadoresClub(value: unknown): EntrenadorClub[] {
  if (!Array.isArray(value)) return [];
  const result: EntrenadorClub[] = [];
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const match = ENTRENADORES_CLUB.find((c) => c === item.trim());
    if (match && !result.includes(match)) {
      result.push(match);
      if (result.length >= MAX_ENTRENADORES_ATLETA) break;
    }
  }
  return result;
}

export function formatEntrenadoresLabel(entrenadores?: EntrenadorClub[]): string {
  const clean = normalizeEntrenadoresClub(entrenadores);
  return clean.length > 0 ? clean.join(' · ') : 'Sin asignar';
}

export function formatDestinatarioTablonLabel(
  destinatario: DestinatarioTablon
): string {
  return destinatario === 'Todo el club'
    ? 'Todo el club'
    : `Rama ${destinatario}`;
}

export function sortAnunciosTablon(
  anuncios: AnuncioTablon[]
): AnuncioTablon[] {
  return [...anuncios].sort((a, b) => {
    if (a.fijado !== b.fijado) {
      return a.fijado ? -1 : 1;
    }
    const fechaA = a.fecha_actualizacion || a.fecha_creacion;
    const fechaB = b.fecha_actualizacion || b.fecha_creacion;
    return fechaB.localeCompare(fechaA);
  });
}

export function hasApprovedCoachVideo(meta: Meta): boolean {
  return Boolean(
    meta.video_youtube_id &&
      /^[a-zA-Z0-9_-]{11}$/.test(meta.video_youtube_id) &&
      meta.video_apto_menores === true
  );
}

export function hasApprovedTablonVideo(anuncio: AnuncioTablon): boolean {
  return Boolean(
    anuncio.video_youtube_id &&
      /^[a-zA-Z0-9_-]{11}$/.test(anuncio.video_youtube_id) &&
      anuncio.video_apto_menores === true
  );
}

export function hasFeedbackImage(meta: Meta): boolean {
  return Boolean(
    meta.imagen_id && /^[a-zA-Z0-9_-]{1,128}$/.test(meta.imagen_id)
  );
}

export function hasTablonImage(anuncio: AnuncioTablon): boolean {
  return Boolean(
    anuncio.imagen_id && /^[a-zA-Z0-9_-]{1,128}$/.test(anuncio.imagen_id)
  );
}

export function hasCoachFeedbackContent(meta: Meta): boolean {
  const hasText = Boolean(
    meta.feedback_entrenador && meta.feedback_entrenador.trim().length > 0
  );
  return hasText || hasApprovedCoachVideo(meta) || hasFeedbackImage(meta);
}

export function hasUnreadCoachFeedback(meta: Meta): boolean {
  return hasCoachFeedbackContent(meta) && meta.feedback_leido_atleta !== true;
}

const ALLOWED_YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
  'youtube-nocookie.com',
  'www.youtube-nocookie.com',
  'youtu.be',
]);

const YOUTUBE_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;

export function extractSafeYouTubeVideoId(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  if (YOUTUBE_ID_REGEX.test(trimmed)) {
    return trimmed;
  }

  let parsed: URL;
  try {
    const candidate = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : `https://${trimmed}`;
    parsed = new URL(candidate);
  } catch {
    return null;
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  if (!ALLOWED_YOUTUBE_HOSTS.has(host)) {
    return null;
  }

  let videoId: string | null = null;
  const segments = parsed.pathname.split('/').filter(Boolean);

  if (host === 'youtu.be') {
    videoId = segments[0] ?? null;
  } else if (parsed.pathname === '/watch' || parsed.pathname === '/watch/') {
    videoId = parsed.searchParams.get('v');
  } else if (
    segments.length >= 2 &&
    (segments[0] === 'embed' ||
      segments[0] === 'shorts' ||
      segments[0] === 'live' ||
      segments[0] === 'v')
  ) {
    videoId = segments[1];
  } else {
    videoId = parsed.searchParams.get('v');
  }

  if (!videoId || !YOUTUBE_ID_REGEX.test(videoId)) {
    return null;
  }
  return videoId;
}

export function buildSafeYouTubeEmbedUrl(videoId?: string | null): string | null {
  if (!videoId || !YOUTUBE_ID_REGEX.test(videoId)) {
    return null;
  }
  return `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1&iv_load_policy=3&playsinline=1`;
}

export function calcularEdad(fechaNacimiento: string): number {
  if (!fechaNacimiento) return 15;
  const hoy = new Date();
  const nac = new Date(`${fechaNacimiento}T00:00:00`);
  if (Number.isNaN(nac.getTime())) return 15;
  let edad = hoy.getFullYear() - nac.getFullYear();
  const m = hoy.getMonth() - nac.getMonth();
  if (m < 0 || (m === 0 && hoy.getDate() < nac.getDate())) {
    edad -= 1;
  }
  return Math.max(0, edad);
}

export function calcularCategoria(fechaNacimiento: string): CategoriaVoleibol {
  const edad = calcularEdad(fechaNacimiento);
  if (edad <= 13) return 'Sub-13';
  if (edad <= 15) return 'Sub-15';
  if (edad <= 17) return 'Sub-17';
  return 'Sub-19';
}

export function formatFechaCorta(fechaStr: string): string {
  if (!fechaStr) return '';
  const date = fechaStr.includes('T')
    ? new Date(fechaStr)
    : new Date(`${fechaStr}T00:00:00`);
  if (Number.isNaN(date.getTime())) return fechaStr;
  return date.toLocaleDateString('es-MX', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDiaMes(fechaStr: string): string {
  if (!fechaStr) return '';
  const date = fechaStr.includes('T')
    ? new Date(fechaStr)
    : new Date(`${fechaStr}T00:00:00`);
  if (Number.isNaN(date.getTime())) return fechaStr;
  return date.toLocaleDateString('es-MX', {
    day: '2-digit',
    month: 'short',
  });
}

export function getTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function evaluarAlertaAtleta(ultimaEntrada?: DiarioEntrada): AlertaAtleta {
  if (!ultimaEntrada) {
    return {
      nivel: 'optimo',
      dolorAlto: false,
      animoBajo: false,
      motivos: [],
    };
  }

  const dolorAlto = ultimaEntrada.nivel_dolor_fisico >= 4;
  const animoBajo = ultimaEntrada.estado_animo <= 2;
  const motivos: string[] = [];

  if (dolorAlto) {
    motivos.push(`Dolor físico elevado (${ultimaEntrada.nivel_dolor_fisico}/5)`);
  }
  if (animoBajo) {
    motivos.push(`Ánimo bajo (${ultimaEntrada.estado_animo}/5)`);
  }

  return {
    nivel: dolorAlto || animoBajo ? 'alerta' : 'optimo',
    dolorAlto,
    animoBajo,
    motivos,
  };
}

export function getRpeDescriptor(rpe: number): string {
  if (rpe <= 3) return 'Suave / Recuperación';
  if (rpe <= 5) return 'Moderado / Controlado';
  if (rpe <= 7) return 'Intenso / Exigente';
  if (rpe <= 9) return 'Muy duro';
  return 'Máximo esfuerzo';
}

export function sanitizePhoneDigits(tel: string): string {
  return tel.replace(/\D/g, '');
}

export function getWhatsAppHref(tel: string, athleteName: string): string {
  const digits = sanitizePhoneDigits(tel);
  const text = encodeURIComponent(
    `Hola, le escribo desde el cuerpo técnico de Chapultepec Voleibol · VolleyMind respecto al seguimiento de ${athleteName}.`
  );
  return `https://wa.me/${digits}?text=${text}`;
}

export function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/);
  if (parts.length === 0) return 'VM';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export interface RachaDiarioInfo {
  rachaDias: number;
  sesionesSemana: number;
  totalSesiones: number;
  ultimoAnimo: number | null;
  ultimoDolor: number | null;
}

export interface ConsejoObjetivo {
  enfoque: string;
  titulo: string;
  detalle: string;
}

export interface GuiaMotivacional {
  tipoAlertaNuevaMeta: 'sin_metas' | 'todas_logradas' | null;
  racha: RachaDiarioInfo;
  tituloImpulso: string;
  mensajeImpulso: string;
  etiquetaEstado: string;
  consejos: ConsejoObjetivo[];
}

function addDaysISO(isoDate: string, deltaDays: number): string {
  const d = new Date(`${isoDate}T00:00:00`);
  d.setDate(d.getDate() + deltaDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function calcularRachaDiario(diario: DiarioEntrada[]): RachaDiarioInfo {
  if (diario.length === 0) {
    return {
      rachaDias: 0,
      sesionesSemana: 0,
      totalSesiones: 0,
      ultimoAnimo: null,
      ultimoDolor: null,
    };
  }

  const ordenadas = [...diario].sort((a, b) => b.fecha.localeCompare(a.fecha));
  const fechasUnicas = Array.from(new Set(ordenadas.map((d) => d.fecha)));
  const hoy = getTodayISO();
  const ayer = addDaysISO(hoy, -1);
  const hace7Dias = addDaysISO(hoy, -6);

  const sesionesSemana = ordenadas.filter((d) => d.fecha >= hace7Dias).length;

  let rachaDias = 0;
  if (fechasUnicas[0] === hoy || fechasUnicas[0] === ayer) {
    let esperada = fechasUnicas[0];
    for (const fecha of fechasUnicas) {
      if (fecha === esperada) {
        rachaDias += 1;
        esperada = addDaysISO(esperada, -1);
      } else {
        break;
      }
    }
  }

  return {
    rachaDias,
    sesionesSemana,
    totalSesiones: diario.length,
    ultimoAnimo: ordenadas[0]?.estado_animo ?? null,
    ultimoDolor: ordenadas[0]?.nivel_dolor_fisico ?? null,
  };
}

export function generarGuiaMotivacional(
  metas: Meta[],
  diario: DiarioEntrada[],
  nombreJugador?: string
): GuiaMotivacional {
  const racha = calcularRachaDiario(diario);
  const primerNombre = nombreJugador?.trim().split(' ')[0] || 'Atleta';
  const metasActivas = metas.filter((m) => m.estado_entrenador !== 'Lograda');
  const metasLogradas = metas.filter((m) => m.estado_entrenador === 'Lograda');

  const tipoAlertaNuevaMeta: GuiaMotivacional['tipoAlertaNuevaMeta'] =
    metas.length === 0
      ? 'sin_metas'
      : metasActivas.length === 0 && metasLogradas.length > 0
      ? 'todas_logradas'
      : null;

  let tituloImpulso = '';
  let mensajeImpulso = '';
  let etiquetaEstado = '';
  const consejos: ConsejoObjetivo[] = [];

  if (racha.ultimoAnimo === null) {
    etiquetaEstado = 'Inicio de seguimiento';
    tituloImpulso = `${primerNombre}, construye tu ritmo paso a paso`;
    mensajeImpulso =
      'Registrar tu diario después de cada sesión toma menos de un minuto y ayuda a tu entrenador a acompañarte mejor en cada entrenamiento y torneo.';
    consejos.push(
      {
        enfoque: 'Hábito en cancha',
        titulo: 'Registra justo al terminar de entrenar',
        detalle:
          'Guarda tu check-in antes de salir del gimnasio: así capturas con precisión tu esfuerzo, sensaciones y metas del día.',
      },
      {
        enfoque: 'Metas claras',
        titulo: 'Empieza con una meta de proceso',
        detalle:
          'Elige una acción que dependa 100% de ti, como flexionar piernas en defensa o comunicar cada balón libre.',
      },
      {
        enfoque: 'Constancia',
        titulo: 'Pequeños pasos cada semana',
        detalle:
          'No necesitas entrenamientos perfectos; sumar 3 o 4 registros semanales construye disciplina real.',
      },
      {
        enfoque: 'Comunicación',
        titulo: 'Usa tu bitácora como puente con el coach',
        detalle:
          'Anota qué salió bien y qué te costó trabajo para recibir retroalimentación más puntual.',
      }
    );
  } else if (racha.ultimoAnimo <= 2) {
    etiquetaEstado = 'Ánimo por cuidar';
    tituloImpulso =
      racha.sesionesSemana >= 2
        ? `${primerNombre}, tu constancia vale mucho incluso en días pesados`
        : `${primerNombre}, un error no define tu nivel como jugador`;
    mensajeImpulso =
      'En los días en que el ánimo baja, enfocarte en una sola acción técnica sencilla devuelve la confianza. Recuerda apoyarte en tus metas de proceso y en el feedback del entrenador.';
    consejos.push(
      {
        enfoque: 'Mentalidad',
        titulo: 'Divide tu meta en micro-objetivos de un set',
        detalle:
          'En lugar de pensar en todo el partido, concéntrate en cumplir tu foco técnico solo durante las próximas 5 jugadas.',
      },
      {
        enfoque: 'Confianza',
        titulo: 'Celebra al menos un acierto por sesión',
        detalle:
          'Anota en tu diario una acción que sí lograste bien hoy; entrenar la mente para notar avances reduce la frustración.',
      },
      {
        enfoque: 'Recuperación',
        titulo:
          racha.ultimoDolor && racha.ultimoDolor >= 4
            ? 'Prioriza descanso y avisa cualquier molestia'
            : 'Respira y reinicia tras cada punto',
        detalle:
          racha.ultimoDolor && racha.ultimoDolor >= 4
            ? 'Reportaste fatiga o dolor alto: hidrátate, estira suave y platícalo con tu entrenador antes de exigirte de más.'
            : 'Usa una rutina corta entre puntos (acomodar manos o soltar aire) para dejar atrás el error anterior.',
      },
      {
        enfoque: 'Acompañamiento',
        titulo: 'Revisa las indicaciones de tu entrenador',
        detalle:
          'Leer tus metas con retroalimentación te recuerda exactamente qué corregir en el siguiente calentamiento.',
      }
    );
  } else if (racha.ultimoAnimo === 3) {
    etiquetaEstado = 'Ritmo estable';
    tituloImpulso =
      racha.rachaDias >= 3
        ? `Gran disciplina, ${primerNombre}: ${racha.rachaDias} días seguidos registrando`
        : `${primerNombre}, la constancia diaria convierte metas en hábitos`;
    mensajeImpulso =
      'Mantienes un estado estable para seguir puliendo detalles técnicos. Aprovecha esta calma para evaluar con honestidad tus estrellas de avance y sumar una sesión más a tu semana.';
    consejos.push(
      {
        enfoque: 'Técnica',
        titulo: 'Llega a entrenar con un foco único en mente',
        detalle:
          'Antes de tocar el balón, repasa el título de tu meta activa para dirigir ahí tu atención en cada repetición.',
      },
      {
        enfoque: 'Autoevaluación',
        titulo: 'Actualiza tus estrellas al cierre de la semana',
        detalle:
          'Comparar cómo te sentías el lunes frente al viernes te ayuda a notar mejoras reales en tu ejecución.',
      },
      {
        enfoque: 'Ritmo semanal',
        titulo: 'Sostén tu racha con registros breves',
        detalle:
          'Ya llevas ' +
          `${racha.sesionesSemana} ${racha.sesionesSemana === 1 ? 'sesión' : 'sesiones'} esta semana; ` +
          'una nota de una línea basta para mantener tu seguimiento vivo.',
      },
      {
        enfoque: 'Equipo',
        titulo: 'Comunica temprano en cada jugada',
        detalle:
          'Pedir el balón y apoyar a tus compañeros eleva tu energía y la del grupo cuando el entrenamiento se vuelve exigente.',
      }
    );
  } else {
    etiquetaEstado = 'Gran momento';
    tituloImpulso =
      racha.rachaDias >= 2 || racha.sesionesSemana >= 3
        ? `¡Imparable, ${primerNombre}! ${racha.sesionesSemana} sesiones esta semana y ánimo al máximo`
        : `¡Excelente energía, ${primerNombre}! Aprovéchala para conquistar tus metas`;
    mensajeImpulso =
      metasLogradas.length > 0
        ? `Ya sumas ${metasLogradas.length} ${metasLogradas.length === 1 ? 'meta lograda' : 'metas logradas'}. Canaliza este gran momento manteniendo la precisión técnica y ayudando a elevar el ritmo del equipo.`
        : 'Tu buen estado de ánimo es el mejor combustible para retarte en los ejercicios difíciles y acercarte a tu siguiente objetivo validado.';
    consejos.push(
      {
        enfoque: 'Alto rendimiento',
        titulo: 'Sube la exigencia en la parte final del entreno',
        detalle:
          'Cuando ya estés cansado es cuando más vale mantener tu postura y técnica; busca cumplir tu meta en los últimos 15 minutos.',
      },
      {
        enfoque: 'Liderazgo',
        titulo: 'Contagia tu ritmo positivo en cancha',
        detalle:
          'Cuando te sientes fuerte emocionalmente, animar a un compañero después de un fallo fortalece a todo Chapultepec Voleibol.',
      },
      {
        enfoque: 'Progreso',
        titulo: 'Prepárate para el siguiente escalón',
        detalle:
          'Si ya sientes dominada tu meta actual, actualiza tu autoevaluación y piensa qué nuevo reto técnico quieres proponer después.',
      },
      {
        enfoque: 'Cuidado físico',
        titulo: 'No descuides la recuperación en días buenos',
        detalle:
          'Sentirse motivado invita a dar el 100%, pero estirar y dormir bien asegura que ese nivel dure toda la temporada.',
      }
    );
  }

  return {
    tipoAlertaNuevaMeta,
    racha,
    tituloImpulso,
    mensajeImpulso,
    etiquetaEstado,
    consejos,
  };
}

