import { describe, expect, it } from 'vitest'
import { payloadFromState, requirementCount } from './PackageBuilder'

describe('requirementCount (tab count "Requirements · n")', () => {
  it('is 0 without a package', () => {
    expect(requirementCount(null)).toBe(0)
  })
  it('counts score, IDS and file name', () => {
    const p = payloadFromState({
      title: 'Stage 2', issuer: '', useScore: true, minScore: 80, profile: '',
      ids: { xml: '<ids></ids>', name: 'a.ids' }, naming: { f: [{ c: 'Project' }], sep: '-' },
    })
    expect(requirementCount(p)).toBe(3)
  })
  it('counts only the score when that is all the package asks for', () => {
    const p = payloadFromState({ title: 'x', issuer: '', useScore: true, minScore: 70, profile: '', ids: null, naming: null })
    expect(requirementCount(p)).toBe(1)
  })
})
