const DEFAULT_DEV_API_BASE_URL = '/api';
const DEFAULT_PROD_API_BASE_URL = 'http://127.0.0.1:3000/api';
const TOKEN_STORAGE_KEY = 'singa-auth-token';

function resolveApiBaseUrl(): string {
  const configured = import.meta.env.VITE_API_BASE_URL;
  if (typeof configured === 'string' && configured.trim().length > 0) {
    return configured.trim().replace(/\/+$/, '');
  }

  const fallback = import.meta.env.DEV ? DEFAULT_DEV_API_BASE_URL : DEFAULT_PROD_API_BASE_URL;
  return fallback.replace(/\/+$/, '');
}

export const API_BASE_URL = resolveApiBaseUrl();

function describeApiTarget(): string {
  if (/^https?:\/\//i.test(API_BASE_URL)) return API_BASE_URL;
  if (typeof window !== 'undefined') return `${window.location.origin}${API_BASE_URL}`;
  return API_BASE_URL;
}

let authToken: string | null = readStoredToken();

function readStoredToken(): string | null {
  try {
    return window.localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function getAuthToken(): string | null {
  return authToken;
}

export function setAuthToken(token: string | null): void {
  authToken = token;
  try {
    if (token) {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Penyimpanan lokal bisa diblokir browser; token tetap dipakai di memori.
  }
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: unknown;
  readonly requestId?: string;

  constructor(status: number, code: string, message: string, details?: unknown, requestId?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.requestId = requestId;
  }
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
}

interface ErrorEnvelope {
  error?: string;
  message?: string;
  details?: unknown;
  request_id?: string;
}

function authHeaders(): Record<string, string> {
  return authToken ? { Authorization: `Bearer ${authToken}` } : {};
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const isFormData = options.body instanceof FormData;
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...authHeaders(),
  };
  if (options.body !== undefined && !isFormData) {
    headers['Content-Type'] = 'application/json';
  }

  let body: BodyInit | undefined;
  if (options.body !== undefined) {
    body = isFormData ? (options.body as FormData) : JSON.stringify(options.body);
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body,
    });
  } catch (cause) {
    const detail = cause instanceof Error && cause.message ? ` Penyebab: ${cause.message}.` : '';
    throw new ApiError(
      0,
      'NETWORK_ERROR',
      `Tidak dapat terhubung ke API di ${describeApiTarget()}.${detail} Pastikan backend berjalan dan origin diizinkan CORS.`,
    );
  }

  const payload = (await response.json().catch(() => null)) as ErrorEnvelope | null;

  if (!response.ok) {
    throw new ApiError(
      response.status,
      payload?.error ?? 'INTERNAL_ERROR',
      payload?.message ?? `Permintaan gagal dengan status ${response.status}.`,
      payload?.details,
      payload?.request_id,
    );
  }

  return payload as T;
}

export async function downloadFile(path: string): Promise<{ blob: Blob; filename: string }> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, { headers: authHeaders() });
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', 'Tidak dapat mengunduh lampiran.');
  }

  if (!response.ok) {
    throw new ApiError(response.status, 'DOWNLOAD_FAILED', 'Lampiran tidak dapat diunduh.');
  }

  const disposition = response.headers.get('content-disposition') ?? '';
  const match = disposition.match(/filename\*=UTF-8''([^;]+)/i);
  const filename = match ? decodeURIComponent(match[1]) : 'lampiran';
  return { blob: await response.blob(), filename };
}
