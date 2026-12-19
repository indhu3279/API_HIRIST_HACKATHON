import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { recordProviderCall } from '../provider-activity.js';

type AreaFilter = { city?: string; functional_area_id?: number };

interface HiristArguments {
  describe_schema: Record<string, never>;
  list_reference_data: {
    type: 'cities' | 'functional_areas' | 'industries' | 'skills' | 'notice_periods' | 'dataset_info';
    search?: string;
    limit?: number;
  };
  run_sql: { sql: string };
  hiring_trends: AreaFilter & { top?: number };
  skill_market_insights: AreaFilter & { skill: string };
  search_jobs: AreaFilter & {
    query?: string;
    skills?: string[];
    include_anywhere?: boolean;
    experience_years?: number;
    min_salary_lpa?: number;
    work_mode?: 'Office' | 'Remote' | 'Hybrid';
    company_id?: number;
    status?: 'active' | 'closed' | 'any';
    posted_after?: string;
    sort?: 'relevance' | 'newest' | 'salary' | 'most_applied';
    limit?: number;
    offset?: number;
  };
}

type FailureCode = 'HIRIST_UNAVAILABLE' | 'UPSTREAM_TIMEOUT' | 'UPSTREAM_RATE_LIMITED'
  | 'HIRIST_RESPONSE_INVALID' | 'HIRIST_TOOL_FAILED';

const toolPurpose: Record<keyof HiristArguments, string> = {
  describe_schema: 'Check which Hirist tables and fields are available.',
  list_reference_data: 'Resolve skill names, cities, and job areas against Hirist’s catalogue.',
  run_sql: 'Read hiring and career-history aggregates.',
  hiring_trends: 'Show how job postings changed for a switch path.',
  skill_market_insights: 'Compare job demand and candidate supply for a profile skill.',
  search_jobs: 'Find active listings to display for the selected path.',
};

export class HiristError extends Error {
  constructor(public readonly code: FailureCode) {
    super(code);
  }
}

const officialUrl = 'https://www.hirist.com/hiristTechground/mcp';
const timeout = 15_000;
const cap = 3;
const queue: Array<() => void> = [];
let active = 0;
let peakConcurrent = 0;
let connection: Promise<Client> | undefined;
const calls = new Map<keyof HiristArguments, number>();

function acquire(signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const onAbort = () => {
      const index = queue.indexOf(start);
      if (index !== -1) queue.splice(index, 1);
      reject(new HiristError('UPSTREAM_TIMEOUT'));
    };
    const start = () => {
      signal?.removeEventListener('abort', onAbort);
      active++;
      peakConcurrent = Math.max(active, peakConcurrent);
      resolve();
    };
    if (signal?.aborted) onAbort();
    else if (active < cap) start();
    else {
      queue.push(start);
      signal?.addEventListener('abort', onAbort, { once: true });
    }
  });
}

async function bounded<T>(fn: () => Promise<T>, signal?: AbortSignal): Promise<T> {
  await acquire(signal);
  try {
    if (signal?.aborted) throw new HiristError('UPSTREAM_TIMEOUT');
    return await fn();
  } finally {
    active--;
    queue.shift()?.();
  }
}

function classifyError(error: unknown): HiristError {
  if (error instanceof HiristError) return error;
  const { code, name, message } = (error ?? {}) as { code?: unknown; name?: string; message?: string };
  if (code === 429 || /\b429\b|rate limit/i.test(message ?? '')) return new HiristError('UPSTREAM_RATE_LIMITED');
  if (code === -32001 || name === 'AbortError' || name === 'TimeoutError' || /timeout|timed out/i.test(message ?? '')) {
    return new HiristError('UPSTREAM_TIMEOUT');
  }
  return new HiristError('HIRIST_UNAVAILABLE');
}

function getClient(): Promise<Client> {
  if (connection) return connection;
  const configuredUrl = process.env.HIRIST_MCP_URL?.trim().replace(/\/$/, '');
  const key = process.env.HIRIST_MCP_KEY?.trim();
  if (configuredUrl !== officialUrl || !key) throw new HiristError('HIRIST_UNAVAILABLE');

  const client = new Client({ name: 'switch-radar', version: '0.1.0' });
  const transport = new StreamableHTTPClientTransport(new URL(configuredUrl), {
    requestInit: { headers: { Authorization: `Bearer ${key}` }, redirect: 'error' },
  });
  const opening = client.connect(transport, { timeout }).then(() => client);
  connection = opening;
  client.onclose = () => {
    if (connection === opening) connection = undefined;
  };
  void opening.catch(async () => {
    if (connection === opening) connection = undefined;
    await client.close().catch(() => {});
  });
  return opening;
}

export function readObject(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown> : null;
}

export function readNumber(value: unknown): number | null {
  const numeric = typeof value === 'string' && /^-?\d+(?:\.\d+)?$/.test(value) ? Number(value) : value;
  return typeof numeric === 'number' && Number.isFinite(numeric) ? numeric : null;
}

export function readCount(value: unknown): number | null {
  const count = readNumber(value);
  return count !== null && Number.isSafeInteger(count) && count >= 0 ? count : null;
}

