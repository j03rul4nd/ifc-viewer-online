// One rule: what each model answers, and opened, which pieces and why.

import { Suspense, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronRight } from 'lucide-react'
import type { IdsReason } from '../../../../../lib/ids/ids-types'
import type { Project } from '../../../../../lib/workspace/projects/model'
import { cellOf, type Answer, type Cannot } from '../../../../../lib/workspace/rules/many'
import { isOpen } from '../../../../../lib/workspace/issues/model'
import { storedIssues } from '../../../../../lib/workspace/issues/store'
import { loadPerson } from '../../../../../lib/workspace/projects/gate'
import { localizeReasons } from '../../../../ids/reasons'
import type { ProjectModel } from '../../../groups/useProjectModels'
import { page } from '../../../page'
import { Quiet } from '../../../ui'
import { createIssue } from '../../issues/create'
import { openWorkspace } from '../../MyChecklist'
import { useNames } from '../../../what/names'
import { listText } from '../../round/clash/strings'
import { useR } from '../../round/strings'
import { disciplineText } from '../../round/words'
import type { Group } from './ByModels'
import { useB, type B } from './strings'
import type { Line } from './useByModels'

const Which = page(() => import('./Which')), FIRST = 6
const RED = 'var(--danger)', GREEN = 'var(--ok)', AMBER = 'var(--warn)', DIM = 'var(--text-dim)'
export function whyText(t: B['t'], why: Cannot): string {
  switch (why) {
    case 'rule': return t('the rule asks for it in a way we cannot read')
    case 'part': return t('a part of the rule cannot be checked')
    case 'version': return t('in the IFC version of its file it cannot be told')
    case 'no-file': return t('its file is not in this browser')
    case 'cut-short': return t('its file is cut short')
    case 'too-big': return t('it did not fit in the memory of this browser')
    case 'unreadable': return t('its file could not be read')
  }
}
/** What a model answers, in two or three words, with its colour. */
export function answerText(b: B, rule: Line['rule'], a: Answer | null | undefined): { text: string; color: string; why?: string } {
  const { t, lang } = b, n = (x: number): string => new Intl.NumberFormat(lang).format(x)
  if (!a) return { text: '–', color: DIM }
  if (a.is === 'met') return { text: a.n ? t('Met: {{n}}', { n: n(a.n) }) : t('Met: there are none'), color: GREEN }
  if (a.is === 'not') return { text: t('Not met: {{a}} of {{b}}', { a: n(a.n), b: n(a.of) }), color: RED }
  if (a.is === 'cannot') return { text: t('Could not be checked'), color: AMBER, why: whyText(t, a.why) }
  const c = cellOf(rule, a)
  if (c === 'cannot') return { text: t('Could not be checked'), color: AMBER, why: t('we see none, and part of its file could not be read') }
  if (c === 'not') return { text: t('Not met: it has none'), color: RED }
  return { text: a.out ? t('Nothing to check: all are exceptions') : a.asks ? t('It has none') : t('Nothing to check'), color: DIM, ...(a.lines ? { why: t('part of its file could not be read') } : {}) }
}

