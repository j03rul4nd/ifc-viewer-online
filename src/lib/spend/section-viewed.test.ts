import { describe, it, expect } from 'vitest'
import { trackSectionViewed } from '../analytics'

describe('trackSectionViewed', () => {
  it('sends section_viewed once per section per page view', () => {
    const sink: unknown[] = []
    ;(window as unknown as { __phMock?: unknown[] }).__phMock = sink
    trackSectionViewed('hero', { variant: 'a' })
    trackSectionViewed('hero')
    trackSectionViewed('pricing')
    expect(sink).toEqual([['section_viewed', { section: 'hero', variant: 'a' }], ['section_viewed', { section: 'pricing' }]])
  })
})
