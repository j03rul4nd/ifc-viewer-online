import { beforeEach, describe, expect, it } from 'vitest'
import type { EirRule } from '../../eir/eir-types'
import { approveLatest, editRules, newSet, putRule, submitForReview, type RuleSet } from '../../../components/workspace/sections/rules/rules-lib'
import { start } from '../threads/model'
import { mergeRuleSets, readRuleSets } from './store'
import { beforeOf, partsChanged, backToDraft, cleanTags, copySet, filterSets, joinSets, newsFor, openOf, setWithdrawn, stateOf, tagsOf, takeNews } from './team'

const rule = (id: string, property = id, more: Partial<EirRule> = {}): EirRule => ({ id, type: 'requiredProperty', entity: 'IfcDoor', severity: 'error', property, ...more }) as EirRule
const D = '2026-12-25'
const base = (rules: EirRule[] = [rule('a'), rule('b')]): RuleSet => newSet('Doors', '', 'Marta', D, 'First', rules)
const approve = (s: RuleSet): RuleSet => { const r = approveLatest(submitForReview(s), 'Ana'); if ('error' in r) throw new Error(r.error); return r }
const put = (s: RuleSet, who: string, r: EirRule): RuleSet => putRule(s, who, D, r, `${who} changed it`)
const drop = (s: RuleSet, who: string, id: string): RuleSet => editRules(s, who, D, (l) => l.filter((r) => r.id !== id), `${who} removed one`)
const now = (s: RuleSet) => s.versions[s.versions.length - 1]
const props = (s: RuleSet): string[] => now(s).rules.map((r) => (r as unknown as { property: string }).property)

describe('two people change the same set', () => {
  it('different rules: both stay, and nobody is asked', () => {
    const b = base(), j = joinSets(b, put(b, 'Marta', rule('a', 'A2')), put(drop(b, 'Jordi', 'b'), 'Jordi', rule('c')))
    expect(j.clashes).toEqual([])
    expect(props(j.set)).toEqual(['A2', 'c'])
    expect(now(j.set).author).toBe('Jordi, Marta')
    expect(j.set.versions).toHaveLength(1)
  })
  it('the same rule: it is shown, and what is chosen stays', () => {
    const b = base(), mine = put(b, 'Marta', rule('a', 'MINE')), theirs = put(b, 'Jordi', rule('a', 'THEIRS'))
    const j = joinSets(b, mine, theirs)
    expect(j.clashes).toEqual([{ id: 'a', mine: rule('a', 'MINE'), theirs: rule('a', 'THEIRS') }])
    expect(props(j.set)).toEqual(['THEIRS', 'b'])
    expect(props(joinSets(b, mine, theirs, new Map([['a', 'mine']])).set)).toEqual(['MINE', 'b'])
  })
  it('one deletes it and the other changes it: never deleted in silence', () => {
    const b = base(), mine = drop(b, 'Marta', 'a'), theirs = put(b, 'Jordi', rule('a', 'NEW'))
    expect(joinSets(b, mine, theirs)).toMatchObject({ clashes: [{ id: 'a', theirs: { property: 'NEW' } }] })
    expect(props(joinSets(b, mine, theirs).set)).toContain('NEW')
    expect(props(joinSets(b, theirs, mine).set)).toContain('NEW')
    expect(props(joinSets(b, mine, theirs, new Map([['a', 'mine']])).set)).toEqual(['b'])
  })
  it('the same change by both is one change', () => {
    const b = base(), x = rule('a', 'SAME')
    expect(joinSets(b, put(b, 'Marta', x), put(b, 'Jordi', { property: 'SAME', ...x } as EirRule)).clashes).toEqual([])
  })
  it('an approved version is never touched: mine goes to a new draft', () => {
    const b = base(), j = joinSets(b, put(b, 'Marta', rule('c')), approve(b))
    expect(j.set.versions.map((v) => [v.version, v.status, v.rules.length])).toEqual([[1, 'approved', 2], [2, 'draft', 3]])
  })
  it('both open a draft over the same approved version', () => {
    const b = approve(base()), j = joinSets(b, put(b, 'Marta', rule('c')), put(b, 'Jordi', rule('d')))
    expect(j.set.versions).toHaveLength(2)
    expect(props(j.set).sort()).toEqual(['a', 'b', 'c', 'd'])
  })
  it('approving what was seen counts, even when somebody has opened a new draft', () => {
    const b = submitForReview(base()), ok = approveLatest(b, 'Ana') as RuleSet, theirs = put(b, 'Jordi', rule('c'))
    expect(joinSets(b, ok, theirs).set.versions.map((v) => v.status)).toEqual(['approved', 'draft'])
  })
  it('sending a draft that somebody was changing is not done, and it is said', () => {
    const b = base(), j = joinSets(b, submitForReview(b), put(b, 'Jordi', rule('c')))
    expect(j.notDone).toBe(true)
    expect(now(j.set).status).toBe('draft')
    expect(props(j.set)).toContain('c')
  })
  it('only a comment or a name against a new version loses neither', () => {
    const b = base(), mine = { ...b, name: 'Fire doors', talk: start([], 'Marta', 'Why?') }, theirs = put(approve(b), 'Jordi', rule('c'))
    const { set, clashes } = joinSets(b, mine, theirs)
    expect(clashes).toEqual([]); expect(set.name).toBe('Fire doors'); expect(set.talk).toHaveLength(1); expect(set.versions).toEqual(theirs.versions)
    expect(joinSets(b, theirs, mine).set.versions).toEqual(theirs.versions)
  })
  it('tags: one adds, the other removes', () => {
    const b = { ...base(), tags: ['fire', 'old'] }
    expect(joinSets(b, { ...b, tags: ['fire', 'old', 'hospital'] }, { ...b, tags: ['fire'] }).set.tags).toEqual(['fire', 'hospital'])
  })
  it('without the common version nothing is guessed', () => {
    const b = base()
    expect(joinSets(undefined, put(b, 'Marta', rule('a', 'X')), b).clashes).toHaveLength(1)
  })
})

