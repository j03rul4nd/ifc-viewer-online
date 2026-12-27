import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { MapAttribution, MapCreditsList, ATTRIBUTION_OPEN_MS, collapsedCredit, withSourceCredits } from './MapAttribution'

describe('MapAttribution', () => {
  it('opens with the full credits and the licence link, as the guidelines ask', () => {
    const html = renderToStaticMarkup(<MapAttribution attributions={['© OpenMapTiles', 'Relief: Mapzen']} />)
    expect(html).toContain('https://www.openstreetmap.org/copyright')
    expect(html).toContain('© OpenMapTiles')
    expect(html).toContain('Relief: Mapzen')
  })

  // A fixed dark fill under themed text is dark-on-dark in the light theme.
  it('takes its background from the theme, like its text', () => {
    const html = renderToStaticMarkup(<MapAttribution attributions={['A']} />)
    expect(html).toContain('var(--bg-surface)')
    expect(html).not.toContain('bg-[rgba(')
  })

  it('collapses no later than the five seconds the guidelines allow', () => {
    expect(ATTRIBUTION_OPEN_MS).toBeLessThanOrEqual(5000)
  })

  it('draws nothing without a provider to credit', () => {
    expect(renderToStaticMarkup(<MapAttribution attributions={[]} />)).toBe('')
  })

  it('lists every credit in the panel with the licence link', () => {
    const html = renderToStaticMarkup(<MapCreditsList attributions={['A', 'B']} />)
    expect(html).toContain('openstreetmap.org/copyright')
    expect(html.match(/<li>/g)).toHaveLength(2)
  })
})

describe('withSourceCredits (T-359)', () => {
  it('adds the credit of each source present, skipping ones already credited and the viewer', () => {
    const list = withSourceCredits(['© OpenStreetMap contributors (ODbL)'], [
      { attribution: '© OpenStreetMap contributors' },
      { attribution: '© Overture Maps Foundation, © OpenStreetMap contributors' },
      { attribution: '' },
      { attribution: '© Overture Maps Foundation, © OpenStreetMap contributors' },
    ])
    expect(list).toEqual(['© OpenStreetMap contributors (ODbL)', '© Overture Maps Foundation, © OpenStreetMap contributors'])
  })

  it('never drops an existing credit', () => {
    expect(withSourceCredits(['A', 'B'], [])).toEqual(['A', 'B'])
    expect(withSourceCredits([], [{ attribution: '© OpenMapTiles © OpenStreetMap contributors' }])).toHaveLength(1)
  })
})

describe('withSourceCredits dedupe (T-354i)', () => {
  it('drops a base credit already named by an earlier line', () => {
    const list = withSourceCredits(
      ['Basemap © OpenStreetMap contributors', 'Relief: Mapzen', '© OpenStreetMap contributors (ODbL)'],
      [{ attribution: '© OpenStreetMap contributors' }, { attribution: '© Overture Maps Foundation' }],
    )
    expect(list).toEqual(['Basemap © OpenStreetMap contributors', 'Relief: Mapzen', '© Overture Maps Foundation'])
  })
})

describe('collapsedCredit', () => {
  it("names Spain's cadastre while collapsed when its houses are drawn", () => {
    expect(collapsedCredit(['© OpenStreetMap contributors', '© Dirección General del Catastro'])).toBe('© OSM · Catastro')
    expect(collapsedCredit(['© OpenStreetMap contributors'])).toBe('© OpenStreetMap')
  })
})
