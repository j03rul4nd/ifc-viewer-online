// ─── Checklists and goals ────────────────────────────────────────────────────
// Personal lists, and shared ones for the team or a project. Items carry an
// assignee, a due date and a done state; goals a target and progress.

export type Scope = 'personal' | 'team' | 'project'

export interface ChecklistItem { id: string; text: string; assignee?: string; due?: string; done: boolean }
export interface Checklist { id: string; title: string; scope: Scope; project?: string; items: ChecklistItem[] }
export interface Goal { id: string; title: string; scope: Scope; project?: string; target: number; current: number; unit?: string; due?: string }

let seq = 0
export const newId = (p: string) => `${p}-${Date.now().toString(36)}${(seq++).toString(36)}`

export function addItem(list: Checklist, item: Omit<ChecklistItem, 'id' | 'done'>, id = newId('i')): Checklist {
  const text = item.text.trim()
  if (!text) return list
  return { ...list, items: [...list.items, { id, text, done: false, ...(item.assignee ? { assignee: item.assignee } : {}), ...(item.due ? { due: item.due } : {}) }] }
}

export function toggleItem(list: Checklist, id: string): Checklist {
  return { ...list, items: list.items.map((i) => (i.id === id ? { ...i, done: !i.done } : i)) }
}

export function removeItem(list: Checklist, id: string): Checklist {
  return { ...list, items: list.items.filter((i) => i.id !== id) }
}

export function listProgress(list: Checklist): { done: number; total: number; pct: number } {
  const total = list.items.length
  const done = list.items.filter((i) => i.done).length
  return { done, total, pct: total ? Math.round((done / total) * 100) : 0 }
}

export const isOverdue = (i: Pick<ChecklistItem, 'due' | 'done'>, today: string) => !i.done && !!i.due && i.due < today

export interface MyItem extends ChecklistItem { list: string; listTitle: string; overdue: boolean }

/** Open items for one person: personal lists, plus shared items assigned to them. Overdue first, then by date. */
export function myItems(lists: Checklist[], me: string, today: string): MyItem[] {
  const out: MyItem[] = []
  for (const l of lists) for (const i of l.items) {
    if (i.done) continue
    const mine = l.scope === 'personal' ? !i.assignee || i.assignee === me : i.assignee === me
    if (mine) out.push({ ...i, list: l.id, listTitle: l.title, overdue: isOverdue(i, today) })
  }
  return out.sort((a, b) => Number(b.overdue) - Number(a.overdue) || (a.due ?? '9999').localeCompare(b.due ?? '9999'))
}

export function goalProgress(g: Goal): { pct: number; reached: boolean } {
  if (g.target <= 0) return { pct: 0, reached: false }
  const pct = Math.max(0, Math.min(100, Math.round((g.current / g.target) * 100)))
  return { pct, reached: g.current >= g.target }
}

export function setGoalCurrent(g: Goal, current: number): Goal {
  return { ...g, current: Number.isFinite(current) ? Math.max(0, current) : g.current }
}
