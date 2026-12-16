const DEFAULT_API_ORIGIN =
  typeof window !== 'undefined' && window.location.hostname === 'localhost'
    ? 'http://localhost:5000'
    : 'https://ritualss.onrender.com';

const rawApiUrl = (import.meta.env.VITE_API_URL as string | undefined)?.trim() || DEFAULT_API_ORIGIN;
export const API_ORIGIN = rawApiUrl.replace(/\/api\/?$/, '').replace(/\/+$/, '');
export const API_BASE = `${API_ORIGIN}/api`;

const TOKEN_STORAGE_KEY = 'rituals_auth_token';

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null) {
  try {
    if (token) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function resolveMediaUrl(url?: string): string | undefined {
  if (!url) return undefined;
  if (url.startsWith('/uploads/')) {
    return `${API_ORIGIN}${url}`;
  }
  return url;
}

export class ApiError extends Error {
  status: number;
  code: string;

  constructor(message: string, status: number, code = 'API_ERROR') {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    isFormData?: boolean;
    auth?: boolean;
  } = {}
): Promise<T> {
  const { method = 'GET', body, isFormData = false, auth = true } = options;
  const headers: Record<string, string> = {};

  if (!isFormData && body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }

  if (auth) {
    const token = getAuthToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }

  const response = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : isFormData ? (body as FormData) : JSON.stringify(body),
  });

  let payload: { success?: boolean; data?: T; message?: string; code?: string } | null = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok || payload?.success === false) {
    const msg = payload?.message || `Request failed (${response.status})`;
    throw new ApiError(msg, response.status, payload?.code || 'API_ERROR');
  }

  return payload?.data as T;
}
