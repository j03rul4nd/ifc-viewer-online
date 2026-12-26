// ─── Rules · rule studio (Pro) and company library (Team) ────────────────────
// Writing rules, testing them and seeing what they cover runs on the real
// engine (rules-lib), on the sample model or on an IFC the person opens here.
// The library is the user's own, kept in this browser (lib/workspace/rules),
// or the server's when the workspace is live; a sample one until there is any. The free EIR editor and IDS checks
// in the viewer stay free; this is the authoring and governance layer.

import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { usePaidDataSource } from '../../../../hooks/usePaidQuery'
import { loadLibrary, saveSet, type Synced, type SyncMap } from './library-sync'
import type { SectionProps } from '../../registry'
import type { EirRule, EirSeverity, NumericOperator } from '../../../../lib/eir/eir-types'
import { Head, Panel, Primary, Quiet, Banner, Dot, Tabs, Dialog, Danger, inputClass, Field, useSubTab } from '../../ui'
import {
  SAMPLE_ELEMENTS, SAMPLE_MODEL_NAME, ENTITIES, SEVERITIES, RULE_KINDS, type RuleKind, ruleOfKind, DEFAULT_RULE, DEFAULT_TESTS,
  previewRule, withEntity, putRule, editRules, newSet, ruleIdsXml, runTests, type RuleTest, type Expectation, coverage, prettyClass, TEMPLATES, templateScore,
  SAMPLE_LIBRARY, type RuleSet, latest, approved, diffRules, submitForReview, approveLatest, addComment,
  exportSetIds, importIds, newId, outcomeFor,
} from './rules-lib'
import { useWhy } from '../../Connected'
import { useR } from './rules-i18n'
import { modelElements, type ModelElements } from './model-elements'
import { useModelStore } from '../../../../stores/modelStore'
import type { IdsElement } from '../../../../lib/ids/ids-types'
import { AdvancedTab, LibraryExtras } from './AdvancedRules'
import { isRoundOn } from '../../../../lib/workspace/round/flag'
import { changeRuleSets, projectsUsing, useRuleSets } from '../../../../lib/workspace/rules/store'
import { useProjects } from '../../../../lib/workspace/projects/store'
import { useJ } from '../projects/strings'
import { latest as lastDelivery } from '../../../../lib/workspace/projects/model'
import { localCdeStore } from '../../../../lib/workspace/cde/store'
import { loadPerson, savePerson } from '../../../../lib/workspace/projects/gate'
import { localDate } from '../../../../lib/site/local-date'

const TABS = [
  { id: 'editor', label: 'Editor' }, { id: 'advanced', label: 'Geometry and relations' }, { id: 'tests', label: 'Tests' }, { id: 'coverage', label: 'Coverage' },
  { id: 'templates', label: 'Templates' }, { id: 'library', label: 'Library' },
] as const
type Tab = (typeof TABS)[number]['id']

const SEV_COLOR: Record<EirSeverity, string> = { error: 'var(--danger)', warning: 'var(--warn)', info: 'var(--text-dim)', ignored: 'var(--text-faint)' }
/** Who and when, in the sample library. */
const SAMPLE_ME = 'Marta Vidal'
const SAMPLE_DAY = '2026-11-11'
const MAX_SHOWN = 50

