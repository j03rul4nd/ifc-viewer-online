// The rules, model by model: one sentence, and under it each rule with what each
// model answers. Opened by a rule or by a model. docs/SEVERAL_AT_ONCE.md, B.

import { useMemo, useState } from 'react'
import { X } from 'lucide-react'
import type { EirRule } from '../../../../../lib/eir/eir-types'
import { cellOf, type Cell } from '../../../../../lib/workspace/rules/many'
import { many } from '../../../../compare/any/strings'
import About from '../../../groups/About'
import { Empty, Field, inputClass, Primary, Quiet, Skeleton } from '../../../ui'
import { listText } from '../../round/clash/strings'
import type { RuleSet } from '../rules-lib'
import RuleRow from './RuleRow'
import { useB } from './strings'
import { useByModels, type Line } from './useByModels'

export type Group = 'not' | 'nobody' | 'unknown' | 'waiting' | 'met' | 'none'
const ORDER: readonly Group[] = ['not', 'nobody', 'unknown', 'waiting', 'met', 'none'], FEW = 12
const FROM_CELL: Record<Cell, Group> = { not: 'not', cannot: 'unknown', met: 'met', none: 'none' }

export default function ByModels({ library, describe, onSet, onNew }: { library: readonly RuleSet[]; describe: (r: EirRule) => string; onSet: (id: string) => void; onNew: () => void }) {
  const b = useB(), { t, lang } = b, u = useByModels(library), { project, set, models, about } = u, [only, setOnly] = useState<string | null>(null), [open, setOpen] = useState<ReadonlySet<string>>(new Set()), [flip, setFlip] = useState<ReadonlySet<Group>>(new Set())
  const one = only === null ? undefined : about.find((m) => m.stream === only), cols = one ? [one] : about
  const of = (l: Line): Group => { if (!one) return l.whole?.is ?? 'waiting'; const a = l.answers.get(one.stream); return a ? FROM_CELL[cellOf(l.rule, a)] : 'waiting' }
  const groups = useMemo(() => ORDER.map((g) => ({ g, lines: u.lines.filter((l) => of(l) === g) })).filter((x) => x.lines.length), [u.lines, one]) // eslint-disable-line react-hooks/exhaustive-deps
  const n = (g: Group): number => groups.find((x) => x.g === g)?.lines.length ?? 0, num = (x: number): string => new Intl.NumberFormat(lang).format(x), total = u.lines.length
  const TITLE: Record<Group, string> = { not: t('Not met'), nobody: t('No model gives it'), unknown: t('Not known'), waiting: t('Not checked yet'), met: t('Met'), none: t('Nothing to check') }

  if (!project) return <Empty title={t('There is no model in your projects yet')} body={t('Put the models of a job in a project, and here you will see which of them meets each rule.')} />
  if (!set) return <Empty title={t('There are no rules yet')} body={t('Write them or take them from what a client asks, and here they are checked on all your models at once.')} action={<Primary onClick={onNew}>{t('Write the rules')}</Primary>} />

  const bad = n('not') + n('nobody'), dark = n('unknown'), wait = n('waiting'), hasGiver = u.lines.some((l) => l.rule.giver), trades = new Map(models.map((m) => [m.trade, m.tradeName]))
  const head = !u.ready && !u.busy ? '' : wait === total ? t('Not checked yet.') : bad ? fill(many(t('{{n}} of {{m}} rules is not met./{{n}} of {{m}} rules are not met.'), bad, lang), { m: num(total) })
    : wait ? many(t('Nothing fails so far, and {{n}} rule is not checked yet./Nothing fails so far, and {{n}} rules are not checked yet.'), wait, lang) : dark ? many(t('Nothing fails, but of {{n}} rule it is not known./Nothing fails, but of {{n}} rules it is not known.'), dark, lang) : n('met') ? n('met') === total ? t('All the rules are met.') : t('What could be checked is met.') : t('There is nothing here that these rules ask about.')
  const rest = [n('nobody') && many(t('{{n}} that no model gives/{{n}} that no model gives'), n('nobody'), lang), bad > 0 && dark && many(t('{{n}} not known/{{n}} not known'), dark, lang), wait > 0 && wait < total && bad > 0 && many(t('{{n}} not checked yet/{{n}} not checked yet'), wait, lang), n('met') > 0 && n('met') < total && many(t('{{n}} met/{{n}} met'), n('met'), lang), n('none') > 0 && many(t('{{n}} with nothing to check/{{n}} with nothing to check'), n('none'), lang)].filter(Boolean) as string[]
  const now = u.busy?.d ? models.find((m) => m.d.id === u.busy!.d) : undefined, names = u.left.map((m) => m.name)
  const ask = names.length === about.length ? t('Check') : names.length <= 2 ? t('Check {{list}}', { list: listText(lang, names) }) : t('Check the {{n}} that are left', { n: names.length })
  const grid = { '--cols': one ? 'minmax(0,1.5fr) minmax(0,1fr)' : `minmax(220px,1.7fr) repeat(${cols.length},minmax(96px,1fr))${hasGiver ? ' minmax(92px,.8fr)' : ''} minmax(110px,1fr)` } as React.CSSProperties
  const short = (g: Group): boolean => (total > FEW && (g === 'met' || g === 'none') ? !flip.has(g) : flip.has(g))
  const press = (id: string): void => setOpen((s) => { const l = new Set(s); if (l.has(id)) l.delete(id); else l.add(id); return l })

  return (
    <div data-testid="by-models">
      <div className="mb-4 flex flex-wrap items-end gap-2">
        {u.projects.length > 1 && <Field label={t('Project')} className="min-w-0 max-sm:w-full"><select data-testid="by-project" className={`${inputClass} sm:!w-auto sm:max-w-[260px]`} value={project.id} onChange={(e) => { setOnly(null); u.setProject(e.target.value) }}>{u.projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>}
        <Field label={t('Rules')} className="min-w-0 max-sm:w-full"><select data-testid="by-set" className={`${inputClass} sm:!w-auto sm:max-w-[320px]`} value={set.id} onChange={(e) => u.setSet(e.target.value)}>{u.sets.map((s) => <option key={s.id} value={s.id}>{[s.name, s.version !== null && `v${s.version}`, s.draft && t('draft')].filter(Boolean).join(' · ')}</option>)}</select></Field>
        {models.length > 1 && <About projectId={project.id} models={models} value={new Set(about.map((m) => m.stream))} onChange={(s) => { if (s.size) { setOnly(null); u.setAbout(s) } }} />}
      </div>

      <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2" aria-live="polite">
        <div className="min-w-0 flex-1 basis-[260px]">
          <h2 data-testid="by-said" className="text-[20px] font-semibold [overflow-wrap:anywhere]">{one && head ? t('{{name}}: {{what}}', { name: one.name, what: lower(head, lang) }) : head}</h2>
          {rest.length > 0 && <p data-testid="by-rest" className="mt-1 text-[13px] text-[var(--text-dim)] tabular-nums">{rest.join(' · ')}</p>}
          {now && <p role="status" className="mt-1 text-[13px] text-[var(--text-dim)] tabular-nums">{t('Asking {{name}}: {{n}} %', { name: now.name, n: u.busy!.pct })}</p>}
        </div>
        {one && <Quiet onClick={() => setOnly(null)}>{t('All the models')}<X aria-hidden size={14} /></Quiet>}
        {u.busy ? <Quiet onClick={u.stop}>{t('Stop')}</Quiet> : u.left.length > 0 && u.ready && <span data-testid="by-ask"><Primary onClick={u.ask}>{ask}</Primary></span>}
      </div>

      {!u.ready && !u.busy ? <Skeleton rows={6} /> : (
        <div data-testid="by-table" style={grid} className="overflow-hidden rounded-[12px] border border-[var(--border)] bg-[var(--surface)]"><div className="overflow-x-auto">
          <div className={`${cols.length > 1 ? 'hidden md:grid' : 'hidden'} [grid-template-columns:var(--cols)] gap-x-3 border-b border-[var(--border)] px-4 py-2 text-[12px] text-[var(--text-dim)]`}>
            <span className="self-end">{t('Rule')}</span>
            {cols.map((m) => <button key={m.stream} type="button" data-testid="by-model" title={`${m.d.fileName}. ${t('Only this one')}`} onClick={() => { setOnly(m.stream); setOpen(new Set()) }} className="min-h-[34px] self-end rounded-[6px] text-left hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"><span className="block text-[13px] font-medium text-[var(--text)] [overflow-wrap:anywhere]">{m.name}</span>{m.d.label}</button>)}
            {hasGiver && <span className="self-end">{t('Who delivers it')}</span>}
            <span className="self-end">{t('All together')}</span>
          </div>
          {groups.map(({ g, lines }) => { const shut = short(g); return (
            <section key={g} data-group={g} className="border-b border-[var(--border)] last:border-b-0">
              <h3><button type="button" aria-expanded={!shut} onClick={() => setFlip((s) => { const l = new Set(s); if (l.has(g)) l.delete(g); else l.add(g); return l })} className="flex min-h-[44px] w-full items-center gap-2 px-4 text-left text-[13px] font-semibold hover:bg-[var(--surface-2)] sm:min-h-[34px]">{TITLE[g]}<span className="font-normal text-[var(--text-dim)] tabular-nums">{num(lines.length)}</span></button></h3>
              {!shut && <ul>{lines.map((l) => <RuleRow key={l.rule.id} line={l} group={g} cols={cols} single={!!one} giver={hasGiver ? (l.rule.giver ? trades.get(l.rule.giver) ?? '' : null) : undefined} title={describe(l.rule)} project={project} open={open.has(l.rule.id)} onOpen={() => press(l.rule.id)} onRule={set.file ? undefined : () => onSet(set.id)} />)}</ul>}
            </section>
          ) })}
        </div></div>
      )}
      {set.file && models.length > 1 && <p className="mt-3 text-[13px] text-[var(--text-dim)]">{t('These rules come in an IDS file, so each model has to meet all of them. In a set of your own you can say that it is enough that one has it.')}</p>}
    </div>
  )
}
const fill = (s: string, v: Record<string, string>): string => s.replace(/\{\{(\w+)\}\}/g, (a, k: string) => v[k] ?? a)
/** After a name and a colon the sentence goes on; in German a noun keeps its letter. */
const lower = (s: string, lang: string): string => (lang.startsWith('de') ? s : s.charAt(0).toLocaleLowerCase(lang) + s.slice(1))
