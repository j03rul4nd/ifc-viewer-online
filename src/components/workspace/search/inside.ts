// What is found by what it says and not by its name: the versions by their
// label, the conversations of the work, and the first lines of the papers that
// were already read to make their picture. No paper is opened for this.

import { evidenceOf } from '../../../lib/evidence/store'
import { tagOf } from '../../../lib/workspace/share/number'
import type { Issue } from '../../../lib/workspace/issues/model'
import { faceKey, facesKept } from '../../../lib/workspace/papers/faces-store'
import { official } from '../../../lib/workspace/projects/lines'
import type { Project } from '../../../lib/workspace/projects/model'
import type { WorkItem } from '../../../lib/workspace/work/model'
import { shortDay } from '../dates'
import { fold } from './fuzzy'
import type { SearchItem } from './items'

export interface Written { item: SearchItem; text: string; folded: string }
export interface Inside { versions: SearchItem[]; written: Written[] }
const put = (item: SearchItem, text: string): Written => ({ item, text, folded: fold(text) })

export async function insideOf(projects: readonly Project[], issues: readonly Issue[], work: readonly WorkItem[]): Promise<Inside> {
  const live = projects.filter((p) => !p.archived), named = new Map(live.map((p) => [p.id, p.name])), written: Written[] = []
  const versions = live.flatMap((p) => [...official(p)].reverse().map((d): SearchItem => ({ key: `version:${p.id}|${d.id}`, kind: 'version', label: `${d.label} · ${p.name}`, hint: [d.fileName, shortDay(d.at)].join(' · '), target: { type: 'path', path: `projects/${p.id}/round/${d.id}` } })))
  for (const i of issues) for (const c of i.comments) if (c.text.trim()) written.push(put({ key: `talk:${c.guid}`, kind: 'talk', label: '', hint: [`${tagOf(i)}${i.title}`, c.by, i.projectId && named.get(i.projectId)].filter(Boolean).join(' · '), target: { type: 'issue', n: i.n } }, c.text))
  for (const w of work) for (const e of w.events) if (e.what === 'comment' && e.body?.trim()) written.push(put({ key: `talk:${w.n}|${e.id ?? e.at}`, kind: 'talk', label: '', hint: [`${tagOf(w)}${w.title}`, w.projectId && named.get(w.projectId)].filter(Boolean).join(' · '), target: { type: 'path', path: `work/${w.n}` } }, e.body))
  for (const p of live) {
    const { papers } = await evidenceOf(p.id), faces = await facesKept(papers.map((x) => faceKey(x.id, x.name)))
    for (const x of papers) {
      const f = faces.get(faceKey(x.id, x.name))?.face, text = f?.is === 'rows' ? f.rows?.map((r) => r.filter(Boolean).join(' · ')).join('\n') : f?.is === 'lines' ? f.lines?.join('\n') : ''
      if (text) written.push(put({ key: `talk:${p.id}|${x.id}`, kind: 'talk', label: '', hint: [x.name, p.name].join(' · '), target: { type: 'path', path: `projects/${p.id}?tab=documents&doc=${x.id}` } }, text))
    }
  }
  return { versions, written }
}
/** The line that says it, cut around what was looked for. */
export function saying(l: readonly Written[], query: string, most = 4): SearchItem[] {
  const q = fold(query).trim().split(/\s+/).filter(Boolean); if (query.trim().length < 3 || !q.length) return []
  return l.filter((x) => q.every((w) => x.folded.includes(w))).slice(0, most).map(({ item, text, folded }) => {
    const at = folded.length === text.length ? folded.indexOf(q[0]) : 0, from = Math.max(0, text.lastIndexOf(' ', Math.max(0, at - 24))), s = text.slice(from).replace(/\s+/g, ' ').trim()
    return { ...item, label: `“${from ? '…' : ''}${s.slice(0, 110)}${s.length > 110 ? '…' : ''}”` }
  })
}
