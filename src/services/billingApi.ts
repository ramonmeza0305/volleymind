import type {
  AdminAuthStatus,
  AdminSessionState,
  BillingAthleteRecord,
  ConceptoPago,
  EntrenadorClub,
  EquipoChapultepec,
  EstadoRecibo,
  PosicionVoleibol,
  RamaVoleibol,
  ReciboPagoRecord,
  Usuario,
} from '../types/volleymind';

export class AdminAuthExpiredError extends Error {
  constructor(message = 'Tu sesión administrativa expiró.') {
    super(message);
    this.name = 'AdminAuthExpiredError';
  }
}

async function parseJsonResponse<T>(res: Response): Promise<T> {
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    if (res.status === 401) {
      throw new AdminAuthExpiredError(
        data.error || 'Tu sesión administrativa expiró o no es válida.'
      );
    }
    throw new Error(data.error || `Error de servidor (${res.status})`);
  }
  return data;
}

function buildAdminHeaders(
  adminToken?: string,
  includeJsonContentType = false
): Record<string, string> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'VolleyMind-Admin',
  };
  if (includeJsonContentType) {
    headers['Content-Type'] = 'application/json';
  }
  if (adminToken && adminToken.trim().length > 0) {
    headers.Authorization = `Bearer ${adminToken}`;
  }
  return headers;
}

export async function fetchAdminAuthStatus(): Promise<AdminAuthStatus> {
  const res = await fetch('/api/admin/auth-status', {
    credentials: 'include',
    cache: 'no-store',
  });
  return parseJsonResponse<AdminAuthStatus>(res);
}

export async function verifyAdminSession(): Promise<AdminSessionState | null> {
  const res = await fetch('/api/admin/session', {
    credentials: 'include',
    cache: 'no-store',
    headers: buildAdminHeaders(),
  });
  const data = await parseJsonResponse<{
    authenticated: boolean;
    username?: string;
    expiresAt?: string;
  }>(res);
  if (!data.authenticated || !data.username || !data.expiresAt) {
    return null;
  }
  return {
    username: data.username,
    expiresAt: data.expiresAt,
  };
}

export async function logoutAdminSession(): Promise<void> {
  await fetch('/api/admin/logout', {
    method: 'POST',
    credentials: 'include',
    headers: buildAdminHeaders(),
  }).catch(() => undefined);
}

export async function claimAdminCredentials(
  username: string,
  password: string
): Promise<AdminSessionState> {
  const res = await fetch('/api/admin/claim', {
    method: 'POST',
    credentials: 'include',
    headers: buildAdminHeaders(undefined, true),
    body: JSON.stringify({ username, password }),
  });
  return parseJsonResponse<AdminSessionState>(res);
}

export async function loginAdminCredentials(
  username: string,
  password: string
): Promise<AdminSessionState> {
  const res = await fetch('/api/admin/login', {
    method: 'POST',
    credentials: 'include',
    headers: buildAdminHeaders(undefined, true),
    body: JSON.stringify({ username, password }),
  });
  return parseJsonResponse<AdminSessionState>(res);
}

export interface AdminDashboardResponse {
  atletas: BillingAthleteRecord[];
  recibos: ReciboPagoRecord[];
  nextFolioNumber: number;
  nextFolioPreview: string;
}

export async function fetchAdminDashboard(
  adminToken?: string
): Promise<AdminDashboardResponse> {
  const res = await fetch('/api/admin/dashboard', {
    credentials: 'include',
    cache: 'no-store',
    headers: buildAdminHeaders(adminToken),
  });
  return parseJsonResponse<AdminDashboardResponse>(res);
}

export interface UpsertBillingAthleteInput {
  id?: string;
  nombre_completo: string;
  rama?: RamaVoleibol | '';
  equipo?: EquipoChapultepec | '';
  entrenadores?: EntrenadorClub[];
  numero_camiseta?: number;
  posicion_principal?: PosicionVoleibol | '';
  fecha_nacimiento?: string;
  estatura_cm?: number;
  alcance_ataque_cm?: number;
  nombre_tutor?: string;
  telefono_tutor?: string;
  email?: string;
  fecha_actualizacion?: string;
}

