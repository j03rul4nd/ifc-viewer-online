import { describe, expect, it, vi } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { fuzzyScore, fold } from './fuzzy'
import { buildItems, searchItems } from './items'
import { runTarget, type Runner } from './run'
import { CommandPalette } from './CommandPalette'
import { SECTIONS } from '../registry'
import { scenarioData } from '../sample-data'
import type { Tx } from '../i18n'

const tx: Tx = (t, v) => (v ? t.replace(/\{\{(\w+)\}\}/g, (_, k) => String(v[k])) : t)
const data = scenarioData('active')
const all = SECTIONS.map((s) => ({ id: s.id }))

describe('fuzzy matching', () => {
  it('ignores case and accents, prefers substrings and word starts', () => {
    expect(fold('Ampliación')).toBe('ampliacion')
    expect(fuzzyScore('ampliacion', 'Hospital Comarcal — Ampliación')).not.toBeNull()
    expect(fuzzyScore('cj', 'Cloud jobs')).not.toBeNull()
    // Letters from anywhere find anything: a person looking for a wall got SharePoint.
    expect(fuzzyScore('baño', 'Abrir desde SharePoint')).toBeNull()
    expect(fuzzyScore('baño muro', 'Muro del baño')).not.toBeNull()
    expect(fuzzyScore('muro del baño', 'El baño: muro sin placa')).toBeNull()
    expect(fuzzyScore('xyz', 'Cloud jobs')).toBeNull()
    expect(fuzzyScore('jobs', 'Cloud jobs')!).toBeGreaterThan(fuzzyScore('cj', 'Cloud jobs')!)
    expect(fuzzyScore('cert', 'Certificates')!).toBeGreaterThan(fuzzyScore('cert', 'Concert hall')!)
  })
})

