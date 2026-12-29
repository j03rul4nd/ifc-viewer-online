// The papers of all the projects, found as their own page finds them: by what is
// known of each one and by its words, with where it says it (docs/PAPERS.md).

import { newestOf } from '../../../lib/evidence/spots'
import { placesOf } from '../../../lib/evidence/rows'
import { evidenceOf, mapOf } from '../../../lib/evidence/store'
import { loadPerson } from '../../../lib/workspace/projects/gate'
import type { Issue } from '../../../lib/workspace/issues/model'
import { faceKey, facesKept } from '../../../lib/workspace/papers/faces-store'
import { hitOf, type Item } from '../../../lib/workspace/papers/items'
import { readOrder } from '../../../lib/workspace/papers/order'
import { onTexts, textsNow, type TextsNow } from '../../../lib/workspace/papers/texts-now'
import type { Project } from '../../../lib/workspace/projects/model'
import { fileT, type Ft } from '../attach/strings'
import { wheresOf } from '../attach/where'
import { missed } from '../papers/looked'
import { itemOf } from '../papers/model'
import { paperT, type Yt } from '../papers/strings'
import { whereText } from '../papers/words'
import type { SearchItem } from './items'

interface One { i: Item; project: Project; names: ReadonlyMap<string, string> }
export interface PapersSay { find: (q: string) => { items: SearchItem[]; /** What could not be looked in. */ notes: string[] } }
const MOST = 6

export async function papersSay(projects: readonly Project[], issues: readonly Issue[], lang: string): Promise<PapersSay> {
  const f: Ft = (t, v) => fileT(lang, t, v), y: Yt = (t, v) => paperT(lang, t, v), me = loadPerson(), all: One[] = []
  for (const project of projects) {
    if (project.archived) continue
    const { papers } = await evidenceOf(project.id); if (!papers.length) continue
    const [{ rows }, map, faces] = await Promise.all([placesOf(project.id), mapOf(project.id), facesKept(papers.map((p) => faceKey(p.id, p.name)), true)]), order = readOrder(rows, me), known = { project, issues, map, f, lang }, names = new Map(order.labels.map((l) => [l.id, l.name]))
    for (const p of papers) all.push({ project, names, i: itemOf(p, order.of(p.id), faces.get(faceKey(p.id, p.name)) ?? null, wheresOf(p, known).map((w) => w.text), order.stars.has(p.id), !!newestOf(papers, p.id)) })
  }
  all.sort((a, b) => Number(a.i.old) - Number(b.i.old) || b.i.added.localeCompare(a.i.added))
  const asked = all.map(({ i }) => ({ id: i.id, name: i.file })), now: TextsNow = await textsNow(asked)
  return { find: (q) => {
    const got = all.map((x) => ({ x, h: hitOf(x.i, q, x.names, now.of({ id: x.i.id, name: x.i.file })?.texts ?? null) })), hits = got.flatMap(({ x, h }) => (h?.in.length ? [{ x, h }] : []))
    // The ones that are called like that go first; the ones that only say it inside, after.
    const rank = (n: (typeof hits)[number]): number => (n.h.in[0] === 'name' ? 0 : n.h.in.includes('text') ? 2 : 1), l = [...hits].sort((a, b) => rank(a) - rank(b))
    const items = l.slice(0, MOST).map(({ x: { i, project }, h }): SearchItem => ({ key: `document:${project.id}|${i.id}`, kind: 'document', label: i.name, hint: [whereText(y, h), i.old && f('Older version'), project.name].filter(Boolean).join(' · '), target: { type: 'path', path: `projects/${project.id}?tab=documents&doc=${i.id}${h.as ? `&find=${encodeURIComponent(h.as)}` : ''}` } }))
    // All of them are seen in their page, that looks for the same.
    if (l.length > MOST) for (const p of new Map(l.map(({ x }) => [x.project.id, x.project])).values()) items.push({ key: `papers:${p.id}`, kind: 'document', label: y('See in {{name}} all that say it: {{n}}', { n: l.filter(({ x }) => x.project === p).length, name: p.name }), target: { type: 'path', path: `projects/${p.id}?tab=documents&find=${encodeURIComponent(q)}` } })
    return { items, notes: missed(y, got.filter((x) => !x.h).map(({ x }) => x.i), now).map((n) => n.text) }
  } }
}
export { onTexts }