export async function upsertAdminBillingAthlete(
  adminToken: string | undefined,
  input: UpsertBillingAthleteInput
): Promise<BillingAthleteRecord> {
  const res = await fetch('/api/admin/atletas', {
    method: 'POST',
    credentials: 'include',
    headers: buildAdminHeaders(adminToken, true),
    body: JSON.stringify(input),
  });
  const data = await parseJsonResponse<{ atleta: BillingAthleteRecord }>(res);
  return data.atleta;
}

export async function updateAdminBillingAthlete(
  adminToken: string | undefined,
  athleteId: string,
  patch: UpsertBillingAthleteInput
): Promise<BillingAthleteRecord> {
  const res = await fetch(`/api/admin/atletas/${encodeURIComponent(athleteId)}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: buildAdminHeaders(adminToken, true),
    body: JSON.stringify(patch),
  });
  const data = await parseJsonResponse<{ atleta: BillingAthleteRecord }>(res);
  return data.atleta;
}

export async function deleteAdminBillingAthlete(
  adminToken: string | undefined,
  athleteId: string
): Promise<{ deleted: boolean; id: string; deletedAt: string }> {
  const res = await fetch(`/api/admin/atletas/${encodeURIComponent(athleteId)}`, {
    method: 'DELETE',
    credentials: 'include',
    headers: buildAdminHeaders(adminToken),
  });
  return parseJsonResponse<{ deleted: boolean; id: string; deletedAt: string }>(res);
}

export interface CreateReciboInput {
  atleta_id: string;
  atleta_nombre?: string;
  atleta_rama?: RamaVoleibol;
  atleta_equipo?: EquipoChapultepec;
  concepto: ConceptoPago;
  descripcion: string;
  monto: number;
  fecha_emision: string;
  estado?: 'Pendiente' | 'Pagado';
  telefono_contacto?: string;
  notas_admin?: string;
}

export interface CreateReciboResponse {
  recibo: ReciboPagoRecord;
  nextFolioNumber: number;
  nextFolioPreview: string;
}

export async function createAdminRecibo(
  adminToken: string | undefined,
  input: CreateReciboInput
): Promise<CreateReciboResponse> {
  const res = await fetch('/api/admin/recibos', {
    method: 'POST',
    credentials: 'include',
    headers: buildAdminHeaders(adminToken, true),
    body: JSON.stringify(input),
  });
  return parseJsonResponse<CreateReciboResponse>(res);
}

export interface UpdateReciboInput {
  estado?: EstadoRecibo;
  fecha_pago?: string;
  concepto?: ConceptoPago;
  descripcion?: string;
  monto?: number;
  fecha_emision?: string;
  telefono_contacto?: string;
  notas_admin?: string;
}

export async function updateAdminRecibo(
  adminToken: string | undefined,
  reciboId: string,
  patch: UpdateReciboInput
): Promise<ReciboPagoRecord> {
  const res = await fetch(`/api/admin/recibos/${encodeURIComponent(reciboId)}`, {
    method: 'PATCH',
    credentials: 'include',
    headers: buildAdminHeaders(adminToken, true),
    body: JSON.stringify(patch),
  });
  const data = await parseJsonResponse<{ recibo: ReciboPagoRecord }>(res);
  return data.recibo;
}

export async function deleteAdminRecibo(
  adminToken: string | undefined,
  reciboId: string
): Promise<void> {
  const res = await fetch(`/api/admin/recibos/${encodeURIComponent(reciboId)}`, {
    method: 'DELETE',
    credentials: 'include',
    headers: buildAdminHeaders(adminToken),
  });
  await parseJsonResponse<{ deleted: boolean }>(res);
}

export interface ResetFolioResponse {
  nextFolioNumber: number;
  nextFolioPreview: string;
}

export async function resetAdminFolio(
  adminToken: string | undefined,
  nextFolioNumber = 1
): Promise<ResetFolioResponse> {
  const res = await fetch('/api/admin/folio/reset', {
    method: 'POST',
    credentials: 'include',
    headers: buildAdminHeaders(adminToken, true),
    body: JSON.stringify({ nextFolioNumber }),
  });
  return parseJsonResponse<ResetFolioResponse>(res);
}

export interface SyncAthleteServerResponse {
  synced: boolean;
  action: 'pull' | 'pushed' | 'noop' | 'deleted';
  atleta?: BillingAthleteRecord;
  deletedAt?: string;
}

export async function syncAthleteDirectoryWithServer(
  firebaseIdToken: string,
  usuario: Usuario,
  options?: { forceOverwrite?: boolean }
): Promise<SyncAthleteServerResponse> {
  const res = await fetch('/api/club/sync-athlete', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${firebaseIdToken}`,
    },
    body: JSON.stringify({
      id: usuario.id,
      nombre_completo: usuario.nombre_completo,
      rama: usuario.rama ?? '',
      equipo: usuario.equipo ?? '',
      entrenadores: usuario.entrenadores ?? [],
      numero_camiseta: usuario.numero_camiseta,
      posicion_principal: usuario.posicion_principal,
      fecha_nacimiento: usuario.fecha_nacimiento,
      estatura_cm: usuario.estatura_cm,
      alcance_ataque_cm: usuario.alcance_ataque_cm,
      nombre_tutor: usuario.nombre_tutor,
      telefono_tutor: usuario.telefono_tutor,
      email: usuario.email,
      fecha_registro: usuario.fecha_registro,
      fecha_actualizacion: usuario.fecha_actualizacion,
      forceOverwrite: Boolean(options?.forceOverwrite),
    }),
  });
  return parseJsonResponse<SyncAthleteServerResponse>(res);
}

