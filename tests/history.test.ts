import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { parseHistoryRows } from '../server/src/history/history-response.js';
import { buildHistorySql } from '../server/src/history/history-sql.js';
import { getHistory } from '../server/src/history/index.js';
import {
  classifyDesignation, domains as hiristDomains, normalizeDesignationSql, normalizedDesignationSqlCase,
} from '../server/src/hirist/taxonomy.js';

const source = { id: 'frontend', label: 'Frontend' };
const domains = [source, { id: 'backend', label: 'Backend' }, { id: 'qa', label: 'QA' }, { id: 'devops', label: 'DevOps' }];
const retrievedAt = '2026-12-19T00:00:00.000Z';
const sql = buildHistorySql(source.id, `CASE designation
  WHEN 'Frontend Engineer' THEN 'frontend'
  WHEN 'Backend Engineer' THEN 'backend'
  WHEN 'QA Engineer' THEN 'qa'
  WHEN 'DevOps Engineer' THEN 'devops' END`, 2026);

type Role = [designation: string | null, start: number | null, end: number | null, current?: number];

function queryHistory(histories: Role[][]) {
  const db = new DatabaseSync(':memory:');
  try {
    db.exec(`CREATE TABLE candidate_experience (
      candidate_id INTEGER, designation TEXT, start_year INTEGER, end_year INTEGER, is_current INTEGER
    )`);
    const addRole = db.prepare('INSERT INTO candidate_experience VALUES (?, ?, ?, ?, ?)');
    histories.forEach((roles, index) => {
      roles.forEach(([title, start, end, current = 0]) => addRole.run(index + 1, title, start, end, current));
    });
    return db.prepare(sql).all().map((row) => ({ ...row }));
  } finally {
    db.close();
  }
}

const frontend = 'Frontend Engineer';
const backend = 'Backend Engineer';
const qa = 'QA Engineer';
const devops = 'DevOps Engineer';
const move = (destination = backend, year = 2012): Role[] => [[frontend, 2010, 2011], [destination, year, null, 1]];
const moves = (count: number, destination: string, year?: number) => Array.from({ length: count }, () => move(destination, year));

test('sequences full histories, counts repeated moves once, and hides the four-person route in SQL', () => {
  const rows = queryHistory([
    // The same candidate switches twice to Backend and later contributes once to QA.
    [[backend, 2018, 2019], [frontend, 2010, 2010], [frontend, 2011, 2011], [backend, 2012, 2013],
      [frontend, 2016, 2017], [frontend, 2021, 2022], [qa, 2024, null, 1]],
    ...moves(4, backend), ...moves(3, qa), ...moves(2, devops), ...moves(5, frontend),
    // Each of these would wrongly increase a route if ambiguous roles were dropped or reordered.
    [[frontend, 2010, 2011], [qa, 2013, 2014], ['Other', 2014, 2015]],
    [[frontend, 2010, 2012], [backend, 2012, 2014]],
    [[frontend, 2010, 2011], [backend, 2013, 2014], ['Other', 2013, 2015]],
    [[frontend, 2010, 2011], ['Other', 2012, 2013], [backend, 2014, null, 1]],
    [[frontend, 2010, 2011], [null, 2012, 2013], [backend, 2014, null, 1]],
    [[frontend, 2010, null, 1], [backend, 2012, null, 1]],
    [[frontend, 2010, 2011], [backend, 2012, null]],
    [[frontend, 2010, 2011], ['Other', null, 2014], [backend, 2016, null, 1]],
  ]);

  assert.deepEqual(rows, [{
    history_status: 'available', cohort_size: 15, switched_count: 10, same_domain_only_count: 5,
    target_domain_id: 'backend', distinct_candidates: 5,
    band_0_2: 5, band_3_5: null, band_6_9: null, band_10_plus: null,
  }]);
  const history = parseHistoryRows(rows, source, domains, retrievedAt);
  assert.deepEqual(history.switchBreakdown, { switched: 10, sameDomainOnly: 5, sharePercent: 100 * 10 / 15 });
  assert.equal(history.transitions[0].targetLabel, 'Backend');
  assert.deepEqual(history.transitions[0].experienceBands, [{ label: '0–2 years', count: 5 }]);
});

test('distinguishes an empty history from suppressed destinations and a suppressed cohort', () => {
  const scenarios = [
    { histories: [], status: 'empty', cohortSize: null },
    { histories: moves(5, frontend), status: 'suppressed', cohortSize: 5 },
    { histories: moves(4, backend), status: 'suppressed', cohortSize: null },
    { histories: [...moves(4, backend), move(frontend)], status: 'suppressed', cohortSize: 5 },
    { histories: [...moves(4, backend), ...moves(16, frontend)], status: 'suppressed', cohortSize: 20 },
  ];
  for (const { histories, status, cohortSize } of scenarios) {
    const rows = queryHistory(histories);
    assert.equal(rows[0].target_domain_id, null);
    assert.equal(rows[0].distinct_candidates, null);
    assert.deepEqual(parseHistoryRows(rows, source, domains, retrievedAt), {
      status, sourceDomain: source, cohortSize, switchBreakdown: null, transitions: [], explanation: null,
    });
  }
});

