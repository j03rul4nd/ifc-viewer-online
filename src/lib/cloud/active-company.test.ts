// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { companyToOpen } from './active-company'

const base = { search: '', active: null, personalPlan: 'free' as const, companies: ['org_a', 'org_b'] }

describe('companyToOpen', () => {
  it('opens the company just bought, even before the membership is cached', () => {
    expect(companyToOpen({ ...base, search: '?billing=success&org=org_new', active: 'org_a' })).toBe('org_new')
    expect(companyToOpen({ ...base, search: '?status=success&org=org_new', active: 'org_a' })).toBe('org_new')
    expect(companyToOpen({ ...base, search: '?billing=success&org=org_a', active: 'org_a' })).toBeNull()
  })
  it('ignores an org in any other link, and a malformed one', () => {
    expect(companyToOpen({ ...base, companies: [], search: '?org=org_x' })).toBeNull()
    expect(companyToOpen({ ...base, search: '?billing=success&org=%3Cscript%3E' })).toBeNull()
  })
  it('someone without a plan of their own opens their company', () => {
    expect(companyToOpen(base)).toBe('org_a')
    expect(companyToOpen({ ...base, companies: [] })).toBeNull()
  })
  it('never moves someone who chose a company or pays for Pro', () => {
    expect(companyToOpen({ ...base, active: 'org_b' })).toBeNull()
    expect(companyToOpen({ ...base, personalPlan: 'pro' })).toBeNull()
    expect(companyToOpen({ ...base, active: 'org_b', toWorkspace: true })).toBeNull()
  })
  it('who comes to the workspace opens their company, also with a Pro plan of their own', () => {
    expect(companyToOpen({ ...base, personalPlan: 'pro', toWorkspace: true })).toBe('org_a')
    expect(companyToOpen({ ...base, personalPlan: 'pro', toWorkspace: true, companies: [] })).toBeNull()
  })
})
