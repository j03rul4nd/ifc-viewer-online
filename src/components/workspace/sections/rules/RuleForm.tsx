// ─── Correct a rule, or write one ────────────────────────────────────────────
// For → must have → except. What it says and how many elements of the open model
// meet it are seen while it is written.

import { useDeferredValue, useMemo, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Plus, X } from 'lucide-react'
import type { EirRule } from '../../../../lib/eir/eir-types'
import type { IdsCardinality, IdsElement } from '../../../../lib/ids/ids-types'
import { elementWords, propertyWords, sayer } from '../../../../lib/ids/ids-say'
import { ifcClassNameFromUpper } from '../../../../lib/ifc-class-names'
import { Danger, Dialog, Field, inputClass, Primary, Quiet } from '../../ui'
import HelpButton from '../../help/HelpButton'
import { useHelp } from '../../help/text'
import { bare, patternIs } from '../../../../lib/workspace/help/checks'
import { EXAMPLES } from '../../../../lib/workspace/help/entries'
import { patternFromExamples } from '../../../../lib/requirements/asks/asks'
import { Chips, type Option } from '../../Chips'
import { HOW_SERIOUS } from './beside'
import { useR } from './rules-i18n'
import { useR as useRound } from '../round/strings'
import { DISCIPLINES, disciplineText } from '../round/words'
import { useB } from './models/strings'
import { conditionsOf, emptyForm, emptyRow, formOf, missingIn, numberOf, ruleOf, staleTitle, type Form, type Missing, type Need, type Row, type RowKind, type Test } from './rule-form'
import { previewRule } from './rules-lib'
import { specOf } from './whole-rule'

type R = ReturnType<typeof useR>
const KIND: Record<Exclude<RowKind, 'raw'>, string> = { property: 'A piece of data', attribute: 'Name or another basic field', code: 'Classification code', material: 'Material', type: 'Kind of element', storey: 'Storey' }
const TEST: Record<Test, string> = { filled: 'is filled in', is: 'is', like: 'has this form', min: 'is at least', max: 'is at most', over: 'is more than', under: 'is less than', between: 'is between' }
const HOW: Record<IdsCardinality, string> = { required: 'Has to have it', optional: 'If it has it, it has to meet it', prohibited: 'Must not have it' }
const COUNT: Record<IdsCardinality, string> = { optional: 'If there are any, they have to meet it', required: 'There has to be at least one', prohibited: 'There must be none' }
const LEFT: Record<Missing, string> = { about: 'Say which elements it is for.', when: 'A condition is not finished.', need: 'Say what they have to have.', except: 'An exception is not finished.' }
const SEVERITY = HOW_SERIOUS
/** The data that every element has, in words, with the name it has in the file. */
const ATTRIBUTE: Record<string, string> = { Name: 'Name', LongName: 'Long name', Description: 'Description', ObjectType: 'Type name', Tag: 'Mark in the drawing', GlobalId: 'Identifier' }
export const FORM_TEXTS: string[] = [KIND, TEST, HOW, COUNT, LEFT, SEVERITY, ATTRIBUTE].flatMap((x) => Object.values(x))
const NUMBERS: Test[] = ['min', 'max', 'over', 'under', 'between']

