// What goes out of the list and what comes into it: BCF, a table and a report on
// paper. A piece of its own, because most days nobody asks for it.

import { fileWord } from '../../../../lib/workspace/round-send/name'
import { inCompany } from '../../../../lib/workspace/share/number'
import { useCallback, useEffect, useRef } from 'react'
import { useBrandPaper } from '../brand/useBrandPaper'
import { sepOf } from '../../../../lib/workspace/end/table'
import { sheetCsv } from '../../../../lib/workspace/work/csv'
import { everyText } from './Every'
import { localDay, type Issue } from '../../../../lib/workspace/issues/model'
import { picturesToGive } from '../../../../lib/workspace/issues/given'
import { issueIn, workIn, type Entry } from '../../../../lib/workspace/work/work-all'
import { wsLocale } from '../../i18n'
import { ExportBcf, ImportBcf } from '../issues/BcfDialogs'
import { eventWords, withWord } from '../issues/event-strings'
import UndoImport from '../issues/UndoImport'
import { filesOf } from '../issues/report-files'
import { issuesReportHtml } from '../issues/report'
import { checksNow, saveBlob } from '../issues/shared'
import { openPrintable } from '../pro/pro-reports'
import { useJ } from '../projects/strings'
import { tellAll } from '../round/send/out'
import { useR } from '../round/strings'
import { asideOfIssue, asideText } from '../round/words'
import { useTeamTx } from '../team/i18n'
import type { All } from './data'
import { colText, kindText } from './pick'
import { useA, type At } from './strings'
import { fieldsOf, ownText, ownValue, type Field } from '../../../../lib/workspace/theirs/fields'
import { laneOf } from '../../../../lib/workspace/theirs/steps'
import { loadCells, THEIRS_KEY } from '../../../../lib/workspace/theirs/store'
import { isRoundOn } from '../../../../lib/workspace/round/flag'
import { lanesAt, onOf } from '../../theirs/use'
import { thT } from '../../theirs/strings'

export type Doing = 'bring' | 'undo' | 'bcf' | 'csv' | 'paper'

/** One line for each thing, in the words of the screen. */
export function tableOf(list: readonly Entry[], a: At, name: (id: string) => string, lang = 'en', every?: readonly Entry[], /** The option an entry is of, in words. */ option: (e: Entry) => string = () => '', /** What the company added (theirs/fields), and the step each one is at. */ own?: { fields: readonly Field[]; step: (e: Entry) => string }): string {
  // Its column is there when somebody has two solutions of something.
  const sep = sepOf(lang), some = list.some((e) => e.aside), titles = new Map((every ?? list).map((e) => [e.key, e.title]))
  const fields = (own?.fields ?? []).filter((f, k, l) => l.findIndex((x) => x.id === f.id) === k), state = (e: Entry): string => own?.step(e) || colText(a, e.col), said = (e: Entry, f: Field): string => { const v = ownValue(new Map([[e.key, e.own ?? {}]]), f, e.key); return typeof v === 'number' ? (sep === ';' ? String(v).replace('.', ',') : String(v)) : typeof v === 'string' && f.kind === 'day' ? v : ownText(f, v, lang, [thT(lang, 'Yes'), thT(lang, 'No')]) }
  const rows = [['#', a('Kind'), a('Title'), a('Status'), a('Who'), a('Starts'), a('Day'), a('Project'), a('Urgent'), a('Labels'), a('Hours needed'), a('Waits for'), a('It comes back'), a('What it is about'), 'GlobalId', ...(some ? [a('Option that does not count')] : []), ...fields.map((f) => (f.unit ? `${f.name} (${f.unit})` : f.name))],
    ...list.map((e) => { const i = issueIn(e); return [e.n && !inCompany(e.projectId) ? String(e.n) : '', kindText(a, e.kind, e.as), e.title, i ? withWord(eventWords(lang), state(e), i, 'status') : state(e), e.who.map(name).join(', '), e.start, e.due, e.project, e.high ? a('Urgent') : '', e.labels.join(', '), e.hours ? (sep === ';' ? String(e.hours).replace('.', ',') : String(e.hours)) : '', e.after.flatMap((k) => titles.get(k) ?? []).join(' · '), e.every ? everyText(a, e.every) : '', i?.description ?? workIn(e)?.body ?? '', i?.elements.map((x) => x.g).join(' ') ?? '', ...(some ? [option(e)] : []), ...fields.map((f) => said(e, f))] })]
  return sheetCsv(rows, sep)
}

