// @vitest-environment jsdom
// The words of the watched folder, and which files a line still speaks of.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import type { Delivery, Project } from '../../../../../lib/workspace/projects/model'
import { LANGS } from '../../projects/strings'
import { waiting } from '../today'
import { DICT, folderT } from './strings'
import { pendingOf, type Watched } from './watch'

const DIR = join(process.env.R ?? process.cwd(), 'src/components/workspace/sections/round')
const code = [...readdirSync(join(DIR, 'folder')).filter((f) => /\.tsx?$/.test(f) && f !== 'strings.ts' && !f.includes('.test.')).map((f) => join(DIR, 'folder', f)), join(DIR, 'TodayPage.tsx')].map((f) => readFileSync(f, 'utf8')).join('\n')

describe('the words', () => {
  it('are in the ten languages, with the same holes', () => {
    const holes = (t: string): string[] => (t.match(/\{\{\w+\}\}/g) ?? []).sort()
    for (const [en, row] of Object.entries(DICT)) { expect(row, en).toHaveLength(LANGS.length); for (const t of row) { expect(t.trim(), en).toBeTruthy(); expect(holes(t), `${en} → ${t}`).toEqual(holes(en)) } }
    expect(folderT('es-MX', 'Go on')).toBe('Seguir')
  })
  it('are all used and none is missing', () => {
    const said = new Set([...code.matchAll(/\bf\('((?:[^'\\]|\\.)*)'/g)].map((m) => m[1]))
    expect([...said].filter((x) => !DICT[x])).toEqual([]); expect(Object.keys(DICT).filter((x) => !said.has(x))).toEqual([])
  })
})

const file = (name: string, size: number, sha?: string) => ({ name, size, date: 1, ends: () => Promise.resolve(['', ''] as const), file: new File([], name), ...(sha ? { sha } : {}) })
const watched = (...arrived: ReturnType<typeof file>[]): Watched => ({ id: 'p', folder: 'Entregas', state: 'on', arrived, odd: [] })
const project = (o: Partial<Project> = {}, ...d: Array<Partial<Delivery>>): Project => ({ id: 'p', name: 'Casa', deliveries: d, ...o }) as Project
const names = (w: Watched, p: Project[], q: Parameters<typeof pendingOf>[2] = []): string[] => pendingOf(w, p, q).map((e) => e.name)

describe('a line speaks of what nobody has added', () => {
  it('the same bytes as a version of any project have not arrived; the same weight says nothing', () => {
    const w = watched(file('a.ifc', 5, 'x'), file('b.ifc', 5, 'y'), file('c.ifc', 5))
    expect(names(w, [project(), project({ id: 'q' }, { size: 5, sha256: 'x' })])).toEqual(['b.ifc', 'c.ifc'])
    expect(names(w, [project({ id: 'e', example: true }, { size: 5, sha256: 'x' })])).toEqual(['a.ifc', 'b.ifc', 'c.ifc'])
  })
  it('goes away while it is going in, and comes back if it was stopped or failed', () => {
    const w = watched(file('a.ifc', 5)), q = (state: string, into = 'p') => [{ name: 'a.ifc', state, into }]
    expect([names(w, [project()], q('working')), names(w, [project()], q('waiting')), names(w, [project()], q('failed')), names(w, [project()], q('working', 'other')), names(w, [project()])]).toEqual([[], [], ['a.ifc'], ['a.ifc'], ['a.ifc']])
  })
  it('in Today, one line for each folder, before what is to be reviewed', () => {
    const list = waiting({ projects: [project()], versions: [], issues: [], steps: [], checks: [{ id: 'c', text: 'x', due: '2026-12-01' }], gone: new Set(), day: '2026-12-24', backup: { due: true, last: null }, folders: [{ id: 'p', folder: 'Entregas', files: [file('a.ifc', 1), file('b.ifc', 1)] }, { id: 'archived', folder: 'x', files: [file('a.ifc', 1)] }, { id: 'p2', folder: 'y', files: [] }] })
    expect(list.map((w) => w.id)).toEqual(['check:c', 'folder:p', 'backup'])
  })
})
