import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  runTransaction,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentReference,
} from 'firebase/firestore';
import { APP_CONFIG } from '../config/appConfig';
import { OperationType, db, handleFirestoreError } from '../firebase';
import type {
  AnuncioTablon,
  BillingAthleteRecord,
  CategoriaTablon,
  CoachNotificationItem,
  DestinatarioTablon,
  DiarioEntrada,
  EntrenadorClub,
  EntrenadorNotificacionVista,
  EquipoChapultepec,
  EstadoMeta,
  HorizonteMeta,
  ImagenAdjunta,
  LogroStickerId,
  Meta,
  PortadaBannerConfig,
  PosicionVoleibol,
  RamaVoleibol,
  ReaccionConteoMap,
  ReaccionItem,
  ReaccionTargetTipo,
  ReaccionTipo,
  ReconocimientoSticker,
  RespuestaHilo,
  RolUsuario,
  TipoMeta,
  Usuario,
} from '../types/volleymind';
import type { CompressedImagePayload } from '../utils/imageUpload';
import { buildReconocimientoStickerId } from '../utils/stickerCatalog';
import {
  buildReaccionDocId,
  normalizeEntrenadoresClub,
  normalizeEquipoClub,
  sortAnunciosTablon,
  sortRespuestasHilo,
} from '../utils/volleyballHelpers';

export interface UpdateAtletaPerfilInput {
  nombre_completo: string;
  rama?: RamaVoleibol | '';
  equipo?: EquipoChapultepec | '';
  entrenadores?: EntrenadorClub[];
  fecha_nacimiento: string;
  numero_camiseta: number;
  posicion_principal: Usuario['posicion_principal'];
  estatura_cm: number;
  alcance_ataque_cm: number;
  nombre_tutor: string;
  telefono_tutor: string;
  consentimiento_datos: boolean;
}

export interface CreateMetaInput {
  atleta_id: string;
  titulo: string;
  tipo: TipoMeta;
  horizonte: HorizonteMeta;
  fecha_limite: string;
}

export interface CreateDiarioInput {
  atleta_id: string;
  fecha: string;
  tipo_sesion: DiarioEntrada['tipo_sesion'];
  estado_animo: number;
  nivel_dolor_fisico: number;
  esfuerzo_percibido_rpe: number;
  cumplio_meta_proceso: DiarioEntrada['cumplio_meta_proceso'];
  nota_positiva: string;
  nota_mejora: string;
}

export interface MetaFeedbackVideoInput {
  youtubeId: string;
  titulo: string;
  aptoMenores: boolean;
}

export interface AttachedImageInput {
  existingImagenId?: string;
  titulo?: string;
  nuevoArchivo?: CompressedImagePayload | null;
}

export interface CreateAnuncioTablonInput {
  titulo: string;
  contenido: string;
  categoria: CategoriaTablon;
  destinatario: DestinatarioTablon;
  fijado: boolean;
  en_portada?: boolean;
  autor_id: string;
  autor_nombre: string;
  video?: MetaFeedbackVideoInput;
  imagen?: AttachedImageInput;
}

export interface UpdateAnuncioTablonInput {
  titulo: string;
  contenido: string;
  categoria: CategoriaTablon;
  destinatario: DestinatarioTablon;
  fijado: boolean;
  en_portada?: boolean;
  autor_id: string;
  autor_nombre: string;
  video?: MetaFeedbackVideoInput;
  imagen?: AttachedImageInput;
  prevImagenId?: string;
}

export interface ToggleReaccionInput {
  targetTipo: ReaccionTargetTipo;
  targetId: string;
  atletaId: string;
  autorId: string;
  autorNombre: string;
  autorRol: RolUsuario;
  reaccion: ReaccionTipo;
}

export interface CreateRespuestaHiloInput {
  targetTipo: ReaccionTargetTipo;
  targetId: string;
  targetDestinatario: DestinatarioTablon | 'Privado';
  atletaId: string;
  autorId: string;
  autorNombre: string;
  autorRol: RolUsuario;
  mensaje: string;
  imagen?: CompressedImagePayload | null;
  imagenTitulo?: string;
}

function generateId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

const imagenAdjuntaCache = new Map<string, ImagenAdjunta>();
const inflightImagenRequests = new Map<string, Promise<ImagenAdjunta | null>>();

export function primeImagenAdjuntaCache(imagen: ImagenAdjunta): void {
  imagenAdjuntaCache.set(imagen.id, imagen);
}

export async function getImagenAdjuntaFromFirestore(
  imagenId: string
): Promise<ImagenAdjunta | null> {
  if (!imagenId || !/^[a-zA-Z0-9_-]{1,128}$/.test(imagenId)) {
    return null;
  }
  const cached = imagenAdjuntaCache.get(imagenId);
  if (cached) return cached;

  const inflight = inflightImagenRequests.get(imagenId);
  if (inflight) return inflight;

  const path = `imagenes_adjuntas/${imagenId}`;
  const req = (async () => {
    try {
      const snap = await getDoc(doc(db, 'imagenes_adjuntas', imagenId));
      if (!snap.exists()) return null;
      const data = snap.data() as ImagenAdjunta;
      imagenAdjuntaCache.set(imagenId, data);
      return data;
    } catch (error) {
      console.error(`Error loading image ${path}:`, error);
      throw error;
    } finally {
      inflightImagenRequests.delete(imagenId);
    }
  })();

  inflightImagenRequests.set(imagenId, req);
  return req;
}

export function isHeadCoachEmail(email?: string | null): boolean {
  const normalized = (email ?? '').trim().toLowerCase();
  return APP_CONFIG.coachEmails.includes(normalized);
}