function summarizeToolResponse(name: keyof HiristArguments, value: unknown): string {
  const result = readObject(value);
  switch (name) {
    case 'list_reference_data':
      if (Array.isArray(value)) return `${value.length} reference entries returned.`;
      break;
    case 'run_sql':
      if (Array.isArray(result?.rows)) {
        const status = readObject(result.rows[0])?.history_status;
        if (status === 'suppressed') return 'No destination groups could be published.';
        if (status === 'empty') return 'No observed moves to a different domain.';
        if (status === 'available') return `${result.rows.length} publishable switch routes returned.`;
        return `${result.rows.length} aggregate rows returned${result.truncated === true ? ' (truncated)' : ''}.`;
      }
      break;
    case 'hiring_trends':
      if (Array.isArray(result?.jobs_per_month)) return `${result.jobs_per_month.length} monthly posting counts returned.`;
      break;
    case 'skill_market_insights': {
      const jobs = readCount(readObject(result?.demand)?.active_jobs);
      const candidates = readCount(readObject(result?.supply)?.candidates);
      const counts = [jobs === null ? null : `${jobs.toLocaleString('en-IN')} active openings`,
        candidates === null ? null : `${candidates.toLocaleString('en-IN')} candidates`].filter(Boolean);
      if (counts.length) return counts.join(' · ');
      break;
    }
    case 'search_jobs':
      if (Array.isArray(result?.results)) return `${result.results.length} listings returned. The jobs screen shows up to five.`;
      break;
    case 'describe_schema':
      if (typeof result?.schema === 'string') return 'Table and tool documentation returned.';
      break;
  }
  return 'Hirist returned a response.';
}

export async function listHiristTools(signal?: AbortSignal) {
  return bounded(async () => {
    try {
      const client = await getClient();
      return await client.listTools(undefined, { signal, timeout });
    } catch (error) {
      throw classifyError(error);
    }
  }, signal);
}

export async function callHiristTool<K extends keyof HiristArguments>(
  name: K, args: HiristArguments[K], signal?: AbortSignal, purpose = toolPurpose[name],
): Promise<unknown> {
  if (name === 'run_sql') validateSelect((args as HiristArguments['run_sql']).sql);
  return bounded(async () => {
    try {
      const client = await getClient();
      if (signal?.aborted) throw new HiristError('UPSTREAM_TIMEOUT');
      calls.set(name, (calls.get(name) ?? 0) + 1);
      return await recordProviderCall({
        provider: 'Hirist MCP', operation: name, purpose,
        summarize: value => summarizeToolResponse(name, value),
        describeError: error => classifyError(error).code,
      }, async () => {
        const result = await client.callTool({ name, arguments: args }, undefined, { signal, timeout });
        const blocks = Array.isArray(result.content) ? result.content : [];
        const block = blocks.find(item => item.type === 'text' && typeof item.text === 'string');
        const content = block && 'text' in block ? block.text : undefined;
        if (result.isError) {
          const message = typeof content === 'string' ? content : '';
          if (/rate limit|too many requests/i.test(message)) throw new HiristError('UPSTREAM_RATE_LIMITED');
          if (/timeout|timed out|execution time/i.test(message)) throw new HiristError('UPSTREAM_TIMEOUT');
          throw new HiristError('HIRIST_TOOL_FAILED');
        }
        if (result.structuredContent !== undefined) return result.structuredContent;
        if (typeof content === 'string') {
          try {
            return JSON.parse(content) as unknown;
          } catch {
            throw new HiristError('HIRIST_RESPONSE_INVALID');
          }
        }
        throw new HiristError('HIRIST_RESPONSE_INVALID');
      });
    } catch (error) {
      throw classifyError(error);
    }
  }, signal);
}

// All callers build statements from server-owned templates and validated inputs.
function validateSelect(sql: string): void {
  const statement = sql.replace(/'(?:[^'\\]|''|\\.)*'/g, "''");
  if (sql.length > 8000 || !/^\s*(SELECT|WITH)\b/i.test(statement)
    || /;|--|\/\*|#|\b(INSERT|UPDATE|DELETE|REPLACE|DROP|ALTER|CREATE|TRUNCATE|OUTFILE|DUMPFILE|LOAD_FILE|CALL)\b/i.test(statement)) {
    throw new HiristError('HIRIST_TOOL_FAILED');
  }
}

export function readSqlRows(value: unknown): Record<string, unknown>[] {
  const payload = readObject(value);
  if (!payload || !Array.isArray(payload.rows) || payload.truncated !== false
    || readCount(payload.row_count) !== payload.rows.length || !payload.rows.every(readObject)) {
    throw new HiristError('HIRIST_RESPONSE_INVALID');
  }
  return payload.rows as Record<string, unknown>[];
}

export async function runHiristSelect(sql: string, signal?: AbortSignal, purpose?: string) {
  return readSqlRows(await callHiristTool('run_sql', { sql }, signal, purpose));
}

export function getHiristCallStats() {
  return { total: [...calls.values()].reduce((a, b) => a + b, 0), byTool: Object.fromEntries(calls), peakConcurrent };
}
