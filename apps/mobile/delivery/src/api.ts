import { requestErrorMessage, requestFetch } from "../../../shared-assets/request-state";
import Constants from 'expo-constants';
import { File } from 'expo-file-system';

// Expo fetch supports file parts with bytes(); RN Blob cannot wrap ArrayBuffers.
async function prepareBody(body: RequestInit['body']): Promise<RequestInit['body']> {
  if (!(body instanceof FormData)) return body;
  const normalized = new FormData();
  const entries = (body as FormData & { entries(): IterableIterator<[string, string | Blob]> }).entries();
  for (const [key, value] of entries) {
    const part = value as unknown as { uri?: string; name?: string; type?: string };
    if (typeof part === 'object' && typeof part.uri === 'string') {
      const file = new File(part.uri);
      normalized.append(key, {
        bytes: () => file.bytes(),
        name: part.name || file.name,
        type: part.type || file.type || 'application/octet-stream',
      } as unknown as Blob);
    } else {
      normalized.append(key, value);
    }
  }
  return normalized;
}

export const apiBase = Constants.expoConfig?.extra?.apiUrl || 'http://10.0.2.2:3000/api';

export class ApiError extends Error {
  constructor(message: string, readonly status?: number) { super(message); this.name = 'ApiError'; }
}

export async function api<T>(path: string, token = '', options: RequestInit = {}): Promise<T> {
  let response: Response;
  try {
    const body = await prepareBody(options.body);
    const headers = new Headers(options.headers);
    if (token) headers.set('authorization', `Bearer ${token}`);
    if (!(options.body instanceof FormData)) headers.set('content-type', 'application/json');
    response = await requestFetch(`${apiBase}${path}`, {
      ...options,
      body,
      headers,
    });
  } catch (error) {
    const method = options.method || 'GET';
    const message = error instanceof Error ? error.message : 'Connection unavailable. Try again.';
    if (__DEV__) {
      const networkCause = (error as Error & { networkCause?: unknown })?.networkCause;
      console.warn(`[delivery-api] ${method} ${path} failed`, networkCause || error);
    }
    throw new ApiError(__DEV__ && message.includes('reach ZIVIPLUS') ? `${message} (${method} ${path})` : message);
  }
  const body = await response.json().catch(() => ({}));
  if (response.status === 429) {
    throw new ApiError(path === '/auth/login'
      ? 'Too many sign-in attempts. Please wait a minute before trying again.'
      : 'Too many requests. Please wait before trying again.', response.status);
  }
  if (!response.ok) throw new ApiError(requestErrorMessage(response.status, body.message), response.status);
  return body as T;
}
