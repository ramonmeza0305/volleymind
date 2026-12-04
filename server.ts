import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type NextFunction, type Request, type Response } from 'express';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth, type DecodedIdToken } from 'firebase-admin/auth';

type ConceptoPago = 'Mensualidad' | 'Uniforme' | 'Otro';
type EstadoRecibo = 'Pendiente' | 'Pagado' | 'Cancelado';
type RamaVoleibol = 'Femenil' | 'Varonil';
type PosicionVoleibol =
  | 'Armador'
  | 'Punta'
  | 'Central'
  | 'Opuesto'
  | 'Líbero';
type EquipoChapultepec =
  | 'Chap. Prepa'
  | 'Chap A'
  | 'Chap B'
  | 'Chap C'
  | 'Chap D'
  | 'Chap E'
  | 'Chap F'
  | 'Chap G'
  | 'Chap H';
type EntrenadorClub =
  | 'Alberto Mendez'
  | 'Neftali Ceballos'
  | 'Lulú Pimentel'
  | 'Ramon Meza'
  | 'Ruben Padilla';

const POSICIONES_VOLEIBOL_SET = new Set<string>([
  'Armador',
  'Punta',
  'Central',
  'Opuesto',
  'Líbero',
]);

const EQUIPOS_CLUB_LIST: EquipoChapultepec[] = [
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
const EQUIPOS_CLUB_SET = new Set<string>(EQUIPOS_CLUB_LIST);

const ENTRENADORES_CLUB_LIST: EntrenadorClub[] = [
  'Alberto Mendez',
  'Neftali Ceballos',
  'Lulú Pimentel',
  'Ramon Meza',
  'Ruben Padilla',
];
const ENTRENADORES_CLUB_SET = new Set<string>(ENTRENADORES_CLUB_LIST);

interface AdminCredentialRecord {
  username: string;
  salt: string;
  passwordHash: string;
  claimedAt: string;
}

interface BillingAthleteRecord {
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
  admin_edited_at?: string;
}

interface ReciboPagoRecord {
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

interface BillingStore {
  adminCredential: AdminCredentialRecord | null;
  nextFolioNumber: number;
  athletes: Record<string, BillingAthleteRecord>;
  deletedAthletes: Record<string, string>;
  recibos: ReciboPagoRecord[];
}

const COACH_EMAILS = new Set([
  'rmezag@bcedu.mx',
  'betomendez67@gmail.com',
  'cholonef@gmail.com',
]);

function isVerifiedCoachToken(
  decoded: { email?: string; email_verified?: boolean } | null | undefined
): boolean {
  return Boolean(
    decoded &&
      decoded.email_verified === true &&
      typeof decoded.email === 'string' &&
      COACH_EMAILS.has(decoded.email.trim().toLowerCase())
  );
}

const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

const DATA_DIR = path.resolve(process.cwd(), '.volleymind-data');
const STORE_PATH = path.resolve(DATA_DIR, 'billing-store.json');

const IN_MEMORY_SESSION_SECRET = crypto.randomBytes(32).toString('hex');

function getSessionSecret(): string {
  const envSecret = (process.env.ADMIN_SESSION_SECRET ?? '').trim();
  return envSecret.length >= 16 ? envSecret : IN_MEMORY_SESSION_SECRET;
}

function loadFirebaseProjectId(): string {
  const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
  const raw = fs.readFileSync(configPath, 'utf8');
  const parsed = JSON.parse(raw) as { projectId?: string };
  if (!parsed.projectId) {
    throw new Error('Missing projectId in firebase-applet-config.json');
  }
  return parsed.projectId;
}

const firebaseProjectId = loadFirebaseProjectId();
const adminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: firebaseProjectId });
const adminAuth = getAuth(adminApp);

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function createEmptyStore(): BillingStore {
  return {
    adminCredential: null,
    nextFolioNumber: 1,
    athletes: {},
    deletedAthletes: {},
    recibos: [],
  };
}

function readStoreSync(): BillingStore {
  ensureDataDir();
  if (!fs.existsSync(STORE_PATH)) {
    return createEmptyStore();
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<BillingStore>;
    return {
      adminCredential: parsed.adminCredential ?? null,
      nextFolioNumber:
        typeof parsed.nextFolioNumber === 'number' &&
        Number.isInteger(parsed.nextFolioNumber) &&
        parsed.nextFolioNumber >= 1
          ? parsed.nextFolioNumber
          : 1,
      athletes:
        parsed.athletes && typeof parsed.athletes === 'object'
          ? parsed.athletes
          : {},
      deletedAthletes:
        parsed.deletedAthletes && typeof parsed.deletedAthletes === 'object'
          ? parsed.deletedAthletes
          : {},
      recibos: Array.isArray(parsed.recibos) ? parsed.recibos : [],
    };
  } catch {
    return createEmptyStore();
  }
}

function writeStoreSync(store: BillingStore): void {
  ensureDataDir();
  const tmpPath = path.resolve(
    DATA_DIR,
    `billing-store.${process.pid}.${Date.now()}.tmp`
  );
  if (!tmpPath.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid store path');
  }
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpPath, STORE_PATH);
}

let storeQueue: Promise<unknown> = Promise.resolve();

function withStoreLock<T>(
  fn: (store: BillingStore) => Promise<{ result: T; persist: boolean }> | { result: T; persist: boolean }
): Promise<T> {
  const next = storeQueue.then(async () => {
    const store = readStoreSync();
    const { result, persist } = await fn(store);
    if (persist) {
      writeStoreSync(store);
    }
    return result;
  });
  storeQueue = next.catch(() => undefined);
  return next;
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/\s+/g, ' ').slice(0, maxLen);
}

function sanitizePhone(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\D+/g, '').slice(0, 15);
}

function sanitizeEquipo(value: unknown): EquipoChapultepec | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return EQUIPOS_CLUB_SET.has(trimmed)
    ? (trimmed as EquipoChapultepec)
    : undefined;
}

function sanitizeEntrenadores(value: unknown): EntrenadorClub[] | undefined {
  if (!Array.isArray(value)) return undefined;
  const result: EntrenadorClub[] = [];
  for (const item of value) {
    if (typeof item !== 'string') continue;
    const trimmed = item.trim();
    if (
      ENTRENADORES_CLUB_SET.has(trimmed) &&
      !result.includes(trimmed as EntrenadorClub)
    ) {
      result.push(trimmed as EntrenadorClub);
      if (result.length >= 2) break;
    }
  }
  return result.length > 0 ? result : undefined;
}

function sameEntrenadores(
  a?: EntrenadorClub[],
  b?: EntrenadorClub[]
): boolean {
  const listA = sanitizeEntrenadores(a) ?? [];
  const listB = sanitizeEntrenadores(b) ?? [];
  if (listA.length !== listB.length) return false;
  return listA.every((item, idx) => item === listB[idx]);
}

function sanitizePosicion(value: unknown): PosicionVoleibol | undefined {
  if (typeof value !== 'string') return undefined;
  const trimmed = value.trim();
  return POSICIONES_VOLEIBOL_SET.has(trimmed)
    ? (trimmed as PosicionVoleibol)
    : undefined;
}

function isValidId(id: unknown): id is string {
  return (
    typeof id === 'string' &&
    id.length > 0 &&
    id.length <= 128 &&
    /^[a-zA-Z0-9_-]+$/.test(id)
  );
}

function isValidDateString(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function getTodayDateString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseIsoTimestamp(value: unknown): number {
  if (typeof value !== 'string' || !value.trim()) return 0;
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function normalizeIsoTimestamp(value: unknown, fallbackIso: string): string {
  if (typeof value === 'string' && Number.isFinite(Date.parse(value))) {
    return value.slice(0, 40);
  }
  return fallbackIso;
}

function sanitizeOptionalInt(
  value: unknown,
  min: number,
  max: number
): number | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  const num = Number(value);
  if (!Number.isInteger(num) || num < min || num > max) return undefined;
  return num;
}

function recordAthleteTombstone(
  store: BillingStore,
  athleteId: string,
  deletedAtIso: string
): void {
  store.deletedAthletes[athleteId] = deletedAtIso;
  const entries = Object.entries(store.deletedAthletes);
  if (entries.length > 500) {
    entries.sort((a, b) => parseIsoTimestamp(b[1]) - parseIsoTimestamp(a[1]));
    store.deletedAthletes = Object.fromEntries(entries.slice(0, 500));
  }
}

function athletesDiffer(
  a: BillingAthleteRecord,
  b: Partial<BillingAthleteRecord>
): boolean {
  return (
    a.nombre_completo !== (b.nombre_completo ?? a.nombre_completo) ||
    (a.rama ?? '') !== (b.rama ?? '') ||
    (a.equipo ?? '') !== (b.equipo ?? '') ||
    !sameEntrenadores(a.entrenadores, b.entrenadores) ||
    (a.numero_camiseta ?? 0) !== (b.numero_camiseta ?? 0) ||
    (a.posicion_principal ?? '') !== (b.posicion_principal ?? '') ||
    (a.fecha_nacimiento ?? '') !== (b.fecha_nacimiento ?? '') ||
    (a.estatura_cm ?? 0) !== (b.estatura_cm ?? 0) ||
    (a.alcance_ataque_cm ?? 0) !== (b.alcance_ataque_cm ?? 0) ||
    (a.nombre_tutor ?? '') !== (b.nombre_tutor ?? '') ||
    (a.telefono_tutor ?? '') !== (b.telefono_tutor ?? '') ||
    (a.email ?? '').toLowerCase() !== (b.email ?? '').toLowerCase()
  );
}

function mergeManualAthleteByEmail(
  store: BillingStore,
  firebaseUid: string,
  emailRaw: string
): { mergedFrom?: BillingAthleteRecord; receiptsReassigned: boolean } {
  if (store.athletes[firebaseUid]) {
    return { receiptsReassigned: false };
  }
  const normalizedEmail = emailRaw.trim().toLowerCase();
  if (!normalizedEmail || !normalizedEmail.includes('@')) {
    return { receiptsReassigned: false };
  }
  const manualMatch = Object.values(store.athletes).find(
    (a) =>
      a.origen === 'manual' &&
      a.id !== firebaseUid &&
      a.email.trim().toLowerCase() === normalizedEmail
  );
  if (!manualMatch) {
    return { receiptsReassigned: false };
  }

  let receiptsReassigned = false;
  for (const recibo of store.recibos) {
    if (recibo.atleta_id === manualMatch.id) {
      recibo.atleta_id = firebaseUid;
      receiptsReassigned = true;
    }
  }
  delete store.athletes[manualMatch.id];
  delete store.deletedAthletes[firebaseUid];
  return { mergedFrom: manualMatch, receiptsReassigned };
}

interface ClubLiveSyncEvent {
  type: 'athletes:changed' | 'recibos:changed';
  reason: string;
  athleteId?: string;
  timestamp: string;
}

const adminEventClients = new Set<Response>();
const coachEventClients = new Set<Response>();

function writeSseFrame(res: Response, eventName: string, payload: unknown): boolean {
  if (res.writableEnded || res.destroyed) return false;
  try {
    res.write(`event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`);
    return true;
  } catch {
    return false;
  }
}

function attachSseClient(
  req: Request,
  res: Response,
  clientSet: Set<Response>
): void {
  res.status(200);
  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof res.flushHeaders === 'function') {
    res.flushHeaders();
  }
  writeSseFrame(res, 'connected', { ok: true, timestamp: new Date().toISOString() });
  clientSet.add(res);

  const cleanup = () => {
    clientSet.delete(res);
  };
  req.on('close', cleanup);
  res.on('close', cleanup);
  res.on('error', cleanup);
}

