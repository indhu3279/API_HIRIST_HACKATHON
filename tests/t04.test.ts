import assert from 'node:assert/strict';
import { test } from 'node:test';
import express from 'express';
import type { DomainAnalysis, EvidenceScope, Roadmap } from '../shared/api.js';
import { handleError, identifyRequest } from '../server/src/http.js';
import { getProviderActivity } from '../server/src/provider-activity.js';
import { jobsRouter, parseJobListings } from '../server/src/routes/jobs.js';
import { roadmapRouter } from '../server/src/routes/roadmap.js';

const evidence: EvidenceScope = {
  source: 'Hirist run_sql', filters: { domainId: 'backend', status: 'active' },
  period: null, retrievedAt: '2026-01-01T00:00:00Z', sampleSize: 13, coverage: 'complete',
};
const missing = { value: null, evidence: null };
const testPath: DomainAnalysis = {
  domainId: 'backend', label: 'Backend Engineer', skillCompatibility: missing,
  activeOpenings: { value: 13, evidence }, sampledOpenings: null,
  salary: { minLpa: null, maxLpa: null, evidence: null },
  trend: { direction: 'unavailable', changePercent: null, evidence: null },
  transferableSkills: ['JavaScript'], gapsAvailable: true,
  skillGaps: [{ skill: 'PostgreSQL', requiredByJobs: 8, eligibleOpenings: 13, evidence }],
  skillInsights: [], rationale: null, difficulty: null, difficultyReason: null, exampleRoles: [],
};
const profile = {
  currentRole: 'Frontend Developer', currentDomain: 'frontend', skills: ['JavaScript'],
  experienceYears: 3, workHistory: [{ role: 'test-only role', startYear: 2023, endYear: null }], warnings: [],
};
const milestones: Roadmap['milestones'] = [
  { order: 1, skill: 'PostgreSQL', objective: 'Model a relational schema.', practice: 'Create a migration for a blog with authors and posts.' },
  { order: 2, skill: 'PostgreSQL', objective: 'Query related tables safely.', practice: 'Write parameterized queries and verify results with test rows.' },
  { order: 3, skill: 'PostgreSQL', objective: 'Trace a query execution plan.', practice: 'Compare the plan for a join before and after indexing.' },
];

test('roadmap route validates the selected path and the Divyam output through the shared HTTP envelope', async (t) => {
  const app = express();
  app.use(identifyRequest, express.json(), roadmapRouter, jobsRouter, handleError);
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve, reject) => server.once('listening', resolve).once('error', reject));
  t.after(() => server.close());
  const address = server.address();
  assert(address && typeof address !== 'string');
  const fetchRoute = fetch;
  const post = (path: string, body: unknown) => fetchRoute(`http://127.0.0.1:${address.port}/api/${path}`, {
    method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json' },
  });

  const keys = ['DIVYAM_BASE_URL', 'DIVYAM_API_KEY', 'DIVYAM_MODEL'] as const;
  const original = keys.map((key) => process.env[key]);
  process.env.DIVYAM_BASE_URL = 'http://localhost:31888/v1';
  process.env.DIVYAM_API_KEY = 'test-only';
  process.env.DIVYAM_MODEL = 'test-only';
  t.after(() => keys.forEach((key, index) => {
    if (original[index] === undefined) delete process.env[key];
    else process.env[key] = original[index];
  }));

  let generated = milestones;
  let failProvider = false;
  const model = t.mock.method(globalThis, 'fetch', async (_url, options?: RequestInit) => {
    const request = JSON.parse(String(options?.body));
    const input = JSON.parse(request.messages[1].content);
    assert.deepEqual(Object.keys(input).sort(), ['domain', 'gaps', 'milestoneSkills', 'relevantSkills']);
    assert(!JSON.stringify(input).includes('test-only role'));
    if (failProvider) return new Response(null, { status: 503 });
    return Response.json({ choices: [{ message: { content: JSON.stringify({ milestones: generated }) } }] });
  });

  const unavailable = await post('roadmap', { profile, selectedPath: { ...testPath, gapsAvailable: false, skillGaps: [] } });
  assert.equal(unavailable.status, 200);
  assert.equal((await unavailable.json()).data.status, 'unavailable');
  const invalid = await post('roadmap', { profile, selectedPath: { ...testPath, domainId: 'unsupported' } });
  assert.equal(invalid.status, 422);
  assert.equal(model.mock.callCount(), 0);

  const available = await post('roadmap', { profile, selectedPath: testPath });
  assert.equal(available.status, 200);
  assert.deepEqual((await available.json()).data.milestones, milestones);

  const practice = milestones.map((milestone) => ({ ...milestone, skill: 'JavaScript' }));
  generated = practice;
  const noGaps = await post('roadmap', { profile, selectedPath: { ...testPath, skillGaps: [] } });
  assert.equal(noGaps.status, 200);
  assert.deepEqual((await noGaps.json()).data.milestones, practice);

  generated = [{ ...milestones[0], objective: 'Required by 62% of eligible openings.' }, ...milestones.slice(1)];
  const invalidClaim = await post('roadmap', { profile, selectedPath: testPath });
  assert.equal(invalidClaim.status, 502);
  generated = [milestones[1], milestones[0], milestones[2]];
  assert.equal((await post('roadmap', { profile, selectedPath: testPath })).status, 502);
  failProvider = true;
  assert.equal((await post('roadmap', { profile, selectedPath: testPath })).status, 503);
  assert.equal((await post('jobs', { domainId: 'backend', experienceYears: 51 })).status, 400);
  assert.equal((await post('jobs', { domainId: 'unsupported' })).status, 422);
  assert.equal(model.mock.callCount(), 5);
  const activity = getProviderActivity();
  assert.equal(activity.totals['Divyam.AI'], 5);
  assert.deepEqual(activity.recent.map(({ status }) => status), ['error', 'error', 'error', 'success', 'success']);
  assert.equal(activity.recent[0].response, 'DIVYAM_UNAVAILABLE');
  assert.equal(activity.recent[4].response, '3 learning milestones returned with objectives and practice tasks.');
  assert.doesNotMatch(JSON.stringify(activity), /test-only|Model a relational schema/);
});

test('job listings are active, distinct, bounded, and retain only Hirist-supplied listing links', () => {
  const row = { id: 10, title: 'Test-only role', status: 'active', company: 'Test-only company',
    posted_on: '2026-01-01T00:00:00Z', cities: 'Bengaluru / Bangalore', min_experience_yrs: 2, max_experience_yrs: 5 };
  const result = parseJobListings({ results: [
    { ...row, status: 'closed' },
    { ...row, job_url: 'https://www.hirist.com/j/test-only-role-10' },
    { ...row, id: '10' },
    { ...row, id: 11, url: 'https://example.com/unverified' },
    ...[12, 13, 14, 15, 16].map((id) => ({ ...row, id })),
  ] });
  assert.deepEqual(result.map(({ id }) => id), ['10', '11', '12', '13', '14']);
  assert.equal(result[0].url, 'https://www.hirist.com/j/test-only-role-10');
  assert.equal(result[0].location, 'Bengaluru / Bangalore');
  assert.equal(result[0].postedAt, '2026-01-01');
  assert.equal(result[0].experience, '2–5 years');
  assert.equal(result[1].url, null);
  assert.equal(result[2].url, null);
  assert.deepEqual(parseJobListings({ results: [] }), []);
  assert.throws(() => parseJobListings({ results: [{}] }));
});
