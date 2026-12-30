// The thing behind each fact, as a line that can be opened: an issue, a task, some
// hours, a version or one of its problems. What was deleted says so.

import { useCallback, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import type { Proof } from '../../../lib/evidence/types'
import type { Subject } from '../../../lib/workspace/figures/types'
import { classText } from '../../../lib/workspace/round-send/minutes-words'
import { trFor } from '../../../lib/workspace/round-send/strings'
import { partKey } from '../../../lib/workspace/figures/from/hours'
import type { Part } from '../../../lib/workspace/hours/count'
import type { Project } from '../../../lib/workspace/projects/model'
import type { RoundItem } from '../../../lib/workspace/round/types'
import { ABSENT } from '../../../lib/workspace/projects/model'
import { issueMessage } from '../../../lib/issue-message'
import { longDay } from '../dates'
import { dayName, hoursText } from '../hours/data'
import { useH } from '../hours/strings'
import type { All } from '../sections/all-work/data'
import { workPath } from '../sections/all-work/address'
import { colText, ColIcon, pictureOf } from '../sections/all-work/pick'
import { useA } from '../sections/all-work/strings'
import { openWorkspace } from '../sections/MyChecklist'
import { useRuleTitle } from '../sections/round/plain-rule'
import { useR } from '../sections/round/strings'
import { changedPath, roundPath } from '../sections/round/view'
import { chainText } from '../sections/round/words'
import { elementText } from '../sections/round/viewer/clash-strings'
import { daysPath, donePath, sitePath } from '../sections/site/path'
import type { RowOf } from './From'
import type { Sources } from './sources'
import { useFig } from './strings'
import { volumeText } from './words'

export interface Behind {
  all: Pick<All, 'by' | 'projects' | 'name'>
  /** Of the hours. */
  parts?: ReadonlyMap<string, Part>
  /** Of the problems of a version, by "version|item". */
  items?: ReadonlyMap<string, RoundItem>
  runs?: Sources['runs']; rounds?: Sources['rounds']
  /** Photos and documents, by their id. */
  files?: ReadonlyMap<string, Proof>
  /** The elements that have a day in a plan, by project and GlobalId. */
  things?: ReadonlyMap<string, { n: string; c: string }>
}
export const partsByKey = (l: readonly Part[]): ReadonlyMap<string, Part> => new Map(l.map((p) => [partKey(p), p]))

/** `one`: all of them are of one project, and its name is not said in each line. */
export type RowsOf = (of: Subject, what: string, one?: boolean) => RowOf
export function useRowsOf({ all, parts, items, runs, rounds, files, things }: Behind): RowsOf {
  const { t, lang } = useFig(), a = useA(), h = useH(), r = useR(), { t: tv } = useTranslation('validation', { useSuspense: false }), rule = useRuleTitle()
  return useCallback<RowsOf>((of, what, one = all.projects.length < 2) => (f) => {
    const go = (path: string) => (): void => openWorkspace(path)
    if (of === 'issues' || of === 'tasks') {
      const e = all.by.get(f.key); if (!e) return { title: '', sub: '', open: null }
      return { title: `${e.n !== null && of === 'issues' ? `#${e.n} ` : ''}${e.title}`, sub: [colText(a, e.col), e.who.map(all.name).join(', '), !one && e.project].filter(Boolean).join(' · '), icon: <ColIcon col={e.col} size={16} />, picture: pictureOf(e, all.projects as Project[]), open: go(workPath({ open: e.key, all: true })) }
    }
    if (of === 'hours') {
      const p = parts?.get(f.key); if (!p) return { title: '', sub: '', open: null }
      return { title: p.entry?.title ?? (p.b.title || h('Without a task')), value: hoursText(h, f.value), sign: p.entry ? 'task' : 'day', sub: [p.b.who, dayName(p.b.day), !one && all.projects.find((x) => x.id === p.project)?.name, p.b.note].filter(Boolean).join(' · '),
        open: go(p.entry ? workPath({ open: p.entry.key, all: true }) : `team/hours?${new URLSearchParams({ who: p.b.who, day: p.b.day })}`) }
    }
    const own = (id: unknown): string | false => !one && (all.projects.find((p) => p.id === id)?.name ?? false)
    if (of === 'photos' || of === 'papers') {
      const p = files?.get(f.key); if (!p) return { title: '', sub: '', open: null }
      return { title: p.name, sub: [f.day && longDay(f.day), p.by, own(p.projectId)].filter(Boolean).join(' · '), ...(of === 'photos' ? { sign: p.kind === 'video' ? 'video' as const : 'photo' as const, photo: p.id } : { sign: 'document' as const }), open: go(of === 'photos' ? `${sitePath(p.projectId)}?photo=${encodeURIComponent(p.id)}` : `projects/${p.projectId}?tab=documents&doc=${encodeURIComponent(p.id)}`) }
    }
    if (of === 'pieces' && what !== 'volume') {
      const x = things?.get(f.key), pid = f.of.project as string, cls = x && classText(trFor(lang), x.c)
      return { title: x?.n || cls || t('An element without a name'), sub: [x?.n && cls, longDay(f.day), own(pid)].filter(Boolean).join(' · '), sign: 'model', open: go(what === 'built' ? donePath(pid) : daysPath(pid, '', f.day)) }
    }
    const id = f.version ?? f.key, project = all.projects.find((p) => p.deliveries.some((d) => d.id === id)), d = project?.deliveries.find((x) => x.id === id)
    if (!project || !d) return { title: '', sub: '', open: null }
    if (of === 'clashes') {
      const c = runs?.get(id)?.clashes[Number(f.key.slice(f.key.lastIndexOf('#') + 1))]; if (!c) return { title: '', sub: '', open: null }
      return { title: `${elementText(c.a)} × ${elementText(c.b)}`, sub: [...new Set([c.a.s, c.b.s])].filter(Boolean).join(' · '), sign: 'clash', open: go(`${roundPath(project.id, id)}?view=clashes`) }
    }
    if (what === 'volume') {
      const c = f.of.kind as string, q = rounds?.get(id)?.quantities?.find((y) => y.ifcClass === c), known = q?.measuredAfter
      return { title: classText(trFor(lang), c), value: volumeText(lang, f.value), sub: q && known !== undefined && known < q.countAfter ? t('{{a}} of {{b}} say their volume', { a: known, b: q.countAfter }) : '', sign: 'model', open: go(roundPath(project.id, id)) }
    }
    if (what === 'problems') {
      const i = items?.get(`${id}|${f.key.replace(/#\d+$/, '')}`) ?? items?.get(f.key.replace(/#\d+$/, '')); if (!i) return { title: f.key, sub: '', open: go(changedPath(project.id, id, { problems: true })) }
      return { title: i.el?.n || i.el?.c || (i.m === ABSENT ? rule(i.rule) : i.m ? issueMessage(i.m, tv) : rule(i.rule)), sub: rule(i.rule), sign: 'issue', open: go(changedPath(project.id, id, { problems: true })) }
    }
    return { title: [!one && project.name, chainText(r, project, d), d.label].filter(Boolean).join(' · '), sub: `${d.fileName} · ${longDay(d.at)}`, sign: 'version', picture: { kind: 'version', project, delivery: d }, open: go(roundPath(project.id, d.id)) }
  }, [all.by, all.projects, all.name, parts, items, runs, rounds, files, things, t, lang, a, h, r, rule, tv])
}
export function useRows({ of, what, ...b }: Behind & { of: Subject; what: string }): RowOf { const l = useRowsOf(b); return useMemo(() => l(of, what), [l, of, what]) }