export interface CoachRosterSyncResponse {
  syncedCount: number;
  atletas: BillingAthleteRecord[];
  manualAthletes: BillingAthleteRecord[];
  pullToFirestore: BillingAthleteRecord[];
  deleteFromFirestoreIds: string[];
}

export async function syncCoachRosterWithServer(
  firebaseIdToken: string,
  atletas: Usuario[],
  options?: { fullSnapshot?: boolean }
): Promise<CoachRosterSyncResponse> {
  const res = await fetch('/api/club/sync-roster', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${firebaseIdToken}`,
    },
    body: JSON.stringify({
      fullSnapshot: Boolean(options?.fullSnapshot),
      atletas: atletas.map((a) => ({
        id: a.id,
        nombre_completo: a.nombre_completo,
        rama: a.rama ?? '',
        equipo: a.equipo ?? '',
        entrenadores: a.entrenadores ?? [],
        numero_camiseta: a.numero_camiseta,
        posicion_principal: a.posicion_principal,
        fecha_nacimiento: a.fecha_nacimiento,
        estatura_cm: a.estatura_cm,
        alcance_ataque_cm: a.alcance_ataque_cm,
        nombre_tutor: a.nombre_tutor,
        telefono_tutor: a.telefono_tutor,
        email: a.email,
        fecha_registro: a.fecha_registro,
        fecha_actualizacion: a.fecha_actualizacion,
      })),
    }),
  });
  return parseJsonResponse<CoachRosterSyncResponse>(res);
}

export async function createCoachManualAthlete(
  firebaseIdToken: string,
  input: UpsertBillingAthleteInput
): Promise<BillingAthleteRecord> {
  const res = await fetch('/api/club/atletas', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${firebaseIdToken}`,
    },
    body: JSON.stringify(input),
  });
  const data = await parseJsonResponse<{ atleta: BillingAthleteRecord }>(res);
  return data.atleta;
}

export async function updateCoachUnifiedAthlete(
  firebaseIdToken: string,
  athleteId: string,
  patch: UpsertBillingAthleteInput
): Promise<BillingAthleteRecord> {
  const res = await fetch(`/api/club/atletas/${encodeURIComponent(athleteId)}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${firebaseIdToken}`,
    },
    body: JSON.stringify(patch),
  });
  const data = await parseJsonResponse<{ atleta: BillingAthleteRecord }>(res);
  return data.atleta;
}

export async function deleteCoachUnifiedAthlete(
  firebaseIdToken: string,
  athleteId: string
): Promise<{ deleted: boolean; id: string; deletedAt: string }> {
  const res = await fetch(`/api/club/atletas/${encodeURIComponent(athleteId)}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${firebaseIdToken}`,
    },
  });
  return parseJsonResponse<{ deleted: boolean; id: string; deletedAt: string }>(res);
}

