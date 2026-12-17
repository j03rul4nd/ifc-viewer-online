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
    expect(fuzzyScore('cjb', 'Cloud jobs')).not.toBeNull()
    expect(fuzzyScore('xyz', 'Cloud jobs')).toBeNull()
    expect(fuzzyScore('jobs', 'Cloud jobs')!).toBeGreaterThan(fuzzyScore('cjb', 'Cloud jobs')!)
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
