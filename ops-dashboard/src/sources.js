// Read-only collectors. Each returns {status:'ok'|'not_configured'|'error', ...}.
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { FUNNEL_STEPS, parsePosthogFunnel, parsePosthogWeekly, parseKvWrites, parseKvList, parseMeminfo, utcDay } from './lib.js';

const TIMEOUT = 15000;
async function getJson(url, opts = {}) {
  const res = await fetch(url, { ...opts, signal: AbortSignal.timeout(TIMEOUT) });
  if (!res.ok) throw new Error(`${new URL(url).host} HTTP ${res.status}`);
  return res.json();
}
const safe = async (fn) => {
  try { return await fn(); } catch (e) { return { status: 'error', error: String(e.message || e) }; }
};

export async function collectPosthog(env) {
  const { POSTHOG_HOST = 'https://eu.posthog.com', POSTHOG_PROJECT_ID: pid, POSTHOG_PERSONAL_API_KEY: key } = env;
  if (!pid || !key) return { status: 'not_configured' };
  return safe(async () => {
    const q = (query) => getJson(`${POSTHOG_HOST}/api/projects/${pid}/query/`, {
      method: 'POST', // HogQL query endpoint is POST but read-only
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query: { kind: 'HogQLQuery', query } }),
    });
    const list = FUNNEL_STEPS.map((s) => `'${s.event}'`).join(',');
    const totals = await q(`SELECT event, count(DISTINCT person_id) FROM events WHERE event IN (${list}) AND timestamp > now() - INTERVAL 30 DAY GROUP BY event`);
    const weekly = await q(`SELECT toStartOfWeek(timestamp), event, count(DISTINCT person_id) FROM events WHERE event IN (${list}) AND timestamp > now() - INTERVAL 8 WEEK GROUP BY 1, 2 ORDER BY 1`);
    const bySrc = await q(`SELECT splitByChar(':', coalesce(toString(properties.source), 'unknown'))[1], count() FROM events WHERE event = 'email_captured' AND timestamp > now() - INTERVAL 30 DAY GROUP BY 1 ORDER BY 2 DESC`);
    const month = await q(`SELECT count() FROM events WHERE timestamp >= toStartOfMonth(now())`);
    return {
      status: 'ok',
      counts: parsePosthogFunnel(totals),
      weekly: parsePosthogWeekly(weekly),
      emailsBySource: (bySrc.results || []).map(([source, n]) => ({ source: source || 'unknown', count: Number(n) || 0 })),
      eventsThisMonth: Number(month.results?.[0]?.[0]) || 0,
    };
  });
}

const cfHeaders = (env) => ({ Authorization: `Bearer ${env.CF_API_TOKEN}` });

async function countKeys(env, prefix) {
  let total = 0, cursor = '';
  for (let page = 0; page < 50; page++) {
    const u = new URL(`https://api.cloudflare.com/client/v4/accounts/${env.CF_ACCOUNT_ID}/storage/kv/namespaces/${env.CF_KV_LEADS_NAMESPACE_ID}/keys`);
    u.searchParams.set('prefix', prefix); u.searchParams.set('limit', '1000');
    if (cursor) u.searchParams.set('cursor', cursor);
    const r = parseKvList(await getJson(u, { headers: cfHeaders(env) }));
    total += r.count; cursor = r.cursor;
    if (!cursor) break;
  }
  return total;
}

export async function collectLeads(env) {
  if (!env.CF_ACCOUNT_ID || !env.CF_API_TOKEN || !env.CF_KV_LEADS_NAMESPACE_ID) return { status: 'not_configured' };
  return safe(async () => {
    const [leadP = 'lead:', waitP = 'sub:'] = (env.LEADS_PREFIXES || 'lead:,sub:').split(',').map((s) => s.trim());
    return { status: 'ok', leads: await countKeys(env, leadP), waitlist: await countKeys(env, waitP) };
  });
}

export async function collectKv(env) {
  if (!env.CF_ACCOUNT_ID || !env.CF_API_TOKEN) return { status: 'not_configured' };
  return safe(async () => {
    const day = utcDay();
    const query = `query($acc:String!,$day:Date!){viewer{accounts(filter:{accountTag:$acc}){kvOperationsAdaptiveGroups(limit:100,filter:{date:$day}){sum{requests} dimensions{actionType}}}}}`;
    const resp = await getJson('https://api.cloudflare.com/client/v4/graphql', {
      method: 'POST', // GraphQL analytics query, read-only
      headers: { ...cfHeaders(env), 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, variables: { acc: env.CF_ACCOUNT_ID, day } }),
    });
    let spendWritesToday = null;
    if (env.CF_KV_LEADS_NAMESPACE_ID) {
      const key = encodeURIComponent((env.SPEND_PREFIX || 'spend:writes:') + day);
      const r = await fetch(`https://api.cloudflare.com/client/v4/accounts/${env.CF_ACCOUNT_ID}/storage/kv/namespaces/${env.CF_KV_LEADS_NAMESPACE_ID}/values/${key}`,
        { headers: cfHeaders(env), signal: AbortSignal.timeout(TIMEOUT) });
      if (r.ok) spendWritesToday = Number(await r.text()) || 0;
      else if (r.status === 404) spendWritesToday = 0;
    }
    return { status: 'ok', kvWritesToday: parseKvWrites(resp), spendWritesToday };
  });
}

export async function collectClerk(env) {
  if (!env.CLERK_SECRET_KEY) return { status: 'not_configured' };
  return safe(async () => {
    const h = { headers: { Authorization: `Bearer ${env.CLERK_SECRET_KEY}` } };
    const total = await getJson('https://api.clerk.com/v1/users/count', h);
    const since = Date.now() - 30 * 86400000;
    const active = await getJson(`https://api.clerk.com/v1/users/count?last_active_at_since=${since}`, h);
    return { status: 'ok', users: Number(total.total_count) || 0, mau: Number(active.total_count) || 0 };
  });
}

export async function collectNeon(env) {
  if (!env.NEON_API_KEY || !env.NEON_PROJECT_ID) return { status: 'not_configured' };
  return safe(async () => {
    const p = await getJson(`https://console.neon.tech/api/v2/projects/${env.NEON_PROJECT_ID}`, { headers: { Authorization: `Bearer ${env.NEON_API_KEY}` } });
    const s = p.project || {};
    return { status: 'ok', computeHours: Math.round((Number(s.compute_time_seconds) || 0) / 360) / 10, storageMb: Math.round((Number(s.synthetic_storage_size) || 0) / 1048576) };
  });
}

export async function collectHost(env) {
  const path = env.MEMINFO_PATH || '/proc/meminfo';
  if (!existsSync(path)) return { status: 'not_configured' };
  return safe(async () => {
    const m = parseMeminfo(await readFile(path, 'utf8'));
    if (!m) return { status: 'not_configured' };
    let workerPaused = null; // n/d unless a pause flag file is configured
    if (env.WORKER_PAUSE_FILE) workerPaused = existsSync(env.WORKER_PAUSE_FILE);
    return { status: 'ok', ...m, workerPaused };
  });
}

export async function collectAll(env) {
  const [posthog, leads, kv, clerk, neon, host] = await Promise.all(
    [collectPosthog, collectLeads, collectKv, collectClerk, collectNeon, collectHost].map((f) => f(env)));
  return { at: new Date().toISOString(), sources: { posthog, leads, kv, clerk, neon, host } };
}
