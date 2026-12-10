import type { ErrorDetail, ErrorEnvelope, Pagination } from './generated';

/** Same-origin base path; Next.js rewrites /api/v1/* to the FastAPI origin. */
const API_BASE = '/api/v1';

const CSRF_COOKIE = '__Host-smsw-csrf';
const UNSAFE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export interface Envelope<T> {
  data: T;
  meta: { request_id: string; timestamp: string; pagination?: Pagination | null };
}

/** A documented API failure (API_CONTRACTS §13) with its stable error code. */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: ErrorDetail[];
  readonly requestId: string | null;

  constructor(status: number, code: string, message: string, details: ErrorDetail[], requestId: string | null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.requestId = requestId;
  }
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  for (const part of document.cookie.split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return null;
}

function isErrorEnvelope(value: unknown): value is ErrorEnvelope {
  return (
    typeof value === 'object' &&
    value !== null &&
    'error' in value &&
    typeof (value as ErrorEnvelope).error?.code === 'string'
  );
}

/**
 * Whether this browser may hold a session. The API sets the readable CSRF
 * cookie with every session (same lifetime as the refresh cookie) and clears
 * it on logout, so without it there is nothing to load or refresh.
 */
export function hasSessionCookie(): boolean {
  return readCookie(CSRF_COOKIE) !== null;
}

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
  /** Client-generated key for commands that must not run twice (API_CONTRACTS §1.2). */
  idempotencyKey?: string;
  /** A file sent as the raw body (upload endpoints); its type is the Content-Type. */
  file?: Blob;
}

/** A page of a cursor-paginated list (API_CONTRACTS §1.2). */
export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

/** Build a query string from defined, non-empty values only. */
export function query(params: Record<string, string | number | boolean | null | undefined>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '' || value === false) continue;
    search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : '';
}

/**
 * Perform an API call with the session cookies, the CSRF header for unsafe
 * methods and envelope unwrapping. Returns `null` for 204 responses.
 */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const envelope = await apiEnvelope<T>(path, options);
  return envelope === null ? (null as T) : envelope.data;
}

/** Fetch one page of a list endpoint, keeping its pagination cursor. */
export async function apiPage<T>(path: string, signal?: AbortSignal): Promise<Page<T>> {
  const envelope = await apiEnvelope<T[]>(path, { signal });
  return {
    items: envelope?.data ?? [],
    nextCursor: envelope?.meta.pagination?.next_cursor ?? null,
  };
}

async function apiEnvelope<T>(path: string, options: RequestOptions): Promise<Envelope<T> | null> {
  const method = options.method ?? 'GET';
  const headers: Record<string, string> = { accept: 'application/json' };
  if (options.file !== undefined) headers['content-type'] = options.file.type;
  else if (options.body !== undefined) headers['content-type'] = 'application/json';
  if (options.idempotencyKey) headers['idempotency-key'] = options.idempotencyKey;
  if (UNSAFE_METHODS.has(method)) {
    const csrf = readCookie(CSRF_COOKIE);
    if (csrf) headers['x-csrf-token'] = csrf;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: options.file ?? (options.body === undefined ? undefined : JSON.stringify(options.body)),
      credentials: 'same-origin',
      cache: 'no-store',
      redirect: 'error',
      signal: options.signal,
    });
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === 'AbortError') throw cause;
    throw new ApiError(0, 'NETWORK_ERROR', 'Tidak dapat terhubung ke server. Periksa koneksi Anda.', [], null);
  }

  const requestId = response.headers.get('x-request-id');
  if (response.status === 204) return null;

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    if (isErrorEnvelope(payload)) {
      const { code, message, details } = payload.error;
      throw new ApiError(response.status, code, message, details, requestId);
    }
    throw new ApiError(response.status, 'INTERNAL_ERROR', 'Terjadi kesalahan pada server.', [], requestId);
  }
  return payload as Envelope<T>;
}

/** A fresh idempotency key; reuse the same key when retrying the same submission. */
export function newIdempotencyKey(): string {
  return crypto.randomUUID();
}

/** Health probes answer with a bare JSON body (200 ready, 503 degraded) instead of an envelope. */
export async function apiProbe<T>(path: string, signal?: AbortSignal): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      headers: { accept: 'application/json' },
      credentials: 'same-origin',
      cache: 'no-store',
      redirect: 'error',
      signal,
    });
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === 'AbortError') throw cause;
    throw new ApiError(0, 'NETWORK_ERROR', 'Tidak dapat terhubung ke server. Periksa koneksi Anda.', [], null);
  }
  if (response.status !== 200 && response.status !== 503) {
    throw new ApiError(response.status, 'SERVICE_UNAVAILABLE', 'Layanan sedang tidak tersedia.', [], null);
  }
  return (await response.json()) as T;
}