test('publishes the whole-cohort split when every destination is too small', () => {
  const rows = queryHistory([...moves(4, backend), ...moves(3, qa), ...moves(13, frontend)]);
  const history = parseHistoryRows(rows, source, domains, retrievedAt);
  assert.equal(history.status, 'suppressed');
  assert.equal(history.cohortSize, 20);
  assert.deepEqual(history.switchBreakdown, { switched: 7, sameDomainOnly: 13, sharePercent: 35 });
  assert.deepEqual(history.transitions, []);
});

test('protects a small group implied by a visible route and either published total', () => {
  const publicSplit = queryHistory([...moves(7, backend), ...moves(2, qa), ...moves(7, frontend)]);
  assert.equal(publicSplit[0].switched_count, 9);
  assert.equal(publicSplit[0].target_domain_id, null);
  const privateSplit = queryHistory([...moves(7, backend), ...moves(2, frontend)]);
  assert.equal(privateSplit[0].cohort_size, 9);
  assert.equal(privateSplit[0].switched_count, null);
  assert.equal(privateSplit[0].target_domain_id, null);
  const exact = queryHistory(moves(8, backend));
  assert.equal(exact[0].cohort_size, 8);
  assert.equal(exact[0].target_domain_id, null);
});

test('protects the people outside the union of visible routes, including overlapping routes', () => {
  const multiMove: Role[] = [[frontend, 2010, 2011], [backend, 2012, 2013], [frontend, 2014, 2015], [qa, 2016, null, 1]];
  const rows = queryHistory([multiMove, ...moves(4, backend), ...moves(4, qa), ...moves(2, devops), ...moves(5, frontend)]);
  assert.equal(rows[0].switched_count, 11);
  assert.equal(rows[0].same_domain_only_count, 5);
  assert.deepEqual(rows.map(row => row.target_domain_id), ['backend']);
});

test('also hides a complementary band when the route total would reveal a small band', () => {
  const rows = queryHistory([
    ...moves(8, backend),
    ...moves(5, backend, 2014),
    move(backend, 2017),
    ...moves(5, frontend),
  ]);
  assert.equal(rows[0].distinct_candidates, 14);
  assert.equal(rows[0].band_0_2, 8);
  assert.equal(rows[0].band_3_5, null);
  assert.equal(rows[0].band_6_9, null);
});

test('validates aggregate cells and accepts safe numeric strings from the SQL driver', () => {
  const [row] = queryHistory([...moves(5, backend), ...moves(5, frontend)]);
  const parsed = parseHistoryRows([{
    ...row, distinct_candidates: '5', band_0_2: '5', switched_count: '5', same_domain_only_count: '5',
    candidate_id: 'fixture value which must never be included in the API',
  }], source, domains, retrievedAt);
  assert.equal(parsed.transitions[0].distinctCandidates, 5);
  assert.doesNotMatch(JSON.stringify(parsed), /candidate_id|fixture value/);
  for (const patch of [
    { distinct_candidates: 4 },
    { band_0_2: '4' },
    { target_domain_id: 'unknown' },
    { target_domain_id: 'frontend' },
    { cohort_size: 4 },
    { distinct_candidates: 6, cohort_size: 6 },
    { switched_count: 4, same_domain_only_count: 6 },
    { switched_count: 5, same_domain_only_count: null },
    { switched_count: 5, same_domain_only_count: 6 },
    { switched_count: 6, cohort_size: 11 },
  ]) {
    assert.throws(() => parseHistoryRows([{ ...row, ...patch }], source, domains, retrievedAt), /Invalid history aggregate/);
  }
});

test('an aborted history request returns unavailable to the transition route', async () => {
  assert.deepEqual(await getHistory(source.id, AbortSignal.abort()), {
    status: 'unavailable', sourceDomain: { id: 'frontend', label: 'Frontend Developer' },
    cohortSize: null, switchBreakdown: null, transitions: [], explanation: null,
  });
});

test('maps verified exact titles while leaving generic and unresolved titles unclassified', () => {
  assert.equal(classifyDesignation('Frontend Developer Intern')?.id, 'frontend');
  assert.equal(classifyDesignation('Full Stack developer INTERN')?.id, 'full-stack');
  assert.equal(classifyDesignation('Azure Data Engineer')?.id, 'data-engineering');
  assert.equal(classifyDesignation('Data Analyst Intern')?.id, 'data-analytics');
  assert.equal(classifyDesignation('Software Test Engineer')?.id, 'qa');
  assert.equal(classifyDesignation('Software Engineer'), null);
  assert.equal(classifyDesignation('Quality Engineer'), null);
  assert.equal(classifyDesignation('Frontend Developer / QA Engineer'), null);
});

test('queries with the shared taxonomy fit the verified Hirist SQL limit', () => {
  for (const domain of hiristDomains) {
    assert.ok(buildHistorySql(
      domain.id, normalizedDesignationSqlCase('title_text'), 2026, normalizeDesignationSql('designation'),
    ).length <= 8_000);
  }
});
