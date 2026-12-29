// The link of a project: its words, whose link it is, and how each file stands.
import { readFileSync, readdirSync } from 'node:fs'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Project } from '../../../../lib/workspace/projects/model'
import type { ApiRequirementSet } from '../../../../lib/cloud/paid-client'
import { PROJECT_LINK, dropSender, keepSender, lastName, projectLinkUrl, readSender, standingOf } from '../../../../lib/cloud/inbox'
import { DICT, inboxT } from './strings'
import { asksOf, behind, settingsOf } from './useInbox'

const DIR = 'src/components/workspace/sections/inbox/', LINK = `prj_${'a1b2'.repeat(8)}`
const project = (over: Partial<Project> = {}): Project => ({ id: 'p1', name: 'Escuela', client: '', discipline: '', check: { kind: 'profile', id: 'quality' }, minScore: 80, created: '', updated: '', deliveries: [], ...over } as Project)
const kept = (p: Project, note?: string): ApiRequirementSet => { const a = asksOf(p, note); return { id: 's', name: a.name, slug: 's', min_score: a.min, content: a.content } }

describe('words of the link', () => {
  it('has the nine other languages in every row, with the same gaps to fill', () => {
    for (const [en, rest] of Object.entries(DICT)) {
      expect(rest, en).toHaveLength(9)
      const gaps = (s: string): string[] => [...new Set(s.match(/\{\{\w+\}\}/g) ?? [])].sort()
      for (const x of rest) { expect(x.trim(), en).not.toBe(''); if (!en.includes('/')) expect(gaps(x), `${en} → ${x}`).toEqual(gaps(en)) }
    }
    expect(inboxT('es-ES', 'Create the link')).toBe('Crear el enlace')
  })
  it('has every text the screens ask for', () => {
    for (const f of readdirSync(DIR).filter((x) => /\.tsx?$/.test(x) && !x.includes('.test.'))) {
      const src = readFileSync(DIR + f, 'utf8')
      for (const m of src.matchAll(/\b(?:t|i|many)\('((?:[^'\\]|\\.)*)'/g)) expect(DICT[m[1]], `${f}: ${m[1]}`).toBeDefined()
    }
  })
})

describe('what a link asks for', () => {
  it('is taken from the project, and never asks for a kind of name', () => {
    const a = asksOf(project(), ' IFC4 ')
    expect(a).toMatchObject({ name: 'Escuela', min: 80, ids: null })
    expect(JSON.parse(a.content)).toEqual({ wsp: 'p1', naming: false, check_key: 'profile:quality', check: 'quality', note: 'IFC4' })
    expect(asksOf(project({ check: { kind: 'ids', name: 'x.ids', xml: '<ids></ids>' }, minScore: null }))).toMatchObject({ min: 0, ids: { name: 'x.ids', xml: '<ids></ids>' } })
  })
  it('knows when the project has changed since', () => {
    expect(behind(kept(project()), project())).toBe(false)
    expect(behind(kept(project(), 'a note'), project({ name: 'Otro nombre' }))).toBe(false)
    expect(behind(kept(project()), project({ minScore: 90 }))).toBe(true)
    expect(behind(kept(project()), project({ check: { kind: 'ids', name: 'x.ids', xml: '<ids></ids>' } }))).toBe(true)
  })
  it('settings that cannot be read are no settings', () => { for (const content of [undefined, '', 'null', '[', '<ids/>']) expect(settingsOf({ id: 's', name: '', slug: '', min_score: 0, content }).wsp).toBeUndefined() })
})

describe('who sends', () => {
  beforeEach(() => { const m = new Map<string, string>(); vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) }) })
  it('is remembered for that link and no other, and the name for the next one', () => {
    const me = { token: 'dlv_x', name: 'Pérez', contact: 'a@b.c' }, other = `prj_${'zzzz'.repeat(8)}`
    keepSender(LINK, me)
    expect(readSender(LINK)).toEqual(me); expect(readSender(other)).toBeNull(); expect(lastName()).toEqual({ name: 'Pérez', contact: 'a@b.c' })
    dropSender(LINK); expect(readSender(LINK)).toBeNull()
  })
  it('the link goes after the #, where no server reads it', () => { const u = new URL(projectLinkUrl('https://x.test', LINK)); expect(u.pathname + u.search).toBe('/deliver'); expect(PROJECT_LINK.test(u.hash.slice(3))).toBe(true) })
})

describe('how a file stands', () => {
  const at = (o: Partial<Parameters<typeof standingOf>[0]>) => standingOf({ verdict: 'pending', score: null, uploaded: true, person: false, ...o })
  it('says what is known and nothing else', () => {
    expect(at({ uploaded: false })).toBe('sending')
    expect(at({})).toBe('checking')
    expect(at({ not_checked: true })).toBe('not-checked')
    expect(at({ file_status: 'damaged', verdict: 'rejected' })).toBe('broken')
    expect(at({ verdict: 'accepted', score: 90 })).toBe('meets')
    expect(at({ verdict: 'rejected', score: 60 })).toBe('fails')
  })
  it('puts what a person decided before what the program found', () => {
    expect(at({ verdict: 'accepted', score: 60, person: true })).toBe('accepted')
    expect(at({ verdict: 'rejected', score: 99, person: true })).toBe('returned')
  })
})
