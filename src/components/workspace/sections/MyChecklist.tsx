// ─── Overview: "My checklist" ────────────────────────────────────────────────
// The open items that are mine (personal lists, and shared items assigned to
// me), overdue first, ticked right here. Kept in this browser.

import { useCallback, useEffect, useState } from 'react'
import { Panel, SectionLabel, Quiet } from '../ui'
import { useTx, type Tx } from '../i18n'
import { MEMBERS } from './team/sample'
import { myItems, toggleItem, type Checklist, type Goal } from '../../../lib/workspace-workflows/checklists'
import { loadGoals, loadLists, saveGoals, saveLists, STORE_EVENT } from '../../../lib/workspace-workflows/store'

export const ME = 'me'
export const today = () => new Date().toISOString().slice(0, 10)
const inDays = (n: number) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10)

export function personName(id: string | undefined, tx: Tx): string {
  if (!id) return ''
  if (id === ME) return tx('Me')
  return MEMBERS.find((m) => m.id === id)?.name ?? id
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

/** Lists and goals from this browser, seeded once, kept in step across screens. */
export function useChecklists() {
  const tx = useTx()
  const read = useCallback(() => ({ lists: loadLists() ?? seedLists(tx), goals: loadGoals() ?? seedGoals(tx) }), [tx])
  const [state, setState] = useState(read)
  useEffect(() => {
    const on = () => setState(read())
    addEventListener(STORE_EVENT, on); addEventListener('storage', on)
    return () => { removeEventListener(STORE_EVENT, on); removeEventListener('storage', on) }
  }, [read])
  const setLists = useCallback((lists: Checklist[]) => { setState((s) => ({ ...s, lists })); saveLists(lists) }, [])
  const setGoals = useCallback((goals: Goal[]) => { setState((s) => ({ ...s, goals })); saveGoals(goals) }, [])
  return { ...state, setLists, setGoals }
}

export function openWorkspace(path: string) {
  const url = `${import.meta.env.BASE_URL ?? '/'}workspace/${path}`
  if (typeof history === 'undefined') return
  history.pushState(null, '', url)
  dispatchEvent(new PopStateEvent('popstate'))
  dispatchEvent(new Event('workspace:navigate'))
}

export default function MyChecklist() {
  const tx = useTx()
  const { lists, setLists } = useChecklists()
  const mine = myItems(lists, ME, today())
  const shown = mine.slice(0, 5)
  const tick = (listId: string, id: string) => setLists(lists.map((l) => (l.id === listId ? toggleItem(l, id) : l)))
  return (
    <section aria-labelledby="mychecklist" className="mb-6" data-testid="ws-my-checklist">
      <SectionLabel id="mychecklist">{tx('My checklist')}</SectionLabel>
      <Panel className="p-4 sm:p-5">
        {shown.length === 0
          ? <p className="m-0 text-[13px] text-[var(--text-dim)]">{tx('Nothing open for you. Start a guided workflow or add items to a checklist.')}</p>
          : <ul className="flex flex-col gap-2">
              {shown.map((i) => (
                <li key={i.list + i.id} className="flex items-start gap-2.5 min-w-0">
                  <input type="checkbox" className="mt-0.5 accent-[var(--accent)]" checked={i.done} onChange={() => tick(i.list, i.id)} aria-label={i.text} />
                  <div className="flex-1 min-w-0">
                    <p className="m-0 text-[13px] [overflow-wrap:anywhere]">{i.text}</p>
                    <p className="m-0 text-[11.5px] text-[var(--text-faint)]">
                      {i.listTitle}
                      {i.due && <> · <span className={i.overdue ? 'text-[var(--warn)]' : ''}>{i.overdue ? tx('Overdue since {{date}}', { date: i.due }) : tx('Due {{date}}', { date: i.due })}</span></>}
                    </p>
                  </div>
                </li>
              ))}
            </ul>}
        <div className="mt-3 flex flex-wrap gap-2 items-center justify-between">
          <p className="m-0 text-[12px] text-[var(--text-faint)]">{mine.length > shown.length ? tx('{{n}} more open', { n: mine.length - shown.length }) : ''}</p>
          <div className="flex gap-2">
            <Quiet onClick={() => openWorkspace('workflows')}>{tx('Guided workflows')}</Quiet>
            <Quiet onClick={() => openWorkspace('workflows/checklists')}>{tx('Open checklists')}</Quiet>
          </div>
        </div>
      </Panel>
    </section>
  )
}