describe('palette search', () => {
  const items = buildItems(data, tx, { visible: all })

  it('indexes sections, features, projects, files, people, help and actions', () => {
    const kinds = new Set(items.map((i) => i.kind))
    for (const k of ['action', 'section', 'project', 'file', 'person', 'feature', 'help']) expect(kinds).toContain(k)
    expect(items.find((i) => i.key === 'action:newJob')?.label).toBe('Run a cloud job')
    expect(items.find((i) => i.key === 'action:delivery')?.label).toBe('Open delivery control')
    expect(items.some((i) => i.kind === 'file' && i.label === 'HCA_MEP_v3.ifc')).toBe(true)
  })

  it('groups results by type with the best match first', () => {
    const groups = searchItems(items, 'hospital')
    expect(groups[0].kind).toBe('project')
    expect(groups[0].items[0].key).toBe('project:hospital')
    expect(searchItems(items, 'cloud job')[0].items[0].label).toMatch(/cloud job/i)
    expect(searchItems(items, 'qqqqzz')).toEqual([])
  })

  it('finds a person, how much they have open, and the tasks they have', () => {
    const l = buildItems(data, tx, { visible: all, people: [{ name: 'Marta Ruiz', open: 3 }, { name: 'Iván', open: 0 }], work: [{ n: 7, title: 'Order the glass', state: 'open', labels: [], assignees: ['Marta Ruiz', 'me'] }] })
    const got = searchItems(l, 'marta').flatMap((g) => g.items)
    expect(got.find((i) => i.kind === 'person')).toMatchObject({ label: 'Marta Ruiz', target: { type: 'path', path: 'work?who=Marta%20Ruiz&mine=0' } })
    expect(got.some((i) => i.key === 'task:7')).toBe(true)
    expect(l.filter((i) => i.label === 'Iván')[0].hint).toBeUndefined()
  })

  it('with the round on, the guides of how the pages were before are not offered', () => {
    const guides = (round: boolean): string[] => buildItems(data, tx, { visible: all, round }).filter((i) => i.target.type === 'tour').map((i) => i.key)
    expect(guides(false)).toContain('help:project')
    expect(guides(true)).not.toContain('help:project')
    expect(guides(true)).toContain('help:scenes')
  })

  it('leaves out what the role cannot open', () => {
    const limited = buildItems(data, tx, { visible: [{ id: 'overview' }, { id: 'projects' }] })
    expect(limited.some((i) => i.key === 'section:team')).toBe(false)
    expect(limited.some((i) => i.kind === 'person')).toBe(false)
    expect(limited.some((i) => i.key === 'action:newJob')).toBe(false)
  })

  it('runs targets through the workspace actions', () => {
    const r: Runner = { go: vi.fn(), newJob: vi.fn(), topUp: vi.fn(), buy: vi.fn(), contact: vi.fn(), openProject: vi.fn(), tour: vi.fn(), pageTour: vi.fn() }
    runTarget({ type: 'action', id: 'newJob' }, r)
    expect(r.go).toHaveBeenCalledWith('jobs'); expect(r.newJob).toHaveBeenCalled()
    runTarget({ type: 'file', project: 'school' }, r)
    expect(r.openProject).toHaveBeenCalledWith('school')
    runTarget({ type: 'tour', id: 'billing' }, r)
    expect(r.tour).toHaveBeenCalledWith('billing')
  })

  it('renders an accessible combobox with a grouped listbox', () => {
    const quick = { recents: [], mostUsed: [], favourites: [], favKeys: new Set<string>(), toggle: () => {} }
    const runner = { go() {}, newJob() {}, topUp() {}, buy() {}, contact() {}, openProject() {}, tour() {}, pageTour() {} }
    const html = renderToStaticMarkup(createElement(CommandPalette, { data, visible: all, runner, quick, onClose: () => {}, inline: true }))
    expect(html).toContain('role="combobox"')
    expect(html).toContain('role="listbox"')
    expect(html).toContain('role="option"')
    expect(html).toContain('Run a cloud job')
    // Each group is named by one id: a title with spaces must not split it into several.
    const ids = [...html.matchAll(/aria-labelledby="([^"]*)"/g)].map((m) => m[1])
    expect(ids.length).toBeGreaterThan(0)
    for (const id of ids) { expect(id).not.toMatch(/\s/); expect(html).toContain(`id="${id}"`) }
  })

  it('finds tasks, files, scenes and client pages, each at its own address', () => {
    const own = buildItems({ ...data, projects: [], jobs: [], certificates: [], activity: [] }, tx, {
      visible: all, projects: [{ id: 'p', name: 'Library', deliveries: [{ fileName: 'arq.ifc', fileId: 'f1' }] }],
      work: [{ n: 3, title: 'Check doors', state: 'done', labels: [] }, { n: 2, title: 'Check doors', state: 'open', labels: ['mep'], projectId: 'p' }],
      cde: { nodes: {
        d: { id: 'd', kind: 'folder', name: 'Drawings', parent: null } as never,
        f1: { id: 'f1', kind: 'file', name: 'arq.ifc', parent: null } as never,
        f2: { id: 'f2', kind: 'file', name: 'section.pdf', parent: 'd' } as never,
      } },
      scenes: [{ id: 's1', name: 'Site view' }, { id: 's2', name: 'Site view', removed: true }], pages: [{ id: 'c', name: 'Handover', slug: 'handover' }],
    })
    const of = (kind: string) => own.filter((i) => i.kind === kind)
    // The open one first, also when both match the same.
    expect(searchItems(own, 'check doors')[0].items).toMatchObject([{ label: '#2 Check doors', hint: 'Library', target: { type: 'path', path: 'work/2' } }, { label: '#3 Check doors', hint: 'Done' }])
    // A delivered file shows once, with its project.
    expect(of('file')).toMatchObject([{ label: 'arq.ifc', hint: 'Library', target: { type: 'file' } }, { label: 'Drawings' }, { label: 'section.pdf', hint: 'Drawings', target: { type: 'path', path: 'files/f2' } }])
    expect(of('scene')).toMatchObject([{ target: { type: 'path', path: 'scenes/s1' } }])
    expect(of('page')).toMatchObject([{ target: { type: 'path', path: 'pages/view/handover' } }])
  })

  it('finds a place by its name in another language, with the round on and only then', () => {
    const named = (round: boolean, q: string) => searchItems(buildItems(data, tx, { visible: all, round }), q).flatMap((g) => g.items.map((i) => i.key))
    for (const [q, key] of [['reglas', 'section:rules'], ['Projekte', 'section:projects'], ['tâches', 'section:work'], ['チーム', 'section:team']]) { expect(named(true, q), q).toContain(key); expect(named(false, q), q).not.toContain(key) }
  })

  it('finds the user’s own issues and delivered files', () => {
    const own = buildItems({ ...data, projects: [], jobs: [], certificates: [], activity: [] }, tx, {
      visible: all, issues: [{ n: 12, title: 'Walls without a name', assignee: 'Pau', projectId: 'p' }],
      projects: [{ id: 'p', name: 'Library', deliveries: [{ fileName: 'arq.ifc' }, { fileName: 'arq.ifc' }] }, { id: 'q', name: 'Old', archived: true, deliveries: [{ fileName: 'old.ifc' }] }],
    })
    expect(searchItems(own, '#12')[0].items[0].target).toEqual({ type: 'issue', n: 12 })
    expect(searchItems(own, 'pau')[0].items[0]).toMatchObject({ kind: 'issue', hint: 'Library · Pau' })
    expect(own.filter((i) => i.kind === 'file')).toMatchObject([{ key: 'file:arq.ifc', target: { type: 'file', project: 'p' } }])
    expect(buildItems(data, tx, { visible: [{ id: 'projects' }], issues: [{ n: 1, title: 'x', assignee: '' }] }).some((i) => i.kind === 'issue')).toBe(false)
  })
})
