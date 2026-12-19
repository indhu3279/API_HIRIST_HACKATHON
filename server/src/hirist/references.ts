import type { SkillResolution } from '../../../shared/api.js';
import { callHiristTool, HiristError, readCount, readObject } from './client.js';

export interface HiristCity {
  id: number;
  name: string;
  kind: string;
  region: string | null;
}

export interface HiristArea {
  id: number;
  name: string;
  category: string | null;
  family: string | null;
}

const aliases: Readonly<Record<string, string>> = {
  'reactjs': 'React.js',
  'react': 'React.js',
  'nodejs': 'Node.js',
  'node': 'Node.js',
  'c sharp': 'C#',
  'rest apis': 'RESTful API',
  'restful apis': 'RESTful API',
  'amazon web services': 'AWS',
};

const cityAliases: Readonly<Record<string, string>> = {
  blr: 'Bengaluru',
  ggn: 'Gurgaon',
  gurugram: 'Gurgaon',
  hyd: 'Hyderabad',
  bombay: 'Mumbai',
  madras: 'Chennai',
  calcutta: 'Kolkata',
  cochin: 'Kochi',
  'new delhi': 'Delhi',
};

const ttl = 30 * 60_000;
const normalize = (value: string) => value.trim().toLowerCase();

function cachedLookup<K, V>(entries: Map<K, { until: number; result: Promise<V> }>, key: K, load: () => Promise<V>): Promise<V> {
  const cached = entries.get(key);
  if (cached && cached.until > Date.now()) return cached.result;
  if (entries.size >= 512) entries.delete(entries.keys().next().value!);
  const result = load().catch(error => {
    if (entries.get(key)?.result === result) entries.delete(key);
    throw error;
  });
  entries.set(key, { until: Date.now() + ttl, result });
  return result;
}

function rows(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value) || !value.every(readObject)) throw new HiristError('HIRIST_RESPONSE_INVALID');
  return value as Record<string, unknown>[];
}

function getName(row: Record<string, unknown>, key = 'name'): string {
  if (typeof row[key] !== 'string' || row[key].trim().length === 0) throw new HiristError('HIRIST_RESPONSE_INVALID');
  return row[key];
}

function getId(row: Record<string, unknown>): number {
  const id = readCount(row.id);
  if (id === null || id === 0) throw new HiristError('HIRIST_RESPONSE_INVALID');
  return id;
}

const skillCache = new Map<string, { until: number; result: Promise<string[]> }>();
const cityCache = new Map<string, { until: number; result: Promise<HiristCity[]> }>();
const areaCache = new Map<string, { until: number; result: Promise<HiristArea[]> }>();

function findSkills(search = ''): Promise<string[]> {
  return cachedLookup(skillCache, normalize(search), async () => {
    const result = await callHiristTool('list_reference_data', {
      type: 'skills', ...(search ? { search } : {}), limit: search ? 100 : 500,
    });
    return rows(result).map(row => getName(row, 'skill'));
  });
}

function findCities(search = ''): Promise<HiristCity[]> {
  return cachedLookup(cityCache, normalize(search), async () => {
    const result = await callHiristTool('list_reference_data', {
      type: 'cities', ...(search ? { search } : {}), limit: search ? 100 : 500,
    });
    return rows(result).map(row => ({
      id: getId(row), name: getName(row), kind: getName(row, 'kind'),
      region: typeof row.region === 'string' ? row.region : null,
    }));
  });
}

export function listHiristAreas(): Promise<HiristArea[]> {
  return cachedLookup(areaCache, 'all', async () => {
    const result = await callHiristTool('list_reference_data', { type: 'functional_areas', limit: 500 });
    return rows(result).map(row => ({
      id: getId(row), name: getName(row), category: typeof row.category === 'string' ? row.category : null,
      family: typeof row.family === 'string' ? row.family : null,
    }));
  });
}

export async function getHiristReferences() {
  const [skills, cities, functionalAreas] = await Promise.all([findSkills(), findCities(), listHiristAreas()]);
  return { skills, cities, functionalAreas };
}

const requireActive = (signal?: AbortSignal) => {
  if (signal?.aborted) throw new HiristError('UPSTREAM_TIMEOUT');
};

function exactSkill(values: readonly string[], input: string): string | null {
  const matching = new Set(values.filter(value => normalize(value) === normalize(input)));
  return matching.size === 1 ? [...matching][0] : null;
}

export async function resolveSkills(skills: readonly string[], signal?: AbortSignal): Promise<SkillResolution[]> {
  requireActive(signal);
  if (skills.length === 0) return [];
  const popular = await findSkills();
  requireActive(signal);
  const result = await Promise.all(skills.map(async entered => {
    const key = normalize(entered);
    if (key.length === 0 || key.length > 60) return { entered, canonical: null };
    const alias = Object.hasOwn(aliases, key) ? aliases[key] : null;
    const canonical = exactSkill(popular, key) ?? (alias ? exactSkill(popular, alias) : null);
    if (canonical) return { entered, canonical };
    const matching = exactSkill(await findSkills(entered.trim()), key);
    if (matching || !alias) return { entered, canonical: matching };
    return { entered, canonical: exactSkill(await findSkills(alias), alias) };
  }));
  requireActive(signal);
  return result;
}

function exactCity(cities: readonly HiristCity[], entered: string): HiristCity | null {
  const candidates = cities.filter(city => city.kind === 'city'
    && (normalize(city.name) === entered || city.name.split('/').some(part => normalize(part) === entered)));
  return candidates.length === 1 ? candidates[0] : null;
}

export async function resolveCity(city: string | null, signal?: AbortSignal): Promise<HiristCity | null> {
  requireActive(signal);
  if (!city) return null;
  const key = normalize(city);
  if (key.length === 0 || key.length > 60) return null;
  const canonical = Object.hasOwn(cityAliases, key) ? normalize(cityAliases[key]) : key;
  const cities = await findCities();
  requireActive(signal);
  const found = exactCity(cities, key) ?? exactCity(cities, canonical);
  if (found) return found;
  const matches = await findCities(canonical);
  requireActive(signal);
  return exactCity(matches, canonical);
}
