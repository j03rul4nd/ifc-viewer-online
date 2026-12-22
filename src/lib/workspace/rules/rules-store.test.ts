import { beforeEach, describe, expect, it } from 'vitest'
import { approveLatest, latest, newSet, newVersion, putRule, editRules, ruleOfKind, submitForReview, withEntity, type RuleSet } from '../../../components/workspace/sections/rules/rules-lib'
import { parseIds } from '../../ids/ids-parser'
import { checkKey, createProject, readProjects, type ProjectCheck } from '../projects/model'
import { changeProjects } from '../projects/store'
import { makeBackup, restoreBackup } from '../projects/backup'
import { changeRuleSets, inForce, loadRuleSets, mergeRuleSets, newerRules, projectsUsing, readRuleSets, ruleSetCheck } from './store'

const rule = ruleOfKind('propertyNotEmpty', { id: 'draft', entity: 'IfcWall', severity: 'error' })
const draft = (): RuleSet => putRule(newSet('House', '', 'Ana', '2026-12-17', 'n'), 'Ana', '2026-12-17', rule, 'n')
const approve = (s: RuleSet, who = 'Pau'): RuleSet => { const r = approveLatest(submitForReview(s), who, true); if ('error' in r) throw new Error(r.error); return r }

beforeEach(() => localStorage.clear())

describe('own rule sets', () => {
  it('are saved, read back, and survive broken storage', () => {
    const s = draft()
    expect(changeRuleSets((l) => [...l, s])).toBe(true)
    expect(loadRuleSets()).toEqual([s])
    localStorage.setItem('ifc:workspace-rules:v1', '{bad')
    expect(loadRuleSets()).toEqual([])
    expect(readRuleSets([null, { id: 'x' }, { ...s, versions: [] }, { ...s, versions: [{ ...s.versions[0], rules: [null, { id: 1 }] }] }])).toMatchObject([{ id: s.id, versions: [{ rules: [] }] }])
  })
  it('edits the open draft, and never what was sent or approved', () => {
    const s = draft(), id = latest(s).rules[0].id
    const again = putRule(s, 'Ana', 'd', { ...rule, id, severity: 'info' }, 'n')
    expect(again.versions).toHaveLength(1)
    expect(latest(again).rules).toHaveLength(1)
    const ok = approve(s), next = editRules(ok, 'Ana', 'd', () => [], 'n')
    expect(next.versions.map((v) => [v.version, v.status, v.rules.length])).toEqual([[1, 'approved', 1], [2, 'draft', 0]])
    expect(inForce(next)?.version).toBe(1)
  })
  it('the author is recognised whatever the capitals; alone is allowed and written down', () => {
    const s = submitForReview(draft())
    expect(approveLatest(s, ' ana ')).toEqual({ error: 'own' })
    expect(approveLatest({ ...s, versions: [{ ...s.versions[0], author: '' }] }, 'Pau')).toEqual({ error: 'own' })
    expect(approveLatest(s, 'Ana', true)).toMatchObject({ versions: [{ status: 'approved', approvedBy: 'Ana' }] })
  })
  it('a standard property set follows the class, one the user typed stays', () => {
    expect(withEntity(rule, 'IfcDoor')).toMatchObject({ entity: 'IfcDoor', pset: 'Pset_DoorCommon' })
    expect(withEntity({ ...rule, pset: 'My_Set' } as typeof rule, 'IfcDoor')).toMatchObject({ pset: 'My_Set' })
  })
})

describe('rules in a project', () => {
  it('a draft cannot be used; the approved version is a readable IDS that the project keeps', async () => {
    expect(await ruleSetCheck(draft())).toBeNull()
    const s = approve(draft()), check = (await ruleSetCheck(s)) as Extract<ProjectCheck, { kind: 'ids' }>
    expect(check).toMatchObject({ kind: 'ids', name: 'House · v1', set: { id: s.id, version: 1 } })
    expect(parseIds(check.xml).specifications).toHaveLength(1)
    const made = createProject([], { name: 'Hospital', check })
    const p = made[0][0]
    expect(readProjects({ projects: [p] })[0].check).toEqual(check)
    expect(projectsUsing(s.id, [p])).toMatchObject([{ version: 1 }])
    expect(newerRules(check, [s])).toBeNull()
    const two = newVersion(s, 'Ana', 'd', [], 'n')
    expect(newerRules(check, [two])).toBeNull()
    expect(newerRules(check, [approve(putRule(two, 'Ana', 'd', rule, 'n'))])).toMatchObject({ version: 2, from: 1 })
    expect(checkKey(check)).toMatch(/^ids:/)
  })
  it('a backup carries them, and restoring keeps the longer history', async () => {
    const s = approve(draft())
    changeRuleSets(() => [s]); changeProjects(() => [])
    const text = JSON.stringify(await makeBackup())
    localStorage.clear()
    expect(await restoreBackup(text)).toMatchObject({ ok: true })
    expect(loadRuleSets()).toEqual([s])
    const longer = newVersion(s, 'Ana', 'd', [], 'n')
    expect(mergeRuleSets([longer], [s])).toEqual([longer])
    expect(mergeRuleSets([s], [longer])).toEqual([longer])
  })
})
