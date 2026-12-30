// ─── Checklists and goals, shared by Workflows and the overview ──────────────
// Personal lists and the items of shared ones. Kept in this browser; what is
// overdue and mine shows on the overview (NextSteps).

import { useCallback, useEffect, useState } from 'react'
import { useTx, type Tx } from '../i18n'
import { ownPeople, personOf } from '../work/roster'
import { type Checklist, type Goal } from '../../../lib/workspace-workflows/checklists'
import { loadGoals, loadLists, saveGoals, saveLists, STORE_EVENT } from '../../../lib/workspace-workflows/store'
import { localDate } from '../../../lib/site/local-date'

export const ME = 'me'
export const today = () => localDate()
const inDays = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return localDate(d) }

export function personName(id: string | undefined, tx: Tx): string {
  if (!id) return ''
  if (id === ME) return tx('Me')
  return personOf(id).name
}

/** First visit: an example of each kind, in the user's language, so the screen is not empty. */
export function seedLists(tx: Tx): Checklist[] {
  return [
    { id: 'l-weekly', title: tx('Weekly coordination'), scope: 'team', items: [
      { id: 'i1', text: tx('Chase the MEP model for level 2'), assignee: ME, due: inDays(-1), done: false },
      { id: 'i2', text: tx('Close the fixed clash issues'), assignee: 'm3', due: inDays(2), done: false },
      { id: 'i3', text: tx('Send the minutes to the client'), assignee: ME, due: inDays(3), done: false },
    ] },
    { id: 'l-mine', title: tx('My week'), scope: 'personal', items: [
      { id: 'i4', text: tx('Review the tender register'), due: inDays(1), done: false },
      { id: 'i5', text: tx('Check the structure delivery'), done: true },
    ] },
  ]
}
export function seedGoals(tx: Tx): Goal[] {
  return [
    { id: 'g-req', title: tx('Tender requirements met'), scope: 'project', target: 40, current: 26, unit: tx('requirements'), due: inDays(21) },
    { id: 'g-score', title: tx('Average Health Score'), scope: 'team', target: 85, current: 78 },
  ]
}

/** Lists and goals from this browser, kept in step across screens. The examples are only for the sample studio. */
export function useChecklists() {
  const tx = useTx()
  const own = ownPeople()
  const read = useCallback(() => ({ lists: loadLists() ?? (own ? [] : seedLists(tx)), goals: loadGoals() ?? (own ? [] : seedGoals(tx)), seeded: !loadLists() }), [tx, own])
  const [state, setState] = useState(read)
  useEffect(() => {
    setState(read())
    const on = () => setState(read())
    addEventListener(STORE_EVENT, on); addEventListener('storage', on)
    return () => { removeEventListener(STORE_EVENT, on); removeEventListener('storage', on) }
  }, [read])
  const setLists = useCallback((lists: Checklist[]) => { setState((s) => ({ ...s, lists, seeded: false })); saveLists(lists) }, [])
  const setGoals = useCallback((goals: Goal[]) => { setState((s) => ({ ...s, goals })); saveGoals(goals) }, [])
  return { ...state, setLists, setGoals }
}

/** The same place under another address: the way back does not stop at the old one. */
export function replaceWorkspace(path: string) {
  history.replaceState(null, '', `${import.meta.env.BASE_URL ?? '/'}workspace/${path}`)
  dispatchEvent(new PopStateEvent('popstate'))
  dispatchEvent(new Event('workspace:navigate'))
}
/** `instead`: the way back does not stop at the address of before. */
export function openWorkspace(path: string, instead = false) {
  const url = `${import.meta.env.BASE_URL ?? '/'}workspace/${path}`
  if (typeof history === 'undefined') return
  history[instead ? 'replaceState' : 'pushState'](null, '', url)
  dispatchEvent(new PopStateEvent('popstate'))
  dispatchEvent(new Event('workspace:navigate'))
}