function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/xml' }))
  const a = document.createElement('a'); a.href = url; a.download = name; a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export default function RulesStudio(_: SectionProps) {
  const r = useR()
  const [tab, setTab] = useSubTab<Tab>('rules', isRoundOn() ? TABS.filter((t) => t.id !== 'advanced') : TABS)
  const [rule, setRule] = useState<EirRule>(DEFAULT_RULE)
  // The server may not keep rules yet: then they live in this browser, as without an account. Kept only on the screen they would be lost.
  const [off, setOff] = useState(false)
  const live = usePaidDataSource() !== 'sample' && !off, why = useWhy()
  // Preview: the sample library. Workspace (local/cloud): the server's, empty until loaded.
  const [held, setHeld] = useState<RuleSet[]>(live ? [] : SAMPLE_LIBRARY)
  const heldNow = useRef(held); heldNow.current = held
  const own = useRuleSets()
  const mine = !live && (off || own.length > 0)
  const library = mine ? own : held
  const [openSet, setOpenSet] = useState<string | undefined>(undefined)
  const [person, setPersonState] = useState(loadPerson)
  const setPerson = (s: string) => { setPersonState(s); savePerson(s) }
  const real = live || mine
  const me = real ? person.trim() : SAMPLE_ME
  const day = () => real ? localDate() : SAMPLE_DAY
  const [sync, setSync] = useState<SyncMap>({})
  const [syncMsg, setSyncMsg] = useState<string | null>(null)
  const [conflict, setConflict] = useState<{ mine: RuleSet; theirs: RuleSet; synced: Synced } | null>(null)
  const before = useRef<RuleSet[] | null>(null)
  useEffect(() => {
    if (!live) return
    void loadLibrary().then((res) => {
      if (!res.ok && (res.error.code === 'service_disabled' || res.error.code === 'cloud_disabled')) {
        const early = heldNow.current; if (early.length) changeRuleSets((l) => [...l, ...early.filter((s) => !l.some((x) => x.id === s.id))])
        setOff(true); return
      }
      if (!res.ok) { setSyncMsg(r('Could not load the library ({{error}}). Nothing was changed.', { error: why(res.error.code) })); return }
      before.current = res.sets
      setHeld(res.sets); setSync(res.sync)
    })
  }, [live]) // eslint-disable-line react-hooks/exhaustive-deps
  // Save every set that changed, one request each, with the version the screen loaded.
  useEffect(() => {
    if (!live || before.current === null) return
    const prev = before.current
    before.current = library
    for (const set of library) {
      if (prev.includes(set)) continue
      void saveSet(set, sync[set.id]).then((res) => {
        if (res.ok) { setSync((m) => ({ ...m, [set.id]: res.synced })); setSyncMsg(r('Saved in the workspace.')); return }
        if ('conflict' in res) { setConflict({ mine: set, theirs: res.conflict, synced: res.synced }); return }
        setSyncMsg(r('Not saved ({{error}}). Your change is still on screen; try again.', { error: why(res.error.code) }))
      })
    }
  }, [library]) // eslint-disable-line react-hooks/exhaustive-deps
  const toOwn = (f: (l: RuleSet[]) => RuleSet[]): boolean => {
    const ok = changeRuleSets(f)
    setSyncMsg(ok ? null : r('Not saved: this browser has no storage left.'))
    return ok
  }
  const setLibrary = (f: (l: RuleSet[]) => RuleSet[]) => { if (mine) toOwn(f); else setHeld(f) }
  /** A new set is the person's own: it goes to their library, never into the sample. */
  const addSet = (s: RuleSet): boolean => {
    const ok = live ? (setHeld((l) => [...l, s]), true) : toOwn((l) => [...l, s])
    if (ok) setOpenSet(s.id)
    return ok
  }
  const author = () => real ? me : person.trim()
  const today = () => localDate()
  const keepTheirs = () => {
    if (!conflict) return
    before.current = library.map((x) => (x.id === conflict.mine.id ? conflict.theirs : x))
    setHeld(before.current); setSync((m) => ({ ...m, [conflict.mine.id]: conflict.synced })); setConflict(null)
  }
  const keepMine = () => {
    if (!conflict) return
    const c = conflict
    setConflict(null)
    void saveSet(c.mine, c.synced).then((res) => {
      if (res.ok) { setSync((m) => ({ ...m, [c.mine.id]: res.synced })); setSyncMsg(r('Saved in the workspace.')) }
      else if ('conflict' in res) setConflict({ mine: c.mine, theirs: res.conflict, synced: res.synced })
      else setSyncMsg(r('Not saved ({{error}}). Your change is still on screen; try again.', { error: why(res.error.code) }))
    })
  }
  const useInEditor = (x: EirRule) => { setRule({ ...x, id: 'draft' }); setTab('editor') }
  /** From the library the rule keeps its id, so saving replaces it instead of adding a second one. */
  const editInPlace = (x: EirRule, set: string) => { setRule(x); setOpenSet(set); setTab('editor') }
  // Tests and Coverage: the sample in the preview; in the workspace, a model the person opens.
  const [model, setModel] = useState<ModelElements | null>(null)
  const elements = model?.elements ?? SAMPLE_ELEMENTS
  const modelName = model?.name ?? SAMPLE_MODEL_NAME

  return (
    <>
      <Head title={r('Rules')} sub={r('Write your own rules as a sentence, test them, see what they cover and govern them as a company. Every rule is IDS 1.0, so it runs in any checker.')} />
      {mine ? <p className="text-[12.5px] text-[var(--text-dim)] mb-3">{r('Your library is saved in this browser. Nothing is uploaded.')}</p> : !live && (
        <Banner tone="info" title={r('Sample library · Pro and Project plans')}>
          {r('Create a set, import an IDS or adopt a template, and yours takes its place. Checking against your rules stays free in the viewer.')}
        </Banner>
      )}
      {syncMsg && <p role="status" className="text-[12.5px] text-[var(--text-dim)] mb-2">{syncMsg}</p>}
      {conflict && (
        <Banner tone="warn" title={r('Someone else saved “{{name}}” while you were editing it', { name: conflict.mine.name })}>
          <p className="text-[12.5px]">{r('Yours: v{{a}} · Theirs: v{{b}}. Nothing was overwritten. Choose which one stays.', { a: latest(conflict.mine).version, b: latest(conflict.theirs).version })}</p>
          <div className="flex gap-2 mt-2"><Primary onClick={keepTheirs}>{r('Keep theirs')}</Primary><Quiet onClick={keepMine}>{r('Keep mine')}</Quiet></div>
        </Banner>
      )}
      {/* Those run on the sample building and on no model of the person: with their own projects open they are not offered. */}
      <Tabs tabs={TABS.filter((t) => t.id !== 'advanced' || !isRoundOn()).map((t) => ({ id: t.id, label: t.id === 'library' ? `${r('Library')} · Project` : r(t.label) }))} value={tab} onChange={setTab} label={r('Rules')} />
      {tab !== 'advanced' && tab !== 'templates' && <ModelBar model={model} rules={[rule, ...library.flatMap((s) => latest(s).rules)]} onModel={setModel} />}
      {tab === 'editor' && <Editor rule={rule} setRule={setRule} library={library} start={openSet} elements={elements} modelName={modelName} canOpenNew={!real}
        onSave={(id) => {
          const kept = { ...rule, id: rule.id === 'draft' ? newId() : rule.id } as EirRule
          if (id === NEW_SET) { if (!addSet(newSet(r('My rules'), '', author(), today(), r('First version.'), [kept]))) return false }
          else { setOpenSet(id); setLibrary((l) => l.map((s) => s.id === id ? putRule(s, me, day(), kept, r('Rule added from the editor.')) : s)) }
          setRule(kept)
          return true
        }} />}
      {tab === 'advanced' && !isRoundOn() && <AdvancedTab />}
      {tab === 'tests' && <TestsTab key={modelName} rule={rule} elements={elements} />}
      {tab === 'coverage' && <CoverageTab key={library[0]?.id} library={library} elements={elements} modelName={modelName} />}
      {tab === 'templates' && <TemplatesTab onUse={useInEditor} onAdopt={(t) => { if (addSet(newSet(t.profile.name, t.discipline, author(), today(), r('From the template {{name}}.', { name: t.standard }), t.profile.rules))) setTab('library') }} />}
      {tab === 'library' && <LibraryTab library={library} setLibrary={setLibrary} addSet={addSet} open={openSet} setOpen={setOpenSet} onEdit={editInPlace}
        me={me} day={day} author={author} person={person} setPerson={setPerson} mine={mine} real={real} model={model} />}
    </>
  )
}

// ── Editor: condition → requirement → severity, with a live preview ──────────

