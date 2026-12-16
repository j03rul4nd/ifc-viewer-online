// ─── Account history client ───────────────────────────────────────────────────
// Adapts the Worker `/account/history` shape (cloud/account-client.ts) to the
// local HealthSnapshot used by the UI. Throws on any failure so
// accountBackend can fall back to local.

import {
  getProjectHistory, saveHealthSnapshot, HISTORY_LIMITS,
  type HealthSnapshot as ServerSnapshot, type HealthSnapshotInput,
} from '../cloud/account-client'
import type { AccountHistoryClient } from './history-store'
import type { HealthSnapshot } from './snapshot'

const PROJECT_KEY = /^[A-Za-z0-9_$.:-]{1,128}$/
const SCHEMA = /^IFC[0-9A-Z_]{1,16}$/
const RULE = /^[A-Za-z0-9_.:-]{1,64}$/

/** Local snapshot → POST body, or null when the server would reject it. */
export function toServerInput(s: HealthSnapshot): HealthSnapshotInput | null {
  const schema = (s.schema ?? '').toUpperCase()
  if (!PROJECT_KEY.test(s.projectKey) || !SCHEMA.test(schema)) return null
  const topRules = Object.entries(s.rules)
    .filter(([id]) => RULE.test(id))
    .sort((a, b) => b[1] - a[1])
    .slice(0, HISTORY_LIMITS.topRules)
    .map(([ruleId, count]) => ({ ruleId, count: Math.max(0, Math.round(count)) }))
  const body: HealthSnapshotInput = {
    projectKey: s.projectKey,
    projectName: s.projectLabel.slice(0, 120),
    schema,
    score: Math.min(100, Math.max(0, s.score)),
    counts: { error: s.errors, warning: s.warnings, info: s.info },
    topRules,
    ts: new Date(s.ts).toISOString(),
  }
  return JSON.stringify(body).length <= HISTORY_LIMITS.maxBytes ? body : null
}

/** Server snapshot → local shape (fields the server does not keep get neutral values). */
export function fromServer(r: ServerSnapshot): HealthSnapshot {
  const rules: Record<string, number> = {}
  for (const t of r.topRules ?? []) rules[t.ruleId] = t.count
  const { error, warning, info } = r.counts
  return {
    projectKey: r.projectKey,
    projectLabel: r.projectName ?? r.projectKey,
    versionLabel: null,
    fileName: '',
    schema: r.schema,
    score: r.score,
    errors: error, warnings: warning, info,
    total: error + warning + info,
    elementCount: 0,
    rules,
    ts: Date.parse(r.ts),
  }
}

export function createAccountHistoryClient(getToken: () => Promise<string | null>): AccountHistoryClient {
  async function token(): Promise<string> {
    const t = await getToken()
    if (!t) throw new Error('no_token')
    return t
  }
  return {
    async listHistory(key) {
      if (!PROJECT_KEY.test(key)) return []
      const r = await getProjectHistory(await token(), key)
      if (!r.ok) throw new Error(r.error.code)
      return r.value.snapshots.map(fromServer).filter((s) => Number.isFinite(s.ts))
    },
    async postSnapshot(s) {
      const body = toServerInput(s)
      if (!body) return
      const r = await saveHealthSnapshot(await token(), body)
      if (!r.ok) throw new Error(r.error.code)
    },
  }
}