describe('copies', () => {
  const v1 = approve(base()), copy = copySet(v1, now(v1), 'Hospitals', 'Ana', D, 'From Doors')
  it('remember where they come from and are a draft of their own', () => {
    expect(copy).toMatchObject({ from: { set: v1.id, version: 1, name: 'Doors' }, versions: [{ version: 1, status: 'draft' }] })
    expect(copy.id).not.toBe(v1.id)
    expect(newsFor(copy, [v1])).toBeNull()
  })
  it('are compared with the original they came from, and later with their own versions', () => {
    expect(beforeOf(copy, copy.versions[0], [v1])).toMatchObject({ version: 1, original: 'Doors', rules: now(v1).rules })
    expect(beforeOf(copy, copy.versions[0], [])).toBeNull()
    expect(beforeOf(v1, v1.versions[0], [v1])).toBeNull()
    const two = { ...copy, from: { ...copy.from!, version: 5, start: 1 }, versions: [...copy.versions, { ...copy.versions[0], version: 2 }] }
    expect(beforeOf(two, two.versions[0], [v1])).toMatchObject({ version: 1, original: 'Doors' })
    expect(beforeOf(two, two.versions[1], [v1])).toEqual({ version: 1, rules: copy.versions[0].rules })
  })
  it('one name less in a long list is told as one name', () => {
    expect(partsChanged('All → They need: a, b, c, d, e', 'All → They need: a, c, d, e, f')).toEqual({ gone: ['b'], came: ['f'] })
    expect(partsChanged('Walls → They need: a, b, c, d', 'Doors → They need: a, b, c')).toBeNull()
    expect(partsChanged('All → They need: a, b', 'All → They need: a')).toBeNull()
    expect(partsChanged('All → They need: a, b, c, d', 'All → They need: x, y, z, d')).toBeNull()
  })
  it('see what changed in the original, and take what a person ticks', () => {
    const mine = put(copy, 'Ana', rule('b', 'MY B'))
    const draft = put(drop(put(put(v1, 'Marta', rule('a', 'A2')), 'Marta', rule('c')), 'Marta', 'b'), 'Marta', rule('d'))
    expect(newsFor(mine, [draft])).toBeNull()
    const n = newsFor(mine, [approve(draft)])!
    expect(n.version).toBe(2)
    expect(n.list.map((x) => [x.kind, x.id, x.touched])).toEqual([['changed', 'a', false], ['added', 'c', false], ['added', 'd', false], ['removed', 'b', true]])
    expect(takeNews(now(mine).rules, n.list.filter((x) => x.id !== 'b' && x.id !== 'd')).map((r) => r.id)).toEqual(['a', 'b', 'c'])
  })
  it('without the original there is no news', () => { expect(newsFor(copy, [])).toBeNull() })
})