export default function RuleRow({ line, group, cols, single, giver, title, project, open, onOpen, onRule }: {
  line: Line; group: Group; cols: readonly ProjectModel[]; single: boolean
  /** Who has to deliver it: null, nobody said; '', a discipline that has no model here; undefined, no rule says it. */ giver?: string | null
  title: string; project: Project; open: boolean; onOpen: () => void; onRule?: () => void
}) {
  const b = useB(), { t, lang } = b, { t: ti } = useTranslation('ids'), { elementName, kindName, dataName } = useNames(), r = useR(), [see, setSee] = useState(false), [more, setMore] = useState(false), [made, setMade] = useState<number | null>(null)
  // What is missing, by its name in words, when it is a piece of data.
  const say = (x: IdsReason): string => { const m = x.code === 'missingRequired' ? /^property .*?([^.]+)$/.exec(String(x.params?.what ?? '')) : null; return m ? t('without {{what}}', { what: dataName(m[1]) }) : localizeReasons(ti, [x]) }
  const { rule, answers, whole } = line, cells = cols.map((m) => ({ m, a: answers.get(m.stream), s: answerText(b, rule, answers.get(m.stream)) })), name = (s: string): string => cols.find((m) => m.stream === s)?.name ?? s
  const failing = cells.flatMap(({ m, a }) => (a?.is === 'not' ? a.pieces.map((p) => ({ m, p })) : [])), all = cells.reduce((s, { a }) => s + (a?.is === 'not' ? a.n : 0), 0)
  const together = !whole ? { text: '–', color: DIM } : whole.is === 'met' ? { text: rule.ofSet ? t('Met, by {{list}}', { list: listText(lang, whole.by.map(name)) }) : t('Met'), color: GREEN } : whole.is === 'not' ? { text: t('Not met'), color: RED } : whole.is === 'nobody' ? { text: t('No model gives it'), color: RED } : whole.is === 'unknown' ? { text: t('Not known'), color: AMBER } : { text: t('Nothing to check'), color: DIM }
  const who = rule.giver ? giver || disciplineText(r, rule.giver) : '', theirs = rule.giver ? cols.filter((m) => m.trade === rule.giver) : [], short = theirs.length > 0 && theirs.every((m) => { const a = answers.get(m.stream); return a?.is === 'none' && a.asks && !a.lines })
  // One for the rule, of all the models that do not meet it: each piece says which one it is of.
  const open1 = async (): Promise<void> => {
    setMade(0)
    // The same one twice would be two for the same work.
    const had = (await storedIssues().catch(() => null))?.find((i) => i.projectId === project.id && i.title === title && isOpen(i)); if (had) { setMade(had.n); return }
    const by = loadPerson(), n = await createIssue({ title, projectId: project.id, priority: rule.severity === 'error' ? 'high' : 'normal', elements: failing.flatMap(({ m, p }) => (p.g ? [{ g: p.g, ...(p.n ? { n: p.n } : {}), c: p.c, m: m.stream }] : [])), ...(failing.length ? {} : { models: (theirs.length ? theirs : cols).map((m) => m.stream) }) }, by).catch(() => null)
    setMade(n)
  }
  return (
    <li data-rule={rule.id} className="border-t border-[var(--border)]">
      <button type="button" aria-expanded={open} onClick={onOpen} className={`w-full px-4 py-2.5 text-left hover:bg-[var(--surface-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--focus-ring)] md:grid md:[grid-template-columns:var(--cols)] md:items-start md:gap-x-3`}>
        <span className="flex min-w-0 gap-1.5 text-[13px]"><ChevronRight aria-hidden size={14} className={`mt-0.5 shrink-0 text-[var(--text-dim)] motion-safe:transition-transform ${open ? 'rotate-90' : ''}`} /><span className="min-w-0"><span className="[overflow-wrap:anywhere]">{title}</span>{rule.ofSet && !single && <span className="block text-[12px] text-[var(--text-dim)]">{t('It is enough that one has it')}</span>}</span></span>
        {cells.map(({ m, s }) => <span key={m.stream} data-cell={m.stream} className="mt-1 flex gap-1.5 pl-5 text-[13px] tabular-nums md:mt-0 md:block md:pl-0">{!single && <span className="shrink-0 text-[var(--text-dim)] md:hidden">{m.name}:</span>}<span style={{ color: s.color }}>{s.text}</span></span>)}
        {!single && giver !== undefined && <span className={`mt-1 gap-1.5 pl-5 text-[13px] md:mt-0 md:block md:pl-0 ${who ? 'flex' : 'hidden'}`}><span className="shrink-0 text-[var(--text-dim)] md:hidden">{t('Who delivers it')}:</span><span className={who ? '' : 'text-[var(--text-dim)]'}>{who || t('Not said')}</span></span>}
        {!single && <span data-cell="all" className="mt-1 hidden text-[13px] font-medium md:mt-0 md:block" style={{ color: together.color }}>{together.text}</span>}
      </button>
      {open && <div className="px-4 pb-4 pl-9 text-[13px]" data-testid="by-open">
        <p className="text-[var(--text-dim)]">{rule.ofSet ? t('It is enough that one of the models has it; what there is has to be right.') : t('Each model has to meet it.')}</p>
        {rule.giver && <p className="mt-1">{!theirs.length ? t('{{who}} has to deliver it, and none of these models is theirs.', { who }) : short ? t('{{who}} has to deliver it, and has none.', { who }) : t('{{who}} has to deliver it.', { who })}</p>}
        {cells.filter((c) => c.s.why).map((c) => <p key={c.m.stream} className="mt-1 [overflow-wrap:anywhere]">{c.m.name}: {c.s.why}.</p>)}
        {failing.length > 0 && <ul className="mt-2 divide-y divide-[var(--border)]">{failing.slice(0, more ? 100 : FIRST).map(({ m, p }, i) => <li key={`${m.stream}|${p.g || i}`} data-piece={p.n} className="py-1.5"><span className="[overflow-wrap:anywhere]">{elementName({ g: p.g, n: p.n, c: p.c })}</span><span className="block text-[12px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{[!single && m.name, p.n && kindName(p.c), p.why.map(say).join(' · ')].filter(Boolean).join(' · ')}</span></li>)}</ul>}
        <div className="mt-3 flex flex-wrap gap-2">
          {failing.some((x) => x.p.g) && <Quiet onClick={() => setSee(true)}>{t('See them in 3D')}</Quiet>}
          {!more && all > FIRST && <Quiet onClick={() => setMore(true)}>{t('See the {{n}}', { n: new Intl.NumberFormat(lang).format(Math.min(100, all)) })}</Quiet>}
          {(failing.length > 0 || whole?.is === 'nobody') && (made ? <span role="status" className="self-center">{t('Issue #{{n}} opened.', { n: made })} <a className="text-[var(--accent-text)] underline underline-offset-2" href={`${import.meta.env.BASE_URL ?? '/'}workspace/issues/${made}`} onClick={(e) => { e.preventDefault(); openWorkspace(`issues/${made}`) }}>{t('See it')}</a></span> : <Quiet disabled={made === 0} onClick={() => void open1()}>{t('Open an issue')}</Quiet>)}
          {onRule && <Quiet onClick={onRule}>{t('Go to its rules')}</Quiet>}
        </div>
        {see && <Suspense fallback={null}><Which title={title} project={project} parts={cells.flatMap(({ m, a }) => (a?.is === 'not' ? [{ m, ids: a.pieces.flatMap((p) => p.g || []) }] : []))} onClose={() => setSee(false)} /></Suspense>}
      </div>}
      {group === 'nobody' && !open && <p className="px-4 pb-2.5 pl-9 text-[12px] text-[var(--text-dim)] md:hidden">{t('No model gives it')}</p>}
    </li>
  )
}
