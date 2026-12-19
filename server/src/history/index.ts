import type { HistoryAnalysis } from '../../../shared/api.js';
import { runHiristSelect } from '../hirist/client.js';
import { domains, normalizeDesignationSql, normalizedDesignationSqlCase } from '../hirist/taxonomy.js';
import { parseHistoryRows, unavailableHistory } from './history-response.js';
import { buildHistorySql } from './history-sql.js';

export async function getHistory(sourceDomainId: string, signal?: AbortSignal): Promise<HistoryAnalysis> {
  const source = domains.find(({ id }) => id === sourceDomainId);
  if (!source) return unavailableHistory();

  try {
    const sql = buildHistorySql(
      source.id, normalizedDesignationSqlCase('title_text'), new Date().getUTCFullYear(), normalizeDesignationSql('designation'),
    );
    const rows = await runHiristSelect(sql, signal, 'Count observed moves from the profile’s career domain.');
    return parseHistoryRows(rows, source, domains, new Date().toISOString());
  } catch {
    return unavailableHistory(source);
  }
}
