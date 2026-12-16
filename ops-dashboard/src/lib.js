// Pure helpers: funnel maths, thresholds and response parsers. No I/O here.

export const FUNNEL_STEPS = [
  { event: '$pageview', label: 'Visit' },
  { event: 'file_opened', label: 'Model loaded' },
  { event: 'validation_completed', label: 'Validation run' },
  { event: 'founder_card_shown', label: 'Founder card seen' },
  { event: 'email_captured', label: 'Email / waitlist' },
];

export const FREE_LIMITS = {
  kvWritesPerDay: 1000,
  spendWritesPerDay: 300,
  clerkMau: 10000,
  posthogEventsPerMonth: 1000000,
};

/** counts: number[] aligned with steps -> [{label,count,stepRate,overallRate}] */
export function computeFunnel(counts, steps = FUNNEL_STEPS) {
  const first = counts[0] || 0;
  return steps.map((s, i) => {
    const count = Math.max(0, Number(counts[i]) || 0);
    const prev = i === 0 ? count : Math.max(0, Number(counts[i - 1]) || 0);
    return {
      label: s.label,
      event: s.event,
      count,
      stepRate: i === 0 ? 1 : prev > 0 ? count / prev : 0,
      overallRate: first > 0 ? count / first : 0,
    };
  });
}

/** Level for a usage gauge: green <50 %, amber >=50 %, red >=80 %. */
export function usageLevel(used, limit) {
  if (!(limit > 0) || used == null || Number.isNaN(Number(used))) return 'unknown';
  const r = used / limit;
  if (r >= 0.8) return 'red';
  if (r >= 0.5) return 'amber';
  return 'green';
}

export function gauge(name, used, limit) {
  return { name, used, limit, ratio: limit > 0 && used != null ? used / limit : null, level: usageLevel(used, limit) };
}

/** PostHog HogQL response {columns, results:[[event,count],...]} -> counts aligned with steps */
export function parsePosthogFunnel(resp, steps = FUNNEL_STEPS) {
  if (!resp || !Array.isArray(resp.results)) throw new Error('posthog: unexpected response');
  const map = new Map(resp.results.map((r) => [String(r[0]), Number(r[1]) || 0]));
  return steps.map((s) => map.get(s.event) || 0);
}

/** HogQL weekly rows [[weekISO, event, count]] -> [{week, counts:[...]}] sorted by week */
export function parsePosthogWeekly(resp, steps = FUNNEL_STEPS) {
  if (!resp || !Array.isArray(resp.results)) throw new Error('posthog: unexpected response');
  const weeks = new Map();
  for (const [week, event, count] of resp.results) {
    const w = String(week).slice(0, 10);
    if (!weeks.has(w)) weeks.set(w, steps.map(() => 0));
    const i = steps.findIndex((s) => s.event === event);
    if (i >= 0) weeks.get(w)[i] = Number(count) || 0;
  }
  return [...weeks.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([week, counts]) => ({ week, counts }));
}

/** Cloudflare GraphQL kvOperationsAdaptiveGroups -> writes for the given UTC day */
export function parseKvWrites(resp) {
  if (resp?.errors?.length) throw new Error('cloudflare: ' + resp.errors[0].message);
  const accounts = resp?.data?.viewer?.accounts;
  if (!Array.isArray(accounts)) throw new Error('cloudflare: unexpected response');
  let writes = 0;
  for (const a of accounts)
    for (const g of a.kvOperationsAdaptiveGroups || [])
      if (String(g.dimensions?.actionType).toLowerCase() === 'write') writes += Number(g.sum?.requests) || 0;
  return writes;
}

/** Cloudflare KV list keys response -> number of keys */
export function parseKvList(resp) {
  if (!resp || resp.success === false) throw new Error('kv: ' + (resp?.errors?.[0]?.message || 'list failed'));
  return { count: (resp.result || []).length, cursor: resp.result_info?.cursor || '' };
}

/** /proc/meminfo text -> {totalMb, availableMb} */
export function parseMeminfo(text) {
  const get = (k) => {
    const m = new RegExp('^' + k + ':\\s+(\\d+)\\s*kB', 'm').exec(text || '');
    return m ? Math.round(Number(m[1]) / 1024) : null;
  };
  const totalMb = get('MemTotal');
  const availableMb = get('MemAvailable');
  if (totalMb == null || availableMb == null) return null;
  return { totalMb, availableMb };
}

export function utcDay(d = new Date()) {
  return d.toISOString().slice(0, 10);
}
