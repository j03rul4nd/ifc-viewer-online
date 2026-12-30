// The sets that counted, on the page of the project: what somebody saved as a
// delivery, and how far behind it is today. Saving one asks for its name and
// its day; nothing that is taken off the list is deleted.

import { useMemo, useRef, useState } from 'react'
import { MoreHorizontal } from 'lucide-react'
import { tellRows, untellRows, usePlaces } from '../../../../lib/evidence/rows'
import { cleanName, readSets, setRow, type FrozenSet, type KeptSet } from '../../../../lib/evidence/sets'
import { loadPerson } from '../../../../lib/workspace/projects/gate'
import { officialStreams } from '../../../../lib/workspace/projects/lines'
import { newId, type Project } from '../../../../lib/workspace/projects/model'
import { togetherUrl } from '../../../../lib/workspace/together-url'
import { shortDay } from '../../dates'
import { useTx, wsLocale } from '../../i18n'
import { MenuItem, Pop } from '../../Pop'
import { Dialog, Field, inputClass, Primary, Quiet } from '../../ui'
import { useR } from '../round/strings'
import { mbText, tooMuch, useChoose, type Heavy } from './Choose'
import SaveSet from './SaveSet'
import { sideName, standText } from './set-words'
import { useS } from './strings'

const SHOWN = 3, tall = '!h-[44px] sm:!h-[36px]'
type Open = { is: 'new' } | { is: 'name' | 'heavy'; set: KeptSet }

export default function SetsLine({ project, brief }: { project: Project; /** While there is none, it is only an offer: it waits in "More". */ brief?: boolean }) {
  const said = useS(), { t, many } = said, r = useR(), lang = wsLocale(), places = usePlaces(project.id), sets = useMemo(() => (places === 'loading' ? [] : readSets(places.rows)), [places])
  const [open, setOpen] = useState<Open | null>(null), [all, setAll] = useState(false), [last, setLast] = useState<{ text: string; id: string } | null>(null), [failed, setFailed] = useState(false), box = useRef<HTMLDivElement>(null)
  // One model alone is not a set.
  if (places === 'loading' || (officialStreams(project).length < 2 && !sets.length)) return null
  if (brief && places.ok && !sets.length && !open && !last && !failed) return null
  const tell = async (id: string, set: Partial<FrozenSet>, text: string): Promise<boolean> => { const done = await tellRows(project.id, loadPerson(), 'person', [{ id: setRow(id), kind: 'set', set }]); setFailed(!done); if (done) setLast({ text, id: done }); return !!done }
  /** The button that was pressed is gone with its line: the keyboard goes on from what can be done now. */
  const go = (what: string): void => { requestAnimationFrame(() => box.current?.querySelector<HTMLElement>(`[data-go="${what}"] button`)?.focus()) }
  const files = (s: KeptSet): Heavy[] => s.sides.flatMap((x) => { const d = project.deliveries.find((y) => y.id === x.delivery); return d?.fileId ? [{ s: x.stream, name: sideName(r, project, x.stream), bytes: d.size }] : [] })
  const close = (): void => setOpen(null)
  return (
    <div ref={box} data-testid="project-sets" className="grid gap-x-8 gap-y-3 py-5 border-t border-[var(--border)] sm:grid-cols-[minmax(0,1fr)_auto] items-start">
      <div className="min-w-0"><h3 className="text-[15px] font-medium">{t('Sets that counted')}</h3>{!sets.length && <p className="mt-1 text-[13.5px] text-[var(--text-dim)]">{places.ok ? t('Save what was together on a day, such as a delivery. A new version does not change it.') : t('This browser does not let us read what is kept here. Nothing was lost: close the other tabs of this page and try again.')}</p>}</div>
      {places.ok && <div data-go="new" className="justify-self-start"><Quiet className={tall} onClick={() => setOpen({ is: 'new' })}>{t('Save the set of today')}</Quiet></div>}
      {sets.length > 0 && <ul className="col-span-full min-w-0">{(all ? sets : sets.slice(0, SHOWN)).map((s) => {
        const now = standText({ ...said, r, lang }, project, s), its = files(s)
        return (
          <li key={s.id} data-testid="project-set" className="grid gap-x-8 gap-y-2 py-2 grid-cols-[minmax(0,1fr)_auto] items-center">
            <div className="min-w-0 max-sm:col-span-full text-[14px] [overflow-wrap:anywhere]"><p><span className="font-medium">{s.name}</span> <span className="ml-1.5 text-[13px] text-[var(--text-dim)]">{shortDay(s.day)}</span></p><p className={`mt-0.5 text-[13.5px] ${now.fine ? 'text-[var(--text-dim)]' : ''}`}>{now.text}</p></div>
            <div className="flex gap-2 max-sm:col-span-full"><Quiet className={tall} disabled={!its.length} aria-label={`${t('Open in 3D')}: ${s.name}`} onClick={() => (tooMuch(its) ? setOpen({ is: 'heavy', set: s }) : window.open(togetherUrl(project.id, null, s.id, wsLocale()), '_blank'))}>{t('Open in 3D')}</Quiet>
              <Pop label={s.name} align="end" width={220} button={({ open: on, toggle, ref }) => <button ref={ref} type="button" aria-haspopup="dialog" aria-expanded={on} aria-label={`${t('Change')}: ${s.name}`} onClick={toggle} className="grid place-items-center w-[44px] h-[44px] sm:w-[36px] sm:h-[36px] rounded-[8px] border border-[var(--border)] text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"><MoreHorizontal aria-hidden size={16} /></button>}>
                {(shut) => <div className="py-1.5"><MenuItem onClick={() => { shut(); setOpen({ is: 'name', set: s }) }}>{t('Rename')}</MenuItem><MenuItem onClick={() => { shut(); void tell(s.id, { out: true }, t('“{{name}}” is off the list', { name: s.name })).then((ok) => { if (ok) go('undo') }) }}>{t('Take it off the list')}</MenuItem></div>}
              </Pop></div>
          </li>
        )
      })}</ul>}
      {!all && sets.length > SHOWN && <Quiet className={`${tall} col-span-full justify-self-start`} onClick={() => setAll(true)}>{many('See {{n}} more/See {{n}} more', sets.length - SHOWN)}</Quiet>}
      {/* Always there, or a screen reader does not say what appears in it; empty, it takes no room. */}
      <div role="status" className="col-span-full empty:absolute text-[13.5px]">{failed ? <span className="text-[var(--danger)]">{t('It could not be saved, and nothing changed. Try again.')}</span> : last && <span data-go="undo" className="flex flex-wrap items-center gap-3"><span className="min-w-0 [overflow-wrap:anywhere]">{last.text}</span><Quiet className="!h-[44px] sm:!h-[32px]" onClick={() => void untellRows(project.id, last.id).then((ok) => { setFailed(!ok); if (ok) { setLast(null); go('new') } })}>{t('Undo')}</Quiet></span>}</div>
      {open?.is === 'new' && <SaveSet project={project} onClose={close} onSave={(set) => tell(newId('s'), set, t('“{{name}}” is saved', { name: set.name })).then((ok) => { if (ok) close(); else setFailed(false); return ok })} />}
      {open?.is === 'name' && <NameIt was={open.set.name} onClose={close} onName={(name) => { close(); void tell(open.set.id, { name }, t('It is called “{{name}}” now', { name })) }} />}
      {open?.is === 'heavy' && <HeavySet title={open.set.name} files={files(open.set)} onClose={close} onOpen={(only) => { close(); window.open(togetherUrl(project.id, only, open.set.id, wsLocale()), '_blank') }} />}
    </div>
  )
}

