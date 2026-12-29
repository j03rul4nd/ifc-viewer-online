// The folder of the end of a job, for the client (docs/DOCUMENTS_BCF_IDS.md, 4b).
// Whoever makes it is in a hurry: what can be given is ticked, there is one button, and
// what does not go is said before and not discovered afterwards. It is not the
// copy of the project, that is for us and is made in another place.

import { useEffect, useMemo, useRef, useState } from 'react'
import { fmtBytes } from '../../../lib/workspace/cde/model'
import { saysWhere } from '../../../lib/workspace/end/choose'
import { docsOf, NOTHING, readChosen, stampOf, withDocs, type Chosen, type Private } from '../../../lib/workspace/end/chosen'
import { endedQuiet, issuesOf, jobFor, KINDS, notesIn, placed, readJob, talkIn, type Job, type Kind } from '../../../lib/workspace/end/job'
import { countOf, forClient, kindName, leftOf, leftText, type Choice } from '../../../lib/workspace/end/left'
import { makeFolder, Stopped, type Made } from '../../../lib/workspace/end/make'
import { safeName } from '../../../lib/workspace/end/names'
import { endT } from '../../../lib/workspace/end/words'
import { MOST_BYTES } from '../../../lib/workspace/end/zip'
import { draft, keepDraft } from '../../../lib/workspace/keep/draft'
import type { Project } from '../../../lib/workspace/projects/model'
import { day } from '../../../lib/workspace/round-send/strings'
import { localDate } from '../../../lib/site/local-date'
import { LANG_NAMES, NAV_LANGS } from '../../../lib/site-nav/copy'
import { wsLocale } from '../i18n'
import { save } from '../sections/projects/RealProjects'
import { Dialog, Field, Fold, fmtInt, inputClass, Primary, Quiet, Skeleton } from '../ui'
import Papers from './Papers'
import { useE } from './strings'

type State = 'ready' | { n: number; all: number } | { made: Made; names: string[] } | 'failed'
/** With more names than these, how many; and which ones, when they are asked for. */
const NAMES = 1