/** The option of the list that makes a set, not the id of one. */
const NEW_SET = '+'

function kindOf(rule: EirRule): RuleKind {
  return (RULE_KINDS as readonly string[]).includes(rule.type) ? rule.type as RuleKind : 'propertyNotEmpty'
}

function Editor({ rule, setRule, onSave, library, start, elements, modelName, canOpenNew }: { rule: EirRule; setRule: (r: EirRule) => void; onSave: (setId: string) => boolean; library: RuleSet[]; start?: string; elements: IdsElement[]; modelName: string; canOpenNew: boolean }) {
  const r = useR()
  const slow = useDeferredValue(rule)
  const preview = useMemo(() => previewRule(slow, elements), [slow, elements])
  const xml = useMemo(() => ruleIdsXml(rule, r('Rule')), [rule, r])
  const [showXml, setShowXml] = useState(false)
  const [picked, setTarget] = useState(start ?? '')
  // NEW is offered while there is no library of one's own yet, and always at the end of the list.
  const target = library.some((s) => s.id === picked) || picked === NEW_SET ? picked : canOpenNew ? NEW_SET : library[0]?.id ?? NEW_SET
  const [saved, setSaved] = useState(false)
  const set = (patch: Partial<EirRule>) => { setSaved(false); setRule({ ...rule, ...patch } as EirRule) }
  const anyRule = rule as EirRule & { pset?: string; property?: string; values?: string[]; operator?: NumericOperator; value?: number | string; pattern?: string; system?: string; target?: string }

  return (
    <div className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-4">
      <Panel className="p-4">
        <p className="text-[12px] font-semibold uppercase tracking-wide text-[var(--text-faint)] mb-2">1 · {r('Which elements')}</p>
        <div className="grid sm:grid-cols-2 gap-3">
          <Field label={r('For every')}>
            <select className={inputClass} value={rule.entity} onChange={(e) => { setSaved(false); setRule(withEntity(rule, e.target.value)) }}>{(ENTITIES as readonly string[]).includes(rule.entity) ? null : <option>{rule.entity}</option>}{ENTITIES.map((x) => <option key={x}>{x}</option>)}</select>
          </Field>
          <Field label={r('Only where (optional)')}>
            <select className={inputClass} value={rule.where ? `${rule.where.property}=${rule.where.value}` : ''}
              onChange={(e) => { const [property, value] = e.target.value.split('='); set({ where: e.target.value ? { pset: `Pset_${rule.entity.replace(/^Ifc/, '')}Common`, property, value } : undefined }) }}>
              <option value="">{r('All of them')}</option>
              <option value="IsExternal=true">IsExternal = true</option>
              <option value="IsExternal=false">IsExternal = false</option>
              <option value="LoadBearing=true">LoadBearing = true</option>
            </select>
          </Field>
        </div>
        <p className="text-[12px] font-semibold uppercase tracking-wide text-[var(--text-faint)] mt-4 mb-2">2 · {r('Must have')}</p>
        <Field label={r('Requirement')}>
          <select className={inputClass} value={kindOf(rule)} onChange={(e) => setRule(ruleOfKind(e.target.value as RuleKind, { id: rule.id, entity: rule.entity, severity: rule.severity, where: rule.where }))}>
            <option value="propertyNotEmpty">{r('A property with a value')}</option>
            <option value="allowedValues">{r('A value from a list')}</option>
            <option value="numeric">{r('A number within a limit')}</option>
            <option value="regex">{r('A name or code with a pattern')}</option>
            <option value="classification">{r('A classification')}</option>
            <option value="requiredPropertySet">{r('A property set')}</option>
          </select>
        </Field>
        <div className="grid sm:grid-cols-2 gap-3 mt-3">
          {anyRule.pset !== undefined && rule.type !== 'regex' && <Field label={r('Property set')}><input className={inputClass} value={anyRule.pset ?? ''} onChange={(e) => set({ pset: e.target.value } as Partial<EirRule>)} /></Field>}
          {anyRule.property !== undefined && <Field label={rule.type === 'regex' ? r('Attribute') : r('Property')}><input className={inputClass} value={anyRule.property ?? ''} onChange={(e) => set({ property: e.target.value } as Partial<EirRule>)} /></Field>}
          {rule.type === 'allowedValues' && <Field label={r('Allowed values, comma separated')} className="sm:col-span-2"><input className={inputClass} value={anyRule.values!.join(', ')} onChange={(e) => set({ values: e.target.value.split(',').map((s) => s.trim()).filter(Boolean) } as Partial<EirRule>)} /></Field>}
          {rule.type === 'numeric' && <>
            <Field label={r('Comparison')}><select className={inputClass} value={anyRule.operator} onChange={(e) => set({ operator: e.target.value as NumericOperator } as Partial<EirRule>)}>{['<', '<=', '=', '>=', '>'].map((o) => <option key={o}>{o}</option>)}</select></Field>
            <Field label={r('Limit')}><input type="number" step="any" className={inputClass} value={String(anyRule.value)} onChange={(e) => set({ value: Number(e.target.value) } as Partial<EirRule>)} /></Field>
          </>}
          {rule.type === 'regex' && <Field label={r('Pattern')}><input className={`${inputClass} font-mono`} value={anyRule.pattern} onChange={(e) => set({ pattern: e.target.value } as Partial<EirRule>)} /></Field>}
          {rule.type === 'classification' && <Field label={r('System')}><select className={inputClass} value={anyRule.system} onChange={(e) => set({ system: e.target.value } as Partial<EirRule>)}>{['GuBIMClass', 'Uniclass 2015', 'OmniClass'].map((o) => <option key={o}>{o}</option>)}</select></Field>}
        </div>
        <p className="text-[12px] font-semibold uppercase tracking-wide text-[var(--text-faint)] mt-4 mb-2">3 · {r('If it fails')}</p>
        <div role="radiogroup" aria-label={r('Severity')} className="flex flex-wrap gap-1.5">
          {SEVERITIES.map((s) => (
            <button key={s} role="radio" aria-checked={rule.severity === s} onClick={() => set({ severity: s })}
              className={`inline-flex items-center gap-1.5 h-[34px] sm:h-[30px] px-3 rounded-[8px] border text-[12.5px] ${rule.severity === s ? 'border-[var(--text-dim)] text-[var(--text)] bg-[var(--surface-2)]' : 'border-[var(--border)] text-[var(--text-dim)]'}`}>
              <Dot color={SEV_COLOR[s]} />{s === 'error' ? r('Error') : s === 'warning' ? r('Warning') : r('Info')}
            </button>
          ))}
        </div>
        <div className="mt-5 pt-4 border-t border-[var(--border)] flex flex-col sm:flex-row gap-2 sm:items-end">
          <Field label={r('Add to the company set')} className="flex-1">
            <select className={inputClass} value={target} onChange={(e) => { setTarget(e.target.value); setSaved(false) }}>{library.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}<option value={NEW_SET}>{r('New set')}…</option></select>
          </Field>
          <Primary disabled={!preview.ok || !target} onClick={() => { if (onSave(target)) setSaved(true) }}>{r('Save as new draft version')}</Primary>
        </div>
        {saved && <p role="status" className="text-[12px] mt-2 text-[var(--ok)]">{r('Saved as a draft. It needs a reviewer before anyone uses it.')}</p>}
      </Panel>

      <div className="space-y-4 min-w-0">
        <Panel className="p-4">
          <div className="flex items-baseline justify-between gap-2 flex-wrap">
            <p className="text-[13px] font-semibold">{r('Live preview')}</p>
            <p className="text-[12px] text-[var(--text-faint)]">{modelName} · {r('{{n}} elements', { n: elements.length })}</p>
          </div>
          {!preview.ok ? <p className="text-[12.5px] text-[var(--danger)] mt-2">{r('This rule is not complete yet.')}</p> : <>
            <div className="grid grid-cols-3 gap-2 mt-3 text-center">
              <Stat label={r('Checked')} value={preview.applicable.length} />
              <Stat label={r('Pass')} value={preview.passed.length} color="var(--ok)" />
              <Stat label={r('Fail')} value={preview.failed.length} color={SEV_COLOR[rule.severity]} />
            </div>
            <ul className="mt-3 divide-y divide-[var(--border)] text-[12.5px]">
              {preview.failed.slice(0, MAX_SHOWN).map(({ element }) => <li key={element.expressId} className="py-1.5 flex gap-2 items-center"><Dot color={SEV_COLOR[rule.severity]} /><span className="font-medium">{element.name}</span><span className="ml-auto font-mono text-[12px] text-[var(--text-faint)] hidden sm:inline">{element.globalId}</span></li>)}
              {preview.passed.slice(0, Math.max(0, MAX_SHOWN - preview.failed.length)).map((e) => <li key={e.expressId} className="py-1.5 flex gap-2 items-center text-[var(--text-dim)]"><Dot color="var(--ok)" />{e.name}<span className="ml-auto font-mono text-[12px] text-[var(--text-faint)] hidden sm:inline">{e.globalId}</span></li>)}
              {preview.applicable.length > MAX_SHOWN && <li className="py-2 text-[var(--text-faint)]">{r('and {{n}} more', { n: preview.applicable.length - MAX_SHOWN })}</li>}
              {preview.applicable.length === 0 && <li className="py-2 text-[var(--text-faint)]">{r('No element of this model matches. Check the class and the condition.')}</li>}
            </ul>
          </>}
        </Panel>
        <Panel className="p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[13px] font-semibold">IDS 1.0</p>
            <span className="flex gap-1.5">
              <Quiet onClick={() => setShowXml(!showXml)}>{showXml ? r('Hide') : r('Show')}</Quiet>
              <Quiet disabled={!xml} onClick={() => download('rule.ids', xml)}>{r('Download .ids')}</Quiet>
            </span>
          </div>
          <p className="text-[12px] text-[var(--text-dim)] mt-1">{r('The same rule as buildingSMART IDS 1.0. Your suppliers can check it free in the viewer or in any IDS checker.')}</p>
          {showXml && <pre className="mt-3 max-h-[260px] overflow-auto rounded-[8px] bg-[var(--surface-2)] p-3 text-[12px] leading-[1.45] font-mono whitespace-pre">{xml}</pre>}
        </Panel>
      </div>
    </div>
  )
}