export default function RuleForm({ rule, start, elements, model, known = [], onSave, onDelete, onClose }: {
  /** The one to change. Without it, a new one. */
  rule?: EirRule; /** What a new one begins with. */ start?: Partial<Form>
  elements: IdsElement[] | null; /** Name of the open model. */ model?: string; known?: readonly string[]
  onSave: (r: EirRule) => void; onDelete?: () => void; onClose: () => void
}) {
  const r = useR(), rr = useRound(), { t } = useB(), { i18n } = useTranslation(), lang = i18n.language, say = useMemo(() => sayer(lang), [lang])
  const [first] = useState<Form>(() => (rule ? formOf(rule) : { ...emptyForm(), ...start }))
  const [f, setF] = useState(first), [more, setMore] = useState(() => !!rule && (first.count !== 'optional' || !!first.giver || !!first.tags.length || !!first.note)), [leaving, setLeaving] = useState(false), [tried, setTried] = useState(false)
  const put = (p: Partial<Form>): void => { setF((x) => ({ ...x, ...p })); setLeaving(false) }
  const gap = missingIn(f), made = useMemo(() => (gap ? null : ruleOf(f, rule)), [f, gap, rule])
  const later = useDeferredValue(made), said = made && say(specOf(made.severity === 'ignored' ? { ...made, severity: 'info' } : made)!)
  const res = useMemo(() => (later && elements ? previewRule(later.severity === 'ignored' ? { ...later, severity: 'info' } : later, elements) : null), [later, elements])
  // What the open model has goes first in the lists: it is what the person knows.
  const inModel = useMemo(() => wordsOf(elements), [elements])
  const words = useMemo(() => new Map(propertyWords(lang).map((p) => [p.name, p.word])), [lang])
  const classes = useMemo((): Option[] => {
    const w = new Map(elementWords(lang).map((e) => [e.name, e.word])), seen = [...inModel.classes].map((c) => ifcClassNameFromUpper(c) ?? c)
    return [...new Set([...seen, ...w.keys()])].map((value) => ({ value, ...(w.has(value) ? { label: w.get(value) } : {}) }))
  }, [lang, inModel])
  const className = (c: string): string => { const name = ifcClassNameFromUpper(c.toUpperCase()) ?? c; return classes.find((o) => o.value === name)?.label ?? name }
  const leave = (): void => { if (f === first || leaving) onClose(); else setLeaving(true) }
  const save = (): void => {
    if (!made || !said) { setTried(true); return }
    // The name in reports follows the sentence until somebody writes one.
    onSave(f.title.trim() && !(f.title === first.title && staleTitle(first, f)) ? made : ruleOf({ ...f, title: '' }, rule, `${said.who} → ${said.must.join(' · ')}`.slice(0, 200))!)
  }
  const line = (row: Row, set: (x: Row) => void, drop: () => void, kinds: RowKind[], asking = false): ReactNode =>
    <Line key={row.key} row={row} set={set} drop={drop} kinds={kinds} asking={asking} words={words} inModel={inModel} classes={classes} className={className} say={(x) => say.conditions(conditionsOf([x]))} r={r} />
  const swap = <T extends Row>(l: T[], x: T): T[] => l.map((y) => (y.key === x.key ? x : y))
  const less = <T extends Row>(l: T[], x: T): T[] => l.filter((y) => y.key !== x.key)

  return (
    <Dialog size="xl" title={rule ? r('Change the rule') : r('New rule')} onClose={leave} footer={leaving ? (
      <><p role="alert" className="mr-auto text-[13px]">{r('You have not saved your changes.')}</p><Quiet onClick={onClose}>{r('Discard them')}</Quiet><Primary onClick={() => setLeaving(false)}>{r('Go on')}</Primary></>
    ) : (
      <>{onDelete && <Danger className="sm:mr-auto" onClick={onDelete}>{r('Remove this rule')}</Danger>}<Quiet onClick={leave}>{r('Cancel')}</Quiet><Primary onClick={save}>{r('Save')}</Primary></>
    )}>
      <div className="space-y-5">
        {f.quote && <blockquote dir="auto" className="border-s-2 border-[var(--border)] ps-3 text-[12.5px] text-[var(--text-dim)] [overflow-wrap:anywhere]">“{f.quote.text}” <span className="text-[var(--text-faint)]">{f.quote.file}{f.quote.page ? ` · ${r('Page')} ${f.quote.page}` : ''}</span></blockquote>}

        <Part title={r('For')}>
          {f.about ? <p className="text-[13px]">{say.conditions([f.about])}</p>
            : <Chips label={r('Which elements')} placeholder={r('Doors, walls…')} values={f.classes} onChange={(v) => put({ classes: v })} options={classes} show={className} comma max={400} few={{ show: 6, more: (n) => r('See the other {{n}}', { n }) }} remove={(name) => r('Take out {{name}}', { name })} autoFocus={!rule} />}
          {f.when.map((w) => line(w, (x) => put({ when: swap(f.when, x) }), () => put({ when: less(f.when, w) }), ['property', 'attribute', 'code', 'material']))}
          <Add onClick={() => put({ when: [...f.when, emptyRow()] })}>{r('Only some of them')}</Add>
        </Part>

        {f.count !== 'prohibited' && (
          <Part help="data-name" title={r('They have to have')}>
            {bundles(f.need).map((l) => l.length > 1
              ? <Bundle key={l[0].key} rows={l} set={(rows) => put({ need: f.need.flatMap((q) => (q === l[0] ? rows : l.includes(q) ? [] : [q])) })} inModel={inModel} words={words} r={r} />
              : line(l[0], (x) => put({ need: swap(f.need, x as Need) }), () => put({ need: less(f.need, l[0]) }), ['property', 'attribute', 'code', 'material', 'type'], more || l[0].how !== 'required'))}
            <Add onClick={() => put({ need: [...f.need, { ...emptyRow(), how: 'required' }] })}>{f.need.length ? r('And also') : r('Something they have to have')}</Add>
          </Part>
        )}

        <Part help="except" title={r('Except')}>
          {f.except.map((g, i) => (
            <div key={g[0]?.key ?? i} className={g.length > 1 ? 'rounded-[10px] border border-[var(--border)] p-2 space-y-2' : 'space-y-2'}>
              {g.map((c) => line(c, (x) => put({ except: f.except.map((y, j) => (j === i ? swap(y, x) : y)) }), () => put({ except: f.except.map((y, j) => (j === i ? less(y, c) : y)).filter((y) => y.length) }), ['storey', 'property', 'attribute', 'type', 'code', 'material']))}
              <Add onClick={() => put({ except: f.except.map((y, j) => (j === i ? [...y, emptyRow()] : y)) })}>{r('and at the same time')}</Add>
            </div>
          ))}
          <Add onClick={() => put({ except: [...f.except, [emptyRow('storey')]] })}>{f.except.length ? r('Another exception') : r('Leave some out')}</Add>
        </Part>

        {!more ? <Add onClick={() => setMore(true)}>{r('More options')}</Add> : (
          <Part title={r('More options')}>
            <div className="grid sm:grid-cols-2 gap-3">
              <Field help="severity" label={r('If one does not meet it')}><select className={inputClass} value={f.severity} onChange={(e) => put({ severity: e.target.value as Form['severity'] })}>{Object.entries(SEVERITY).map(([k, v]) => <option key={k} value={k}>{r(v)}</option>)}</select></Field>
              <Field label={r('How many there have to be')}><select className={inputClass} value={f.count} onChange={(e) => put({ count: e.target.value as IdsCardinality })}>{Object.entries(COUNT).map(([k, v]) => <option key={k} value={k}>{r(v)}</option>)}</select></Field>
              {f.count === 'required' && <Field label={t('With several models')}><select data-testid="of-set" className={inputClass} value={f.ofSet ? 'set' : 'each'} onChange={(e) => put({ ofSet: e.target.value === 'set' })}><option value="each">{t('Each model has to meet it')}</option><option value="set">{t('It is enough that one has it')}</option></select></Field>}
              <Field label={t('Who delivers it')}><select data-testid="giver" className={inputClass} value={f.giver ?? ''} onChange={(e) => put({ giver: e.target.value })}><option value="">{t('Not said')}</option>{DISCIPLINES.map((d) => <option key={d} value={d}>{disciplineText(rr, d)}</option>)}</select></Field>
              <Field label={r('Tags')}><Chips label={r('Tags')} values={f.tags} onChange={(v) => put({ tags: v })} options={known.map((value) => ({ value }))} comma max={12} remove={(name) => r('Take out {{name}}', { name })} /></Field>
              <Field label={r('Name in the reports')}><input className={inputClass} value={f.title} maxLength={200} onChange={(e) => put({ title: e.target.value })} /></Field>
              <Field label={r('Why it is like this')} className="sm:col-span-2"><textarea className={`${inputClass} !h-auto py-2`} rows={2} value={f.note} maxLength={1000} onChange={(e) => put({ note: e.target.value })} /></Field>
            </div>
          </Part>
        )}

        <div aria-live="polite" className="rounded-[10px] bg-[var(--surface-2)] px-3 py-2.5 text-[13px]">
          {said ? <>
            <p className="[overflow-wrap:anywhere]"><span className="font-medium">{said.who}</span> → {[...said.must, ...(said.least ? [said.least] : [])].join(' · ')}</p>
            {res && <p className="mt-1 text-[12.5px] tabular-nums text-[var(--text-dim)]">
              {!res.applicable.length && !res.leftOut.length ? r('{{model}} has none of these.', { model: model ?? '' }) : f.count === 'prohibited' ? r('{{n}} in {{model}}', { n: res.applicable.length, model: model ?? '' }) : r('{{a}} of {{b}} meet it in {{model}}', { a: res.passed.length, b: res.applicable.length, model: model ?? '' })}
              {res.leftOut.length > 0 && ` · ${r('{{n}} left out', { n: res.leftOut.length })}`}
            </p>}
          </> : <p className={tried ? 'text-[var(--danger)]' : 'text-[var(--text-dim)]'}>{r(LEFT[gap ?? 'need'])}</p>}
        </div>
      </div>
    </Dialog>
  )
}