function HeavySet({ title, files, onOpen, onClose }: { title: string; files: readonly Heavy[]; onOpen: (only: string[]) => void; onClose: () => void }) {
  const { t, many } = useS(), tx = useTx(), { sum, picked, list } = useChoose(files)
  return (
    <Dialog title={title} onClose={onClose} footer={<><Quiet className={tall} onClick={onClose}>{tx('Cancel')}</Quiet><Primary className={tall} disabled={!picked.length} onClick={() => onOpen(picked.map((x) => x.s))}>{many('Open {{n}} in 3D/Open {{n}} in 3D', picked.length)}</Primary></>}>
      <p className="text-[14px]">{t('Together they are {{mb}}, and the browser may close the tab. Choose the ones that you need.', { mb: mbText(sum) })}</p>{list}
    </Dialog>
  )
}

function NameIt({ was, onName, onClose }: { was: string; onName: (name: string) => void; onClose: () => void }) {
  const { t } = useS(), tx = useTx(), [v, set] = useState(was), name = cleanName(v), save = (): void => { if (!name) return; if (name === was) onClose(); else onName(name) }
  return (
    <Dialog title={t('Rename')} onClose={onClose} footer={<><Quiet className={tall} onClick={onClose}>{tx('Cancel')}</Quiet><Primary className={tall} disabled={!name} onClick={save}>{t('Save')}</Primary></>}>
      <Field label={t('Name')}><input className={`${inputClass} !h-[44px] sm:!h-[36px]`} value={v} maxLength={120} onFocus={(e) => e.currentTarget.select()} onChange={(e) => set(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) save() }} /></Field>
    </Dialog>
  )
}