function Stat({ label, value, color }: { label: string; value: number; color?: string }) {
  return <div className="rounded-[8px] bg-[var(--surface-2)] py-2"><p className="text-[20px] font-semibold tabular-nums" style={color ? { color } : undefined}>{value}</p><p className="text-[12px] text-[var(--text-faint)]">{label}</p></div>
}

// ── Tests: "this element must pass / fail / not apply" ───────────────────────

/** Which model the rules run on: the sample, the viewer's open model or a file. Read in this browser. */
function ModelBar({ model, rules, onModel }: { model: ModelElements | null; rules: EirRule[]; onModel: (m: ModelElements) => void }) {
  const r = useR()
  const [busy, setBusy] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)
  const input = useRef<HTMLInputElement>(null)
  const activeId = useModelStore((s) => s.activeModelId)
  const entry = useModelStore((s) => (activeId ? s.models[activeId] : undefined))
  const viewer = entry && entry.ifcBuffer.byteLength > 0 ? { name: entry.modelInfo.fileName, buffer: entry.ifcBuffer } : null
  // The newest delivery of each project whose file is still in Files: the model the rules are for.
  const projects = useProjects(), j = useJ()
  const delivered = projects.flatMap((p) => { const d = p.archived ? undefined : lastDelivery(p); return d?.fileId ? [{ id: d.fileId, label: `${p.name} · ${d.label}`, name: d.fileName }] : [] })
  const fromFiles = async (id: string) => {
    const d = delivered.find((x) => x.id === id), b = d && await localCdeStore.getBlob(d.id).catch(() => null)
    if (d && b) await read(d.name, await b.arrayBuffer())
    else setError(j('That file is no longer in Files.'))
  }
  const read = async (name: string, buffer: ArrayBuffer) => {
    setBusy(0); setError(null)
    try { onModel(await modelElements(name, buffer, rules, (pct) => setBusy(Math.round(pct)))) }
    catch (e) { setError(r('Could not read this IFC ({{error}}).', { error: (e as { code?: string }).code ?? 'unknown' })) }
    finally { setBusy(null) }
  }
  return (
    <div className="flex flex-wrap items-center gap-2 mb-3 text-[12.5px]">
      <span className="text-[var(--text-dim)]">{model ? r('Model: {{name}} · {{n}} elements', { name: model.name, n: model.elements.length }) : r('Rules run on the sample model until you open one of yours. Nothing leaves your browser.')}</span>
      {viewer && <Quiet disabled={busy !== null} onClick={() => void read(viewer.name, viewer.buffer)}>{r('Use the model open in the viewer ({{name}})', { name: viewer.name })}</Quiet>}
      {delivered.length > 0 && (
        <select className={`${inputClass} !w-auto max-w-full`} aria-label={j('Use a delivery')} disabled={busy !== null} value="" onChange={(e) => void fromFiles(e.target.value)}>
          <option value="">{j('Use a delivery')}</option>
          {delivered.map((d) => <option key={d.id} value={d.id}>{d.label}</option>)}
        </select>
      )}
      <Quiet disabled={busy !== null} onClick={() => input.current?.click()}>{r('Open an IFC…')}</Quiet>
      <input ref={input} type="file" accept=".ifc" className="sr-only" aria-label={r('Open an IFC…')} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void f.arrayBuffer().then((b) => read(f.name, b)) }} />
      {busy !== null && <span role="status" className="text-[var(--text-faint)]">{r('Reading the model… {{pct}}%', { pct: busy })}</span>}
      {error && <span role="alert" className="text-[var(--danger)]">{error}</span>}
    </div>
  )
}

