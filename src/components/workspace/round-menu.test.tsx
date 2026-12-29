// With La Ronda on the menu is five places and Tools (docs/CLEAN_WORKSPACE.md). Nothing may get lost by it: a
// section added tomorrow that nobody can reach fails here.
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ThemeProvider } from '../../theme'
import { NOT_YET, SAMPLE_ONLY, SECTIONS, TOOLS, forOwn, forRound, forSearch, menuOf, sectionFromPath } from './registry'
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
    expect(ids(menuOf(SECTIONS, true).main)).toEqual(['overview', 'projects', 'work', 'rules', 'team'])
  })
  it('the five places and Tools have their link, and nothing else has', () => {
    const html = page(), side = html.slice(html.indexOf('<nav'), html.indexOf('</nav>')), bar = html.slice(html.lastIndexOf('<nav'), html.lastIndexOf('</nav>')), links = (s: string): string[] => [...new Set([...s.matchAll(/href="\/workspace\/?([a-z]*)"/g)].map((m) => m[1]))]
    expect(links(side)).toEqual(['', 'projects', 'work', 'rules', 'team', 'tools', 'settings']); expect(links(bar)).toEqual(['', 'projects', 'work', 'rules', 'team', 'tools'])
    expect(html).toContain('>Today<'); expect(html).toContain('>Work<'); expect(html).not.toContain('More sections')
    // The account, in its menu; and every address of before opens the same.
    for (const s of SECTIONS) { if (s.group === 'account') expect(html, s.id).toContain(`${s.label.replace('&', '&amp;')}</button>`); expect(sectionFromPath(`/workspace/${s.id}`)).toBe(s.id) }
    expect(sectionFromPath('/workspace/tools')).toBe('tools')
  })
  it('nobody without projects meets invented people', () => { expect(page()).not.toMatch(/Hospital Norte|Lucía|Design preview/) })
  it('and in the search, by the name in the menu and by the one it had', () => {
    const tx = (s: string): string => s, visible = SECTIONS.map(forRound), items = buildItems(scenarioData('active'), tx, { visible: forSearch(visible, SECTIONS) })
    for (const s of [...visible, TOOLS]) expect(searchItems(items, s.label).flatMap((g) => g.items).some((i) => i.key === `section:${s.id}`), s.id).toBe(true)
    expect(searchItems(items, 'Overview').flatMap((g) => g.items).find((i) => i.key === 'section:overview')?.label).toBe('Today')
    // Issues work with the round on: the search does not say they are to come.
    expect(items.find((i) => i.key === 'section:issues')?.hint).toBeUndefined()
    // With their own work: what is not a tool yet is found too, by who looks for it, and it says so.
    const mine = visible.flatMap((s) => forOwn(s, false)), found = buildItems(scenarioData('active'), tx, { visible: forSearch(mine, SECTIONS) })
    for (const s of SECTIONS) expect(found.some((i) => i.key === `section:${s.id}`), s.id).toBe(true)
    // Two letters do not bring what is to come, its name does, and what there is goes first; nothing is offered to be done with it.
    const live = buildItems(scenarioData('active'), tx, { visible: forSearch(mine, SECTIONS), round: true }), keys = (q: string): string[] => searchItems(live, q).flatMap((g) => g.items).map((i) => i.key), soon = new Set(live.filter((i) => i.later).map((i) => i.key))
    expect(soon.size).toBeGreaterThan(2); for (const q of ['ag', 'pa', 'in']) expect(keys(q).filter((k) => soon.has(k)), q).toEqual([])
    expect(keys('Integrations')).toContain('section:integrations'); expect(live.some((i) => i.key === 'action:newPage' || i.key === 'action:delivery' || i.key === 'feature:cloud_storage_pickers')).toBe(false)
    expect(found.find((i) => i.key === 'section:integrations')).toMatchObject({ later: true, hint: 'Coming soon' }); expect(found.find((i) => i.key === 'section:certificates')?.later).toBeUndefined()
  })
  it('with the round off, the menu is the one of always', () => {
    on.round = false
    const html = page()
    expect(html).toContain('More sections'); expect(html).not.toContain('>Today<'); expect(html).not.toContain('/workspace/tools'); expect(html).not.toContain('>Work<')
    expect(sectionFromPath('/workspace/tools')).toBe('overview')
    // The menu of before, link by link.
    const side = html.slice(html.indexOf('<nav'), html.indexOf('</nav>')); for (const s of SECTIONS) if (s.group !== 'account' && s.id !== 'overview') expect(side, s.id).toContain(`href="/workspace/${s.id}"`)
    expect(html).toContain('Add to favourites')
  })
})

describe('recents', () => {
  const e = (kind: QuickEntry['kind'], id: string): QuickEntry => ({ kind, id, label: id, key: `${kind}:${id}`, at: 0, count: 1 })
  const list = [e('section', 'files'), e('section', 'settings'), e('section', 'projects'), e('section', 'scenes'), e('section', 'work'), e('project', 'a'), e('project', 'b'), e('project', 'c')]
  it('one tool at the most, never what is always in sight, and the projects', () => {
    expect(ids(recentOf(list, true))).toEqual(['files', 'a', 'b'])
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

it('no section of the new workspace promises hours or money saved: nobody has measured them', () => {
  expect(SECTIONS.map(forRound).filter((s) => /saved/i.test(s.pitch ?? '')).map((s) => s.id)).toEqual([])
})
