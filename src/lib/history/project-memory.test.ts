import { describe, expect, it, beforeEach } from 'vitest'
import type { ValidationResult } from '../../types'
import { buildSnapshot, projectIdentity, schemaFromHeader, trendOf, MAX_RULES_PER_SNAPSHOT } from './snapshot'
import { appendSnapshot, localBackend, MAX_SNAPSHOTS_PER_PROJECT, HISTORY_SYNC_ENABLED } from './history-store'
import { offerAllowed, OFFER_COOLDOWN_MS, daysBetween, takeReturnSession, readOfferState, markOfferShown, markOfferDismissed } from './signin-offer'

function result(score: number, byRule: Record<string, number>): ValidationResult {
  const total = Object.values(byRule).reduce((a, b) => a + b, 0)
  return {
    issues: [{ ruleId: 'x', message: 'SECRET-GUID 2O2Fr$t4X7Zf8NOew3FLOH', expressID: 1 } as never],
    stats: { total, errors: total, warnings: 0, info: 0, byRule },
    durationMs: 10,
    qualityScore: score,
  }
}

describe('projectIdentity', () => {
  it('groups versions of the same file', () => {
    const a = projectIdentity('ACME-ARC-M3_v5.ifc')
    const b = projectIdentity('acme-arc-m3 v4.ifc')
    expect(a.key).toBe(b.key)
    expect(a.version).toBe('v5')
    expect(b.version).toBe('v4')
    expect(projectIdentity('Hotel_rev C.ifc').key).toBe(projectIdentity('Hotel_revD.ifc').key)
    expect(projectIdentity('Tower_P02_2026-11-30.ifc').key).toBe(projectIdentity('Tower_P03.ifc').key)
    expect(projectIdentity('Model (1).ifc').key).toBe(projectIdentity('Model.ifc').key)
  })
  it('never strips the whole name', () => {
    expect(projectIdentity('v5.ifc').key).toBe('v5')
    expect(projectIdentity('C:\\x\\y\\Bridge.ifc').label).toBe('Bridge')
  })
})

describe('buildSnapshot', () => {
  it('keeps numbers only, top 20 rules, no IFC content', () => {
    const rules = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`r${i}`, i + 1]))
    const s = buildSnapshot(result(80.4, rules), { fileName: 'House_v2.ifc', elementCount: 120, schema: 'IFC4' }, 5)
    expect(Object.keys(s.rules)).toHaveLength(MAX_RULES_PER_SNAPSHOT)
    expect(s.rules.r29).toBe(30)
    expect(s.score).toBe(80)
    expect(s).toMatchObject({ projectKey: 'house', versionLabel: 'v2', schema: 'IFC4', elementCount: 120, ts: 5 })
    const json = JSON.stringify(s)
    expect(json).not.toContain('SECRET')
    expect(json.length).toBeLessThan(4096)
  })
  it('reads the schema from the STEP header', () => {
    expect(schemaFromHeader("HEADER;FILE_SCHEMA(('IFC2X3'));ENDSEC;")).toBe('IFC2X3')
    expect(schemaFromHeader('garbage')).toBeNull()
  })
})

describe('trendOf', () => {
  it('reports score movement and fixed/new issues between versions', () => {
    const v4 = buildSnapshot(result(62, { a: 10, b: 4 }), { fileName: 'P_v4.ifc', elementCount: 1 }, 1)
    const v5 = buildSnapshot(result(81, { b: 1, c: 3 }), { fileName: 'P_v5.ifc', elementCount: 1 }, 2)
    expect(trendOf([v4])).toBeNull()
    const t = trendOf([v5, v4])!
    expect(t.previous.score).toBe(62)
    expect(t.current.score).toBe(81)
    expect(t.fixed).toBe(13)
    expect(t.added).toBe(3)
    expect(t.newVersion).toBe(true)
  })
})

describe('history store', () => {
  it('dedupes identical reruns and caps per project', () => {
    const s = buildSnapshot(result(50, { a: 1 }), { fileName: 'A.ifc', elementCount: 1 }, 1)
    expect(appendSnapshot([s], { ...s, ts: 2 })).toHaveLength(1)
    let h = [] as ReturnType<typeof appendSnapshot>
    for (let i = 0; i < 60; i++) h = appendSnapshot(h, { ...s, score: i, ts: i })
    expect(h).toHaveLength(MAX_SNAPSHOTS_PER_PROJECT)
    expect(h[h.length - 1].score).toBe(59)
  })
  it('local backend works without IndexedDB and without network', async () => {
    expect(HISTORY_SYNC_ENABLED).toBe(false)
    const b = localBackend()
    const s1 = buildSnapshot(result(40, { a: 5 }), { fileName: 'X_v1.ifc', elementCount: 1 }, 1)
    const s2 = buildSnapshot(result(70, { a: 2 }), { fileName: 'X_v2.ifc', elementCount: 1 }, 2)
    await b.add(s1)
    const h = await b.add(s2)
    expect(b.kind).toBe('local')
    expect(h.map((x) => x.score)).toEqual([40, 70])
    expect(await b.list('x')).toHaveLength(2)
  })
})

describe('sign-in offer gate', () => {
  const base = { surfaceOk: true, accountEnabled: true, signedIn: false, now: 1e12, shownThisSession: false, dismissedAt: null }
  it('shows only on the full viewer, signed out, once per session', () => {
    expect(offerAllowed(base)).toBe(true)
    expect(offerAllowed({ ...base, surfaceOk: false })).toBe(false)
    expect(offerAllowed({ ...base, signedIn: true })).toBe(false)
    expect(offerAllowed({ ...base, accountEnabled: false })).toBe(false)
    expect(offerAllowed({ ...base, shownThisSession: true })).toBe(false)
  })
  it('respects a 14-day cooldown after dismissal', () => {
    expect(offerAllowed({ ...base, dismissedAt: base.now - OFFER_COOLDOWN_MS + 1 })).toBe(false)
    expect(offerAllowed({ ...base, dismissedAt: base.now - OFFER_COOLDOWN_MS })).toBe(true)
  })
  it('persists session and dismissal state', () => {
    sessionStorage.clear(); localStorage.clear()
    expect(readOfferState()).toEqual({ shownThisSession: false, dismissedAt: null })
    markOfferShown(); markOfferDismissed(123)
    expect(readOfferState()).toEqual({ shownThisSession: true, dismissedAt: 123 })
  })
})

describe('return session', () => {
  beforeEach(() => { sessionStorage.clear(); localStorage.clear() })
  it('counts days since last visit once per session', () => {
    expect(daysBetween(0, 3 * 86_400_000 + 5)).toBe(3)
    expect(takeReturnSession(1000)).toBeNull()
    sessionStorage.clear()
    expect(takeReturnSession(1000 + 2 * 86_400_000)).toBe(2)
    expect(takeReturnSession(1000 + 9 * 86_400_000)).toBeNull()
  })
})
