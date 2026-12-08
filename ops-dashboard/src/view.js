import { computeFunnel, gauge, FREE_LIMITS } from './lib.js';

const g = (source, name, src, used, limit) =>
  src.status === 'ok' ? { source, status: 'ok', ...gauge(name, used, limit) } : { source, name, ...src };

/** Emails from the founder card / people who saw it (null when nobody saw it). */
export function founderRate(ph) {
  const i = (ph.counts || []).length - 2; // founder_card_shown is the step before email
  const seen = ph.counts?.[i] || 0;
  const got = (ph.emailsBySource || []).find((e) => e.source === 'validation_founder')?.count || 0;
  return seen ? { seen, emails: got, rate: got / seen } : null;
}

/** Snapshot + readiness.json -> JSON consumed by the page. Pure. */
export function buildView(snap, readiness) {
  const s = snap.sources;
  const ph = s.posthog;
  return {
    at: snap.at,
    funnel: ph.status === 'ok' ? { status: 'ok', steps: computeFunnel(ph.counts), weekly: ph.weekly, emailsBySource: ph.emailsBySource || [], founderRate: founderRate(ph) } : ph,
    spend: [
      g('kv', 'KV writes today (account)', s.kv, s.kv.kvWritesToday, FREE_LIMITS.kvWritesPerDay),
      g('kv', 'spend:writes today', s.kv, s.kv.spendWritesToday, FREE_LIMITS.spendWritesPerDay),
      g('clerk', 'Clerk MAU', s.clerk, s.clerk.mau, FREE_LIMITS.clerkMau),
      g('posthog', 'PostHog events this month', ph, ph.eventsThisMonth, FREE_LIMITS.posthogEventsPerMonth),
      { source: 'neon', name: 'Neon', ...s.neon },
    ],
    readiness: { ...readiness, leads: s.leads, clerk: s.clerk },
    host: s.host,
  };
}
