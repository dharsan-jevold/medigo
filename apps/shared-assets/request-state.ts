export function requestErrorMessage(status: number, message: unknown): string {
  if (status >= 500) return 'ZIVIPLUS is temporarily unavailable. Try again shortly.';
  const details = Array.isArray(message) ? message : [message];
  const readable = details.filter((item): item is string => typeof item === 'string' && item.length > 0 && item.length <= 300);
  if (readable.length) return readable.join(', ');
  if (status === 401) return 'Check your sign-in details or sign in again.';
  if (status === 403) return 'You don’t have permission to complete this action.';
  if (status === 404) return 'We couldn’t find what you requested.';
  return 'The request couldn’t be completed. Try again.';
}

const slowRequests = new Set<symbol>();
const listeners = new Set<() => void>();
export const hasSlowRequest = () => slowRequests.size > 0;

export function subscribeToSlowRequests(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export async function requestFetch(url: string, options: RequestInit, timeoutMs = 30_000): Promise<Response> {
  if (typeof document !== 'undefined' && typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('You’re offline. Reconnect and try again.');
  }
  const controller = new AbortController();
  const callerSignal = options.signal;
  const abort = () => controller.abort();
  if (callerSignal?.aborted) abort();
  else callerSignal?.addEventListener('abort', abort, { once: true });
  let timedOut = false;
  const request = Symbol();
  const slowTimer = setTimeout(() => {
    slowRequests.add(request);
    listeners.forEach((listener) => listener());
  }, 4_000);
  const timeout = setTimeout(() => { timedOut = true; abort(); }, timeoutMs);
  try {
    const response = await fetch(url, { ...options, signal: controller.signal });
    if (response.status >= 500) console.warn('Medigo request failed', options.method ?? 'GET', response.status);
    return response;
  } catch (error) {
    if (timedOut) throw new Error('This request timed out. Check your connection and try again.');
    if (callerSignal?.aborted) throw error;
    const failure = new Error('Couldn’t reach ZIVIPLUS. Check your connection and try again.') as Error & { networkCause?: unknown };
    failure.networkCause = error;
    throw failure;
  } finally {
    clearTimeout(slowTimer);
    clearTimeout(timeout);
    callerSignal?.removeEventListener('abort', abort);
    if (slowRequests.delete(request)) listeners.forEach((listener) => listener());
  }
}
