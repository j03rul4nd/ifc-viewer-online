import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeFunnel, usageLevel, parsePosthogFunnel, parsePosthogWeekly, parseKvWrites, parseKvList, parseMeminfo } from '../src/lib.js';
import { buildView } from '../src/view.js';
import { fixtureSnapshot } from '../src/fixtures.js';
import { collectAll } from '../src/sources.js';

test('funnel step and overall rates', () => {
  const f = computeFunnel([1000, 300, 60, 50, 6]);
  assert.equal(f[0].stepRate, 1);
  assert.equal(f[1].stepRate, 0.3);
  assert.equal(f[2].stepRate, 0.2);
  assert.equal(f[4].overallRate, 0.006);
});

test('funnel handles zeros without NaN', () => {
  const f = computeFunnel([0, 0, 0, 0, 0]);
  assert.ok(f.every((s) => s.stepRate === (s === f[0] ? 1 : 0) && s.overallRate === 0));
});

test('usage thresholds: amber >=50 %, red >=80 %', () => {
  assert.equal(usageLevel(499, 1000), 'green');
  assert.equal(usageLevel(500, 1000), 'amber');
  assert.equal(usageLevel(799, 1000), 'amber');
  assert.equal(usageLevel(800, 1000), 'red');
  assert.equal(usageLevel(null, 1000), 'unknown');
});

test('parse PostHog HogQL totals and weekly', () => {
  const counts = parsePosthogFunnel({ results: [['file_opened', 30], ['$pageview', 100], ['email_captured', 2]] });
  assert.deepEqual(counts, [100, 30, 0, 0, 2]);
  const wk = parsePosthogWeekly({ results: [['2026-12-07T00:00:00Z', '$pageview', 5], ['2026-11-30T00:00:00Z', 'file_opened', 2]] });
  assert.deepEqual(wk, [{ week: '2026-11-30', counts: [0, 2, 0, 0, 0] }, { week: '2026-12-07', counts: [5, 0, 0, 0, 0] }]);
  assert.throws(() => parsePosthogFunnel({ error: 'x' }));
});

test('parse Cloudflare GraphQL KV writes', () => {
  const resp = { data: { viewer: { accounts: [{ kvOperationsAdaptiveGroups: [
    { sum: { requests: 120 }, dimensions: { actionType: 'write' } },
    { sum: { requests: 9000 }, dimensions: { actionType: 'read' } },
    { sum: { requests: 30 }, dimensions: { actionType: 'write' } },
  ] }] } } };
  assert.equal(parseKvWrites(resp), 150);
  assert.throws(() => parseKvWrites({ errors: [{ message: 'auth' }] }), /auth/);
});

test('parse KV list and meminfo', () => {
  assert.deepEqual(parseKvList({ success: true, result: [{ name: 'a' }, { name: 'b' }], result_info: { cursor: 'c' } }), { count: 2, cursor: 'c' });
  assert.deepEqual(parseMeminfo('MemTotal:  8000000 kB\nMemFree: 1 kB\nMemAvailable:  2048000 kB\n'), { totalMb: 7813, availableMb: 2000 });
  assert.equal(parseMeminfo('garbage'), null);
});

test('fixtures are deterministic and produce all 4 sections', () => {
  assert.deepEqual(fixtureSnapshot(), fixtureSnapshot());
  const v = buildView(fixtureSnapshot(), { launch: '2027-01-01', items: [] });
  assert.equal(v.funnel.status, 'ok');
  assert.equal(v.spend.find((g) => g.name === 'spend:writes today').level, 'red');
  assert.equal(v.spend[0].level, 'amber');
  assert.equal(v.readiness.leads.waitlist, 27);
  assert.equal(v.host.status, 'ok');
});

test('without keys every source is not_configured and nothing throws', async () => {
  const snap = await collectAll({ MEMINFO_PATH: '/nonexistent/meminfo' });
  for (const [k, s] of Object.entries(snap.sources)) assert.equal(s.status, 'not_configured', k);
  const v = buildView(snap, { launch: '2027-01-01', items: [] });
  assert.equal(v.funnel.status, 'not_configured');
  assert.ok(v.spend.every((g) => g.status === 'not_configured'));
});

import { noticeRate } from '../src/view.js';
test('the notice rate counts only the emails of notices', () => {
  const r = noticeRate({ counts: [100, 50, 40, 20, 9], emailsBySource: [{ source: 'pain:score_low', count: 1 }, { source: 'large_file:300', count: 2 }, { source: 'pricing', count: 6 }] });
  assert.deepEqual(r, { seen: 20, emails: 3, rate: 0.15 });
  assert.equal(noticeRate({ counts: [1, 0, 0, 0, 0], emailsBySource: [] }), null);
});