/** The fields of the things that go: of the company, and of their projects. */
const exportFields = (l: readonly Entry[]): Field[] => { if (!isRoundOn()) return []; const c = loadCells(THEIRS_KEY), on = new Set(l.map(onOf)); return [...new Map([...new Set(l.map((e) => e.projectId))].flatMap((p) => fieldsOf(c, p || undefined)).filter((f) => f.on.some((x) => on.has(x))).map((f) => [f.id, f])).values()] }

export default function Files({ doing, list, all, narrow, onEnd }: { doing: Doing; /** Somebody filtered it, or ticked some. */ narrow: boolean; /** What is on the screen, or the ones chosen in it. */ list: readonly Entry[]; all: All; onEnd: (brought?: boolean) => void }) {
  const a = useA(), r = useR(), tt = useTeamTx(), j = useJ(), issues = list.flatMap((e) => issueIn(e) ?? []), once = useRef(false), ids = new Set(issues.map((i) => i.projectId)), look = useBrandPaper({ doc: 'issues', project: ids.size === 1 ? all.projects.find((p) => ids.has(p.id)) : null })
  // What leaves says how many are left now, as the messages of the round do.
  const told = useCallback(async (l: readonly Issue[]): Promise<readonly Issue[]> => tellAll(l, all.projects, await checksNow(l, all.projects), wsLocale()), [all.projects])
  useEffect(() => {
    if (once.current || (doing !== 'csv' && doing !== 'paper')) return
    once.current = true
    if (doing === 'csv') { saveBlob(`${fileWord(a('Work'))}-${localDay()}.csv`, new Blob([tableOf(list, a, all.name, wsLocale(), all.entries, (e) => { const p = all.projects.find((x) => x.id === e.projectId); return p && e.aside ? asideText(r, p, e.aside) : '' }, { fields: exportFields(list), step: (e) => laneOf(e, lanesAt(e.projectId)).name ?? '' })], { type: 'text/csv' })); onEnd(); return }
    void (async () => {
      const l = await told(issues), pictures = await picturesToGive(l, true), of = new Set(l.map((i) => i.projectId)), nameOf = (id?: string): string => all.projects.find((p) => p.id === id)?.name ?? ''
      openPrintable(issuesReportHtml({ issues: l, aside: (i) => asideOfIssue(r, all.projects.find((p) => p.id === i.projectId), i), pictures, projectName: nameOf, scope: of.size === 1 ? nameOf([...of][0]) || undefined : undefined, today: localDay(), brand: look.brand, step: (i) => { const e = all.entries.find((x) => issueIn(x)?.guid === i.guid); return e ? laneOf(e, lanesAt(e.projectId)).name || (isRoundOn() ? colText(a, e.col) : '') : '' }, files: await filesOf(l) }, j, tt, wsLocale()), `issues-${localDay()}.html`)
      onEnd()
    })()
  }, [doing]) // eslint-disable-line react-hooks/exhaustive-deps
  if (doing === 'undo') return <UndoImport onClose={() => onEnd()} />
  if (doing === 'bring') return <ImportBcf projects={all.projects} onClose={() => onEnd()} onDone={() => onEnd(true)} />
  return doing === 'bcf' ? <ExportBcf shown={issues} all={all.issues} narrow={narrow} tell={told} onClose={() => onEnd()} /> : null
}
