// @vitest-environment node
// A browser that dies loses the last of localStorage and nothing of IndexedDB.
// Here it dies between any two steps, and what holds afterwards is looked at.
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { clearDbs, fullStores, installBrowser, rowsOf, storage } from '../round/test-kit'
import { join3 } from './merge'

type Mods = typeof import('./keep') & typeof import('../projects/store') & typeof import('../projects/model') & typeof import('../rules/store')
let m: Mods
const KEY = 'ifc:workspace-projects:v1', ROW = `#kept:${KEY}`
beforeAll(async () => {
  await installBrowser({ validator: async () => undefined, ids: async () => undefined })
  m = { ...await import('./keep'), ...await import('../projects/model'), ...await import('../rules/store'), ...await import('../projects/store') }
})
beforeEach(async () => { await m.kept(); clearDbs(); storage.clear() })

const disk = (): Array<[string, string]> => storage.dump()
/** The browser dies: localStorage goes back to what the disk had. */
const die = async (was: Array<[string, string]>): Promise<void> => { storage.clear(); for (const [k, v] of was) storage.setItem(k, v); await m.reopen() }
const names = (): string[] => m.loadProjects().map((p) => p.name).sort()
const add = (name: string): string => { let id = ''; m.changeProjects((l) => { const [n, p] = m.createProject(l, { name, check: { kind: 'profile', id: 'basic' } }); id = p!.id; return n }); return id }
const del = (id: string): void => { m.changeProjects((l) => m.removeProject(l, id)) }
/** Yesterday's app: it knows one key and nothing else. */
const old = (f: (l: Array<{ id: string; name: string }>) => unknown[]): void => { const v = JSON.parse(storage.getItem(KEY) ?? '{"projects":[]}'); storage.setItem(KEY, JSON.stringify({ v: 1, projects: f(v.projects) })) }

describe('a browser that dies', () => {
  it('keeps the first project of somebody whose disk had nothing', async () => {
    const was = disk(); add('One'); await m.kept(); await die(was)
    expect(names()).toEqual(['One'])
  })
  it('keeps what came after the disk was last written, and goes on from there', async () => {
    add('One'); await m.kept(); const was = disk(); add('Two'); add('Three'); await m.kept(); await die(was)
    expect(names()).toEqual(['One', 'Three', 'Two'])
    // The same again, from the state that came back.
    add('Four'); await m.kept(); await die(was)
    expect(names()).toEqual(['Four', 'One', 'Three', 'Two'])
  })
  it('does the same with every other list', async () => {
    const was = disk(); m.changeRuleSets(() => [{ id: 'r', name: 'R', discipline: 'A', comments: [], versions: [{ version: 1, author: 'a', date: 'd', note: '', status: 'draft', rules: [] }] }] as never); await m.kept(); await die(was)
    expect(m.loadRuleSets().map((x) => x.name)).toEqual(['R'])
  })
  it('works for somebody who had projects before there was a copy', async () => {
    old(() => []); storage.setItem(KEY, JSON.stringify({ v: 1, projects: m.createProject([], { name: 'Old', check: { kind: 'profile', id: 'basic' } })[0] }))
    const was = disk(); await m.reopen(); add('New'); await m.kept(); await die(was)
    expect(names()).toEqual(['New', 'Old'])
  })
})

describe('what was deleted', () => {
  it('stays deleted when the disk has it still', async () => {
    const id = add('One'); add('Two'); await m.kept(); const was = disk(); del(id); await m.kept(); await die(was)
    expect(names()).toEqual(['Two'])
  })
  it('stays deleted when only localStorage knows, though the text is one the copy has seen', async () => {
    m.changeProjects(() => []); await m.kept(); const id = add('One'); await m.kept()
    fullStores.add('issues'); del(id); expect(await m.kept()).toBe(false)
    const was = disk(); fullStores.clear(); await die(was)
    expect(names()).toEqual([])
  })
  it('stays deleted when an older app deleted it', async () => {
    m.changeProjects(() => []); await m.kept(); const id = add('One'); await m.kept()
    old((l) => l.filter((p) => p.id !== id)); await m.reopen()
    expect(names()).toEqual([])
    add('Two'); await m.kept(); await m.reopen()
    expect(names()).toEqual(['Two'])
  })
  it('goes with everything else in "delete it all"', async () => {
    add('One'); await m.kept(); clearDbs(); await die([])
    expect(names()).toEqual([])
  })
})

