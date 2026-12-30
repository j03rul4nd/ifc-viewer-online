// The documents of the projects, for the search of the workspace: by their name,
// the folder they came in and the things they are attached to.

import { evidenceOf, mapOf } from '../../../lib/evidence/store'
import { newestOf } from '../../../lib/evidence/spots'
import type { Issue } from '../../../lib/workspace/issues/model'
import type { Project } from '../../../lib/workspace/projects/model'
import { sitePath } from '../sections/site/path'
import { shortDay } from '../dates'
import { fileT, type Ft } from '../attach/strings'
import { wheresOf } from '../attach/where'
import type { SearchItem } from './items'

export async function paperItems(projects: readonly Project[], issues: readonly Issue[], lang: string): Promise<SearchItem[]> {
  const f: Ft = (text, vars) => fileT(lang, text, vars)
  const each = await Promise.all(projects.filter((p) => !p.archived).map(async (project): Promise<SearchItem[]> => {
    const { papers, proofs } = await evidenceOf(project.id); if (!papers.length && !proofs.length) return []
    const known = { project, issues, map: await mapOf(project.id), f, lang }
    // A photo by its name: "IMG_0003" is what is written in a mail.
    const photos = proofs.map((p): SearchItem => ({ key: `document:${project.id}|${p.id}`, kind: 'document', label: p.name, hint: [shortDay(p.addedAt), project.name].join(' · '), keywords: [], target: { type: 'path', path: `${sitePath(project.id)}?photo=${encodeURIComponent(p.id)}` } }))
    return papers.map((p) => {
      const at = wheresOf(p, known).map((w) => w.text), old = newestOf(papers, p.id)
      return { key: `document:${project.id}|${p.id}`, kind: 'document' as const, label: p.name, hint: [old && f('Older version'), at[0], project.name].filter(Boolean).join(' · '), keywords: [...at, ...(p.from ? [p.from.replace(/\//g, ' ')] : [])], target: { type: 'path' as const, path: `projects/${project.id}?tab=documents&doc=${p.id}` }, ...(old ? { older: true } : {}), day: p.addedAt }
    }).sort((a, b) => b.day.localeCompare(a.day)).map(({ day: _, ...x }): SearchItem => x).concat(photos)
  }))
  return each.flat()
}
