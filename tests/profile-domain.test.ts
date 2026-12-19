import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveProfileDomain } from '../server/src/hirist/taxonomy.js';

test('resolves the job function when an extracted profile uses an industry as its domain', () => {
  assert.equal(resolveProfileDomain('Fintech / Payments', 'Senior Software Engineer (Fullstack)')?.id, 'full-stack');
  assert.equal(resolveProfileDomain('Software / SaaS', 'Software Development Engineer – II (Fullstack)')?.id, 'full-stack');
  assert.equal(resolveProfileDomain('Fintech / Payments', 'Backend Engineer (Payments)')?.id, 'backend');
});

test('honors an explicit domain and leaves unrecognized or conflicting roles unresolved', () => {
  assert.equal(resolveProfileDomain('Backend Development', 'Senior Software Engineer (Fullstack)')?.id, 'backend');
  assert.equal(resolveProfileDomain('Fintech / Payments', 'Software Engineer'), null);
  assert.equal(resolveProfileDomain('Fintech / Payments', 'Software Engineer (Payments)'), null);
  assert.equal(resolveProfileDomain('Fintech / Payments', 'Backend Engineer (Fullstack)'), null);
});

test('recognizes observability professional services as technical consulting', () => {
  const role = 'Dynatrace Observability Professional Services Consultant';
  const domain = resolveProfileDomain('Professional Services', role);
  assert.equal(domain?.id, 'technical-consulting');
  assert.equal(domain?.primaryAreaId, 51);
  assert.equal(resolveProfileDomain('Observability Consulting', 'Consultant'), domain);
  assert.equal(resolveProfileDomain('Functional / Technical Consulting', role), domain);
  assert.equal(resolveProfileDomain('Professional Services', 'Consultant'), null);
});
