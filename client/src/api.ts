import type { ApiResponse } from '../../shared/api';

export async function postApi<T>(path: string, body: unknown, signal?: AbortSignal): Promise<T> {
  return requestApi<T>(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
}

export async function getApi<T>(path: string, signal?: AbortSignal): Promise<T> {
  return requestApi<T>(path, { signal });
}

async function requestApi<T>(path: string, options: RequestInit): Promise<T> {
  const response = await fetch('/api/' + path, options);
  const envelope = await response.json().catch(() => null) as ApiResponse<T> | null;
  if (envelope && 'error' in envelope) throw new Error(envelope.error.message);
  if (!response.ok || !envelope || !('data' in envelope)) {
    throw new Error('Switch Radar could not load this request. Try again.');
  }
  return envelope.data;
}