function TestsTab({ rule, elements }: { rule: EirRule; elements: IdsElement[] }) {
  const r = useR()
  const sample = elements === SAMPLE_ELEMENTS
  // On a real model: start from up to three elements of the rule's class, expecting what they do now.
  const [tests, setTests] = useState<RuleTest[]>(() => sample ? DEFAULT_TESTS
    : previewRule(rule, elements).applicable.slice(0, 3).map((e) => ({ id: newId(), expressId: e.expressId, expect: outcomeFor(rule, e.expressId, elements) })))
  const [ran, setRan] = useState(false)
  const outcomes = useMemo(() => runTests(rule, tests, elements), [rule, tests, elements])
  // A real model may hold 100 000 elements: offer the rule's class first, 400 at most.
  const options = useMemo(() => {
    const cls = rule.entity.toUpperCase()
    const own = elements.filter((e) => e.ifcClass === cls)
    const pick = (own.length ? own : elements).slice(0, 400)
    for (const t of tests) if (!pick.some((e) => e.expressId === t.expressId)) { const e = elements.find((x) => x.expressId === t.expressId); if (e) pick.push(e) }
    return pick
  }, [rule.entity, elements, tests])
  const label = (x: Expectation) => x === 'pass' ? r('Passes') : x === 'fail' ? r('Fails') : r('Does not apply')
  const bad = outcomes.filter((o) => !o.ok).length
  return (
    <Panel className="p-4">
      <p className="text-[13px] font-semibold">{r('Test the rule before you publish it')}</p>
      <p className="text-[12.5px] text-[var(--text-dim)] mt-1 max-w-[640px]">{sample ? r('Pick sample elements and say what should happen. A rule that publishes wrong blocks every supplier; a test catches it first.') : r('Pick elements of the model and say what should happen. A rule that publishes wrong blocks every supplier; a test catches it first.')}</p>
      <div className="overflow-x-auto mt-3">
        <table className="w-full text-[12.5px] min-w-[480px]">
          <thead><tr className="text-left text-[12px] text-[var(--text-faint)]"><th className="py-1.5 font-medium">{r('Element')}</th><th className="font-medium">{r('Expected')}</th><th className="font-medium">{r('Result')}</th><th /></tr></thead>
          <tbody className="divide-y divide-[var(--border)]">
            {outcomes.map(({ test, got, ok }) => (
              <tr key={test.id}>
                <td className="py-1.5 pr-2"><select className={inputClass} value={test.expressId} onChange={(e) => setTests(tests.map((t) => t.id === test.id ? { ...t, expressId: Number(e.target.value) } : t))}>{options.map((e) => <option key={e.expressId} value={e.expressId}>{prettyClass(e.ifcClass)} · {e.name || e.globalId || `#${e.expressId}`}</option>)}</select></td>
                <td className="pr-2"><select className={inputClass} value={test.expect} onChange={(e) => setTests(tests.map((t) => t.id === test.id ? { ...t, expect: e.target.value as Expectation } : t))}>{(['pass', 'fail', 'skip'] as const).map((x) => <option key={x} value={x}>{label(x)}</option>)}</select></td>
                <td className="whitespace-nowrap pr-2">{ran ? <span className="inline-flex items-center gap-1.5" style={{ color: ok ? 'var(--ok)' : 'var(--danger)' }}><Dot color={ok ? 'var(--ok)' : 'var(--danger)'} />{ok ? r('OK') : r('Got: {{what}}', { what: label(got) })}</span> : <span className="text-[var(--text-faint)]">—</span>}</td>
                <td className="text-right"><Quiet aria-label={r('Remove')} onClick={() => setTests(tests.filter((t) => t.id !== test.id))}>×</Quiet></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap gap-2 mt-3 items-center">
        <Primary onClick={() => setRan(true)}>{r('Run {{n}} tests', { n: tests.length })}</Primary>
        <Quiet onClick={() => options[0] && setTests([...tests, { id: newId(), expressId: options[0].expressId, expect: 'pass' }])}>{r('Add a case')}</Quiet>
        {ran && <span role="status" className="text-[12.5px]" style={{ color: bad ? 'var(--danger)' : 'var(--ok)' }}>{bad ? r('{{n}} cases do not match. Fix the rule or the case.', { n: bad }) : r('All cases match. Safe to send for review.')}</span>}
      </div>
    </Panel>
  )
}

// ── Coverage: which rules check which classes, and what nobody checks ────────

function CoverageTab({ library, elements, modelName }: { library: RuleSet[]; elements: IdsElement[]; modelName: string }) {
  const r = useR()
  const sources = [...library.map((s) => ({ id: s.id, name: s.name, rules: latest(s).rules })), ...TEMPLATES.map((t) => ({ id: t.id, name: t.profile.name, rules: t.profile.rules }))]
  const [src, setSrc] = useState(sources[0].id)
  const chosen = sources.find((s) => s.id === src) ?? sources[0]
  const c = useMemo(() => coverage(chosen.rules, elements), [chosen, elements])
  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row gap-3 sm:items-end">
        <Field label={r('Rule set')} className="sm:w-[360px]"><select className={inputClass} value={src} onChange={(e) => setSrc(e.target.value)}>{sources.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></Field>
        <p className="text-[12.5px] text-[var(--text-dim)]">{r('{{pct}}% of the elements of {{model}} are checked by at least one rule.', { pct: c.checkedShare, model: modelName })}</p>
      </div>
      <Panel className="p-0 overflow-x-auto">
        <table className="text-[12px] min-w-full">
          <thead><tr className="text-[12px] text-[var(--text-faint)]"><th className="text-left font-medium px-3 py-2 sticky left-0 bg-[var(--surface)]">{r('Rule')}</th>{c.classes.map((k) => <th key={k.ifcClass} className="font-medium px-2 py-2 whitespace-nowrap">{prettyClass(k.ifcClass).replace(/^Ifc/, '')}<br /><span className="tabular-nums">{k.total}</span></th>)}</tr></thead>
          <tbody className="divide-y divide-[var(--border)]">
            {chosen.rules.map((rule, i) => (
              <tr key={rule.id}>
                <td className="px-3 py-1.5 sticky left-0 bg-[var(--surface)] whitespace-nowrap"><Dot color={SEV_COLOR[rule.severity]} /> <span className="ml-1">{describe(rule)}</span></td>
                {c.cells[i].map((n, j) => <td key={j} className="text-center tabular-nums px-2" style={n ? { background: 'color-mix(in srgb, var(--ok) 14%, transparent)' } : undefined}>{n || <span className="text-[var(--text-faint)]">·</span>}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
      {c.uncovered.length > 0 && (
        <Banner tone="warn" title={r('No rule checks these elements')}>
          {c.uncovered.map((u) => `${prettyClass(u.ifcClass)} (${u.count})`).join(' · ')}
        </Banner>
      )}
    </div>
  )
}

function describe(rule: EirRule): string {
  const x = rule as EirRule & { pset?: string; property?: string; system?: string }
  const y = rule as EirRule & { values?: string[]; operator?: string; value?: unknown; pattern?: string }
  const must = y.values ? ` = ${y.values.join(' / ')}` : y.operator ? ` ${y.operator} ${String(y.value)}` : y.pattern ? ` ~ ${y.pattern}` : ''
  const what = `${x.property ?? x.pset ?? x.system ?? ''}${must}`
  return `${rule.entity}${rule.where ? ` [${rule.where.property}=${rule.where.value}]` : ''} → ${what}`
}

// ── Templates by standard and discipline ─────────────────────────────────────

function TemplatesTab({ onUse, onAdopt }: { onUse: (r: EirRule) => void; onAdopt: (t: (typeof TEMPLATES)[number]) => void }) {
  const r = useR()
  return (
    <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
      {TEMPLATES.map((t) => {
        const s = templateScore(t)
        return (
          <Panel key={t.id} className="p-4 flex flex-col">
            <p className="text-[12px] text-[var(--text-faint)]">{t.standard} · {r(t.discipline)}</p>
            <p className="text-[14px] font-semibold mt-0.5">{t.profile.name}</p>
            <ul className="mt-2 text-[12px] text-[var(--text-dim)] space-y-1 flex-1">
              {t.profile.rules.map((x) => <li key={x.id} className="flex gap-1.5 items-center"><Dot color={SEV_COLOR[x.severity]} /><button className="text-left hover:underline" onClick={() => onUse(x)}>{describe(x)}</button></li>)}
            </ul>
            <p className="text-[12px] text-[var(--text-faint)] mt-3">{r('On the sample: {{checked}} checks, {{failed}} fail', s)}</p>
            <div className="mt-3"><Quiet onClick={() => onAdopt(t)}>{r('Add to the company library')}</Quiet></div>
          </Panel>
        )
      })}
      <p className="text-[12px] text-[var(--text-faint)] sm:col-span-2 xl:col-span-3">{r('Templates are a starting point with checks a machine can verify. They do not certify that a model meets the standard.')}</p>
    </div>
  )
}

// ── Library: versions, author, comments, approval, IDS in and out ────────────

interface LibraryProps {
  library: RuleSet[]; setLibrary: (f: (l: RuleSet[]) => RuleSet[]) => void; addSet: (s: RuleSet) => boolean
  open: string | undefined; setOpen: (id: string) => void; onEdit: (r: EirRule, setId: string) => void
  me: string; day: () => string; author: () => string; person: string; setPerson: (s: string) => void
  /** The person's own library in this browser; `real` also covers the server's. */
  mine: boolean; real: boolean; model: ModelElements | null
}

function LibraryTab({ library, setLibrary, addSet, open, setOpen, onEdit, me, day, author, person, setPerson, mine, real, model }: LibraryProps) {
  const r = useR()
  const projects = useProjects()
  const [alone, setAlone] = useState(false)
  const [gone, setGone] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [comment, setComment] = useState('')
  const [reviewer, setReviewer] = useState(real ? person : SAMPLE_ME)
  const file = useRef<HTMLInputElement>(null)
  const s = library.find((x) => x.id === open) ?? library[0]
  const update = (next: RuleSet) => setLibrary((l) => l.map((x) => x.id === next.id ? next : x))
  const statusLabel = (st: string) => st === 'approved' ? r('Approved') : st === 'review' ? r('In review') : r('Draft')
  const statusColor = (st: string) => st === 'approved' ? 'var(--ok)' : st === 'review' ? 'var(--warn)' : 'var(--text-faint)'

  async function onImport(f: File | undefined) {
    if (!f) return
    try {
      const { set, warnings } = importIds(await f.text(), author(), localDate())
      if (!addSet(set)) return
      setMsg({ ok: true, text: warnings.length ? r('Imported as a draft. {{n}} parts could not be turned into rules.', { n: warnings.length }) : r('Imported as a draft.') })
    } catch { setMsg({ ok: false, text: r('This file is not a valid IDS 1.0.') }) }
  }

  const tools = (
    <>
      <input ref={file} type="file" accept=".ids,.xml" className="hidden" onChange={(e) => { void onImport(e.target.files?.[0]); e.target.value = '' }} />
      <Quiet className="w-full" onClick={() => { addSet(newSet(r('My rules'), '', author(), localDate(), r('First version.'))); setMsg(null) }}>{r('New set')}</Quiet>
      <Quiet className="w-full" onClick={() => file.current?.click()}>{r('Import IDS 1.0')}</Quiet>
      {real && <Field label={r('Your name')} className="pt-2"><input className={inputClass} value={person} maxLength={120} autoComplete="name" onChange={(e) => setPerson(e.target.value)} /></Field>}
    </>
  )
  if (!s) return <div className="space-y-2 max-w-[320px]">{msg && <p role="status" className="text-[12.5px]" style={{ color: msg.ok ? 'var(--ok)' : 'var(--danger)' }}>{msg.text}</p>}{tools}</div>
  const used = projectsUsing(s.id, projects)
  const approve = (self: boolean) => {
    const res = approveLatest(s, reviewer, self)
    if ('error' in res) { setAlone(mine && res.error === 'own' && !!reviewer.trim()); setMsg({ ok: false, text: res.error === 'own' ? r('The author cannot approve their own version.') : r('Only a version in review can be approved.') }); return }
    setAlone(false); update(res); setMsg({ ok: true, text: r('Approved. Suppliers now check against v{{v}}.', { v: cur.version }) })
  }
  const who = (name: string) => name || r('No name')
  const cur = latest(s)
  const prev = s.versions.length > 1 ? s.versions[s.versions.length - 2] : null
  const d = prev ? diffRules(prev.rules, cur.rules) : null
  const ok = approved(s)

  return (
    <div className="grid lg:grid-cols-[280px_minmax(0,1fr)] gap-4">
      <div className="space-y-2">
        {library.map((x) => { const v = latest(x); return (
          <button key={x.id} onClick={() => { setOpen(x.id); setMsg(null); setAlone(false) }} className={`w-full text-left rounded-[10px] border px-3 py-2.5 ${x.id === s.id ? 'border-[var(--text-dim)] bg-[var(--surface-2)]' : 'border-[var(--border)] bg-[var(--surface)]'}`}>
            <p className="text-[13px] font-medium">{x.name}</p>
            <p className="text-[12px] text-[var(--text-faint)] flex items-center gap-1.5 mt-0.5"><Dot color={statusColor(v.status)} />v{v.version} · {statusLabel(v.status)}{x.discipline && ` · ${r(x.discipline)}`}</p>
          </button>
        ) })}
        {tools}
      </div>

      <div className="space-y-4 min-w-0">
        {msg && <p role="status" className="text-[12.5px]" style={{ color: msg.ok ? 'var(--ok)' : 'var(--danger)' }}>{msg.text}</p>}
        <Panel className="p-4">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div>
              {mine ? <input aria-label={r('Name of the set')} className={`${inputClass} font-semibold`} key={s.id} defaultValue={s.name} maxLength={120}
                onBlur={(e) => { const name = e.target.value.trim(); if (name && name !== s.name) update({ ...s, name }); else e.target.value = s.name }} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }} />
                : <p className="text-[15px] font-semibold">{s.name}</p>}
              <p className="text-[12px] text-[var(--text-dim)] mt-0.5">{r('Version {{v}} by {{author}} on {{date}}', { v: cur.version, author: who(cur.author), date: cur.date })} · <span style={{ color: statusColor(cur.status) }}>{statusLabel(cur.status)}</span>{cur.approvedBy && ` · ${cur.approvedBy === cur.author ? r('by its author') : r('by {{name}}', { name: cur.approvedBy })}`}</p>
              <p className="text-[12px] text-[var(--text-faint)] mt-0.5">{ok ? r('Suppliers check against v{{v}}.', { v: ok.version }) : r('Not approved yet: nobody checks against it.')}</p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {cur.status === 'draft' && <Primary disabled={cur.rules.length === 0} onClick={() => { update(submitForReview(cur.author ? s : editRules(s, me, cur.date, (l) => l, cur.note))); setMsg({ ok: true, text: r('Sent for review.') }) }}>{r('Send for review')}</Primary>}
              {cur.status === 'review' && <>
                {real ? <input aria-label={r('Reviewer')} placeholder={r('Reviewer')} className={`${inputClass} w-[170px]`} value={reviewer} maxLength={120} onChange={(e) => { setReviewer(e.target.value); setAlone(false) }} />
                  : <select aria-label={r('Reviewer')} className={`${inputClass} w-auto`} value={reviewer} onChange={(e) => setReviewer(e.target.value)}>{['Marta Vidal', 'Jordi Puig', 'Ana Ruiz'].map((p) => <option key={p}>{p}</option>)}</select>}
                <Primary disabled={!reviewer.trim()} onClick={() => approve(false)}>{r('Approve')}</Primary>
              </>}
              {ok && <Quiet onClick={() => download(`${s.id}-v${ok.version}.ids`, exportSetIds(s, ok))}>{r('Export v{{v}} as IDS 1.0', { v: ok.version })}</Quiet>}
              {mine && <Quiet onClick={() => setGone(true)}>{r('Delete set')}</Quiet>}
            </div>
          </div>
          {alone && <div className="mt-3"><Banner tone="warn" title={r('You wrote this version')} action={<Quiet onClick={() => approve(true)}>{r('Approve it myself')}</Quiet>}>{r('A second person is safer. If you work alone you can approve it, and the history will say so.')}</Banner></div>}
          <p className="text-[12.5px] mt-3 italic text-[var(--text-dim)]">“{r(cur.note)}”</p>
          {cur.rules.length === 0 && <p className="mt-3 text-[12.5px] text-[var(--text-dim)]">{r('This set has no rules yet. Write one in the editor or start from a template.')}</p>}
          <ul className="mt-3 divide-y divide-[var(--border)] text-[12.5px]">
            {cur.rules.map((x) => <li key={x.id} className="py-1.5 flex items-center gap-2"><Dot color={SEV_COLOR[x.severity]} /><span className="min-w-0 [overflow-wrap:anywhere]">{describe(x)}</span><button className="ml-auto text-[12px] text-[var(--text-faint)] hover:text-[var(--text)] shrink-0" onClick={() => onEdit(x, s.id)}>{r('Edit')}</button>{real && <button aria-label={`${r('Remove')}: ${describe(x)}`} className="text-[12px] text-[var(--text-faint)] hover:text-[var(--danger)] shrink-0" onClick={() => update(editRules(s, me, day(), (l) => l.filter((y) => y.id !== x.id), r('Rule removed.')))}>{r('Remove')}</button>}</li>)}
          </ul>
        </Panel>

        {mine && (
          <Panel className="p-4">
            <p className="text-[13px] font-semibold">{r('Used in projects')}</p>
            {used.length === 0 ? <p className="mt-1 text-[12.5px] text-[var(--text-dim)]">{ok ? r('None yet. In a project, choose it under “Checked against”.') : r('Approve a version first.')}</p>
              : <ul className="mt-2 text-[12.5px] space-y-1">{used.map((u) => <li key={u.project.id} className="flex gap-2"><span className="min-w-0 [overflow-wrap:anywhere]">{u.project.name}</span><span className="ml-auto shrink-0" style={{ color: ok && u.version < ok.version ? 'var(--warn)' : 'var(--text-dim)' }}>v{u.version}</span></li>)}</ul>}
          </Panel>
        )}

        {gone && (
          <Dialog title={r('Delete “{{name}}”?', { name: s.name })} onClose={() => setGone(false)} footer={<><Quiet onClick={() => setGone(false)}>{r('Cancel')}</Quiet><Danger onClick={() => { setGone(false); setMsg(null); setLibrary((l) => l.filter((x) => x.id !== s.id)) }}>{r('Delete set')}</Danger></>}>
            <p className="text-[13px]">{r('Its versions and comments are deleted. Projects that use it keep the version they have.')}</p>
          </Dialog>
        )}

        {d && prev && (
          <Panel className="p-4">
            <p className="text-[13px] font-semibold">{r('What changed from v{{a}} to v{{b}}', { a: prev.version, b: cur.version })}</p>
            {d.added.length + d.removed.length + d.changed.length === 0 ? <p className="text-[12.5px] text-[var(--text-faint)] mt-2">{r('No rule changed.')}</p> : (
              <ul className="mt-2 text-[12.5px] space-y-1">
                {d.added.map((x) => <li key={`a${x.id}`}><span className="text-[var(--ok)] font-medium">+ {r('Added')}</span> {describe(x)}</li>)}
                {d.removed.map((x) => <li key={`r${x.id}`}><span className="text-[var(--danger)] font-medium">− {r('Removed')}</span> {describe(x)}</li>)}
                {d.changed.map((c) => <li key={`c${c.after.id}`}><span className="text-[var(--warn)] font-medium">~ {r('Changed')}</span> {describe(c.after)}{describe(c.before) !== describe(c.after) ? <span className="block text-[var(--text-faint)]">{r('Before: {{what}}', { what: describe(c.before) })}</span> : null}</li>)}
              </ul>
            )}
          </Panel>
        )}

        <LibraryExtras key={s.id} set={s} issuer={real ? person.trim() : 'Constructora Norte'} model={model} />
        <Panel className="p-4">
          <p className="text-[13px] font-semibold">{r('Comments')}</p>
          <ul className="mt-2 space-y-2">
            {s.comments.map((c, i) => <li key={i} className="text-[12.5px]"><span className="font-medium">{who(c.author)}</span> <span className="text-[12px] text-[var(--text-faint)]">v{c.version} · {c.date}</span><p className="text-[var(--text-dim)]">{r(c.text)}</p></li>)}
            {s.comments.length === 0 && <li className="text-[12.5px] text-[var(--text-faint)]">{r('No comments yet.')}</li>}
          </ul>
          <div className="flex gap-2 mt-3">
            <input className={inputClass} placeholder={r('Write a comment')} value={comment} onChange={(e) => setComment(e.target.value)} aria-label={r('Write a comment')} />
            <Quiet onClick={() => { update(addComment(s, me, comment, day())); setComment('') }}>{r('Send')}</Quiet>
          </div>
        </Panel>

        <Panel className="p-4">
          <p className="text-[13px] font-semibold">{r('History')}</p>
          <ul className="mt-2 text-[12.5px] space-y-1">
            {[...s.versions].reverse().map((v) => <li key={v.version} className="flex items-center gap-2 flex-wrap"><Dot color={statusColor(v.status)} /><span className="font-medium">v{v.version}</span><span className="text-[var(--text-dim)]">{who(v.author)} · {v.date} · {statusLabel(v.status)}{v.approvedBy && ` · ${v.approvedBy === v.author ? r('by its author') : r('by {{name}}', { name: v.approvedBy })}`}</span></li>)}
          </ul>
        </Panel>
      </div>
    </div>
  )
}