describe('finding a set', () => {
  const a: RuleSet = { ...approve(base()), tags: ['Hospital', 'fire'] }, b: RuleSet = { ...base([rule('x', 'FireRating', { tags: ['Fire'] })]), id: 'b', name: 'Façade' }
  const gone = setWithdrawn({ ...base(), id: 'c', name: 'Old one' }, 'Ana', D)
  it('by words, tag, state and project', () => {
    const l = [a, b, gone], ids = (x: RuleSet[]) => x.map((s) => s.name)
    expect(ids(filterSets(l, {}))).toEqual(['Doors', 'Façade'])
    expect(ids(filterSets(l, { q: 'facade' }))).toEqual(['Façade'])
    expect(ids(filterSets(l, { q: 'resistencia' }, () => 'Resistencia al fuego'))).toHaveLength(3)
    expect(ids(filterSets(l, { tag: 'FIRE' }))).toEqual(['Doors', 'Façade'])
    expect(ids(filterSets(l, { state: 'approved' }))).toEqual(['Doors'])
    expect(ids(filterSets(l, { state: 'withdrawn' }))).toEqual(['Old one'])
    expect(ids(filterSets(l, { only: new Set(['b']) }))).toEqual(['Façade'])
    expect(tagsOf(l)[0].toLowerCase()).toBe('fire')
  })
  it('tags are cleaned', () => { expect(cleanTags([' #Fire ', 'FIRE', 'fíre', '', 'two  words'])).toEqual(['Fire', 'two words']) })
  it('state goes back and forth', () => {
    expect(stateOf(backToDraft(submitForReview(base())))).toBe('draft')
    expect(stateOf(backToDraft(a))).toBe('approved')
    expect(stateOf(setWithdrawn(gone, null, D))).toBe('draft')
  })
  it('threads of a rule that is gone are not counted as open', () => {
    const s = base()
    expect(openOf({ ...s, talk: [...start([], 'A', 'x', 'a'), ...start([], 'A', 'y', 'zzz'), ...start([], 'A', 'z')] })).toBe(2)
  })
})

describe('kept', () => {
  beforeEach(() => localStorage.clear())
  it('all that is new survives saving, and what is broken is dropped alone', () => {
    const s: RuleSet = { ...copySet(base(), now(base()), 'Copy', 'Ana', D, ''), tags: ['x'], talk: start([], 'Ana', 'hi'), withdrawn: { by: 'Ana', at: D } }
    expect(readRuleSets(JSON.parse(JSON.stringify([s])))).toEqual([s])
    const { talk: _t, tags: _g, from: _f, withdrawn: _w, ...plain } = s
    expect(readRuleSets([{ ...s, talk: 5, tags: 'x', from: { set: 1 }, withdrawn: true }])).toEqual([plain])
  })
  it('a restored copy keeps what was said on both sides', () => {
    const s = base(), a = { ...s, talk: start([], 'Ana', 'here') }, b = { ...put(approve(s), 'M', rule('c')), talk: start([], 'Bea', 'there') }
    expect(mergeRuleSets([a], [b])[0]).toMatchObject({ versions: b.versions }); expect(mergeRuleSets([a], [b])[0].talk).toHaveLength(2)
  })
})