const Part = ({ title, children, help }: { title: string; children: ReactNode; help?: string }): JSX.Element => <section className="space-y-2"><div className="flex items-center gap-1"><h3 className="text-[13px] font-semibold">{title}</h3>{help && <HelpButton id={help} name={title} />}</div>{children}</section>
const Add = ({ onClick, children }: { onClick: () => void; children: ReactNode }): JSX.Element => <button type="button" onClick={onClick} className="ws-press flex min-h-[var(--tap,30px)] sm:min-h-[30px] items-center gap-1.5 text-[12.5px] text-[var(--text-dim)] hover:text-[var(--text)]"><Plus size={14} aria-hidden />{children}</button>

/** Data of one group that only has to be there: said once, with its names together. */
export function bundles(need: readonly Need[]): Need[][] {
  const out: Need[][] = []
  for (const q of need) {
    const l = out[out.length - 1], a = l?.[0]
    if (a && a.kind === 'property' && q.kind === 'property' && a.test === 'filled' && q.test === 'filled' && a.set && a.set === q.set && a.how === 'required' && q.how === 'required' && a.name && q.name) l.push(q); else out.push([q])
  }
  return out
}
function Bundle({ rows, set, inModel, words, r }: { rows: Need[]; set: (l: Need[]) => void; inModel: InModel; words: Map<string, string>; r: R }) {
  const group = rows[0].set, names = [...new Set([...(inModel.sets.get(group) ?? []), ...words.keys()])].slice(0, 600)
  return (
    <div className="flex items-start gap-1">
      <div className="min-w-0 flex-1 space-y-1.5 rounded-[10px] border border-[var(--border)] p-2">
        <div className="flex flex-wrap items-center gap-1.5"><input aria-label={r('Group of data (property set)')} className={`${inputClass} !w-auto min-w-0 flex-1 basis-[200px]`} value={group} maxLength={200} onChange={(e) => set(rows.map((x) => ({ ...x, set: e.target.value })))} /><span className="px-1 text-[12.5px] text-[var(--text-dim)]">{r('all of it filled in')}</span></div>
        <Chips label={r('Name of the data')} values={rows.map((x) => x.name)} onChange={(v) => set(v.map((name) => rows.find((x) => x.name === name) ?? { ...emptyRow(), how: 'required', set: group, name }))} options={names.map((value) => ({ value, ...(words.get(value) ? { label: words.get(value) } : {}) }))} max={200} remove={(name) => r('Take out {{name}}', { name })} />
      </div>
      <button type="button" aria-label={r('Remove this line')} onClick={() => set([])} className="ws-press grid h-[var(--tap,38px)] w-8 shrink-0 place-items-center text-[var(--text-faint)] hover:text-[var(--text)] sm:h-[34px]"><X size={15} aria-hidden /></button>
    </div>
  )
}

