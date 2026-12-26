// With La Ronda on the menu is three lines. Nothing may get lost by it: a
// section added tomorrow that nobody can reach fails here.
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ThemeProvider } from '../../theme'
import { NOT_YET, SAMPLE_ONLY, SECTIONS, forOwn, forRound, menuOf, sectionFromPath } from './registry'
import { accessFor, canSee, PERSONAS, SAMPLE_POLICIES } from './roles'
import { recentOf } from './search/QuickAccess'
import { buildItems, searchItems } from './search/items'
import { scenarioData } from './sample-data'
import type { QuickEntry } from '../../lib/workspace/quick-access'

const on = vi.hoisted(() => ({ round: true }))
vi.mock('../../lib/workspace/round/flag', () => ({ isRoundOn: () => on.round }))
const { default: WorkspacePreview } = await import('./WorkspacePreview')
const page = (): string => renderToStaticMarkup(createElement(ThemeProvider, null, createElement(WorkspacePreview, { onNavigateHome: () => {} })))
afterEach(() => { on.round = true })
const ids = (l: ReadonlyArray<{ id: string }>): string[] => l.map((s) => s.id)

describe('the short menu', () => {
  it('every section is in the menu, once, for everybody who may see it', () => {
    for (const round of [true, false]) for (const p of PERSONAS) {
      const can = accessFor(p.id, SAMPLE_POLICIES, () => undefined).can, visible = SECTIONS.filter((s) => canSee(s.id, can)), m = menuOf(visible, round)
      expect([...ids(m.main), ...ids(m.others), ...ids(m.account)].sort(), `${p.id} ${round}`).toEqual(ids(visible).sort())
      // On the phone: the bar, and everything else under "More".
      expect(m.tabs.every((t) => m.main.includes(t))).toBe(true)
    }
    expect(ids(menuOf(SECTIONS, true).main)).toEqual(['overview', 'projects', 'team'])
  })
  it('every section has its link in the page, and its address', () => {
    const html = page()
    for (const s of SECTIONS) {
      if (s.group === 'account') expect(html, s.id).toContain(`${s.label.replace('&', '&amp;')}</button>`)
      else expect(html, s.id).toContain(`href="/workspace${s.id === 'overview' ? '' : `/${s.id}`}"`)
      expect(sectionFromPath(`/workspace/${s.id}`)).toBe(s.id)
    }
    expect(html).toContain('All tools'); expect(html).toContain('>Today<'); expect(html).not.toContain('More sections')
  })
  it('and in the search, by the name in the menu and by the one it had', () => {
    const tx = (s: string): string => s, visible = SECTIONS.map(forRound), items = buildItems(scenarioData('active'), tx, { visible })
    for (const s of visible) expect(searchItems(items, s.label).flatMap((g) => g.items).some((i) => i.key === `section:${s.id}`), s.id).toBe(true)
    expect(searchItems(items, 'Overview').flatMap((g) => g.items).find((i) => i.key === 'section:overview')?.label).toBe('Today')
    // Issues work with the round on: the search does not say they are to come.
    expect(items.find((i) => i.key === 'section:issues')?.hint).toBeUndefined()
  })
  it('with the round off, the menu is the one of always', () => {
    on.round = false
    const html = page()
    expect(html).toContain('More sections'); expect(html).not.toContain('All tools'); expect(html).not.toContain('>Today<')
  })
})

describe('recents', () => {
  const e = (kind: QuickEntry['kind'], id: string): QuickEntry => ({ kind, id, label: id, key: `${kind}:${id}`, at: 0, count: 1 })
  const list = [e('section', 'files'), e('section', 'settings'), e('section', 'projects'), e('section', 'scenes'), e('section', 'work'), e('project', 'a'), e('project', 'b'), e('project', 'c')]
  it('two tools at the most, never what is always in sight, and the projects', () => {
    expect(ids(recentOf(list, true))).toEqual(['files', 'scenes', 'a', 'b'])
  })
  it('as always with the round off', () => { expect(ids(recentOf(list, false))).toEqual(['settings', 'a', 'b', 'c']) })
})

it('next to real work, no page of the menu leads nowhere', () => {
  const own = SECTIONS.flatMap((s) => forOwn(s, false))
  expect(own.find((s) => s.id === 'jobs')?.label).toBe('Check a folder')
  expect(own.some((s) => s.id === 'certificates')).toBe(false)
  expect(SECTIONS.flatMap((s) => forOwn(s, true)).some((s) => s.id === 'certificates')).toBe(true)
  expect(own.some((s) => NOT_YET.has(s.id))).toBe(false); expect(SECTIONS.flatMap((s) => forOwn(s, true, true)).some((s) => s.id === 'pages')).toBe(true)
  expect(own.some((s) => SAMPLE_ONLY.has(s.id))).toBe(false); expect(SECTIONS.flatMap((s) => forOwn(s, true, true)).some((s) => s.id === 'reception')).toBe(true)
})
