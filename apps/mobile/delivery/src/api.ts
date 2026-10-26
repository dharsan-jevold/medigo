import Constants from 'expo-constants';

export const apiBase = Constants.expoConfig?.extra?.apiUrl || 'http://10.0.2.2:3000/api';

export class ApiError extends Error {
  constructor(message: string, readonly status?: number) { super(message); this.name = 'ApiError'; }
}

export async function api<T>(path: string, token = '', options: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    const headers = new Headers(options.headers);
    if (token) headers.set('authorization', `Bearer ${token}`);
    if (!(options.body instanceof FormData)) headers.set('content-type', 'application/json');
    response = await fetch(`${apiBase}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new ApiError('Connection unavailable. Check your network and try again.');
  }
  const body = await response.json().catch(() => ({}));
  if (response.status === 429) {
    throw new ApiError(path === '/auth/login'
      ? 'Too many sign-in attempts. Please wait a minute before trying again.'
      : 'Too many requests. Please wait before trying again.', response.status);
  }
  if (!response.ok) throw new ApiError(Array.isArray(body.message) ? body.message.join(', ') : body.message || 'Request failed', response.status);
  return body as T;
}
