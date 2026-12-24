import { describe, it, expect } from 'vitest'
import { scenarioData, SAMPLE_TODAY } from './sample-data'
import { setupSteps, nextSetupStep, valueSoFar, daysSinceActivity, runsLeft, markPlanWelcome, readPlanWelcome, clearPlanWelcome, DORMANT_AFTER_DAYS } from './retention'

describe('setup steps', () => {
  it('a new subscriber starts at the first project', () => {
    const d = scenarioData('new')
    expect(setupSteps(d).every((s) => !s.done)).toBe(true)
    expect(nextSetupStep(d)).toBe('project')
  })
  it('an active account has nothing left to set up', () => {
    expect(nextSetupStep(scenarioData('active'))).toBeNull()
  })
  it('steps follow the data, not a manual tick', () => {
    const d = scenarioData('active')
    expect(nextSetupStep({ ...d, certificates: [] })).toBe('certificate')
    expect(nextSetupStep({ ...d, jobs: d.jobs.filter((j) => j.status !== 'done') })).toBe('job')
  })
})

describe('value so far', () => {
  it('is zero for an empty workspace', () => {
    expect(valueSoFar(scenarioData('new'))).toEqual({ checks: 0, issuesFixed: 0, certificates: 0, jobsDone: 0, hoursSaved: 0 })
  })
  it('counts versions, fixes and certificates from the records', () => {
    const d = scenarioData('active')
    const v = valueSoFar(d)
    expect(v.checks).toBe(d.projects.reduce((n, p) => n + p.versions.length, 0))
    expect(v.certificates).toBe(d.certificates.filter((c) => !c.revoked).length)
    expect(v.hoursSaved).toBe(Math.round(v.checks * 1.25 * 10) / 10)
  })
})

describe('dormancy', () => {
  it('an active account is not dormant on the sample day', () => {
    expect(daysSinceActivity(scenarioData('active'), SAMPLE_TODAY)).toBeLessThan(DORMANT_AFTER_DAYS)
  })
  it('the quiet scenario is', () => {
    expect(daysSinceActivity(scenarioData('dormant'), SAMPLE_TODAY)).toBeGreaterThanOrEqual(DORMANT_AFTER_DAYS)
  })
  it('no activity is unknown, not dormant', () => {
    expect(daysSinceActivity(scenarioData('new'), SAMPLE_TODAY)).toBeNull()
  })
})

describe('runs left', () => {
  it('uses the account’s own average job', () => {
    const d = scenarioData('active')
    const done = d.jobs.filter((j) => j.status === 'done')
    const avg = done.reduce((n, j) => n + j.credits, 0) / done.length
    expect(runsLeft(d)).toBe(Math.floor(d.account.credits.balance / avg))
    expect(runsLeft(scenarioData('new'))).toBeNull()
  })
})

describe('plan welcome flag', () => {
  it('is set once and cleared', () => {
    const m = new Map<string, string>()
    const store = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }
    expect(readPlanWelcome(store)).toBeNull()
    markPlanWelcome('pro', store)
    expect(readPlanWelcome(store)).toBe('pro')
    clearPlanWelcome(store)
    expect(readPlanWelcome(store)).toBeNull()
  })
})