function broadcastClubEvent(event: ClubLiveSyncEvent): void {
  for (const client of Array.from(adminEventClients)) {
    if (!writeSseFrame(client, 'sync', event)) {
      adminEventClients.delete(client);
    }
  }
  if (event.type === 'athletes:changed') {
    for (const client of Array.from(coachEventClients)) {
      if (!writeSseFrame(client, 'sync', event)) {
        coachEventClients.delete(client);
      }
    }
  }
}

const sseHeartbeat = setInterval(() => {
  const ping = `: ping ${Date.now()}\n\n`;
  for (const set of [adminEventClients, coachEventClients]) {
    for (const client of Array.from(set)) {
      if (client.writableEnded || client.destroyed) {
        set.delete(client);
        continue;
      }
      try {
        client.write(ping);
      } catch {
        set.delete(client);
      }
    }
  }
}, 25000);
sseHeartbeat.unref();

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function safeEqualStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function verifyPasswordHash(
  password: string,
  salt: string,
  expectedHex: string
): boolean {
  const derivedHex = hashPassword(password, salt);
  const bufA = Buffer.from(derivedHex, 'hex');
  const bufB = Buffer.from(expectedHex, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

interface AdminTokenPayload {
  sub: string;
  role: 'admin';
  iat: number;
  exp: number;
}

function issueAdminBearerToken(username: string): {
  token: string;
  expiresAt: string;
} {
  const now = Date.now();
  const ttlMs = 12 * 60 * 60 * 1000;
  const exp = now + ttlMs;
  const payload: AdminTokenPayload = {
    sub: username,
    role: 'admin',
    iat: now,
    exp,
  };
  const payloadEncoded = Buffer.from(JSON.stringify(payload), 'utf8').toString(
    'base64url'
  );
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payloadEncoded)
    .digest('base64url');
  return {
    token: `${payloadEncoded}.${sig}`,
    expiresAt: new Date(exp).toISOString(),
  };
}

function verifyAdminBearerToken(token: string): AdminTokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadEncoded, sig] = parts;
  if (!payloadEncoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payloadEncoded)
    .digest('base64url');
  if (!safeEqualStrings(sig, expectedSig)) return null;

  try {
    const decoded = JSON.parse(
      Buffer.from(payloadEncoded, 'base64url').toString('utf8')
    ) as AdminTokenPayload;
    if (
      decoded.role !== 'admin' ||
      typeof decoded.sub !== 'string' ||
      typeof decoded.exp !== 'number' ||
      decoded.exp <= Date.now()
    ) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

const ADMIN_SESSION_COOKIE = 'vm_admin_session';
const ADMIN_SESSION_TTL_SECONDS = 12 * 60 * 60;

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  if (!cookieHeader) return {};
  const out: Record<string, string> = {};
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function setAdminSessionCookie(res: Response, token: string): void {
  const cookieValue = [
    `${ADMIN_SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/api/admin',
    'HttpOnly',
    'Secure',
    'SameSite=None',
    'Partitioned',
    `Max-Age=${ADMIN_SESSION_TTL_SECONDS}`,
  ].join('; ');
  res.append('Set-Cookie', cookieValue);
}

function clearAdminSessionCookie(res: Response): void {
  const cookieValue = [
    `${ADMIN_SESSION_COOKIE}=`,
    'Path=/api/admin',
    'HttpOnly',
    'Secure',
    'SameSite=None',
    'Partitioned',
    'Max-Age=0',
    'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
  ].join('; ');
  res.append('Set-Cookie', cookieValue);
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token.length > 0 ? token : null;
}

function extractAdminSessionCredential(req: Request): {
  token: string | null;
  fromCookie: boolean;
} {
  const bearer = extractBearerToken(req);
  if (bearer) {
    return { token: bearer, fromCookie: false };
  }
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[ADMIN_SESSION_COOKIE];
  if (cookieToken && cookieToken.trim().length > 0) {
    return { token: cookieToken.trim(), fromCookie: true };
  }
  return { token: null, fromCookie: false };
}

function isAllowedAdminCookieMutation(req: Request): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }

  const customHeader = req.headers['x-requested-with'];
  if (typeof customHeader === 'string' && customHeader === 'VolleyMind-Admin') {
    return true;
  }

  const forwardedHostRaw = req.headers['x-forwarded-host'];
  const hostRaw =
    (Array.isArray(forwardedHostRaw) ? forwardedHostRaw[0] : forwardedHostRaw) ||
    req.headers.host ||
    '';
  const expectedHost = hostRaw.split(',')[0].trim().toLowerCase();

  const originHeader = req.headers.origin;
  if (typeof originHeader === 'string' && originHeader.length > 0 && expectedHost) {
    try {
      const originUrl = new URL(originHeader);
      return originUrl.host.toLowerCase() === expectedHost;
    } catch {
      return false;
    }
  }

  return false;
}

interface AuthenticatedAdminRequest extends Request {
  adminUser?: AdminTokenPayload;
}

function requireAdminAuth(
  req: AuthenticatedAdminRequest,
  res: Response,
  next: NextFunction
): void {
  const { token, fromCookie } = extractAdminSessionCredential(req);
  if (!token) {
    res.status(401).json({ error: 'Sesión administrativa requerida.' });
    return;
  }
  if (fromCookie && !isAllowedAdminCookieMutation(req)) {
    res.status(403).json({
      error: 'Origen de solicitud no autorizado para operación administrativa.',
    });
    return;
  }
  const payload = verifyAdminBearerToken(token);
  if (!payload) {
    if (fromCookie) {
      clearAdminSessionCookie(res);
    }
    res
      .status(401)
      .json({ error: 'Tu sesión administrativa expiró o no es válida.' });
    return;
  }
  req.adminUser = payload;
  next();
}

async function verifyFirebaseRequestToken(
  req: Request
): Promise<DecodedIdToken | null> {
  const token = extractBearerToken(req);
  if (!token) return null;
  try {
    return await adminAuth.verifyIdToken(token);
  } catch (err) {
    console.warn(
      '[auth] Firebase ID token verification failed:',
      err instanceof Error ? err.message : err
    );
    return null;
  }
}

// Simple rate limiter for auth endpoints
const loginAttempts = new Map<string, { count: number; resetAt: number }>();

function checkAuthRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = loginAttempts.get(ip);
  if (!entry || entry.resetAt <= now) {
    loginAttempts.set(ip, { count: 1, resetAt: now + 10 * 60 * 1000 });
    return true;
  }
  if (entry.count >= 20) {
    return false;
  }
  entry.count += 1;
  return true;
}

function clearAuthRateLimit(ip: string): void {
  loginAttempts.delete(ip);
}

function formatFolio(num: number): string {
  return `CHAP-${String(num).padStart(4, '0')}`;
}

function getEnvAdminConfig(): { username: string; password: string } {
  const envUser = (process.env.ADMIN_USERNAME ?? '').trim();
  const envPass = process.env.ADMIN_PASSWORD ?? '';
  return {
    username: envUser || 'admin',
    password: envPass,
  };
}

function buildApp(): express.Express {
  const app = express();
  app.use(express.json({ limit: '512kb' }));
  app.use('/api', (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader(
      'Cache-Control',
      'no-store, no-cache, must-revalidate, proxy-revalidate'
    );
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    next();
  });

  // 1. Admin Auth Status
  app.get('/api/admin/auth-status', async (_req: Request, res: Response) => {
    const envCfg = getEnvAdminConfig();
    const status = await withStoreLock((store) => ({
      persist: false,
      result: {
        configuredViaEnv: envCfg.password.length > 0,
        claimed: envCfg.password.length > 0 || store.adminCredential !== null,
        usernameHint:
          envCfg.password.length > 0
            ? envCfg.username
            : store.adminCredential?.username || 'admin',
      },
    }));
    res.json(status);
  });

  // 2. First-run Admin Credential Claim (locks once claimed or env configured)
  app.post('/api/admin/claim', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkAuthRateLimit(clientIp)) {
      res
        .status(429)
        .json({ error: 'Demasiados intentos. Espera unos minutos.' });
      return;
    }

    const envCfg = getEnvAdminConfig();
    if (envCfg.password.length > 0) {
      res.status(409).json({
        error:
          'La cuenta administrativa ya está configurada por variables del servidor.',
      });
      return;
    }

    const rawUsername = sanitizeText(req.body?.username || 'admin', 40).toLowerCase();
    const rawPassword =
      typeof req.body?.password === 'string' ? req.body.password : '';

    if (!/^[a-zA-Z0-9_.-]{3,40}$/.test(rawUsername)) {
      res.status(400).json({
        error: 'El usuario debe tener entre 3 y 40 caracteres alfanuméricos.',
      });
      return;
    }
    if (rawPassword.length < 4 || rawPassword.length > 128) {
      res.status(400).json({
        error: 'La contraseña debe tener entre 4 y 128 caracteres.',
      });
      return;
    }

    type ClaimResult =
      | { error: string }
      | { username: string; token: string; expiresAt: string };

    const result = await withStoreLock<ClaimResult>((store) => {
      if (store.adminCredential !== null) {
        return {
          persist: false,
          result: { error: 'La cuenta administrativa ya fue activada.' },
        };
      }
      const salt = crypto.randomBytes(16).toString('hex');
      const passwordHash = hashPassword(rawPassword, salt);
      store.adminCredential = {
        username: rawUsername,
        salt,
        passwordHash,
        claimedAt: new Date().toISOString(),
      };
      const session = issueAdminBearerToken(rawUsername);
      return {
        persist: true,
        result: {
          username: rawUsername,
          token: session.token,
          expiresAt: session.expiresAt,
        },
      };
    });

    if ('error' in result) {
      res.status(409).json(result);
      return;
    }
    clearAuthRateLimit(clientIp);
    setAdminSessionCookie(res, result.token);
    res.status(201).json(result);
  });

  // 3. Admin Login
  app.post('/api/admin/login', async (req: Request, res: Response) => {
    const clientIp = req.ip || 'unknown';
    if (!checkAuthRateLimit(clientIp)) {
      res
        .status(429)
        .json({ error: 'Demasiados intentos. Espera unos minutos.' });
      return;
    }

    const usernameInput = sanitizeText(req.body?.username, 40).toLowerCase();
    const passwordInput =
      typeof req.body?.password === 'string' ? req.body.password : '';

    if (!usernameInput || !passwordInput) {
      res.status(400).json({ error: 'Ingresa usuario y contraseña.' });
      return;
    }

    const envCfg = getEnvAdminConfig();

    if (envCfg.password.length > 0) {
      const userMatches = safeEqualStrings(
        usernameInput,
        envCfg.username.toLowerCase()
      );
      const passMatches = safeEqualStrings(passwordInput, envCfg.password);
      if (!userMatches || !passMatches) {
        res.status(401).json({ error: 'Usuario o contraseña incorrectos.' });
        return;
      }
      clearAuthRateLimit(clientIp);
      const session = issueAdminBearerToken(envCfg.username);
      setAdminSessionCookie(res, session.token);
      res.json({
        username: envCfg.username,
        token: session.token,
        expiresAt: session.expiresAt,
      });
      return;
    }

    type LoginResult =
      | { status: 409 | 401; error: string }
      | { status: 200; username: string; token: string; expiresAt: string };

    const loginResult = await withStoreLock<LoginResult>((store) => {
      if (!store.adminCredential) {
        return {
          persist: false,
          result: { status: 409 as const, error: 'Activa primero la cuenta administrativa.' },
        };
      }
      const userMatches = safeEqualStrings(
        usernameInput,
        store.adminCredential.username.toLowerCase()
      );
      const passMatches = verifyPasswordHash(
        passwordInput,
        store.adminCredential.salt,
        store.adminCredential.passwordHash
      );
      if (!userMatches || !passMatches) {
        return {
          persist: false,
          result: { status: 401 as const, error: 'Usuario o contraseña incorrectos.' },
        };
      }
      const session = issueAdminBearerToken(store.adminCredential.username);
      return {
        persist: false,
        result: {
          status: 200 as const,
          username: store.adminCredential.username,
          token: session.token,
          expiresAt: session.expiresAt,
        },
      };
    });

    if (loginResult.status !== 200) {
      res.status(loginResult.status).json({ error: loginResult.error });
      return;
    }
    clearAuthRateLimit(clientIp);
    setAdminSessionCookie(res, loginResult.token);
    res.json({
      username: loginResult.username,
      token: loginResult.token,
      expiresAt: loginResult.expiresAt,
    });
  });

  // 3b. Verify Current Admin Session (supports reload restoration via HttpOnly cookie)
  app.get('/api/admin/session', (req: Request, res: Response) => {
    const { token, fromCookie } = extractAdminSessionCredential(req);
    if (!token) {
      res.json({ authenticated: false });
      return;
    }
    const payload = verifyAdminBearerToken(token);
    if (!payload) {
      if (fromCookie) {
        clearAdminSessionCookie(res);
      }
      res.json({ authenticated: false });
      return;
    }
    res.json({
      authenticated: true,
      username: payload.sub,
      expiresAt: new Date(payload.exp).toISOString(),
    });
  });

  // 3c. Admin Logout (clears HttpOnly session cookie)
  app.post('/api/admin/logout', (req: Request, res: Response) => {
    if (!isAllowedAdminCookieMutation(req)) {
      res.status(403).json({ error: 'Origen no autorizado.' });
      return;
    }
    clearAdminSessionCookie(res);
    res.json({ ok: true });
  });

  // 3d. Admin Live SSE Event Stream (HttpOnly cookie or Bearer authenticated)
  app.get(
    '/api/admin/events',
    requireAdminAuth,
    (req: AuthenticatedAdminRequest, res: Response) => {
      attachSseClient(req, res, adminEventClients);
    }
  );

  // 4. Admin Dashboard Data
  app.get(
    '/api/admin/dashboard',
    requireAdminAuth,
    async (_req: AuthenticatedAdminRequest, res: Response) => {
      const data = await withStoreLock((store) => {
        const atletas = Object.values(store.athletes).sort((a, b) =>
          a.nombre_completo.localeCompare(b.nombre_completo, 'es')
        );
        const recibos = [...store.recibos].sort((a, b) =>
          b.fecha_creacion.localeCompare(a.fecha_creacion)
        );
        return {
          persist: false,
          result: {
            atletas,
            recibos,
            nextFolioNumber: store.nextFolioNumber,
            nextFolioPreview: formatFolio(store.nextFolioNumber),
          },
        };
      });
      res.json(data);
    }
  );

  // 5. Admin Create / Update Manual or Directory Athlete Contact
  app.post(
    '/api/admin/atletas',
    requireAdminAuth,
    async (req: AuthenticatedAdminRequest, res: Response) => {
      const rawId = req.body?.id;
      const nombre = sanitizeText(req.body?.nombre_completo, 120);
      const hasRamaField = req.body?.rama !== undefined;
      const rama =
        req.body?.rama === 'Femenil' || req.body?.rama === 'Varonil'
          ? (req.body.rama as RamaVoleibol)
          : undefined;
      const hasEquipoField = req.body?.equipo !== undefined;
      const equipo = sanitizeEquipo(req.body?.equipo);
      const hasEntrenadoresField = req.body?.entrenadores !== undefined;
      const entrenadores = sanitizeEntrenadores(req.body?.entrenadores);
      const hasCamisetaField = req.body?.numero_camiseta !== undefined;
      const camisetaNum = Number(req.body?.numero_camiseta ?? 0);
      const numeroCamiseta =
        Number.isInteger(camisetaNum) && camisetaNum >= 0 && camisetaNum <= 99
          ? camisetaNum
          : 0;
      const hasPosicionField = req.body?.posicion_principal !== undefined;
      const posicionPrincipal = sanitizePosicion(req.body?.posicion_principal);
      const hasNacimientoField = req.body?.fecha_nacimiento !== undefined;
      const fechaNacimiento = isValidDateString(req.body?.fecha_nacimiento)
        ? req.body.fecha_nacimiento
        : undefined;
      const hasTutorField = req.body?.nombre_tutor !== undefined;
      const nombreTutor = sanitizeText(req.body?.nombre_tutor, 120);
      const hasTelefonoField = req.body?.telefono_tutor !== undefined;
      const telefonoTutor = sanitizePhone(req.body?.telefono_tutor);
      const hasEmailField = req.body?.email !== undefined;
      const email = sanitizeText(req.body?.email, 160);

      const hasEstaturaField = req.body?.estatura_cm !== undefined;
      const estaturaCm = sanitizeOptionalInt(req.body?.estatura_cm, 100, 230);
      const hasAlcanceField = req.body?.alcance_ataque_cm !== undefined;
      const alcanceAtaqueCm = sanitizeOptionalInt(
        req.body?.alcance_ataque_cm,
        120,
        380
      );

      if (nombre.length < 2) {
        res.status(400).json({ error: 'Ingresa el nombre completo del atleta.' });
        return;
      }

      const targetId = isValidId(rawId)
        ? rawId
        : `manual_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;

      const saved = await withStoreLock((store) => {
        const existing = store.athletes[targetId];
        const nowIso = new Date().toISOString();
        const record: BillingAthleteRecord = {
          id: targetId,
          nombre_completo: nombre,
          rama: hasRamaField ? rama : existing?.rama,
          equipo: hasEquipoField ? equipo : existing?.equipo,
          entrenadores: hasEntrenadoresField
            ? entrenadores
            : existing?.entrenadores,
          numero_camiseta: hasCamisetaField
            ? numeroCamiseta
            : existing?.numero_camiseta ?? 0,
          posicion_principal: hasPosicionField
            ? posicionPrincipal
            : existing?.posicion_principal,
          fecha_nacimiento: hasNacimientoField
            ? fechaNacimiento
            : existing?.fecha_nacimiento,
          estatura_cm: hasEstaturaField ? estaturaCm : existing?.estatura_cm,
          alcance_ataque_cm: hasAlcanceField
            ? alcanceAtaqueCm
            : existing?.alcance_ataque_cm,
          nombre_tutor: hasTutorField
            ? nombreTutor
            : existing?.nombre_tutor || '',
          telefono_tutor: hasTelefonoField
            ? telefonoTutor
            : existing?.telefono_tutor || '',
          email: hasEmailField ? email : existing?.email || '',
          origen: existing?.origen ?? 'manual',
          actualizado_en: nowIso,
          admin_edited_at: nowIso,
        };
        store.athletes[targetId] = record;
        delete store.deletedAthletes[targetId];
        return { persist: true, result: record };
      });

      broadcastClubEvent({
        type: 'athletes:changed',
        reason: 'admin_upsert',
        athleteId: saved.id,
        timestamp: saved.actualizado_en,
      });

      res.status(201).json({ atleta: saved });
    }
  );

  // 5b. Admin Update Existing Athlete in Directory
  app.patch(
    '/api/admin/atletas/:id',
    requireAdminAuth,
    async (req: AuthenticatedAdminRequest, res: Response) => {
      const id = req.params.id;
      if (!isValidId(id)) {
        res.status(400).json({ error: 'Identificador de atleta inválido.' });
        return;
      }

      type UpdateAthleteResult =
        | { status: 404 | 400; error: string }
        | { status: 200; atleta: BillingAthleteRecord };

      const outcome = await withStoreLock<UpdateAthleteResult>((store) => {
        const existing = store.athletes[id];
        if (!existing) {
          return {
            persist: false,
            result: { status: 404 as const, error: 'Atleta no encontrado.' },
          };
        }

        const next: BillingAthleteRecord = { ...existing };

        if (req.body?.nombre_completo !== undefined) {
          const nombre = sanitizeText(req.body.nombre_completo, 120);
          if (nombre.length < 2) {
            return {
              persist: false,
              result: {
                status: 400 as const,
                error: 'El nombre completo debe tener al menos 2 caracteres.',
              },
            };
          }
          next.nombre_completo = nombre;
        }

        if (req.body?.rama !== undefined) {
          next.rama =
            req.body.rama === 'Femenil' || req.body.rama === 'Varonil'
              ? (req.body.rama as RamaVoleibol)
              : undefined;
        }

        if (req.body?.equipo !== undefined) {
          next.equipo = sanitizeEquipo(req.body.equipo);
        }

        if (req.body?.entrenadores !== undefined) {
          next.entrenadores = sanitizeEntrenadores(req.body.entrenadores);
        }

        if (req.body?.numero_camiseta !== undefined) {
          const num = Number(req.body.numero_camiseta);
          if (!Number.isInteger(num) || num < 0 || num > 99) {
            return {
              persist: false,
              result: {
                status: 400 as const,
                error: 'El dorsal debe ser un número entero entre 0 y 99.',
              },
            };
          }
          next.numero_camiseta = num;
        }

        if (req.body?.posicion_principal !== undefined) {
          next.posicion_principal = sanitizePosicion(
            req.body.posicion_principal
          );
        }

        if (req.body?.fecha_nacimiento !== undefined) {
          next.fecha_nacimiento = isValidDateString(req.body.fecha_nacimiento)
            ? req.body.fecha_nacimiento
            : undefined;
        }

        if (req.body?.estatura_cm !== undefined) {
          next.estatura_cm = sanitizeOptionalInt(req.body.estatura_cm, 100, 230);
        }

        if (req.body?.alcance_ataque_cm !== undefined) {
          next.alcance_ataque_cm = sanitizeOptionalInt(
            req.body.alcance_ataque_cm,
            120,
            380
          );
        }

        if (req.body?.nombre_tutor !== undefined) {
          next.nombre_tutor = sanitizeText(req.body.nombre_tutor, 120);
        }

        if (req.body?.telefono_tutor !== undefined) {
          next.telefono_tutor = sanitizePhone(req.body.telefono_tutor);
        }

        if (req.body?.email !== undefined) {
          next.email = sanitizeText(req.body.email, 160);
        }

        const nowIso = new Date().toISOString();
        next.actualizado_en = nowIso;
        next.admin_edited_at = nowIso;
        store.athletes[id] = next;
        delete store.deletedAthletes[id];
        return {
          persist: true,
          result: { status: 200 as const, atleta: next },
        };
      });

      if (outcome.status !== 200) {
        res.status(outcome.status).json({ error: outcome.error });
        return;
      }

      broadcastClubEvent({
        type: 'athletes:changed',
        reason: 'admin_patch',
        athleteId: outcome.atleta.id,
        timestamp: outcome.atleta.actualizado_en,
      });

      res.json({ atleta: outcome.atleta });
    }
  );

  // 5c. Admin Delete Athlete from Unified Directory (preserves historical receipts)
  app.delete(
    '/api/admin/atletas/:id',
    requireAdminAuth,
    async (req: AuthenticatedAdminRequest, res: Response) => {
      const id = req.params.id;
      if (!isValidId(id)) {
        res.status(400).json({ error: 'Identificador de atleta inválido.' });
        return;
      }

      const deletedAt = new Date().toISOString();
      const deleted = await withStoreLock((store) => {
        if (!store.athletes[id]) {
          return { persist: false, result: false };
        }
        delete store.athletes[id];
        recordAthleteTombstone(store, id, deletedAt);
        return { persist: true, result: true };
      });

      if (!deleted) {
        res.status(404).json({ error: 'Atleta no encontrado.' });
        return;
      }

      broadcastClubEvent({
        type: 'athletes:changed',
        reason: 'admin_delete',
        athleteId: id,
        timestamp: deletedAt,
      });

      res.json({ deleted: true, id, deletedAt });
    }
  );

  // 6. Admin Create Receipt (with atomic consecutive folio)
  app.post(
    '/api/admin/recibos',
    requireAdminAuth,
    async (req: AuthenticatedAdminRequest, res: Response) => {
      const atletaId = req.body?.atleta_id;
      const concepto = req.body?.concepto;
      const descripcion = sanitizeText(req.body?.descripcion, 180);
      const montoRaw = Number(req.body?.monto);
      const fechaEmision = isValidDateString(req.body?.fecha_emision)
        ? req.body.fecha_emision
        : getTodayDateString();
      const estado: EstadoRecibo =
        req.body?.estado === 'Pendiente' ? 'Pendiente' : 'Pagado';
      const telefonoOverride = sanitizePhone(req.body?.telefono_contacto);
      const notasAdmin = sanitizeText(req.body?.notas_admin, 240);

      if (!isValidId(atletaId)) {
        res.status(400).json({ error: 'Selecciona un atleta válido.' });
        return;
      }
      if (
        concepto !== 'Mensualidad' &&
        concepto !== 'Uniforme' &&
        concepto !== 'Otro'
      ) {
        res.status(400).json({
          error: 'Concepto inválido. Usa Mensualidad, Uniforme u Otro.',
        });
        return;
      }
      if (!Number.isFinite(montoRaw) || montoRaw <= 0 || montoRaw > 500000) {
        res
          .status(400)
          .json({ error: 'Ingresa un monto válido mayor a $0.' });
        return;
      }
      const monto = Math.round(montoRaw * 100) / 100;

      type CreateReciboResult =
        | { error: string }
        | {
            recibo: ReciboPagoRecord;
            nextFolioNumber: number;
            nextFolioPreview: string;
            phoneUpdated: boolean;
          };

      const created = await withStoreLock<CreateReciboResult>((store) => {
        const athlete = store.athletes[atletaId];
        const fallbackNombre = sanitizeText(req.body?.atleta_nombre, 120);
        const atletaNombre = athlete?.nombre_completo || fallbackNombre;
        if (!atletaNombre || atletaNombre.length < 2) {
          return {
            persist: false,
            result: { error: 'No se encontró la ficha del atleta seleccionado.' },
          };
        }

        const usedFolios = new Set(store.recibos.map((r) => r.folio));
        let folioNumber = store.nextFolioNumber;
        while (usedFolios.has(formatFolio(folioNumber))) {
          folioNumber += 1;
        }
        store.nextFolioNumber = folioNumber + 1;
        const folio = formatFolio(folioNumber);
        const nowIso = new Date().toISOString();

        const telefonoFinal =
          telefonoOverride || athlete?.telefono_tutor || '';
        let phoneUpdated = false;
        if (telefonoOverride && athlete && athlete.telefono_tutor !== telefonoOverride) {
          athlete.telefono_tutor = telefonoOverride;
          athlete.actualizado_en = nowIso;
          athlete.admin_edited_at = nowIso;
          phoneUpdated = true;
        }

        const recibo: ReciboPagoRecord = {
          id: `rec_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`,
          folio,
          atleta_id: atletaId,
          atleta_nombre: atletaNombre,
          atleta_rama:
            athlete?.rama ??
            (req.body?.atleta_rama === 'Femenil' ||
            req.body?.atleta_rama === 'Varonil'
              ? req.body.atleta_rama
              : undefined),
          atleta_equipo:
            athlete?.equipo ?? sanitizeEquipo(req.body?.atleta_equipo),
          atleta_camiseta: athlete?.numero_camiseta ?? 0,
          telefono_contacto: telefonoFinal,
          concepto,
          descripcion:
            descripcion ||
            (concepto === 'Mensualidad'
              ? 'Cuota mensual de entrenamiento'
              : concepto === 'Uniforme'
                ? 'Uniforme oficial del club'
                : 'Concepto administrativo del club'),
          monto,
          fecha_emision: fechaEmision,
          estado,
          fecha_pago: estado === 'Pagado' ? fechaEmision : undefined,
          notas_admin: notasAdmin || undefined,
          creado_por: req.adminUser?.sub || 'admin',
          fecha_creacion: nowIso,
          fecha_actualizacion: nowIso,
        };

        store.recibos.unshift(recibo);
        return {
          persist: true,
          result: {
            recibo,
            nextFolioNumber: store.nextFolioNumber,
            nextFolioPreview: formatFolio(store.nextFolioNumber),
            phoneUpdated,
          },
        };
      });

      if ('error' in created) {
        res.status(400).json(created);
        return;
      }
      broadcastClubEvent({
        type: 'recibos:changed',
        reason: 'admin_receipt_create',
        athleteId: created.recibo.atleta_id,
        timestamp: created.recibo.fecha_creacion,
      });
      if ('phoneUpdated' in created && created.phoneUpdated) {
        broadcastClubEvent({
          type: 'athletes:changed',
          reason: 'admin_receipt_phone_update',
          athleteId: created.recibo.atleta_id,
          timestamp: created.recibo.fecha_creacion,
        });
      }
      res.status(201).json({
        recibo: created.recibo,
        nextFolioNumber: created.nextFolioNumber,
        nextFolioPreview: created.nextFolioPreview,
      });
    }
  );

  // 7. Admin Update Receipt (mark paid/pending/cancelled or edit details)
  app.patch(
    '/api/admin/recibos/:id',
    requireAdminAuth,
    async (req: AuthenticatedAdminRequest, res: Response) => {
      const id = req.params.id;
      if (!isValidId(id)) {
        res.status(400).json({ error: 'Identificador de recibo inválido.' });
        return;
      }

      type UpdateReciboResult =
        | { status: 404 | 400; error: string }
        | { status: 200; recibo: ReciboPagoRecord };

      const updated = await withStoreLock<UpdateReciboResult>((store) => {
        const idx = store.recibos.findIndex((r) => r.id === id);
        if (idx === -1) {
          return {
            persist: false,
            result: { status: 404 as const, error: 'Recibo no encontrado.' },
          };
        }

        const current = store.recibos[idx];
        const next: ReciboPagoRecord = { ...current };

        if (req.body?.estado !== undefined) {
          if (
            req.body.estado !== 'Pendiente' &&
            req.body.estado !== 'Pagado' &&
            req.body.estado !== 'Cancelado'
          ) {
            return {
              persist: false,
              result: { status: 400 as const, error: 'Estado de recibo inválido.' },
            };
          }
          next.estado = req.body.estado;
          if (next.estado === 'Pagado') {
            next.fecha_pago = isValidDateString(req.body?.fecha_pago)
              ? req.body.fecha_pago
              : current.fecha_pago || getTodayDateString();
          } else {
            next.fecha_pago = undefined;
          }
        }

        if (req.body?.concepto !== undefined) {
          if (
            req.body.concepto !== 'Mensualidad' &&
            req.body.concepto !== 'Uniforme' &&
            req.body.concepto !== 'Otro'
          ) {
            return {
              persist: false,
              result: { status: 400 as const, error: 'Concepto inválido.' },
            };
          }
          next.concepto = req.body.concepto;
        }

        if (req.body?.descripcion !== undefined) {
          const desc = sanitizeText(req.body.descripcion, 180);
          if (desc) next.descripcion = desc;
        }

        if (req.body?.monto !== undefined) {
          const m = Number(req.body.monto);
          if (!Number.isFinite(m) || m <= 0 || m > 500000) {
            return {
              persist: false,
              result: { status: 400 as const, error: 'Monto inválido.' },
            };
          }
          next.monto = Math.round(m * 100) / 100;
        }

        if (
          req.body?.fecha_emision !== undefined &&
          isValidDateString(req.body.fecha_emision)
        ) {
          next.fecha_emision = req.body.fecha_emision;
        }

        if (req.body?.telefono_contacto !== undefined) {
          next.telefono_contacto = sanitizePhone(req.body.telefono_contacto);
        }

        if (req.body?.notas_admin !== undefined) {
          next.notas_admin = sanitizeText(req.body.notas_admin, 240) || undefined;
        }

        next.fecha_actualizacion = new Date().toISOString();
        store.recibos[idx] = next;
        return {
          persist: true,
          result: { status: 200 as const, recibo: next },
        };
      });

      if (updated.status !== 200) {
        res.status(updated.status).json({ error: updated.error });
        return;
      }
      broadcastClubEvent({
        type: 'recibos:changed',
        reason: 'admin_receipt_patch',
        athleteId: updated.recibo.atleta_id,
        timestamp: updated.recibo.fecha_actualizacion,
      });
      res.json({ recibo: updated.recibo });
    }
  );

  // 8. Admin Delete Receipt
  app.delete(
    '/api/admin/recibos/:id',
    requireAdminAuth,
    async (req: AuthenticatedAdminRequest, res: Response) => {
      const id = req.params.id;
      if (!isValidId(id)) {
        res.status(400).json({ error: 'Identificador de recibo inválido.' });
        return;
      }

      const deleted = await withStoreLock((store) => {
        const before = store.recibos.length;
        store.recibos = store.recibos.filter((r) => r.id !== id);
        if (store.recibos.length === before) {
          return { persist: false, result: false };
        }
        return { persist: true, result: true };
      });

      if (!deleted) {
        res.status(404).json({ error: 'Recibo no encontrado.' });
        return;
      }
      broadcastClubEvent({
        type: 'recibos:changed',
        reason: 'admin_receipt_delete',
        timestamp: new Date().toISOString(),
      });
      res.json({ deleted: true, id });
    }
  );

  // 8b. Admin Reset Folio Counter
  app.post(
    '/api/admin/folio/reset',
    requireAdminAuth,
    async (req: AuthenticatedAdminRequest, res: Response) => {
      const requestedRaw =
        req.body?.nextFolioNumber !== undefined
          ? Number(req.body.nextFolioNumber)
          : 1;
      if (
        !Number.isInteger(requestedRaw) ||
        requestedRaw < 1 ||
        requestedRaw > 999999
      ) {
        res.status(400).json({
          error: 'El número inicial de folio debe ser un entero entre 1 y 999999.',
        });
        return;
      }

      type ResetFolioResult =
        | { status: 409; error: string }
        | {
            status: 200;
            nextFolioNumber: number;
            nextFolioPreview: string;
          };

      const outcome = await withStoreLock<ResetFolioResult>((store) => {
        const candidateFolio = formatFolio(requestedRaw);
        const collision = store.recibos.some((r) => r.folio === candidateFolio);
        if (collision) {
          return {
            persist: false,
            result: {
              status: 409 as const,
              error: `Ya existe un recibo activo con el folio ${candidateFolio}. Elimínalo primero o elige un número distinto.`,
            },
          };
        }
        store.nextFolioNumber = requestedRaw;
        return {
          persist: true,
          result: {
            status: 200 as const,
            nextFolioNumber: requestedRaw,
            nextFolioPreview: candidateFolio,
          },
        };
      });

      if (outcome.status !== 200) {
        res.status(outcome.status).json({ error: outcome.error });
        return;
      }

      broadcastClubEvent({
        type: 'recibos:changed',
        reason: 'admin_folio_reset',
        timestamp: new Date().toISOString(),
      });

      res.json({
        nextFolioNumber: outcome.nextFolioNumber,
        nextFolioPreview: outcome.nextFolioPreview,
      });
    }
  );

  // 9. Firebase-authenticated Head Coach Live SSE Event Stream (Bearer header only)
  app.get('/api/club/events', async (req: Request, res: Response) => {
    const decoded = await verifyFirebaseRequestToken(req);
    if (!isVerifiedCoachToken(decoded)) {
      res.status(403).json({
        error: 'Solo los entrenadores autorizados pueden suscribirse a eventos en vivo.',
      });
      return;
    }
    attachSseClient(req, res, coachEventClients);
  });

  // 9b. Firebase-authenticated Athlete Directory Sync (Self or Authorized Coach, LWW bidirectional)
  app.post('/api/club/sync-athlete', async (req: Request, res: Response) => {
    const decoded = await verifyFirebaseRequestToken(req);
    if (!decoded) {
      res.status(401).json({ error: 'Token de Firebase inválido.' });
      return;
    }

    const athleteId = req.body?.id;
    const isCoach = isVerifiedCoachToken(decoded);
    if (!isValidId(athleteId) || (!isCoach && athleteId !== decoded.uid)) {
      res.status(403).json({ error: 'No autorizado para sincronizar este perfil.' });
      return;
    }

    const nombre = sanitizeText(req.body?.nombre_completo, 120);
    if (nombre.length < 2) {
      res.status(400).json({ error: 'Nombre de atleta inválido.' });
      return;
    }

    const forceOverwrite = Boolean(req.body?.forceOverwrite);
    const hasRamaField = req.body?.rama !== undefined;
    const rama =
      req.body?.rama === 'Femenil' || req.body?.rama === 'Varonil'
        ? (req.body.rama as RamaVoleibol)
        : undefined;
    const hasEquipoField = req.body?.equipo !== undefined;
    const equipo = sanitizeEquipo(req.body?.equipo);
    const hasEntrenadoresField = req.body?.entrenadores !== undefined;
    const entrenadores = sanitizeEntrenadores(req.body?.entrenadores);
    const hasCamisetaField = req.body?.numero_camiseta !== undefined;
    const camisetaNum = Number(req.body?.numero_camiseta ?? 0);
    const numeroCamiseta =
      Number.isInteger(camisetaNum) && camisetaNum >= 0 && camisetaNum <= 99
        ? camisetaNum
        : 0;
    const hasPosicionField = req.body?.posicion_principal !== undefined;
    const posicionPrincipal = sanitizePosicion(req.body?.posicion_principal);
    const hasNacimientoField = req.body?.fecha_nacimiento !== undefined;
    const fechaNacimiento = isValidDateString(req.body?.fecha_nacimiento)
      ? req.body.fecha_nacimiento
      : undefined;
    const hasEstaturaField = req.body?.estatura_cm !== undefined;
    const estaturaCm = sanitizeOptionalInt(req.body?.estatura_cm, 100, 230);
    const hasAlcanceField = req.body?.alcance_ataque_cm !== undefined;
    const alcanceAtaqueCm = sanitizeOptionalInt(
      req.body?.alcance_ataque_cm,
      120,
      380
    );
    const hasTutorField = req.body?.nombre_tutor !== undefined;
    const nombreTutor = sanitizeText(req.body?.nombre_tutor, 120);
    const hasTelefonoField = req.body?.telefono_tutor !== undefined;
    const telefonoTutor = sanitizePhone(req.body?.telefono_tutor);
    const email = sanitizeText(req.body?.email || decoded.email || '', 160);
    if (COACH_EMAILS.has(email.toLowerCase())) {
      res.json({ synced: false, action: 'noop' });
      return;
    }
    const nowIso = new Date().toISOString();
    const incomingIso = normalizeIsoTimestamp(
      req.body?.fecha_actualizacion || req.body?.fecha_registro,
      forceOverwrite ? nowIso : ''
    );
    const incomingTs = parseIsoTimestamp(incomingIso);

    type SyncAthleteOutcome =
      | { action: 'deleted'; deletedAt: string; changed: false; receiptsChanged: false }
      | { action: 'pull'; atleta: BillingAthleteRecord; changed: boolean; receiptsChanged: boolean }
      | { action: 'pushed' | 'noop'; atleta: BillingAthleteRecord; changed: boolean; receiptsChanged: boolean };

    const outcome = await withStoreLock<SyncAthleteOutcome>((store) => {
      const deletedAt = store.deletedAthletes[athleteId];
      if (deletedAt && !forceOverwrite && parseIsoTimestamp(deletedAt) > incomingTs) {
        return {
          persist: false,
          result: {
            action: 'deleted' as const,
            deletedAt,
            changed: false as const,
            receiptsChanged: false as const,
          },
        };
      }

      const { mergedFrom, receiptsReassigned } = mergeManualAthleteByEmail(
        store,
        athleteId,
        email
      );
      const existing = store.athletes[athleteId] ?? mergedFrom;

      const candidate: BillingAthleteRecord = {
        id: athleteId,
        nombre_completo: nombre,
        rama: hasRamaField ? rama : existing?.rama,
        equipo: hasEquipoField ? equipo : existing?.equipo,
        entrenadores: hasEntrenadoresField
          ? entrenadores
          : existing?.entrenadores,
        numero_camiseta: hasCamisetaField
          ? numeroCamiseta
          : existing?.numero_camiseta ?? 0,
        posicion_principal: hasPosicionField
          ? posicionPrincipal
          : existing?.posicion_principal,
        fecha_nacimiento: hasNacimientoField
          ? fechaNacimiento
          : existing?.fecha_nacimiento,
        estatura_cm: hasEstaturaField ? estaturaCm : existing?.estatura_cm,
        alcance_ataque_cm: hasAlcanceField
          ? alcanceAtaqueCm
          : existing?.alcance_ataque_cm,
        nombre_tutor: hasTutorField ? nombreTutor : existing?.nombre_tutor || '',
        telefono_tutor: hasTelefonoField
          ? telefonoTutor
          : existing?.telefono_tutor || '',
        email: email || existing?.email || '',
        origen: 'firestore',
        actualizado_en: forceOverwrite
          ? nowIso
          : incomingIso || nowIso,
      };

      if (mergedFrom) {
        // Prefer manual record's curated fields if newer or if new Google doc has defaults
        const manualTs = parseIsoTimestamp(
          mergedFrom.admin_edited_at || mergedFrom.actualizado_en
        );
        const manualNewer = !forceOverwrite && manualTs > incomingTs;
        const linkedRecord: BillingAthleteRecord = {
          id: athleteId,
          nombre_completo: manualNewer ? mergedFrom.nombre_completo : candidate.nombre_completo,
          rama: (manualNewer ? mergedFrom.rama : candidate.rama) ?? mergedFrom.rama ?? candidate.rama,
          equipo: (manualNewer ? mergedFrom.equipo : candidate.equipo) ?? mergedFrom.equipo ?? candidate.equipo,
          entrenadores:
            (manualNewer ? mergedFrom.entrenadores : candidate.entrenadores) ??
            mergedFrom.entrenadores ??
            candidate.entrenadores,
          numero_camiseta:
            manualNewer && mergedFrom.numero_camiseta > 0
              ? mergedFrom.numero_camiseta
              : candidate.numero_camiseta > 0
                ? candidate.numero_camiseta
                : mergedFrom.numero_camiseta,
          posicion_principal:
            (manualNewer ? mergedFrom.posicion_principal : candidate.posicion_principal) ??
            mergedFrom.posicion_principal ??
            candidate.posicion_principal,
          fecha_nacimiento:
            (manualNewer ? mergedFrom.fecha_nacimiento : candidate.fecha_nacimiento) ??
            mergedFrom.fecha_nacimiento ??
            candidate.fecha_nacimiento,
          estatura_cm: candidate.estatura_cm ?? mergedFrom.estatura_cm,
          alcance_ataque_cm: candidate.alcance_ataque_cm ?? mergedFrom.alcance_ataque_cm,
          nombre_tutor:
            (manualNewer ? mergedFrom.nombre_tutor : candidate.nombre_tutor) ||
            mergedFrom.nombre_tutor ||
            candidate.nombre_tutor,
          telefono_tutor:
            (manualNewer ? mergedFrom.telefono_tutor : candidate.telefono_tutor) ||
            mergedFrom.telefono_tutor ||
            candidate.telefono_tutor,
          email: candidate.email || mergedFrom.email,
          origen: 'firestore',
          actualizado_en: manualNewer ? mergedFrom.actualizado_en : candidate.actualizado_en,
        };
        const needsPull = athletesDiffer(linkedRecord, candidate);
        if (needsPull) {
          const pullTs = manualNewer ? mergedFrom.actualizado_en : nowIso;
          linkedRecord.actualizado_en = pullTs;
          linkedRecord.admin_edited_at = pullTs;
        }
        store.athletes[athleteId] = linkedRecord;
        delete store.deletedAthletes[athleteId];
        return {
          persist: true,
          result: {
            action: needsPull ? ('pull' as const) : ('pushed' as const),
            atleta: linkedRecord,
            changed: true,
            receiptsChanged: receiptsReassigned,
          },
        };
      }

      if (existing) {
        const adminEditTs = parseIsoTimestamp(existing.admin_edited_at);
        if (!forceOverwrite && adminEditTs > 0 && adminEditTs > incomingTs) {
          const needsPull = athletesDiffer(existing, candidate);
          if (!needsPull) {
            delete existing.admin_edited_at;
            return {
              persist: true,
              result: {
                action: 'noop' as const,
                atleta: existing,
                changed: false,
                receiptsChanged: false,
              },
            };
          }
          return {
            persist: false,
            result: {
              action: 'pull' as const,
              atleta: existing,
              changed: false,
              receiptsChanged: false,
            },
          };
        }

        const dataChanged =
          forceOverwrite ||
          athletesDiffer(existing, candidate) ||
          existing.origen !== 'firestore';
        const hadAdminEditFlag = existing.admin_edited_at !== undefined;

        if (!dataChanged && !hadAdminEditFlag) {
          return {
            persist: false,
            result: {
              action: 'noop' as const,
              atleta: existing,
              changed: false,
              receiptsChanged: false,
            },
          };
        }

        if (!dataChanged && hadAdminEditFlag) {
          delete existing.admin_edited_at;
          return {
            persist: true,
            result: {
              action: 'noop' as const,
              atleta: existing,
              changed: false,
              receiptsChanged: false,
            },
          };
        }

        store.athletes[athleteId] = candidate;
        delete store.deletedAthletes[athleteId];
        return {
          persist: true,
          result: {
            action: 'pushed' as const,
            atleta: candidate,
            changed: true,
            receiptsChanged: false,
          },
        };
      }

      store.athletes[athleteId] = candidate;
      delete store.deletedAthletes[athleteId];
      return {
        persist: true,
        result: {
          action: 'pushed' as const,
          atleta: candidate,
          changed: true,
          receiptsChanged: false,
        },
      };
    });

    if (outcome.changed) {
      broadcastClubEvent({
        type: 'athletes:changed',
        reason: 'club_sync_athlete',
        athleteId,
        timestamp: nowIso,
      });
    }
    if (outcome.receiptsChanged) {
      broadcastClubEvent({
        type: 'recibos:changed',
        reason: 'athlete_email_linked',
        athleteId,
        timestamp: nowIso,
      });
    }

    if (outcome.action === 'deleted') {
      res.json({
        synced: false,
        action: 'deleted',
        deletedAt: outcome.deletedAt,
      });
      return;
    }

    res.json({
      synced: true,
      action: outcome.action,
      atleta: outcome.atleta,
    });
  });

  // 10. Firebase-authenticated Head Coach Bidirectional Roster Reconciliation
  app.post('/api/club/sync-roster', async (req: Request, res: Response) => {
    const decoded = await verifyFirebaseRequestToken(req);
    if (!isVerifiedCoachToken(decoded)) {
      res
        .status(403)
        .json({ error: 'Solo los entrenadores autorizados pueden sincronizar el plantel.' });
      return;
    }

    const list = Array.isArray(req.body?.atletas) ? req.body.atletas : [];
    const fullSnapshot = Boolean(req.body?.fullSnapshot);
    const bounded = list.slice(0, 300);
    const canPrune = fullSnapshot && list.length <= 300;
    const nowIso = new Date().toISOString();

    const syncOutcome = await withStoreLock((store) => {
      let changed = false;
      let persistNeeded = false;
      let receiptsChanged = false;
      const pullToFirestore: BillingAthleteRecord[] = [];
      const deleteFromFirestoreIds: string[] = [];
      const incomingIds = new Set<string>();

      for (const item of bounded) {
        if (!item || typeof item !== 'object') continue;
        if (!isValidId(item.id)) continue;
        const nombre = sanitizeText(item.nombre_completo, 120);
        if (nombre.length < 2) continue;

        const email = sanitizeText(item.email, 160);
        if (COACH_EMAILS.has(email.toLowerCase())) continue;

        incomingIds.add(item.id);

        const incomingIso = normalizeIsoTimestamp(
          item.fecha_actualizacion || item.fecha_registro,
          ''
        );
        const incomingTs = parseIsoTimestamp(incomingIso);

        const deletedAt = store.deletedAthletes[item.id];
        if (deletedAt && parseIsoTimestamp(deletedAt) > incomingTs) {
          deleteFromFirestoreIds.push(item.id);
          continue;
        }

        const { mergedFrom, receiptsReassigned } = mergeManualAthleteByEmail(
          store,
          item.id,
          email
        );
        if (receiptsReassigned) {
          receiptsChanged = true;
        }
        const existing = store.athletes[item.id] ?? mergedFrom;

        const rama =
          item.rama === 'Femenil' || item.rama === 'Varonil'
            ? (item.rama as RamaVoleibol)
            : undefined;
        const equipo = sanitizeEquipo(item.equipo);
        const entrenadores = sanitizeEntrenadores(item.entrenadores);
        const camisetaNum = Number(item.numero_camiseta ?? 0);
        const numeroCamiseta =
          Number.isInteger(camisetaNum) && camisetaNum >= 0 && camisetaNum <= 99
            ? camisetaNum
            : 0;
        const posicionPrincipal = sanitizePosicion(item.posicion_principal);
        const fechaNacimiento = isValidDateString(item.fecha_nacimiento)
          ? item.fecha_nacimiento
          : undefined;
        const estaturaCm = sanitizeOptionalInt(item.estatura_cm, 100, 230);
        const alcanceAtaqueCm = sanitizeOptionalInt(
          item.alcance_ataque_cm,
          120,
          380
        );
        const nombreTutor = sanitizeText(item.nombre_tutor, 120);
        const telefonoTutor = sanitizePhone(item.telefono_tutor);

        const candidate: BillingAthleteRecord = {
          id: item.id,
          nombre_completo: nombre,
          rama,
          equipo,
          entrenadores,
          numero_camiseta: numeroCamiseta,
          posicion_principal: posicionPrincipal,
          fecha_nacimiento: fechaNacimiento,
          estatura_cm: estaturaCm,
          alcance_ataque_cm: alcanceAtaqueCm,
          nombre_tutor: nombreTutor,
          telefono_tutor: telefonoTutor,
          email,
          origen: 'firestore',
          actualizado_en: incomingIso || nowIso,
        };

        if (mergedFrom) {
          const manualTs = parseIsoTimestamp(
            mergedFrom.admin_edited_at || mergedFrom.actualizado_en
          );
          const manualNewer = manualTs > incomingTs;
          const linkedRecord: BillingAthleteRecord = {
            id: item.id,
            nombre_completo: manualNewer
              ? mergedFrom.nombre_completo
              : candidate.nombre_completo,
            rama:
              (manualNewer ? mergedFrom.rama : candidate.rama) ??
              mergedFrom.rama ??
              candidate.rama,
            equipo:
              (manualNewer ? mergedFrom.equipo : candidate.equipo) ??
              mergedFrom.equipo ??
              candidate.equipo,
            entrenadores:
              (manualNewer
                ? mergedFrom.entrenadores
                : candidate.entrenadores) ??
              mergedFrom.entrenadores ??
              candidate.entrenadores,
            numero_camiseta:
              manualNewer && mergedFrom.numero_camiseta > 0
                ? mergedFrom.numero_camiseta
                : candidate.numero_camiseta > 0
                  ? candidate.numero_camiseta
                  : mergedFrom.numero_camiseta,
            posicion_principal:
              (manualNewer
                ? mergedFrom.posicion_principal
                : candidate.posicion_principal) ??
              mergedFrom.posicion_principal ??
              candidate.posicion_principal,
            fecha_nacimiento:
              (manualNewer
                ? mergedFrom.fecha_nacimiento
                : candidate.fecha_nacimiento) ??
              mergedFrom.fecha_nacimiento ??
              candidate.fecha_nacimiento,
            estatura_cm: candidate.estatura_cm ?? mergedFrom.estatura_cm,
            alcance_ataque_cm:
              candidate.alcance_ataque_cm ?? mergedFrom.alcance_ataque_cm,
            nombre_tutor:
              (manualNewer ? mergedFrom.nombre_tutor : candidate.nombre_tutor) ||
              mergedFrom.nombre_tutor ||
              candidate.nombre_tutor,
            telefono_tutor:
              (manualNewer
                ? mergedFrom.telefono_tutor
                : candidate.telefono_tutor) ||
              mergedFrom.telefono_tutor ||
              candidate.telefono_tutor,
            email: candidate.email || mergedFrom.email,
            origen: 'firestore',
            actualizado_en: manualNewer
              ? mergedFrom.actualizado_en
              : candidate.actualizado_en,
          };
          if (athletesDiffer(linkedRecord, candidate)) {
            const pullTs = manualNewer ? mergedFrom.actualizado_en : nowIso;
            linkedRecord.actualizado_en = pullTs;
            linkedRecord.admin_edited_at = pullTs;
            pullToFirestore.push(linkedRecord);
          }
          store.athletes[item.id] = linkedRecord;
          delete store.deletedAthletes[item.id];
          changed = true;
          persistNeeded = true;
          continue;
        }

        if (existing) {
          const adminEditTs = parseIsoTimestamp(existing.admin_edited_at);
          if (adminEditTs > 0 && adminEditTs > incomingTs) {
            if (athletesDiffer(existing, candidate)) {
              pullToFirestore.push(existing);
            } else {
              delete existing.admin_edited_at;
              persistNeeded = true;
            }
            continue;
          }

          if (
            athletesDiffer(existing, candidate) ||
            existing.origen !== 'firestore'
          ) {
            store.athletes[item.id] = candidate;
            delete store.deletedAthletes[item.id];
            changed = true;
            persistNeeded = true;
          } else if (existing.admin_edited_at !== undefined) {
            delete existing.admin_edited_at;
            persistNeeded = true;
          }
          continue;
        }

        store.athletes[item.id] = candidate;
        delete store.deletedAthletes[item.id];
        changed = true;
        persistNeeded = true;
      }

      if (canPrune) {
        for (const [existingId, existingRec] of Object.entries(store.athletes)) {
          if (
            existingRec.origen === 'firestore' &&
            !incomingIds.has(existingId)
          ) {
            delete store.athletes[existingId];
            changed = true;
            persistNeeded = true;
          }
        }
      }

      const allAthletes = Object.values(store.athletes).sort((a, b) =>
        a.nombre_completo.localeCompare(b.nombre_completo, 'es')
      );
      const manualAthletes = allAthletes.filter((a) => a.origen === 'manual');

      return {
        persist: persistNeeded || changed || receiptsChanged,
        result: {
          changed,
          receiptsChanged,
          syncedCount: bounded.length,
          atletas: allAthletes,
          manualAthletes,
          pullToFirestore,
          deleteFromFirestoreIds,
        },
      };
    });

    if (syncOutcome.changed) {
      broadcastClubEvent({
        type: 'athletes:changed',
        reason: 'coach_roster_sync',
        timestamp: nowIso,
      });
    }
    if (syncOutcome.receiptsChanged) {
      broadcastClubEvent({
        type: 'recibos:changed',
        reason: 'coach_email_link',
        timestamp: nowIso,
      });
    }

    res.json({
      syncedCount: syncOutcome.syncedCount,
      atletas: syncOutcome.atletas,
      manualAthletes: syncOutcome.manualAthletes,
      pullToFirestore: syncOutcome.pullToFirestore,
      deleteFromFirestoreIds: syncOutcome.deleteFromFirestoreIds,
    });
  });

  // 10b. Firebase-authenticated Head Coach Create Manual Athlete
  app.post('/api/club/atletas', async (req: Request, res: Response) => {
    const decoded = await verifyFirebaseRequestToken(req);
    if (!isVerifiedCoachToken(decoded)) {
      res
        .status(403)
        .json({ error: 'Solo los entrenadores autorizados pueden registrar atletas.' });
      return;
    }

    const nombre = sanitizeText(req.body?.nombre_completo, 120);
    if (nombre.length < 2) {
      res.status(400).json({ error: 'Ingresa el nombre completo del atleta.' });
      return;
    }

    const rama =
      req.body?.rama === 'Femenil' || req.body?.rama === 'Varonil'
        ? (req.body.rama as RamaVoleibol)
        : undefined;
    const equipo = sanitizeEquipo(req.body?.equipo);
    const entrenadores = sanitizeEntrenadores(req.body?.entrenadores);
    const camisetaNum = Number(req.body?.numero_camiseta ?? 0);
    const numeroCamiseta =
      Number.isInteger(camisetaNum) && camisetaNum >= 0 && camisetaNum <= 99
        ? camisetaNum
        : 0;
    const posicionPrincipal = sanitizePosicion(req.body?.posicion_principal);
    const fechaNacimiento = isValidDateString(req.body?.fecha_nacimiento)
      ? req.body.fecha_nacimiento
      : undefined;
    const estaturaCm = sanitizeOptionalInt(req.body?.estatura_cm, 100, 230);
    const alcanceAtaqueCm = sanitizeOptionalInt(
      req.body?.alcance_ataque_cm,
      120,
      380
    );
    const nombreTutor = sanitizeText(req.body?.nombre_tutor, 120);
    const telefonoTutor = sanitizePhone(req.body?.telefono_tutor);
    const email = sanitizeText(req.body?.email, 160);
    const targetId = `manual_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    const nowIso = new Date().toISOString();

    const saved = await withStoreLock((store) => {
      const record: BillingAthleteRecord = {
        id: targetId,
        nombre_completo: nombre,
        rama,
        equipo,
        entrenadores,
        numero_camiseta: numeroCamiseta,
        posicion_principal: posicionPrincipal,
        fecha_nacimiento: fechaNacimiento,
        estatura_cm: estaturaCm,
        alcance_ataque_cm: alcanceAtaqueCm,
        nombre_tutor: nombreTutor,
        telefono_tutor: telefonoTutor,
        email,
        origen: 'manual',
        actualizado_en: nowIso,
      };
      store.athletes[targetId] = record;
      delete store.deletedAthletes[targetId];
      return { persist: true, result: record };
    });

    broadcastClubEvent({
      type: 'athletes:changed',
      reason: 'coach_create',
      athleteId: saved.id,
      timestamp: nowIso,
    });

    res.status(201).json({ atleta: saved });
  });

  // 10c. Firebase-authenticated Head Coach Update Any Athlete (Manual or Firestore)
  app.patch('/api/club/atletas/:id', async (req: Request, res: Response) => {
    const decoded = await verifyFirebaseRequestToken(req);
    if (!isVerifiedCoachToken(decoded)) {
      res
        .status(403)
        .json({ error: 'Solo los entrenadores autorizados pueden modificar atletas.' });
      return;
    }

    const id = req.params.id;
    if (!isValidId(id)) {
      res.status(400).json({ error: 'Identificador de atleta inválido.' });
      return;
    }

    type CoachUpdateResult =
      | { status: 404 | 400; error: string }
      | { status: 200; atleta: BillingAthleteRecord };

    const nowIso = normalizeIsoTimestamp(
      req.body?.fecha_actualizacion,
      new Date().toISOString()
    );

    const outcome = await withStoreLock<CoachUpdateResult>((store) => {
      const existing = store.athletes[id];
      const nombreRaw =
        req.body?.nombre_completo !== undefined
          ? sanitizeText(req.body.nombre_completo, 120)
          : existing?.nombre_completo ?? '';

      if (!existing && nombreRaw.length < 2) {
        return {
          persist: false,
          result: { status: 404 as const, error: 'Atleta no encontrado.' },
        };
      }

      if (req.body?.nombre_completo !== undefined && nombreRaw.length < 2) {
        return {
          persist: false,
          result: {
            status: 400 as const,
            error: 'El nombre completo debe tener al menos 2 caracteres.',
          },
        };
      }

      const next: BillingAthleteRecord = existing
        ? { ...existing }
        : {
            id,
            nombre_completo: nombreRaw,
            numero_camiseta: 0,
            nombre_tutor: '',
            telefono_tutor: '',
            email: '',
            origen: id.startsWith('manual_') ? 'manual' : 'firestore',
            actualizado_en: nowIso,
          };

      if (req.body?.nombre_completo !== undefined) {
        next.nombre_completo = nombreRaw;
      }
      if (req.body?.rama !== undefined) {
        next.rama =
          req.body.rama === 'Femenil' || req.body.rama === 'Varonil'
            ? (req.body.rama as RamaVoleibol)
            : undefined;
      }
      if (req.body?.equipo !== undefined) {
        next.equipo = sanitizeEquipo(req.body.equipo);
      }
      if (req.body?.entrenadores !== undefined) {
        next.entrenadores = sanitizeEntrenadores(req.body.entrenadores);
      }
      if (req.body?.numero_camiseta !== undefined) {
        const num = Number(req.body.numero_camiseta);
        if (!Number.isInteger(num) || num < 0 || num > 99) {
          return {
            persist: false,
            result: {
              status: 400 as const,
              error: 'El dorsal debe ser un número entero entre 0 y 99.',
            },
          };
        }
        next.numero_camiseta = num;
      }
      if (req.body?.posicion_principal !== undefined) {
        next.posicion_principal = sanitizePosicion(req.body.posicion_principal);
      }
      if (req.body?.fecha_nacimiento !== undefined) {
        next.fecha_nacimiento = isValidDateString(req.body.fecha_nacimiento)
          ? req.body.fecha_nacimiento
          : undefined;
      }
      if (req.body?.estatura_cm !== undefined) {
        next.estatura_cm = sanitizeOptionalInt(req.body.estatura_cm, 100, 230);
      }
      if (req.body?.alcance_ataque_cm !== undefined) {
        next.alcance_ataque_cm = sanitizeOptionalInt(
          req.body.alcance_ataque_cm,
          120,
          380
        );
      }
      if (req.body?.nombre_tutor !== undefined) {
        next.nombre_tutor = sanitizeText(req.body.nombre_tutor, 120);
      }
      if (req.body?.telefono_tutor !== undefined) {
        next.telefono_tutor = sanitizePhone(req.body.telefono_tutor);
      }
      if (req.body?.email !== undefined) {
        next.email = sanitizeText(req.body.email, 160);
      }

      next.actualizado_en = nowIso;
      delete next.admin_edited_at;
      store.athletes[id] = next;
      delete store.deletedAthletes[id];
      return {
        persist: true,
        result: { status: 200 as const, atleta: next },
      };
    });

    if (outcome.status !== 200) {
      res.status(outcome.status).json({ error: outcome.error });
      return;
    }

    broadcastClubEvent({
      type: 'athletes:changed',
      reason: 'coach_patch',
      athleteId: outcome.atleta.id,
      timestamp: outcome.atleta.actualizado_en,
    });

    res.json({ atleta: outcome.atleta });
  });

  // 10d. Firebase-authenticated Head Coach Delete Athlete from Unified Directory
  app.delete('/api/club/atletas/:id', async (req: Request, res: Response) => {
    const decoded = await verifyFirebaseRequestToken(req);
    if (!isVerifiedCoachToken(decoded)) {
      res
        .status(403)
        .json({ error: 'Solo los entrenadores autorizados pueden eliminar atletas.' });
      return;
    }

    const id = req.params.id;
    if (!isValidId(id)) {
      res.status(400).json({ error: 'Identificador de atleta inválido.' });
      return;
    }

    const deletedAt = new Date().toISOString();
    await withStoreLock((store) => {
      delete store.athletes[id];
      recordAthleteTombstone(store, id, deletedAt);
      return { persist: true, result: true };
    });

    broadcastClubEvent({
      type: 'athletes:changed',
      reason: 'coach_delete',
      athleteId: id,
      timestamp: deletedAt,
    });

    res.json({ deleted: true, id, deletedAt });
  });

  // 11. Firebase-authenticated Athlete Own Receipts
  app.get('/api/atleta/recibos', async (req: Request, res: Response) => {
    const decoded = await verifyFirebaseRequestToken(req);
    if (!decoded) {
      res.status(401).json({ error: 'Inicia sesión para consultar tus recibos.' });
      return;
    }

    const recibos = await withStoreLock((store) => {
      const own = store.recibos
        .filter((r) => r.atleta_id === decoded.uid && r.estado !== 'Cancelado')
        .sort((a, b) => b.fecha_creacion.localeCompare(a.fecha_creacion));
      return { persist: false, result: own };
    });

    res.json({ recibos });
  });

  app.use('/api', (err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    console.error('API error:', err);
    res.status(500).json({ error: 'Error interno en el servidor de recibos.' });
  });

  return app;
}

async function startServer(): Promise<void> {
  const app = buildApp();

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('{*path}', (req: Request, res: Response, next: NextFunction) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Chapultepec VolleyMind server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