export async function fetchAthleteOwnRecibos(
  firebaseIdToken: string
): Promise<ReciboPagoRecord[]> {
  const res = await fetch('/api/atleta/recibos', {
    cache: 'no-store',
    headers: {
      Authorization: `Bearer ${firebaseIdToken}`,
    },
  });
  const data = await parseJsonResponse<{ recibos: ReciboPagoRecord[] }>(res);
  return data.recibos;
}

export interface ClubSyncEventPayload {
  type: 'athletes:changed' | 'recibos:changed';
  reason: string;
  athleteId?: string;
  timestamp: string;
}

interface LiveSyncStreamOptions {
  url: string;
  credentials?: RequestCredentials;
  getHeaders: () => Promise<Record<string, string>> | Record<string, string>;
  onEvent: (event: ClubSyncEventPayload) => void;
  onUnauthorized?: () => void;
}

export function subscribeLiveSyncStream(options: LiveSyncStreamOptions): () => void {
  let disposed = false;
  let activeController: AbortController | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let retryDelayMs = 2000;

  const scheduleReconnect = () => {
    if (disposed) return;
    if (reconnectTimer) clearTimeout(reconnectTimer);
    const delay = retryDelayMs;
    retryDelayMs = Math.min(15000, Math.round(retryDelayMs * 1.6));
    reconnectTimer = setTimeout(() => {
      void connect();
    }, delay);
  };

  const connect = async () => {
    if (disposed) return;
    activeController = new AbortController();
    const { signal } = activeController;

    try {
      const baseHeaders = await options.getHeaders();
      if (disposed) return;

      const res = await fetch(options.url, {
        method: 'GET',
        credentials: options.credentials,
        headers: {
          Accept: 'text/event-stream',
          'Cache-Control': 'no-cache',
          ...baseHeaders,
        },
        signal,
      });

      if (res.status === 401 || res.status === 403) {
        options.onUnauthorized?.();
        return;
      }

      if (!res.ok || !res.body) {
        scheduleReconnect();
        return;
      }

      // Connected cleanly: reset backoff
      retryDelayMs = 2000;

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (!disposed) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        let boundary = buffer.indexOf('\n\n');
        while (boundary !== -1) {
          const rawBlock = buffer.slice(0, boundary);
          buffer = buffer.slice(boundary + 2);
          boundary = buffer.indexOf('\n\n');

          let eventName = 'message';
          const dataLines: string[] = [];
          for (const rawLine of rawBlock.split('\n')) {
            const line = rawLine.replace(/\r$/, '');
            if (!line || line.startsWith(':')) continue;
            if (line.startsWith('event:')) {
              eventName = line.slice(6).trim();
            } else if (line.startsWith('data:')) {
              dataLines.push(line.slice(5).trim());
            }
          }

          if (eventName === 'sync' && dataLines.length > 0) {
            try {
              const parsed = JSON.parse(dataLines.join('\n')) as ClubSyncEventPayload;
              if (
                parsed &&
                (parsed.type === 'athletes:changed' ||
                  parsed.type === 'recibos:changed')
              ) {
                options.onEvent(parsed);
              }
            } catch {
              // Ignore malformed frames
            }
          }
        }
      }

      if (!disposed) {
        scheduleReconnect();
      }
    } catch {
      if (!disposed) {
        scheduleReconnect();
      }
    }
  };

  void connect();

  return () => {
    disposed = true;
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
    if (activeController) {
      activeController.abort();
      activeController = null;
    }
  };
}

export function subscribeAdminLiveEvents(
  adminToken: string | undefined,
  onEvent: (event: ClubSyncEventPayload) => void,
  onUnauthorized?: () => void
): () => void {
  return subscribeLiveSyncStream({
    url: '/api/admin/events',
    credentials: 'include',
    getHeaders: () => buildAdminHeaders(adminToken),
    onEvent,
    onUnauthorized,
  });
}

export function subscribeCoachLiveEvents(
  getFirebaseIdToken: () => Promise<string>,
  onEvent: (event: ClubSyncEventPayload) => void,
  onUnauthorized?: () => void
): () => void {
  return subscribeLiveSyncStream({
    url: '/api/club/events',
    getHeaders: async () => {
      const token = await getFirebaseIdToken();
      return { Authorization: `Bearer ${token}` };
    },
    onEvent,
    onUnauthorized,
  });
}
