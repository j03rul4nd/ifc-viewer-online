import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { LANGS } from '../projects/strings'
import { DICT } from './bcf-strings'
import { changedWords, DICT as CHANGED } from './changed-strings'
import { DICT as EVENTS, eventWho, eventWords, withWord } from './event-strings'

const read = (f: string): string => readFileSync(join(__dirname, `${f}.tsx`), 'utf8'), src = ['BcfDialogs', 'BcfChoice', 'Went', 'IssueView', 'IssueDialog', 'BcfCame', 'UndoImport', 'OfModels', 'BcfModels', 'Addresses'].map(read).join('\n')
const inside = (s: string): Set<string> => new Set([...s.matchAll(/\b(?:b|many)\('((?:[^'\\]|\\.)*)'/g)].map((m) => m[1])), asked = inside(src), holes = (s: string): string => [...new Set([...s.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]))].sort().join()

describe('words of a BCF in and out', () => {
  it('has a row for each text that is asked, and no other', () => { expect([...asked].filter((k) => !DICT[k])).toEqual([]); expect(Object.keys(DICT).filter((k) => !asked.has(k))).toEqual([]) })
  it('says each one in every language, with the same holes', () => { for (const [k, r] of Object.entries(DICT)) { expect(r, k).toHaveLength(LANGS.length); for (const x of r) { expect(x.trim(), k).not.toBe(''); expect(holes(x), k).toBe(holes(k)) } } })
  it('claims no program that was not tried', () => { expect(JSON.stringify(DICT)).not.toMatch(/Revit|Solibri|BIMcollab|Navisworks/) })
  it('and the ones of a comment that somebody changed', () => {
    expect([...inside(read('ChangedBy'))].sort()).toEqual(Object.keys(CHANGED).sort()); for (const [k, r] of Object.entries(CHANGED)) { expect(r, k).toHaveLength(LANGS.length); for (const x of r) { expect(x.trim(), k).not.toBe(''); expect(holes(x), k).toBe(holes(k)) } }
    const ev = inside(readFileSync(join(__dirname, 'event-strings.ts'), 'utf8') + read('PutBack')); expect([...ev].sort()).toEqual(Object.keys(EVENTS).sort()); for (const [k, r] of Object.entries(EVENTS)) { expect(r, k).toHaveLength(LANGS.length); for (const x of r) { expect(x.trim(), k).not.toBe(''); expect(holes(x), k).toBe(holes(k)) } }
    expect(withWord(eventWords('en'), 'To do', { status: 'open', priority: 'normal', theirs: { status: 'Rejected' } }, 'status')).toBe('To do · in the file: Rejected'); expect(eventWho(eventWords('de'), { at: '', by: '', what: 'title', file: 'b.bcf' })).toBe('Die Datei b.bcf')
    expect(changedWords('es-ES')('{{who}} changed it in another program:', { who: 'Paula' })).toBe('Paula lo cambió en otro programa:')
  })
})