export async function ensureUserProfileOnSignIn(
  firebaseUser: User
): Promise<Usuario> {
  const path = `usuarios/${firebaseUser.uid}`;
  const ref = doc(db, 'usuarios', firebaseUser.uid);

  let existingSnap;
  try {
    existingSnap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  const isCoach = isHeadCoachEmail(firebaseUser.email);

  if (existingSnap.exists()) {
    const existingData = existingSnap.data() as Usuario;
    if (isCoach && existingData.rol !== 'entrenador') {
      const nowIso = new Date().toISOString().slice(0, 40);
      try {
        await updateDoc(ref, {
          rol: 'entrenador',
          onboarding_completo: true,
          consentimiento_datos: true,
          fecha_actualizacion: nowIso,
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
      return {
        ...existingData,
        rol: 'entrenador',
        onboarding_completo: true,
        consentimiento_datos: true,
        fecha_actualizacion: nowIso,
      };
    }
    return existingData;
  }

  const rawName = (firebaseUser.displayName ?? '').trim();
  const safeName = (
    rawName.length >= 2
      ? rawName
      : isCoach
        ? 'Entrenador en Jefe'
        : 'Atleta Chapultepec'
  ).slice(0, 120);

  const nowIso = new Date().toISOString().slice(0, 40);
  const nuevoPerfil: Usuario = {
    id: firebaseUser.uid,
    rol: isCoach ? 'entrenador' : 'atleta',
    email: (firebaseUser.email ?? '').slice(0, 160),
    photo_url: (firebaseUser.photoURL ?? '').slice(0, 500),
    nombre_completo: safeName,
    fecha_nacimiento: isCoach ? '1985-01-01' : '2011-01-01',
    numero_camiseta: 0,
    posicion_principal: 'Punta',
    estatura_cm: isCoach ? 180 : 165,
    alcance_ataque_cm: isCoach ? 300 : 260,
    nombre_tutor: isCoach ? 'N/A' : '',
    telefono_tutor: '',
    consentimiento_datos: isCoach,
    fecha_registro: nowIso,
    fecha_actualizacion: nowIso,
    onboarding_completo: isCoach,
  };

  try {
    await setDoc(ref, nuevoPerfil);
    return nuevoPerfil;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

const VALID_POSICIONES: PosicionVoleibol[] = [
  'Armador',
  'Punta',
  'Central',
  'Opuesto',
  'Líbero',
];

function buildAtletaUpdatePayload(
  input: UpdateAtletaPerfilInput,
  markOnboardingComplete: boolean,
  updatedAtIso?: string
): { payload: Record<string, unknown>; fechaActualizacion: string } {
  const fechaActualizacion = (
    updatedAtIso && updatedAtIso.trim().length > 0
      ? updatedAtIso.trim()
      : new Date().toISOString()
  ).slice(0, 40);

  const payload: Record<string, unknown> = {
    nombre_completo: input.nombre_completo.trim().slice(0, 120),
    fecha_nacimiento: input.fecha_nacimiento,
    numero_camiseta: Math.max(0, Math.min(99, Math.round(input.numero_camiseta))),
    posicion_principal: input.posicion_principal,
    estatura_cm: Math.max(100, Math.min(230, Math.round(input.estatura_cm))),
    alcance_ataque_cm: Math.max(
      120,
      Math.min(380, Math.round(input.alcance_ataque_cm))
    ),
    nombre_tutor: input.nombre_tutor.trim().slice(0, 120),
    telefono_tutor: input.telefono_tutor.replace(/\D/g, '').slice(0, 20),
    consentimiento_datos: Boolean(input.consentimiento_datos),
    fecha_actualizacion: fechaActualizacion,
  };

  if (input.rama === 'Femenil' || input.rama === 'Varonil') {
    payload.rama = input.rama;
  } else if (input.rama === '') {
    payload.rama = deleteField();
  }
  const normalizedEquipo = normalizeEquipoClub(input.equipo);
  if (normalizedEquipo) {
    payload.equipo = normalizedEquipo;
  } else if (input.equipo === '' || input.equipo === undefined) {
    payload.equipo = deleteField();
  }
  if (input.entrenadores !== undefined) {
    const normalizedEntrenadores = normalizeEntrenadoresClub(input.entrenadores);
    if (normalizedEntrenadores.length > 0) {
      payload.entrenadores = normalizedEntrenadores;
    } else {
      payload.entrenadores = deleteField();
    }
  }
  if (markOnboardingComplete) {
    payload.onboarding_completo = true;
  }

  return { payload, fechaActualizacion };
}

export async function saveAtletaOnboardingOrProfile(
  uid: string,
  input: UpdateAtletaPerfilInput,
  updatedAtIso?: string
): Promise<string> {
  const path = `usuarios/${uid}`;
  const ref = doc(db, 'usuarios', uid);
  const { payload, fechaActualizacion } = buildAtletaUpdatePayload(
    input,
    true,
    updatedAtIso
  );
  try {
    await updateDoc(ref, payload);
    return fechaActualizacion;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateAtletaByCoachInFirestore(
  atletaId: string,
  actorRol: RolUsuario,
  input: UpdateAtletaPerfilInput,
  updatedAtIso?: string
): Promise<string | null> {
  if (actorRol !== 'entrenador') return null;
  const path = `usuarios/${atletaId}`;
  const ref = doc(db, 'usuarios', atletaId);
  const { payload, fechaActualizacion } = buildAtletaUpdatePayload(
    input,
    false,
    updatedAtIso
  );
  try {
    await updateDoc(ref, payload);
    return fechaActualizacion;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function applyServerAthletePatchToFirestore(
  atletaId: string,
  serverRecord: BillingAthleteRecord,
  existingUser: Usuario
): Promise<void> {
  const path = `usuarios/${atletaId}`;
  const ref = doc(db, 'usuarios', atletaId);

  const safeNombre =
    serverRecord.nombre_completo && serverRecord.nombre_completo.trim().length >= 2
      ? serverRecord.nombre_completo.trim().slice(0, 120)
      : existingUser.nombre_completo;

  const safeNacimiento =
    serverRecord.fecha_nacimiento &&
    /^\d{4}-\d{2}-\d{2}$/.test(serverRecord.fecha_nacimiento)
      ? serverRecord.fecha_nacimiento
      : existingUser.fecha_nacimiento;

  const safeCamiseta = Number.isFinite(Number(serverRecord.numero_camiseta))
    ? Math.max(0, Math.min(99, Math.round(Number(serverRecord.numero_camiseta))))
    : existingUser.numero_camiseta;

  const safePosicion =
    serverRecord.posicion_principal &&
    VALID_POSICIONES.includes(serverRecord.posicion_principal)
      ? serverRecord.posicion_principal
      : existingUser.posicion_principal;

  const safeEstatura =
    typeof serverRecord.estatura_cm === 'number' &&
    Number.isFinite(serverRecord.estatura_cm)
      ? Math.max(100, Math.min(230, Math.round(serverRecord.estatura_cm)))
      : existingUser.estatura_cm;

  const safeAlcance =
    typeof serverRecord.alcance_ataque_cm === 'number' &&
    Number.isFinite(serverRecord.alcance_ataque_cm)
      ? Math.max(120, Math.min(380, Math.round(serverRecord.alcance_ataque_cm)))
      : existingUser.alcance_ataque_cm;

  const safeEmail =
    serverRecord.email && serverRecord.email.trim().length > 0
      ? serverRecord.email.trim().slice(0, 160)
      : existingUser.email;

  const payload: Record<string, unknown> = {
    nombre_completo: safeNombre,
    fecha_nacimiento: safeNacimiento,
    numero_camiseta: safeCamiseta,
    posicion_principal: safePosicion,
    estatura_cm: safeEstatura,
    alcance_ataque_cm: safeAlcance,
    nombre_tutor: (serverRecord.nombre_tutor ?? '').trim().slice(0, 120),
    telefono_tutor: (serverRecord.telefono_tutor ?? '')
      .replace(/\D/g, '')
      .slice(0, 20),
    email: safeEmail,
    fecha_actualizacion: (
      serverRecord.actualizado_en || new Date().toISOString()
    ).slice(0, 40),
  };

  if (serverRecord.rama === 'Femenil' || serverRecord.rama === 'Varonil') {
    payload.rama = serverRecord.rama;
  } else {
    payload.rama = deleteField();
  }

  const normalizedEquipo = normalizeEquipoClub(serverRecord.equipo);
  if (normalizedEquipo) {
    payload.equipo = normalizedEquipo;
  } else {
    payload.equipo = deleteField();
  }

  const normalizedEntrenadores = normalizeEntrenadoresClub(
    serverRecord.entrenadores
  );
  if (normalizedEntrenadores.length > 0) {
    payload.entrenadores = normalizedEntrenadores;
  } else {
    payload.entrenadores = deleteField();
  }

  try {
    await updateDoc(ref, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteMetaByCoachInFirestore(
  metaId: string,
  actorRol: RolUsuario
): Promise<void> {
  if (actorRol !== 'entrenador') return;
  const path = `metas/${metaId}`;
  try {
    const [metaSnap, reaccionesSnap, respuestasSnap] = await Promise.all([
      getDoc(doc(db, 'metas', metaId)),
      getDocs(
        query(collection(db, 'reacciones'), where('target_id', '==', metaId))
      ),
      getDocs(
        query(
          collection(db, 'respuestas_hilo'),
          where('target_id', '==', metaId)
        )
      ),
    ]);
    const refs: DocumentReference[] = [
      ...reaccionesSnap.docs.map((d) => d.ref),
      ...respuestasSnap.docs.map((d) => d.ref),
      doc(db, 'metas', metaId),
    ];
    if (metaSnap.exists()) {
      const metaData = metaSnap.data() as Meta;
      if (metaData.imagen_id) {
        refs.push(doc(db, 'imagenes_adjuntas', metaData.imagen_id));
      }
    }
    for (const respDoc of respuestasSnap.docs) {
      const respData = respDoc.data() as RespuestaHilo;
      if (respData.imagen_id) {
        refs.push(doc(db, 'imagenes_adjuntas', respData.imagen_id));
      }
    }
    for (let i = 0; i < refs.length; i += 450) {
      const batch = writeBatch(db);
      for (const ref of refs.slice(i, i + 450)) {
        batch.delete(ref);
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteDiarioEntradaByCoachInFirestore(
  entradaId: string,
  actorRol: RolUsuario
): Promise<void> {
  if (actorRol !== 'entrenador') return;
  const path = `diario_entradas/${entradaId}`;
  try {
    await deleteDoc(doc(db, 'diario_entradas', entradaId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function deleteAtletaAndHistoryInFirestore(
  atletaId: string,
  actorRol: RolUsuario
): Promise<{ deletedMetas: number; deletedDiario: number }> {
  if (actorRol !== 'entrenador') {
    return { deletedMetas: 0, deletedDiario: 0 };
  }

  const metasQuery = query(
    collection(db, 'metas'),
    where('atleta_id', '==', atletaId)
  );
  const diarioQuery = query(
    collection(db, 'diario_entradas'),
    where('atleta_id', '==', atletaId)
  );
  const reaccionesAutorQuery = query(
    collection(db, 'reacciones'),
    where('autor_id', '==', atletaId)
  );
  const reaccionesAtletaQuery = query(
    collection(db, 'reacciones'),
    where('atleta_id', '==', atletaId)
  );
  const respuestasAutorQuery = query(
    collection(db, 'respuestas_hilo'),
    where('autor_id', '==', atletaId)
  );
  const respuestasAtletaQuery = query(
    collection(db, 'respuestas_hilo'),
    where('atleta_id', '==', atletaId)
  );
  const vistasAtletaQuery = query(
    collection(db, 'entrenador_notificaciones_vistas'),
    where('atleta_id', '==', atletaId)
  );
  const stickersAtletaQuery = query(
    collection(db, 'reconocimientos_stickers'),
    where('atleta_id', '==', atletaId)
  );
  const imagenesAtletaQuery = query(
    collection(db, 'imagenes_adjuntas'),
    where('atleta_id', '==', atletaId)
  );
  const imagenesAutorQuery = query(
    collection(db, 'imagenes_adjuntas'),
    where('autor_id', '==', atletaId)
  );

  let metasSnap;
  let diarioSnap;
  let reaccionesAutorSnap;
  let reaccionesAtletaSnap;
  let respuestasAutorSnap;
  let respuestasAtletaSnap;
  let vistasAtletaSnap;
  let stickersAtletaSnap;
  let imagenesAtletaSnap;
  let imagenesAutorSnap;
  try {
    [
      metasSnap,
      diarioSnap,
      reaccionesAutorSnap,
      reaccionesAtletaSnap,
      respuestasAutorSnap,
      respuestasAtletaSnap,
      vistasAtletaSnap,
      stickersAtletaSnap,
      imagenesAtletaSnap,
      imagenesAutorSnap,
    ] = await Promise.all([
      getDocs(metasQuery),
      getDocs(diarioQuery),
      getDocs(reaccionesAutorQuery),
      getDocs(reaccionesAtletaQuery),
      getDocs(respuestasAutorQuery),
      getDocs(respuestasAtletaQuery),
      getDocs(vistasAtletaQuery),
      getDocs(stickersAtletaQuery),
      getDocs(imagenesAtletaQuery),
      getDocs(imagenesAutorQuery),
    ]);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `usuarios/${atletaId}`);
  }

  const uniqueMap = new Map<string, DocumentReference>();
  for (const d of [
    ...metasSnap.docs,
    ...diarioSnap.docs,
    ...reaccionesAutorSnap.docs,
    ...reaccionesAtletaSnap.docs,
    ...respuestasAutorSnap.docs,
    ...respuestasAtletaSnap.docs,
    ...vistasAtletaSnap.docs,
    ...stickersAtletaSnap.docs,
    ...imagenesAtletaSnap.docs,
    ...imagenesAutorSnap.docs,
  ]) {
    uniqueMap.set(d.ref.path, d.ref);
  }
  const usuarioRef = doc(db, 'usuarios', atletaId);
  uniqueMap.set(usuarioRef.path, usuarioRef);

  const refsToDelete = Array.from(uniqueMap.values());
  const CHUNK_SIZE = 450;
  try {
    for (let i = 0; i < refsToDelete.length; i += CHUNK_SIZE) {
      const batch = writeBatch(db);
      const chunk = refsToDelete.slice(i, i + CHUNK_SIZE);
      for (const ref of chunk) {
        batch.delete(ref);
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `usuarios/${atletaId}`);
  }

  return {
    deletedMetas: metasSnap.size,
    deletedDiario: diarioSnap.size,
  };
}

export async function createMetaInFirestore(
  input: CreateMetaInput
): Promise<void> {
  const metaId = generateId('meta');
  const path = `metas/${metaId}`;
  const ref = doc(db, 'metas', metaId);
  const nuevaMeta: Meta = {
    id: metaId,
    atleta_id: input.atleta_id,
    titulo: input.titulo.trim().slice(0, 160),
    tipo: input.tipo,
    horizonte: input.horizonte,
    autoevaluacion_atleta: 3,
    estado_entrenador: 'Pendiente',
    feedback_entrenador: '',
    fecha_creacion: new Date().toISOString().slice(0, 40),
    fecha_limite: input.fecha_limite,
    feedback_leido_atleta: true,
  };

  try {
    await setDoc(ref, nuevaMeta);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAtletaAutoevaluacionInFirestore(
  metaId: string,
  valor: number
): Promise<void> {
  const path = `metas/${metaId}`;
  const ref = doc(db, 'metas', metaId);
  const clamped = Math.max(1, Math.min(5, Math.round(valor)));
  try {
    await updateDoc(ref, {
      autoevaluacion_atleta: clamped,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function evaluateMetaAsCoachInFirestore(
  metaId: string,
  actorRol: RolUsuario,
  coachId: string,
  atletaId: string,
  estado: EstadoMeta,
  feedback: string,
  video?: MetaFeedbackVideoInput,
  imagen?: AttachedImageInput,
  prevImagenId?: string
): Promise<void> {
  if (actorRol !== 'entrenador') return;
  const path = `metas/${metaId}`;
  const ref = doc(db, 'metas', metaId);
  const cleanFeedback = feedback.trim().slice(0, 500);
  const rawVideoId = (video?.youtubeId ?? '').trim();
  const hasValidVideo =
    /^[a-zA-Z0-9_-]{11}$/.test(rawVideoId) && Boolean(video?.aptoMenores);
  const cleanVideoId = hasValidVideo ? rawVideoId : '';
  const cleanVideoTitulo = hasValidVideo
    ? (video?.titulo ?? '').trim().slice(0, 120)
    : '';

  const batch = writeBatch(db);
  let nextImagenId = '';
  let nextImagenTitulo = '';
  let newImagenDoc: ImagenAdjunta | null = null;

  if (imagen?.nuevoArchivo) {
    const newId = generateId('img');
    newImagenDoc = {
      id: newId,
      target_tipo: 'meta',
      target_destinatario: 'Privado',
      atleta_id: atletaId,
      autor_id: coachId,
      autor_rol: 'entrenador',
      mime_type: imagen.nuevoArchivo.mimeType,
      data_url: imagen.nuevoArchivo.dataUrl,
      ancho: imagen.nuevoArchivo.ancho,
      alto: imagen.nuevoArchivo.alto,
      fecha_creacion: new Date().toISOString().slice(0, 40),
    };
    nextImagenId = newId;
    nextImagenTitulo = (imagen.titulo ?? '').trim().slice(0, 120);
    batch.set(doc(db, 'imagenes_adjuntas', newId), newImagenDoc);
  } else if (imagen?.existingImagenId) {
    nextImagenId = imagen.existingImagenId;
    nextImagenTitulo = (imagen.titulo ?? '').trim().slice(0, 120);
  }

  if (prevImagenId && prevImagenId !== nextImagenId) {
    batch.delete(doc(db, 'imagenes_adjuntas', prevImagenId));
    imagenAdjuntaCache.delete(prevImagenId);
  }

  const hasContent =
    cleanFeedback.length > 0 ||
    cleanVideoId.length > 0 ||
    nextImagenId.length > 0;

  batch.update(ref, {
    estado_entrenador: estado,
    feedback_entrenador: cleanFeedback,
    fecha_evaluacion: new Date().toISOString().slice(0, 40),
    feedback_leido_atleta: !hasContent,
    video_youtube_id: cleanVideoId,
    video_titulo: cleanVideoTitulo,
    video_apto_menores: hasValidVideo,
    imagen_id: nextImagenId,
    imagen_titulo: nextImagenTitulo,
  });

  try {
    await batch.commit();
    if (newImagenDoc) {
      primeImagenAdjuntaCache(newImagenDoc);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markMetaFeedbackAsReadInFirestore(
  metaId: string
): Promise<void> {
  const path = `metas/${metaId}`;
  const ref = doc(db, 'metas', metaId);
  try {
    await updateDoc(ref, {
      feedback_leido_atleta: true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function addDiarioEntradaInFirestore(
  input: CreateDiarioInput
): Promise<void> {
  const entradaId = generateId('diario');
  const path = `diario_entradas/${entradaId}`;
  const ref = doc(db, 'diario_entradas', entradaId);

  const nuevaEntrada: DiarioEntrada = {
    id: entradaId,
    atleta_id: input.atleta_id,
    fecha: input.fecha,
    tipo_sesion: input.tipo_sesion,
    estado_animo: Math.max(1, Math.min(5, Math.round(input.estado_animo))),
    nivel_dolor_fisico: Math.max(
      1,
      Math.min(5, Math.round(input.nivel_dolor_fisico))
    ),
    esfuerzo_percibido_rpe: Math.max(
      1,
      Math.min(10, Math.round(input.esfuerzo_percibido_rpe))
    ),
    cumplio_meta_proceso: input.cumplio_meta_proceso,
    nota_positiva: input.nota_positiva.trim().slice(0, 200),
    nota_mejora: input.nota_mejora.trim().slice(0, 200),
    leido_por_entrenador: false,
  };

  try {
    await setDoc(ref, nuevaEntrada);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function markDiarioAsReadInFirestore(
  entradaId: string,
  actorRol: RolUsuario
): Promise<void> {
  if (actorRol !== 'entrenador') return;
  const path = `diario_entradas/${entradaId}`;
  const ref = doc(db, 'diario_entradas', entradaId);
  try {
    await updateDoc(ref, {
      leido_por_entrenador: true,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// Real-time Firestore Subscriptions
export function subscribeToUserDoc(
  uid: string,
  onData: (usuario: Usuario | null) => void,
  onError: (err: Error) => void
) {
  const path = `usuarios/${uid}`;
  return onSnapshot(
    doc(db, 'usuarios', uid),
    (snap) => {
      onData(snap.exists() ? (snap.data() as Usuario) : null);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, path);
      } catch (e) {
        onError(e as Error);
      }
    }
  );
}

export function subscribeToAllAtletas(
  onData: (atletas: Usuario[]) => void,
  onError: (err: Error) => void
) {
  const path = 'usuarios';
  const q = query(collection(db, 'usuarios'), where('rol', '==', 'atleta'));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as Usuario)
        .filter((u) => u.onboarding_completo)
        .sort((a, b) => a.nombre_completo.localeCompare(b.nombre_completo, 'es'));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        onError(e as Error);
      }
    }
  );
}

export function subscribeToAtletaMetas(
  uid: string,
  onData: (metas: Meta[]) => void,
  onError: (err: Error) => void
) {
  const path = 'metas';
  const q = query(collection(db, 'metas'), where('atleta_id', '==', uid));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as Meta)
        .sort((a, b) => b.fecha_creacion.localeCompare(a.fecha_creacion));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        onError(e as Error);
      }
    }
  );
}

export function subscribeToAllMetas(
  onData: (metas: Meta[]) => void,
  onError: (err: Error) => void
) {
  const path = 'metas';
  return onSnapshot(
    collection(db, 'metas'),
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as Meta)
        .sort((a, b) => b.fecha_creacion.localeCompare(a.fecha_creacion));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        onError(e as Error);
      }
    }
  );
}

export function subscribeToAtletaDiario(
  uid: string,
  onData: (diario: DiarioEntrada[]) => void,
  onError: (err: Error) => void
) {
  const path = 'diario_entradas';
  const q = query(
    collection(db, 'diario_entradas'),
    where('atleta_id', '==', uid)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as DiarioEntrada)
        .sort((a, b) => b.fecha.localeCompare(a.fecha));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        onError(e as Error);
      }
    }
  );
}

export function subscribeToAllDiario(
  onData: (diario: DiarioEntrada[]) => void,
  onError: (err: Error) => void
) {
  const path = 'diario_entradas';
  return onSnapshot(
    collection(db, 'diario_entradas'),
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as DiarioEntrada)
        .sort((a, b) => b.fecha.localeCompare(a.fecha));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        onError(e as Error);
      }
    }
  );
}

function sanitizeSafeVideoFields(video?: MetaFeedbackVideoInput): {
  video_youtube_id: string;
  video_titulo: string;
  video_apto_menores: boolean;
} {
  const rawVideoId = (video?.youtubeId ?? '').trim();
  const hasValidVideo =
    /^[a-zA-Z0-9_-]{11}$/.test(rawVideoId) && Boolean(video?.aptoMenores);
  return {
    video_youtube_id: hasValidVideo ? rawVideoId : '',
    video_titulo: hasValidVideo
      ? (video?.titulo ?? '').trim().slice(0, 120)
      : '',
    video_apto_menores: hasValidVideo,
  };
}

function buildPortadaResumen(contenido: string): string {
  const normalized = contenido.replace(/\s+/g, ' ').trim();
  if (normalized.length <= 140) return normalized;
  const sliced = normalized.slice(0, 137);
  const lastSpace = sliced.lastIndexOf(' ');
  return `${(lastSpace > 80 ? sliced.slice(0, lastSpace) : sliced).trim()}...`;
}

function buildPortadaBannerPayload(params: {
  activo: boolean;
  anuncioId?: string;
  categoria?: CategoriaTablon;
  titulo?: string;
  contenido?: string;
  nowIso: string;
}): PortadaBannerConfig {
  return {
    id: 'banner_activo',
    activo: params.activo,
    anuncio_id: params.activo ? (params.anuncioId ?? '').slice(0, 128) : '',
    categoria: params.categoria ?? 'Anuncio',
    titulo: params.activo ? (params.titulo ?? '').trim().slice(0, 120) : '',
    resumen: params.activo ? buildPortadaResumen(params.contenido ?? '') : '',
    fecha_actualizacion: params.nowIso.slice(0, 40),
  };
}

export async function createAnuncioTablonInFirestore(
  actorRol: RolUsuario,
  input: CreateAnuncioTablonInput
): Promise<void> {
  if (actorRol !== 'entrenador') return;
  const anuncioId = generateId('aviso');
  const path = `tablon_anuncios/${anuncioId}`;
  const nowIso = new Date().toISOString().slice(0, 40);
  const safeAutorNombre =
    input.autor_nombre.trim().slice(0, 120) || 'Entrenador en Jefe';
  const safeVideo = sanitizeSafeVideoFields(input.video);
  const activarPortada = Boolean(input.en_portada);

  const batch = writeBatch(db);
  let nextImagenId = '';
  let nextImagenTitulo = '';
  let newImagenDoc: ImagenAdjunta | null = null;

  if (input.imagen?.nuevoArchivo) {
    const newId = generateId('img');
    newImagenDoc = {
      id: newId,
      target_tipo: 'tablon',
      target_destinatario: input.destinatario,
      atleta_id: '',
      autor_id: input.autor_id,
      autor_rol: 'entrenador',
      mime_type: input.imagen.nuevoArchivo.mimeType,
      data_url: input.imagen.nuevoArchivo.dataUrl,
      ancho: input.imagen.nuevoArchivo.ancho,
      alto: input.imagen.nuevoArchivo.alto,
      fecha_creacion: nowIso,
    };
    nextImagenId = newId;
    nextImagenTitulo = (input.imagen.titulo ?? '').trim().slice(0, 120);
    batch.set(doc(db, 'imagenes_adjuntas', newId), newImagenDoc);
  }

  const cleanTitulo = input.titulo.trim().slice(0, 120);
  const cleanContenido = input.contenido.trim().slice(0, 1500);

  if (activarPortada) {
    const prevPortadaSnap = await getDocs(
      query(collection(db, 'tablon_anuncios'), where('en_portada', '==', true))
    );
    for (const prevDoc of prevPortadaSnap.docs) {
      batch.update(prevDoc.ref, { en_portada: false });
    }
    batch.set(
      doc(db, 'portada_config', 'banner_activo'),
      buildPortadaBannerPayload({
        activo: true,
        anuncioId,
        categoria: input.categoria,
        titulo: cleanTitulo,
        contenido: cleanContenido,
        nowIso,
      })
    );
  }

  const nuevoAnuncio: AnuncioTablon = {
    id: anuncioId,
    titulo: cleanTitulo,
    contenido: cleanContenido,
    categoria: input.categoria,
    destinatario: input.destinatario,
    fijado: Boolean(input.fijado),
    en_portada: activarPortada,
    publicado: true,
    autor_id: input.autor_id,
    autor_nombre: safeAutorNombre.length >= 2 ? safeAutorNombre : 'Coach',
    fecha_creacion: nowIso,
    fecha_actualizacion: nowIso,
    ...safeVideo,
    imagen_id: nextImagenId,
    imagen_titulo: nextImagenTitulo,
  };

  batch.set(doc(db, 'tablon_anuncios', anuncioId), nuevoAnuncio);

  try {
    await batch.commit();
    if (newImagenDoc) {
      primeImagenAdjuntaCache(newImagenDoc);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateAnuncioTablonInFirestore(
  anuncioId: string,
  actorRol: RolUsuario,
  input: UpdateAnuncioTablonInput
): Promise<void> {
  if (actorRol !== 'entrenador') return;
  const path = `tablon_anuncios/${anuncioId}`;
  const nowIso = new Date().toISOString().slice(0, 40);
  const safeAutorNombre =
    input.autor_nombre.trim().slice(0, 120) || 'Entrenador en Jefe';
  const safeVideo = sanitizeSafeVideoFields(input.video);
  const cleanTitulo = input.titulo.trim().slice(0, 120);
  const cleanContenido = input.contenido.trim().slice(0, 1500);

  const batch = writeBatch(db);
  let nextImagenId = '';
  let nextImagenTitulo = '';
  let newImagenDoc: ImagenAdjunta | null = null;

  if (input.imagen?.nuevoArchivo) {
    const newId = generateId('img');
    newImagenDoc = {
      id: newId,
      target_tipo: 'tablon',
      target_destinatario: input.destinatario,
      atleta_id: '',
      autor_id: input.autor_id,
      autor_rol: 'entrenador',
      mime_type: input.imagen.nuevoArchivo.mimeType,
      data_url: input.imagen.nuevoArchivo.dataUrl,
      ancho: input.imagen.nuevoArchivo.ancho,
      alto: input.imagen.nuevoArchivo.alto,
      fecha_creacion: nowIso,
    };
    nextImagenId = newId;
    nextImagenTitulo = (input.imagen.titulo ?? '').trim().slice(0, 120);
    batch.set(doc(db, 'imagenes_adjuntas', newId), newImagenDoc);
  } else if (input.imagen?.existingImagenId) {
    nextImagenId = input.imagen.existingImagenId;
    nextImagenTitulo = (input.imagen.titulo ?? '').trim().slice(0, 120);
  }

  if (input.prevImagenId && input.prevImagenId !== nextImagenId) {
    batch.delete(doc(db, 'imagenes_adjuntas', input.prevImagenId));
    imagenAdjuntaCache.delete(input.prevImagenId);
  }

  const updateFields: Record<string, unknown> = {
    titulo: cleanTitulo,
    contenido: cleanContenido,
    categoria: input.categoria,
    destinatario: input.destinatario,
    fijado: Boolean(input.fijado),
    autor_nombre: safeAutorNombre.length >= 2 ? safeAutorNombre : 'Coach',
    fecha_actualizacion: nowIso,
    ...safeVideo,
    imagen_id: nextImagenId,
    imagen_titulo: nextImagenTitulo,
  };

  if (typeof input.en_portada === 'boolean') {
    updateFields.en_portada = input.en_portada;
    if (input.en_portada) {
      const prevPortadaSnap = await getDocs(
        query(collection(db, 'tablon_anuncios'), where('en_portada', '==', true))
      );
      for (const prevDoc of prevPortadaSnap.docs) {
        if (prevDoc.id !== anuncioId) {
          batch.update(prevDoc.ref, { en_portada: false });
        }
      }
      batch.set(
        doc(db, 'portada_config', 'banner_activo'),
        buildPortadaBannerPayload({
          activo: true,
          anuncioId,
          categoria: input.categoria,
          titulo: cleanTitulo,
          contenido: cleanContenido,
          nowIso,
        })
      );
    } else {
      const bannerSnap = await getDoc(doc(db, 'portada_config', 'banner_activo'));
      if (
        bannerSnap.exists() &&
        (bannerSnap.data() as PortadaBannerConfig).anuncio_id === anuncioId
      ) {
        batch.set(
          doc(db, 'portada_config', 'banner_activo'),
          buildPortadaBannerPayload({ activo: false, nowIso })
        );
      }
    }
  }

  batch.update(doc(db, 'tablon_anuncios', anuncioId), updateFields);

  try {
    await batch.commit();
    if (newImagenDoc) {
      primeImagenAdjuntaCache(newImagenDoc);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleAnuncioFijadoInFirestore(
  anuncioId: string,
  actorRol: RolUsuario,
  fijado: boolean
): Promise<void> {
  if (actorRol !== 'entrenador') return;
  const path = `tablon_anuncios/${anuncioId}`;
  try {
    await updateDoc(doc(db, 'tablon_anuncios', anuncioId), {
      fijado: Boolean(fijado),
      fecha_actualizacion: new Date().toISOString().slice(0, 40),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function setAnuncioEnPortadaInFirestore(
  anuncio: AnuncioTablon,
  actorRol: RolUsuario,
  enPortada: boolean
): Promise<void> {
  if (actorRol !== 'entrenador') return;
  const path = `tablon_anuncios/${anuncio.id}`;
  const nowIso = new Date().toISOString().slice(0, 40);

  try {
    const batch = writeBatch(db);
    const prevPortadaSnap = await getDocs(
      query(collection(db, 'tablon_anuncios'), where('en_portada', '==', true))
    );
    for (const prevDoc of prevPortadaSnap.docs) {
      if (prevDoc.id !== anuncio.id) {
        batch.update(prevDoc.ref, { en_portada: false });
      }
    }

    batch.update(doc(db, 'tablon_anuncios', anuncio.id), {
      en_portada: Boolean(enPortada),
      fecha_actualizacion: nowIso,
    });

    if (enPortada) {
      batch.set(
        doc(db, 'portada_config', 'banner_activo'),
        buildPortadaBannerPayload({
          activo: true,
          anuncioId: anuncio.id,
          categoria: anuncio.categoria,
          titulo: anuncio.titulo,
          contenido: anuncio.contenido,
          nowIso,
        })
      );
    } else {
      const bannerSnap = await getDoc(doc(db, 'portada_config', 'banner_activo'));
      if (
        !bannerSnap.exists() ||
        (bannerSnap.data() as PortadaBannerConfig).anuncio_id === anuncio.id
      ) {
        batch.set(
          doc(db, 'portada_config', 'banner_activo'),
          buildPortadaBannerPayload({ activo: false, nowIso })
        );
      }
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteAnuncioTablonInFirestore(
  anuncioId: string,
  actorRol: RolUsuario
): Promise<void> {
  if (actorRol !== 'entrenador') return;
  const path = `tablon_anuncios/${anuncioId}`;
  const nowIso = new Date().toISOString().slice(0, 40);
  try {
    const [anuncioSnap, bannerSnap, reaccionesSnap, respuestasSnap] =
      await Promise.all([
        getDoc(doc(db, 'tablon_anuncios', anuncioId)),
        getDoc(doc(db, 'portada_config', 'banner_activo')),
        getDocs(
          query(
            collection(db, 'reacciones'),
            where('target_id', '==', anuncioId)
          )
        ),
        getDocs(
          query(
            collection(db, 'respuestas_hilo'),
            where('target_id', '==', anuncioId)
          )
        ),
      ]);
    const refs: DocumentReference[] = [
      ...reaccionesSnap.docs.map((d) => d.ref),
      ...respuestasSnap.docs.map((d) => d.ref),
      doc(db, 'tablon_anuncios', anuncioId),
    ];
    if (anuncioSnap.exists()) {
      const anuncioData = anuncioSnap.data() as AnuncioTablon;
      if (anuncioData.imagen_id) {
        refs.push(doc(db, 'imagenes_adjuntas', anuncioData.imagen_id));
      }
    }
    for (const respDoc of respuestasSnap.docs) {
      const respData = respDoc.data() as RespuestaHilo;
      if (respData.imagen_id) {
        refs.push(doc(db, 'imagenes_adjuntas', respData.imagen_id));
      }
    }
    const shouldClearBanner =
      bannerSnap.exists() &&
      (bannerSnap.data() as PortadaBannerConfig).anuncio_id === anuncioId;

    for (let i = 0; i < refs.length; i += 440) {
      const batch = writeBatch(db);
      if (i === 0 && shouldClearBanner) {
        batch.set(
          doc(db, 'portada_config', 'banner_activo'),
          buildPortadaBannerPayload({ activo: false, nowIso })
        );
      }
      for (const ref of refs.slice(i, i + 440)) {
        batch.delete(ref);
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeToPortadaBanner(
  onData: (banner: PortadaBannerConfig | null) => void,
  onError?: (err: Error) => void
) {
  return onSnapshot(
    doc(db, 'portada_config', 'banner_activo'),
    (snap) => {
      if (!snap.exists()) {
        onData(null);
        return;
      }
      const data = snap.data() as PortadaBannerConfig;
      onData(data.activo && data.titulo.trim() ? data : null);
    },
    (error) => {
      console.warn('No se pudo leer el banner público de portada:', error);
      onData(null);
      if (onError) {
        onError(error instanceof Error ? error : new Error(String(error)));
      }
    }
  );
}

export function subscribeToTablonAnuncios(
  actorRol: RolUsuario,
  atletaRama: RamaVoleibol | undefined,
  onData: (anuncios: AnuncioTablon[]) => void,
  onError: (err: Error) => void
) {
  const path = 'tablon_anuncios';
  const q =
    actorRol === 'entrenador'
      ? collection(db, 'tablon_anuncios')
      : query(
          collection(db, 'tablon_anuncios'),
          where('publicado', '==', true),
          where(
            'destinatario',
            'in',
            atletaRama ? ['Todo el club', atletaRama] : ['Todo el club']
          )
        );

  return onSnapshot(
    q,
    (snap) => {
      const list = sortAnunciosTablon(
        snap.docs.map((d) => d.data() as AnuncioTablon)
      );
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        onError(e as Error);
      }
    }
  );
}

const VALID_REACTION_KEYS: ReaccionTipo[] = [
  'like',
  'dislike',
  'fire',
  'volleyball',
  'clap',
  'muscle',
  'pray',
];

function sanitizeReaccionConteoMap(
  raw: Record<string, unknown> | undefined
): ReaccionConteoMap {
  const clean: ReaccionConteoMap = {};
  if (!raw) return clean;
  for (const key of VALID_REACTION_KEYS) {
    const num = Number(raw[key] ?? 0);
    if (Number.isFinite(num) && num > 0) {
      clean[key] = Math.min(5000, Math.round(num));
    }
  }
  return clean;
}

export async function toggleReaccionInFirestore(
  input: ToggleReaccionInput
): Promise<'added' | 'changed' | 'removed'> {
  const targetCollection =
    input.targetTipo === 'tablon' ? 'tablon_anuncios' : 'metas';
  const targetRef = doc(db, targetCollection, input.targetId);
  const reaccionId = buildReaccionDocId(
    input.targetTipo,
    input.targetId,
    input.autorId
  );
  const reaccionRef = doc(db, 'reacciones', reaccionId);
  const path = `reacciones/${reaccionId}`;
  const safeAutorNombre =
    input.autorNombre.trim().slice(0, 120) ||
    (input.autorRol === 'entrenador' ? 'Entrenador en Jefe' : 'Atleta');
  const nowIso = new Date().toISOString().slice(0, 40);

  try {
    return await runTransaction(db, async (tx) => {
      const [targetSnap, reaccionSnap] = await Promise.all([
        tx.get(targetRef),
        tx.get(reaccionRef),
      ]);

      if (!targetSnap.exists()) {
        throw new Error('La publicación o meta ya no existe.');
      }

      const targetData = targetSnap.data() as {
        reacciones_conteo?: Record<string, unknown>;
      };
      const nextConteo = sanitizeReaccionConteoMap(targetData.reacciones_conteo);
      const prevReaccion = reaccionSnap.exists()
        ? (reaccionSnap.data() as ReaccionItem).reaccion
        : null;

      if (prevReaccion === input.reaccion) {
        const decremented = Math.max(0, (nextConteo[prevReaccion] ?? 0) - 1);
        if (decremented > 0) {
          nextConteo[prevReaccion] = decremented;
        } else {
          delete nextConteo[prevReaccion];
        }
        tx.delete(reaccionRef);
        tx.update(targetRef, { reacciones_conteo: nextConteo });
        return 'removed';
      }

      if (prevReaccion) {
        const decremented = Math.max(0, (nextConteo[prevReaccion] ?? 0) - 1);
        if (decremented > 0) {
          nextConteo[prevReaccion] = decremented;
        } else {
          delete nextConteo[prevReaccion];
        }
      }

      nextConteo[input.reaccion] = Math.min(
        5000,
        (nextConteo[input.reaccion] ?? 0) + 1
      );

      if (reaccionSnap.exists()) {
        tx.update(reaccionRef, {
          reaccion: input.reaccion,
          autor_nombre: safeAutorNombre.length >= 2 ? safeAutorNombre : 'Atleta',
          fecha_actualizacion: nowIso,
        });
      } else {
        const newReaccion: ReaccionItem = {
          id: reaccionId,
          target_tipo: input.targetTipo,
          target_id: input.targetId,
          atleta_id: input.targetTipo === 'meta' ? input.atletaId : '',
          autor_id: input.autorId,
          autor_nombre: safeAutorNombre.length >= 2 ? safeAutorNombre : 'Atleta',
          autor_rol: input.autorRol,
          reaccion: input.reaccion,
          fecha_actualizacion: nowIso,
        };
        tx.set(reaccionRef, newReaccion);
      }

      tx.update(targetRef, { reacciones_conteo: nextConteo });
      return prevReaccion ? 'changed' : 'added';
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function addRespuestaHiloInFirestore(
  input: CreateRespuestaHiloInput
): Promise<void> {
  const respuestaId = generateId('resp');
  const path = `respuestas_hilo/${respuestaId}`;
  const cleanMensaje = input.mensaje.trim().slice(0, APP_CONFIG.maxReplyLength);
  const hasImagen = Boolean(input.imagen);
  if (cleanMensaje.length < 2 && !hasImagen) return;

  const safeAutorNombre =
    input.autorNombre.trim().slice(0, 120) ||
    (input.autorRol === 'entrenador' ? 'Entrenador en Jefe' : 'Atleta');
  const nowIso = new Date().toISOString().slice(0, 40);
  const targetDest =
    input.targetTipo === 'meta' ? 'Privado' : input.targetDestinatario;
  const targetAtletaId = input.targetTipo === 'meta' ? input.atletaId : '';

  const batch = writeBatch(db);
  let imagenId = '';
  let newImagenDoc: ImagenAdjunta | null = null;

  if (input.imagen) {
    imagenId = generateId('img');
    newImagenDoc = {
      id: imagenId,
      target_tipo: input.targetTipo,
      target_destinatario: targetDest,
      atleta_id: targetAtletaId,
      autor_id: input.autorId,
      autor_rol: input.autorRol,
      mime_type: input.imagen.mimeType,
      data_url: input.imagen.dataUrl,
      ancho: input.imagen.ancho,
      alto: input.imagen.alto,
      fecha_creacion: nowIso,
    };
    batch.set(doc(db, 'imagenes_adjuntas', imagenId), newImagenDoc);
  }

  const nuevaRespuesta: RespuestaHilo = {
    id: respuestaId,
    target_tipo: input.targetTipo,
    target_id: input.targetId,
    target_destinatario: targetDest,
    atleta_id: targetAtletaId,
    autor_id: input.autorId,
    autor_nombre: safeAutorNombre.length >= 2 ? safeAutorNombre : 'Atleta',
    autor_rol: input.autorRol,
    mensaje: cleanMensaje,
    ...(imagenId
      ? {
          imagen_id: imagenId,
          imagen_titulo: (input.imagenTitulo ?? '').trim().slice(0, 120),
        }
      : {}),
    fecha_creacion: nowIso,
  };

  batch.set(doc(db, 'respuestas_hilo', respuestaId), nuevaRespuesta);

  try {
    await batch.commit();
    if (newImagenDoc) {
      primeImagenAdjuntaCache(newImagenDoc);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteRespuestaHiloByCoachInFirestore(
  respuestaId: string,
  actorRol: RolUsuario
): Promise<void> {
  if (actorRol !== 'entrenador') return;
  const path = `respuestas_hilo/${respuestaId}`;
  try {
    const respRef = doc(db, 'respuestas_hilo', respuestaId);
    const respSnap = await getDoc(respRef);
    const batch = writeBatch(db);
    batch.delete(respRef);
    if (respSnap.exists()) {
      const data = respSnap.data() as RespuestaHilo;
      if (data.imagen_id) {
        batch.delete(doc(db, 'imagenes_adjuntas', data.imagen_id));
        imagenAdjuntaCache.delete(data.imagen_id);
      }
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeToReacciones(
  actorRol: RolUsuario,
  uid: string,
  onData: (reacciones: ReaccionItem[]) => void,
  onError: (err: Error) => void
) {
  const path = 'reacciones';
  const q =
    actorRol === 'entrenador'
      ? collection(db, 'reacciones')
      : query(collection(db, 'reacciones'), where('autor_id', '==', uid));

  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as ReaccionItem)
        .sort((a, b) =>
          b.fecha_actualizacion.localeCompare(a.fecha_actualizacion)
        );
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        onError(e as Error);
      }
    }
  );
}

export function subscribeToRespuestasHilo(
  actorRol: RolUsuario,
  uid: string,
  atletaRama: RamaVoleibol | undefined,
  onData: (respuestas: RespuestaHilo[]) => void,
  onError: (err: Error) => void
) {
  const path = 'respuestas_hilo';

  if (actorRol === 'entrenador') {
    return onSnapshot(
      collection(db, 'respuestas_hilo'),
      (snap) => {
        onData(
          sortRespuestasHilo(snap.docs.map((d) => d.data() as RespuestaHilo))
        );
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch (e) {
          onError(e as Error);
        }
      }
    );
  }

  let tablonItems: RespuestaHilo[] = [];
  let metaItems: RespuestaHilo[] = [];
  const emitMerged = () => {
    onData(sortRespuestasHilo([...tablonItems, ...metaItems]));
  };

  const tablonQuery = query(
    collection(db, 'respuestas_hilo'),
    where(
      'target_destinatario',
      'in',
      atletaRama ? ['Todo el club', atletaRama] : ['Todo el club']
    )
  );
  const metaQuery = query(
    collection(db, 'respuestas_hilo'),
    where('target_tipo', '==', 'meta'),
    where('atleta_id', '==', uid)
  );

  const unsubTablon = onSnapshot(
    tablonQuery,
    (snap) => {
      tablonItems = snap.docs.map((d) => d.data() as RespuestaHilo);
      emitMerged();
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        onError(e as Error);
      }
    }
  );

  const unsubMeta = onSnapshot(
    metaQuery,
    (snap) => {
      metaItems = snap.docs.map((d) => d.data() as RespuestaHilo);
      emitMerged();
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        onError(e as Error);
      }
    }
  );

  return () => {
    unsubTablon();
    unsubMeta();
  };
}

export async function markCoachNotificationAttendedInFirestore(
  actorRol: RolUsuario,
  item: CoachNotificationItem
): Promise<void> {
  if (actorRol !== 'entrenador') return;
  const path = `entrenador_notificaciones_vistas/${item.id}`;
  const nowIso = new Date().toISOString().slice(0, 40);
  const vista: EntrenadorNotificacionVista = {
    id: item.id,
    tipo: item.tipo,
    evento_ts: item.fechaEvento.slice(0, 40),
    atendido_en: nowIso,
    atleta_id: item.atletaId || '',
  };

  try {
    const ops: Promise<unknown>[] = [
      setDoc(doc(db, 'entrenador_notificaciones_vistas', item.id), vista),
    ];
    if (item.targetDiarioId) {
      ops.push(
        updateDoc(doc(db, 'diario_entradas', item.targetDiarioId), {
          leido_por_entrenador: true,
        })
      );
    }
    await Promise.all(ops);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function markAllCoachNotificationsAttendedInFirestore(
  actorRol: RolUsuario,
  items: CoachNotificationItem[]
): Promise<void> {
  if (actorRol !== 'entrenador' || items.length === 0) return;
  const path = 'entrenador_notificaciones_vistas';
  const nowIso = new Date().toISOString().slice(0, 40);

  try {
    const batchOps: (() => ReturnType<typeof writeBatch>) | null = null;
    void batchOps;
    const chunks: CoachNotificationItem[][] = [];
    for (let i = 0; i < items.length; i += 200) {
      chunks.push(items.slice(i, i + 200));
    }

    for (const chunk of chunks) {
      const batch = writeBatch(db);
      for (const item of chunk) {
        const vista: EntrenadorNotificacionVista = {
          id: item.id,
          tipo: item.tipo,
          evento_ts: item.fechaEvento.slice(0, 40),
          atendido_en: nowIso,
          atleta_id: item.atletaId || '',
        };
        batch.set(
          doc(db, 'entrenador_notificaciones_vistas', item.id),
          vista
        );
        if (item.targetDiarioId) {
          batch.update(doc(db, 'diario_entradas', item.targetDiarioId), {
            leido_por_entrenador: true,
          });
        }
      }
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export function subscribeToCoachNotificacionesVistas(
  onData: (vistas: EntrenadorNotificacionVista[]) => void,
  onError: (err: Error) => void
) {
  const path = 'entrenador_notificaciones_vistas';
  return onSnapshot(
    collection(db, 'entrenador_notificaciones_vistas'),
    (snap) => {
      onData(snap.docs.map((d) => d.data() as EntrenadorNotificacionVista));
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        onError(e as Error);
      }
    }
  );
}

export interface GrantStickerReconocimientoInput {
  actorRol: RolUsuario;
  atletaId: string;
  logroId: LogroStickerId;
  coachId: string;
  coachNombre: string;
  nota: string;
}

export async function grantStickerReconocimientoInFirestore(
  input: GrantStickerReconocimientoInput
): Promise<void> {
  if (input.actorRol !== 'entrenador') return;
  const reconocimientoId = buildReconocimientoStickerId(
    input.logroId,
    input.atletaId
  );
  const path = `reconocimientos_stickers/${reconocimientoId}`;
  const cleanCoachNombre =
    input.coachNombre.trim().slice(0, 120) || 'Entrenador en Jefe';
  const payload: ReconocimientoSticker = {
    id: reconocimientoId,
    atleta_id: input.atletaId,
    logro_id: input.logroId,
    otorgado_por_id: input.coachId,
    otorgado_por_nombre:
      cleanCoachNombre.length >= 2 ? cleanCoachNombre : 'Coach',
    nota: input.nota.trim().slice(0, 160),
    fecha_otorgado: new Date().toISOString().slice(0, 40),
  };

  try {
    await setDoc(doc(db, 'reconocimientos_stickers', reconocimientoId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function revokeStickerReconocimientoInFirestore(
  actorRol: RolUsuario,
  atletaId: string,
  logroId: LogroStickerId
): Promise<void> {
  if (actorRol !== 'entrenador') return;
  const reconocimientoId = buildReconocimientoStickerId(logroId, atletaId);
  const path = `reconocimientos_stickers/${reconocimientoId}`;
  try {
    await deleteDoc(doc(db, 'reconocimientos_stickers', reconocimientoId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export function subscribeToReconocimientosStickers(
  actorRol: RolUsuario,
  uid: string,
  onData: (reconocimientos: ReconocimientoSticker[]) => void,
  onError: (err: Error) => void
) {
  const path = 'reconocimientos_stickers';
  const q =
    actorRol === 'entrenador'
      ? collection(db, 'reconocimientos_stickers')
      : query(
          collection(db, 'reconocimientos_stickers'),
          where('atleta_id', '==', uid)
        );

  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => d.data() as ReconocimientoSticker)
        .sort((a, b) => b.fecha_otorgado.localeCompare(a.fecha_otorgado));
      onData(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (e) {
        onError(e as Error);
      }
    }
  );
}