export default function HandOver({ project, onClose }: { project: Project; onClose: () => void }) {
  const end = useE(), ui = wsLocale(), [job, setJob] = useState<Job | 'reading' | 'unread'>('reading'), [state, setState] = useState<State>('ready'), [saved, setSaved] = useState<ReadonlySet<number>>(new Set())
  // What was ticked is kept, also after making it: a folder is seldom made only once. What only goes with a tick is asked again.
  const key = `end:${project.id}`, [said, setSaid] = useState<Chosen>(() => readChosen(draft(key))), [list, setList] = useState(false), stop = useRef<AbortController | null>(null)
  const lang = NAV_LANGS.find((l) => l === said.lang) ?? NAV_LANGS.find((l) => ui.startsWith(l)) ?? 'en', off = useMemo<ReadonlySet<Kind>>(() => new Set(said.off), [said.off])
  useEffect(() => { let live = true; void readJob(project.id).then((j) => { if (live) setJob(j) }, () => { if (live) setJob('unread') }); return () => { live = false; stop.current?.abort() } }, [project.id])

  const has = typeof job === 'object' ? job : null, docs = useMemo(() => (has ? docsOf(has, said) : new Set<string>()), [has, said])
  const stamps = useMemo(() => (has ? { place: stampOf(has, 'place'), talk: stampOf(has, 'talk'), notes: stampOf(has, 'notes'), options: stampOf(has, 'options') } : null), [has]), lets = (k: Private): boolean => !!stamps && said.told[k] === stamps[k], place = lets('place'), talk = lets('talk'), notes = lets('notes'), options = lets('options')
  const choice: Choice = { lang, kinds: new Set(KINDS.filter((k) => !off.has(k))), docs, place, talk, notes, options }
  // Of the documents, how many go of all that there are.
  const lines = useMemo(() => { if (!has) return []; const some = countOf(has, docs).find((l) => l.kind === 'documents')!; return countOf(has).filter((l) => l.n).map((l) => (l.kind === 'documents' ? { ...some, n: l.n } : l)) }, [has, docs])
  const goes = lines.filter((l) => !off.has(l.kind)), bytes = goes.reduce((n, l) => n + l.bytes, 0), busy = typeof state === 'object' && 'n' in state ? state : null, done = typeof state === 'object' && 'made' in state ? state : null
  const points = has ? placed(has).length : 0, goes2 = has && jobFor(has, options), words = goes2 ? talkIn(goes2) : 0, told = has ? notesIn(has) : 0, tried = has ? has.options.length : 0, aside = has ? issuesOf(has).aside.length : 0, quiet = goes2 ? endedQuiet(goes2) : 0, whole = has && !off.has('documents') ? has.documents.filter((x) => x.from && docs.has(x.p.id) && saysWhere(x.p)).length : 0
  // Before, what is known; afterwards, what really happened. In the language of whoever makes it.
  const left = useMemo(() => (done ? done.made.left : has ? leftOf(has, { ...choice, lang: ui }) : []), [has, done, off, docs, place, talk, notes, options, ui]) // eslint-disable-line react-hooks/exhaustive-deps
  const told2 = left.filter((l) => forClient([l]).length > 0), own = left.filter((l) => !told2.includes(l))

  const give = (m: Made, names: string[], i: number): void => { save(names[i], m.parts[i], 'application/zip'); setSaved((s) => new Set([...s, i])) }
  const make = async (): Promise<void> => {
    if (!has) return
    const mine = stop.current = new AbortController(); setSaved(new Set()); setState({ n: 0, all: 1 })
    try {
      const made = await makeFolder(has, choice, { stop: mine.signal, step: (n, all) => { if (!mine.signal.aborted) setState({ n, all }) } }); if (mine.signal.aborted) return
      const all = made.parts.length, names = made.parts.map((_, i) => safeName(`${project.name.slice(0, 50)} ${localDate()}${all > 1 ? ` ${i + 1}-${all}` : ''}.zip`)); setState({ made, names }); keepDraft(key, { ...said, told: {}, made: localDate() })
      // A browser asks, or says no, when a page saves several files at once: then each one has its button.
      if (all === 1) give(made, names, 0)
    } catch (e) { if (!(e instanceof Stopped) && !mine.signal.aborted) setState('failed') }
  }
  const cancel = (): void => { if (busy) { stop.current?.abort(); setState('ready') } else onClose() }
  const change = (next: Chosen): void => { setSaid(next); keepDraft(key, next); setState('ready') }
  const say = (k: Private) => (on: boolean): void => { const { [k]: _, ...rest } = said.told; change({ ...said, told: on && stamps ? { ...rest, [k]: stamps[k] } : rest }) }

  const tick = (key: string, on: boolean, set: (v: boolean) => void, name: string, told = '', hint = ''): JSX.Element => (
    <div key={key}><label className="flex min-h-[44px] sm:min-h-[36px] items-center gap-3 cursor-pointer text-[14px]">
      <input type="checkbox" checked={on} disabled={!!busy} aria-describedby={hint ? `end-${key}` : undefined} onChange={(e) => set(e.target.checked)} className="w-[18px] h-[18px] shrink-0 accent-[var(--accent)]" />
      <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{name}</span>{told && <span className="shrink-0 tabular-nums text-[13px] text-[var(--text-dim)]">{told}</span>}
    </label>{hint && <p id={`end-${key}`} className="pb-1 pl-[30px] text-[13px] leading-relaxed text-[var(--text-dim)]">{hint}</p>}</div>
  )
  /** It was ticked, and what it lets out is not the same any more. */
  const again = (k: Private): string => (said.told[k] && !lets(k) ? end('It changed since you ticked it: tick it again if you still want it to go.') : '')
  const legend = 'text-[13px] font-medium text-[var(--text-dim)]'
  return (
    <Dialog title={end('Hand over the job')} onClose={onClose} size="lg" footer={done
      ? <><Quiet onClick={() => setState('ready')}>{end('Change what goes in it')}</Quiet><Primary onClick={onClose}>{end('Close')}</Primary></>
      : <><Quiet onClick={cancel}>{end('Cancel')}</Quiet><Primary disabled={!!busy || !goes.some((l) => l.here)} onClick={() => void make()}>{busy ? end('Making it: {{n}} of {{all}}', { n: fmtInt(busy.n), all: fmtInt(busy.all) }) : end('Make the folder')}</Primary></>}>
      <p className="text-[14px] leading-relaxed">{end('One folder for the client, with what you choose here of the job. They open it in any browser, without internet and without any account.')}</p>
      {job === 'reading' ? <div className="mt-4"><Skeleton rows={4} /></div>
        : job === 'unread' ? <p role="alert" className="mt-4 text-[14px] text-[var(--danger)]">{end('This browser does not let us read all of the project now, and a folder with less than there is would be a lie. Reload the page and try again.')}</p>
          : !lines.some((l) => l.here) ? <p className="mt-4 text-[14px]">{end('There is nothing to hand over yet: bring a model, a photo or a document first.')}</p> : <>
            {!done && <>
              {said.made && <p data-testid="end-again" className="mt-3 flex flex-wrap items-center gap-x-3 text-[13.5px]">{end('Chosen as in the folder of {{date}}.', { date: day(said.made, ui) })}<Quiet className="!h-[44px] sm:!h-[32px]" onClick={() => { setSaid(NOTHING); keepDraft(key, null) }}>{end('Start again')}</Quiet></p>}
              <Field label={end('Language of whoever receives it')} className="mt-4"><select className={inputClass} value={lang} disabled={!!busy} onChange={(e) => change({ ...said, lang: e.target.value })}>{NAV_LANGS.map((l) => <option key={l} value={l}>{LANG_NAMES[l]}</option>)}</select></Field>
              <fieldset className="mt-4" data-testid="end-kinds"><legend className={legend}>{end('What goes in it')}</legend>
                {lines.map((l) => { const box = tick(l.kind, !off.has(l.kind), (v) => change({ ...said, off: KINDS.filter((k) => (k === l.kind ? !v : off.has(k))) }), kindName((x) => endT(ui, x), l.kind), [l.kind === 'issues' ? fmtInt(l.n - aside) : l.here === l.n ? fmtInt(l.n) : end('{{here}} of {{n}}', { here: fmtInt(l.here), n: fmtInt(l.n) }), l.bytes > 0 && fmtBytes(l.bytes, ui)].filter(Boolean).join(' · '), l.kind === 'issues' && aside > 0 ? (options ? end('Of options that do not count: {{n}}. They go apart, and each one says it.', { n: fmtInt(aside) }) : end('Of options that do not count: {{n}}. They stay out.', { n: fmtInt(aside) })) : '')
                  if (l.kind !== 'documents' || off.has(l.kind)) return box
                  return <div key={l.kind}><div className="flex items-center gap-3"><div className="min-w-0 flex-1">{box}</div><Quiet aria-expanded={list} className="shrink-0 !h-[44px] sm:!h-[32px]" onClick={() => setList((v) => !v)}>{list ? end('Close the list') : end('Choose')}</Quiet></div>{list && has && <Papers job={has} docs={docs} lang={ui} busy={!!busy} onChange={(ids, on) => change(withDocs(said, has, ids, on))} />}</div>
                })}
              </fieldset>
              {(points > 0 && !off.has('photos')) || (words > 0 && !off.has('issues')) || ((told > 0 || tried > 0) && !off.has('models')) || (aside > 0 && !off.has('issues')) ? <fieldset className="mt-3" data-testid="end-private"><legend className={legend}>{end('Only if you tick it')}</legend>
                {points > 0 && !off.has('photos') && tick('place', place, say('place'), end('The exact point where each photo was taken: {{n}}', { n: fmtInt(points) }), '', again('place'))}
                {words > 0 && !off.has('issues') && tick('talk', talk, say('talk'), end('What your team wrote between yourselves in the issues: {{n}}', { n: fmtInt(words) }), '', [again('talk'), !talk && quiet > 0 && end('Finished issues with comments that stay out: {{n}}; if how one was solved is only written there, the client will not read it.', { n: fmtInt(quiet) })].filter(Boolean).join(' '))}
                {told > 0 && !off.has('models') && tick('notes', notes, say('notes'), end('The note that your team wrote in the versions: {{n}}', { n: fmtInt(told) }), '', again('notes'))}
                {((tried > 0 && !off.has('models')) || (aside > 0 && !off.has('issues'))) && tick('options', options, say('options'), end('How many solutions were studied that are not the one of the job: {{n}}', { n: fmtInt(tried) }), '', [again('options'), aside > 0 && !off.has('issues') && end('With it go their issues too: {{n}}.', { n: fmtInt(aside) })].filter(Boolean).join(' '))}
              </fieldset> : null}
              {whole > 0 && <p className="mt-3 text-[13px] leading-relaxed" data-testid="end-whole">{end('Videos, tracks and files like them that you ticked: {{n}}. They go whole, as they are: whoever receives them can know where they were recorded, and nothing in them is covered.', { n: fmtInt(whole) })}</p>}
              {!off.has('photos') && lines.some((l) => l.kind === 'photos') && <p className="mt-3 text-[13px] leading-relaxed text-[var(--text-dim)]">{end('What you covered in a photo goes covered, and no photo says with which phone it was taken.')}</p>}
              {!off.has('issues') && lines.some((l) => l.kind === 'issues') && <p className="mt-3 text-[13px] leading-relaxed text-[var(--text-dim)]">{end('Each issue says the name of who had it, and never their mail address.')}</p>}
              {bytes > MOST_BYTES && <p className="mt-3 text-[13px] leading-relaxed">{end('It does not fit in one ZIP file: several will come out, to be unpacked in the same place.')}</p>}
            </>}
            {done && <div role="status" className="mt-4 text-[14px] leading-relaxed" data-testid="end-done">
              <p className="font-medium [overflow-wrap:anywhere]">{done.names.length > 1 ? end('It came out in {{n}} ZIP files. Save them all: they are unpacked in the same place.', { n: fmtInt(done.names.length) }) : end('Saved in your downloads: {{name}}.', { name: done.names[0] })}</p>
              {done.names.length > 1 && <div className="mt-2 flex flex-wrap gap-2">{done.names.map((x, i) => <Quiet key={x} className="!h-[44px] sm:!h-[36px]" onClick={() => give(done.made, done.names, i)}>{saved.has(i) ? end('Saved: part {{n}} of {{all}}', { n: i + 1, all: done.names.length }) : end('Save part {{n}} of {{all}}', { n: i + 1, all: done.names.length })}</Quiet>)}</div>}
              <p className="mt-2">{end('Files in it: {{n}}.', { n: fmtInt(done.made.files) })} {end('Whoever receives it unpacks it and opens “index.html”. Do it yourself once before giving it.')}</p>
            </div>}
            {told2.length > 0 && <div className="mt-4 rounded-[10px] bg-[var(--surface-2)] px-4 py-3" data-testid="end-left">
              <h3 className="text-[13.5px] font-medium">{end('What to know before giving it')}</h3>
              <ul className="mt-1 m-0 p-0 list-none text-[13px] leading-relaxed [overflow-wrap:anywhere]">{told2.map((l, i) => <li key={i} className="py-1">{(l.names?.length ?? 0) > NAMES ? <Fold label={leftText(ui, l, 'maker', 0)}><ul className="m-0 p-0 list-none">{l.names!.map((x, k) => <li key={k} className="py-0.5">{x}</li>)}</ul></Fold> : leftText(ui, l, 'maker')}</li>)}</ul>
              <p className="mt-1 text-[13px] text-[var(--text-dim)]">{end('The folder says this to the client too. Of what you left out it says only how many, never the names.')}</p>
            </div>}
            {own.length > 0 && <div className="mt-3 px-4 text-[13px] leading-relaxed [overflow-wrap:anywhere]" data-testid="end-own"><h3 className="font-medium">{end('The folder does not say this to the client')}</h3>{own.map((l, i) => <p key={i} className="mt-1">{leftText(ui, l, 'maker')}</p>)}</div>}
            {state === 'failed' && <p role="alert" className="mt-4 text-[14px] text-[var(--danger)]">{end('The folder could not be made. Nothing changed in the project. If the computer has little room, free some and try again.')}</p>}
          </>}
    </Dialog>
  )
}
