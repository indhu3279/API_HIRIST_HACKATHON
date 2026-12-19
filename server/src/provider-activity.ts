import type { ApiProvider, ProviderActivity, ProviderCall } from '../../shared/api.js';

const maxRecentPerProvider = 10;
const totals: Record<ApiProvider, number> = { 'Hirist MCP': 0, 'Divyam.AI': 0 };
const recent: Record<ApiProvider, ProviderCall[]> = { 'Hirist MCP': [], 'Divyam.AI': [] };
let nextId = 0;

interface ActivityDetails<T> {
  provider: ApiProvider;
  operation: string;
  purpose: string;
  summarize: (result: T) => string;
  describeError: (error: unknown) => string;
}

// Retain only display summaries, never the upstream request or response body.
export async function recordProviderCall<T>(details: ActivityDetails<T>, call: () => Promise<T>): Promise<T> {
  const startedAt = performance.now();
  const entry: ProviderCall = {
    id: ++nextId, provider: details.provider, operation: details.operation,
    purpose: details.purpose, status: 'pending', response: null, durationMs: null,
  };
  totals[entry.provider]++;
  const calls = recent[entry.provider];
  calls.unshift(entry);
  if (calls.length > maxRecentPerProvider) calls.pop();

  try {
    const result = await call();
    entry.status = 'success';
    entry.response = details.summarize(result);
    return result;
  } catch (error) {
    entry.status = 'error';
    entry.response = details.describeError(error);
    throw error;
  } finally {
    entry.durationMs = Math.round(performance.now() - startedAt);
  }
}

export function getProviderActivity(): ProviderActivity {
  return {
    totals: { ...totals },
    recent: Object.values(recent).flat().sort((left, right) => right.id - left.id).map(entry => ({ ...entry })),
  };
}