interface InModel { classes: Set<string>; sets: Map<string, Set<string>>; storeys: Set<string>; values: (set: string, name: string) => string[] }
const FEW = 40
function wordsOf(elements: IdsElement[] | null): InModel {
  const classes = new Set<string>(), sets = new Map<string, Set<string>>(), storeys = new Set<string>()
  for (const e of elements ?? []) {
    classes.add(e.ifcClass)
    if (e.storey) storeys.add(e.storey)
    if (e.ifcClass === 'IFCBUILDINGSTOREY' && e.name) storeys.add(e.name)
    for (const [s, p] of Object.entries(e.psets)) { let x = sets.get(s); if (!x) sets.set(s, x = new Set()); for (const n in p) x.add(n) }
  }
  return {
    classes, sets, storeys,
    values: (set, name) => {
      const out = new Set<string>()
      for (const e of elements ?? []) { for (const [s, p] of Object.entries(e.psets)) if ((!set || s === set) && p[name] != null && p[name] !== '') out.add(String(p[name])); if (out.size >= FEW) break }
      return [...out].sort()
    },
  }
}

function Line({ row, set, drop, kinds, asking, words, inModel, classes, className, say, r }: {
  row: Row; set: (x: Row) => void; drop: () => void; kinds: RowKind[]; asking: boolean; words: Map<string, string>; inModel: InModel; classes: Option[]
  className: (c: string) => string; say: (x: Row) => string; r: R
}) {
  const put = (p: Partial<Row>): void => set({ ...row, ...p }), id = `rf-${row.key}`, how = (row as Need).how, { h } = useHelp(), [left, setLeft] = useState(false)
  // Said once the field is left, with the same example as its help.
  const form = row.test === 'like' && row.values[0]?.trim() ? patternIs(row.values[0]) : 'ok', wrong = NUMBERS.includes(row.test) && row.values.some((v) => v.trim() && numberOf(v) === null)
  const alike = left && form === 'plain' ? patternFromExamples([row.values[0]]) : null
  const out = <button type="button" aria-label={r('Remove this line')} onClick={drop} className="ws-press grid h-[var(--tap,38px)] w-8 shrink-0 place-items-center text-[var(--text-faint)] hover:text-[var(--text)] sm:h-[34px]"><X size={15} aria-hidden /></button>
  if (row.kind === 'raw') return <div className="flex items-center gap-1 rounded-[8px] border border-[var(--border)] pl-3"><p className="min-w-0 flex-1 py-1.5 text-[12.5px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{say(row)}</p>{out}</div>
  const names = row.kind === 'attribute' ? [] : [...new Set([...(row.set ? inModel.sets.get(row.set) ?? [] : [...inModel.sets.values()].flatMap((s) => [...s])), ...words.keys()])].slice(0, 600)
  const tests: Test[] = row.kind === 'storey' ? ['is', 'like'] : row.kind === 'property' || row.kind === 'attribute' ? ['filled', 'is', 'like', ...NUMBERS] : ['filled', 'is', 'like']
  const seen = row.test === 'is' ? row.kind === 'storey' ? [...inModel.storeys] : row.kind === 'property' && row.name ? inModel.values(row.set, row.name) : [] : []
  const small = `${inputClass} !w-auto min-w-0 flex-1 basis-[130px]`, wide = `${small} !basis-[190px]`
  return (
    <div data-help-host className="flex items-start gap-1">
      <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">
        <select aria-label={r('What is looked at')} className={small} value={row.kind} onChange={(e) => { const kind = e.target.value as RowKind; set({ ...emptyRow(kind), key: row.key, ...(how ? { how } : {}) } as Row) }}>
          {kinds.map((k) => <option key={k} value={k}>{r(KIND[k as keyof typeof KIND])}</option>)}
        </select>
        {row.kind === 'property' && <><input aria-label={r('Group of data (property set)')} placeholder={r('In any group')} className={wide} list={`${id}-s`} value={row.set} maxLength={200} onChange={(e) => put({ set: e.target.value })} /><datalist id={`${id}-s`}>{[...inModel.sets.keys()].map((s) => <option key={s} value={s} />)}</datalist></>}
        {row.kind === 'code' && <input aria-label={r('Which classification')} placeholder={r('Any classification')} className={small} value={row.set} maxLength={200} onChange={(e) => put({ set: e.target.value })} />}
        {row.kind === 'attribute' && <select aria-label={r('Name of the data')} className={wide} value={row.name} onChange={(e) => put({ name: e.target.value })}>{[...new Set([...Object.keys(ATTRIBUTE), row.name])].filter(Boolean).map((k) => <option key={k} value={k}>{ATTRIBUTE[k] ? `${r(ATTRIBUTE[k])} (${k})` : k}</option>)}</select>}
        {row.kind === 'property' && <><input aria-label={r('Name of the data')} placeholder={r('Name of the data')} className={wide} list={`${id}-n`} value={row.name} maxLength={200} onChange={(e) => put({ name: e.target.value })} /><datalist id={`${id}-n`}>{names.map((n) => <option key={n} value={n}>{words.get(n)}</option>)}</datalist></>}
        {row.kind === 'type' && <span className="min-w-0 flex-1 basis-[180px]"><Chips label={r('Kind of element')} values={row.name ? [row.name] : []} onChange={(v) => put({ name: v[v.length - 1] ?? '' })} options={classes} show={className} remove={(name) => r('Take out {{name}}', { name })} /></span>}
        {row.kind !== 'type' && <select aria-label={r('What has to be true')} className={small} value={row.test} onChange={(e) => { const test = e.target.value as Test; put({ test, values: test === 'filled' ? [] : row.values.slice(0, test === 'between' ? 2 : test === 'is' ? 60 : 1) }) }}>{tests.map((t) => <option key={t} value={t}>{r(TEST[t])}</option>)}</select>}
        {row.kind !== 'type' && row.test === 'is' && <span className="min-w-0 flex-1 basis-[180px]"><Chips label={r('Values')} placeholder={r('Value')} values={row.values} onChange={(values) => put({ values })} options={seen.map((value) => ({ value }))} remove={(name) => r('Take out {{name}}', { name })} /></span>}
        {row.test === 'like' && <input aria-label={r('Form of the text (pattern)')} placeholder={EXAMPLES.pattern} aria-invalid={left && form === 'broken'} aria-describedby={left && form !== 'ok' ? `${id}-say` : undefined} className={`${small} font-mono`} value={row.values[0] ?? ''} maxLength={400} onFocus={() => setLeft(false)} onBlur={() => { setLeft(true); if (row.values[0] && bare(row.values[0]) !== row.values[0]) put({ values: [bare(row.values[0])] }) }} onChange={(e) => put({ values: [e.target.value] })} />}
        {(row.test === 'like' || NUMBERS.includes(row.test)) && <span className="self-center"><HelpButton id={row.test === 'like' ? 'pattern' : 'rule-number'} name={r(row.test === 'like' ? 'Form of the text (pattern)' : 'Number')} /></span>}
        {NUMBERS.includes(row.test) && [0, ...(row.test === 'between' ? [1] : [])].map((i) => <input key={i} aria-label={i ? r('and') : r('Number')} placeholder={i ? r('and') : r('Number')} inputMode="decimal" aria-invalid={left && wrong} aria-describedby={left && wrong ? `${id}-say` : undefined} onFocus={() => setLeft(false)} onBlur={() => setLeft(true)} className={`${small} !basis-[80px]`} value={row.values[i] ?? ''} maxLength={30} onChange={(e) => put({ values: i ? [row.values[0] ?? '', e.target.value] : [e.target.value, ...row.values.slice(1)] })} />)}
        {asking && how && <select aria-label={r('How strict it is')} className={small} value={how} onChange={(e) => set({ ...row, how: e.target.value } as Need)}>{Object.entries(HOW).map(([k, v]) => <option key={k} value={k}>{r(v)}</option>)}</select>}
        {left && (form !== 'ok' || wrong) && <p id={`${id}-say`} role="status" className={`basis-full text-[12.5px] ${form === 'plain' ? 'text-[var(--text-dim)]' : 'text-[var(--danger)]'}`}>{wrong ? h('Write only the number, like {{good}}.', { good: EXAMPLES.number }) : form === 'broken' ? h('This form is not complete. One that works: {{good}}', { good: EXAMPLES.pattern }) : <>{h('That accepts only {{text}}.', { text: row.values[0].trim() })} {alike && <button type="button" onClick={() => put({ values: [alike] })} className="min-h-[44px] sm:min-h-0 text-[var(--accent-text)] hover:underline underline-offset-2 rounded-[4px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{h('Accept all that look like it')}</button>}</>}</p>}
      </div>
      {out}
    </div>
  )
}