describe('somebody else', () => {
  it('an older app that adds something is not undone', async () => {
    add('One'); await m.kept()
    old((l) => [...l, { ...l[0], id: 'p_old', name: 'From before' }]); await m.reopen()
    expect(names()).toEqual(['From before', 'One'])
    const was = disk(); add('Two'); await m.kept(); await die(was)
    expect(names()).toEqual(['From before', 'One', 'Two'])
  })
  it('another tab that saved from the same state is joined, not lost', async () => {
    const id = add('One'); add('Gone'); await m.kept()
    const same = disk(), mine = storage.getItem(KEY)!
    // The other tab: it deletes one, adds one, and its copy is on the disk.
    del(m.loadProjects().find((p) => p.name === 'Gone')!.id); add('Of the other tab'); await m.kept()
    // This one had not heard of it yet.
    storage.clear(); for (const [k, v] of same) storage.setItem(k, v)
    expect(storage.getItem(KEY)).toBe(mine)
    m.changeProjects((l) => m.updateProject(l, id, { client: 'Somebody' })); await m.kept()
    expect(names()).toEqual(['Of the other tab', 'One'])
    expect(m.loadProjects().find((p) => p.id === id)!.client).toBe('Somebody')
    await m.reopen(); expect(names()).toEqual(['Of the other tab', 'One'])
  })
  it('a change made before the browser had come back to its senses keeps both', async () => {
    add('One'); await m.kept(); const was = disk(); add('Two'); await m.kept()
    storage.clear(); for (const [k, v] of was) storage.setItem(k, v)
    add('Three'); await m.kept()
    expect(names()).toEqual(['One', 'Three', 'Two'])
  })
})

describe('a text that cannot be read', () => {
  it('comes back from the copy, and says so', async () => {
    add('One'); add('Two'); await m.kept(); storage.setItem(KEY, storage.getItem(KEY)!.slice(0, 200)); await m.reopen()
    expect(names()).toEqual(['One', 'Two'])
    expect(m.apart().map((x) => x.what)).toEqual(['back'])
  })
  it('without a copy it is kept apart, and nothing is written over it', async () => {
    add('One'); await m.kept(); const cut = storage.getItem(KEY)!.slice(0, 200); clearDbs(); storage.setItem(KEY, cut); await m.reopen()
    expect(m.loadProjects()).toEqual([])
    add('Two'); await m.kept()
    expect(names()).toEqual(['Two'])
    expect(m.apart().map((x) => [x.what, m.apartText(x.id)])).toEqual([['bad', cut]])
  })
  it('is kept apart too when it is damaged with the app open, before anything is saved', () => {
    add('One'); const cut = '{"v":1,"projects":[{"id'; storage.setItem(KEY, cut); add('Two')
    expect(m.apart().map((x) => m.apartText(x.id))).toEqual([cut]); expect(names()).toEqual(['Two'])
  })
  it('with one record that cannot be read, the others stay and the text is kept', async () => {
    add('One'); add('Two'); await m.kept(); clearDbs()
    const v = JSON.parse(storage.getItem(KEY)!); delete v.projects[0].created; const text = JSON.stringify(v); storage.setItem(KEY, text); await m.reopen()
    expect(names()).toEqual(['One']); add('Three')
    expect(names()).toEqual(['One', 'Three']); expect(m.apart().map((x) => [x.what, m.apartText(x.id)])).toEqual([['part', text]])
  })
  it('is not written over when there is no room to keep it', async () => {
    add('One'); await m.kept(); const text = JSON.stringify({ v: 1, projects: [{ id: 'p' }], more: 'x'.repeat(100) }); storage.setItem(KEY, text)
    storage.max = 50; expect(m.changeProjects(() => [])).toBe(false); storage.max = Infinity
    expect(storage.getItem(KEY)).toBe(text)
  })
})

it('today’s app reads what this one writes', async () => {
  add('One'); await m.kept()
  expect(Object.keys(JSON.parse(storage.getItem(KEY)!))).toEqual(['v', 'projects'])
  expect([...rowsOf('ifc-workspace-projects', 'issues').keys()]).toEqual([ROW])
})

describe('join3', () => {
  const p = (id: string, more: object = {}) => ({ id, ...more })
  it('adds, deletes and changes from both sides', () => {
    const base = { v: 1, projects: [p('a', { d: [p('1')] }), p('b'), p('c')] }
    const mine = { v: 1, projects: [p('a', { d: [p('1'), p('2')], name: 'x' }), p('c'), p('m')] }, theirs = { v: 1, projects: [p('t'), p('a', { d: [p('1'), p('3')] }), p('b')] }
    expect(join3(base, mine, theirs)).toEqual({ v: 1, projects: [p('t'), p('a', { d: [p('1'), p('3'), p('2')], name: 'x' }), p('m')] })
  })
  it('a tree of files keeps the ones of both', () => {
    expect(join3({ nodes: { a: p('a') } }, { nodes: { a: p('a'), b: p('b') } }, { nodes: { c: p('c') } })).toEqual({ nodes: { c: p('c'), b: p('b') } })
  })
  it('a log without ids keeps its order', () => {
    expect(join3([{ at: '1' }], [{ at: '3' }, { at: '1' }], [{ at: '2' }, { at: '1' }])).toEqual([{ at: '2' }, { at: '3' }, { at: '1' }])
  })
})
