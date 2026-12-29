// The files of one place: a version, a piece, an issue, a zone or a day. The
// same piece of screen in all of them: the list, one button, dropping and
// pasting. Nothing here is asked twice, and all of it can be undone.

import { inCompany } from '../../../lib/workspace/share/number'
import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Box, FileArchive, FileText, Film, Image as Picture, Mail, Map as Plan, Paperclip, Table2 } from 'lucide-react'
import { isPaper, putBack, useEvidence } from '../../../lib/evidence/store'
import { attachedTo, lookOf, newestOf, opensAs, spotsOf, type Look, type Spot } from '../../../lib/evidence/spots'
import type { Proof } from '../../../lib/evidence/types'
import { fmtBytes } from '../../../lib/workspace/cde/model'
import { loadPerson } from '../../../lib/workspace/projects/gate'
import More from '../clean/More'
import { shortDay } from '../dates'
import { wsLocale } from '../i18n'
import { MenuItem } from '../Pop'
import { sitePath } from '../sections/site/path'
import { Quiet } from '../ui'
import Thumb, { usePicture } from '../sections/site/Thumb'
import { bring, forget, useBringing } from './bring'
import { page } from '../page'
import { downloadCovered, downloadFile, openFile } from './open'
import { useCovers } from '../../../lib/evidence/covered'
import { atText, looksHere } from './look-here'
import { CameBack } from '../together/TookBack'
import SameAsk from './SameAsk'
import { useF, type Ft } from './strings'

const ICON: Record<Look, typeof Box> = { picture: Picture, table: Table2, pdf: FileText, model: Box, video: Film, zip: FileArchive, mail: Mail, other: FileText }
const link = 'text-left text-[var(--accent-text)] hover:underline underline-offset-2 rounded-[4px] [overflow-wrap:anywhere] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'
const dim = 'text-[var(--text-dim)]'

const LookAt = page(() => import('./Look')), PickPaper = page(() => import('./PickPaper'))

/** Pasting goes to the last one that opened: the window on top of the page. */
const pasting: Array<(files: File[]) => void> = []
function onPaste(e: ClipboardEvent): void {
  const files = [...(e.clipboardData?.files ?? [])], to = pasting[pasting.length - 1]
  // With text too, it is text that somebody writes: Word and Excel put a picture beside what is copied.
  if (!files.length || !to || e.defaultPrevented || e.clipboardData?.types.includes('text/plain')) return
  e.preventDefault(); e.stopImmediatePropagation(); to(files)
}

function Small({ id }: { id: string }) { const url = usePicture(id, 'original'); return url ? <img src={url} alt="" loading="lazy" className="w-full h-full object-cover" /> : <Picture size={18} strokeWidth={1.7} /> }
export function FileIcon({ p, size = 40 }: { p: Pick<Proof, 'id' | 'name' | 'kind' | 'kept' | 'bytes'>; size?: number }) {
  const look = lookOf(p.name), I = p.kind === 'scan' ? Plan : ICON[look]
  // A small picture is seen. An SVG never is: it is only a file (spots.ts, opensAs).
  const own = p.kind === 'document' && look === 'picture' && !!opensAs(p.name) && p.bytes < 6e6
  return <span aria-hidden className="shrink-0 grid place-items-center overflow-hidden rounded-[7px] bg-[var(--surface-2)] text-[var(--text-dim)]" style={{ width: size, height: size }}>{p.kind !== 'document' && p.kept.work ? <Thumb id={p.id} alt="" turn={0} /> : own ? <Small id={p.id} /> : <I size={18} strokeWidth={1.7} />}</span>
}

/** What could not be kept, by its name. */
export function wrongText(f: Ft, b: { big: string[]; noRoom: string[]; broken: string[]; empty: string[] }): string[] {
  const l = (n: string[]): string => n.slice(0, 4).join(', ') + (n.length > 4 ? ` (+${n.length - 4})` : '')
  return [b.noRoom.length && f('There is no room left in this browser for: {{names}}.', { names: l(b.noRoom) }), b.big.length && f('Larger than 1 GB, and not kept: {{names}}.', { names: l(b.big) }), b.broken.length && f('Could not be read: {{names}}.', { names: l(b.broken) }), b.empty.length && f('Empty, or a folder: {{names}}.', { names: l(b.empty) })].filter((x): x is string => !!x)
}

/** A photo has its page with those of the site: among the documents it is not. */
export const pageOf = (projectId: string, p: Pick<Proof, 'id' | 'kind'>): string => (isPaper(p) ? `projects/${projectId}?tab=documents&doc=${encodeURIComponent(p.id)}` : `${sitePath(projectId)}?photo=${encodeURIComponent(p.id)}`)

export default function Attached({ projectId, spot, level = 3, quiet = false, onAll }: { projectId: string; spot: Spot; /** Of its title, for who listens to the page. */ level?: 2 | 3; /** In a card: with nothing in it, only the button. */ quiet?: boolean; /** Opens the page of one of them, where all it is on is said. */ onAll?: (path: string) => void }) {
  const f = useF(), lang = wsLocale(), all = useEvidence(projectId), going = useBringing(projectId, spot), [el, setEl] = useState<HTMLElement | null>(null), input = useRef<HTMLInputElement>(null)
  const [over, setOver] = useState(false), [said, setSaid] = useState<{ text: string; undo?: () => Promise<boolean> } | null>(null), [bad, setBad] = useState(''), [looking, setLooking] = useState<string | null>(null), [picking, setPicking] = useState(false)
  const key = `${spot.to}|${spot.id}`, latest = useRef<(files: File[]) => void>(() => undefined)
  latest.current = (files) => { setSaid(null); setBad(''); bring(projectId, spot, files) }

  useEffect(() => {
    // Not while it is being read: there is nothing on the page yet.
    if (!el) return
    // The whole window of the issue takes them, not only this corner of it.
    const host = el.closest<HTMLElement>('[data-attach-host], [role="dialog"]') ?? el
    const has = (e: DragEvent): boolean => !!e.dataTransfer?.types.includes('Files')
    const on = (e: DragEvent): void => { if (!has(e) || e.defaultPrevented) return; e.preventDefault(); e.stopPropagation(); setOver(true) }
    const off = (e: DragEvent): void => { if (!host.contains(e.relatedTarget as Node | null)) setOver(false) }
    const drop = (e: DragEvent): void => { if (!has(e) || e.defaultPrevented) return; e.preventDefault(); e.stopPropagation(); setOver(false); latest.current([...(e.dataTransfer?.files ?? [])]) }
    host.addEventListener('dragover', on); host.addEventListener('dragleave', off); host.addEventListener('drop', drop)
    const paste = (files: File[]): void => latest.current(files)
    if (!pasting.length) addEventListener('paste', onPaste, true)
    pasting.push(paste)
    return () => {
      host.removeEventListener('dragover', on); host.removeEventListener('dragleave', off); host.removeEventListener('drop', drop)
      pasting.splice(pasting.indexOf(paste), 1); if (!pasting.length) removeEventListener('paste', onPaste, true)
    }
  }, [el])
  // Read once: opened again tomorrow, "2 files attached" and its undo would be of nothing that is seen.
  useEffect(() => { setSaid(null); setBad(''); return () => forget(projectId, spot) }, [key, projectId]) // eslint-disable-line react-hooks/exhaustive-deps -- the key is the place

  const act = useCallback(async (what: Promise<{ text: string; undo?: () => Promise<boolean> } | null>): Promise<void> => { setBad(''); forget(projectId, spot); const r = await what.catch(() => null); if (r) setSaid(r); else setBad(f('It could not be saved, and nothing changed. Try again.')) }, [f, key, projectId]) // eslint-disable-line react-hooks/exhaustive-deps -- the key is the place
  const covers = useCovers(projectId)
  if (all === 'loading') return null
  const every = [...all.papers, ...all.proofs], mine = attachedTo(every, spot.to, spot.id), me = loadPerson(), got = going && !going.busy ? going.got : null
  const attach = (): Promise<typeof import('../../../lib/evidence/attach')> => import('../../../lib/evidence/attach')
  const off = (p: Proof) => act(attach().then((m) => m.takeOff(projectId, p.id, spot)).then((at) => (at ? { text: p.kind === 'photo' ? f('{{name}} is not here any more. It stays with the photos of the project.', { name: p.name }) : f('{{name}} is not here any more. It stays in the documents of the project.', { name: p.name }), undo: () => putBack(projectId, p.id, at) } : null)))
  const swap = (old: Proof, now: Proof) => act(attach().then(async (m) => {
    const added = await m.link(projectId, me, [now.id], spot); if (added === null) return null
    const at = await m.takeOff(projectId, old.id, spot); if (!at) return null
    return { text: f('Here is {{name}} now.', { name: now.name }), undo: async () => (await putBack(projectId, old.id, at)) && (added === '' || (await import('../../../lib/evidence/store')).unsay(projectId, added)) }
  }))
  const undoGot = (): void => { if (!got) return; void attach().then((m) => m.undoBrought(projectId, got)).then((ok) => { if (ok) { forget(projectId, spot); setSaid(null) } else setBad(f('It could not be saved, and nothing changed. Try again.')) }) }
  const see = async (p: Proof, how: typeof openFile): Promise<void> => { setBad(''); const is = await how(p).catch((): 'gone' | null => (how === downloadFile ? 'gone' : null)); if (!is) setBad(f('What is covered could not be painted over, so nothing was downloaded.')); else if (is === 'gone') setBad(f('The file itself is not in this browser: only what is written of it.')); else if (is === 'saved' && how === openFile) setSaid({ text: f('It cannot be seen in a browser, so it was downloaded: {{name}}.', { name: p.name }) }) }
  const open = (p: Proof): void => { if (looksHere(p)) setLooking(p.id); else void see(p, openFile) }, looked = looking && every.find((p) => p.id === looking)
  const Title = `h${level}` as 'h2' | 'h3', wrong = got ? wrongText(f, got) : [], n = got?.ids.length ?? 0

  return (
    <section ref={setEl} data-testid="attached" data-n={mine.length} className={`rounded-[10px] ${over ? 'outline outline-2 outline-dashed outline-offset-4 outline-[var(--accent)]' : ''}`}>
      {(!quiet || mine.length > 0) && <Title className="text-[13px] font-medium text-[var(--text-dim)]">{f('Files')}{mine.length > 0 && ` (${mine.length})`}</Title>}
      {mine.length > 0 && <ul className="mt-1 m-0 p-0 list-none">{mine.map((p) => {
        const newer = newestOf(every, p.id), here = newer && mine.includes(newer)
        return (
          <li key={p.id} data-testid="attached-file" className="py-1.5 border-b border-[var(--border-subtle)] last:border-b-0">
            <div className="flex items-center gap-2.5">
              <div className="relative flex-1 min-w-0 flex items-center gap-2.5"><FileIcon p={p} /><div className="min-w-0">
                <button type="button" onClick={() => open(p)} className={`${link} text-[14px] min-h-[28px] after:absolute after:inset-0 after:content-['']`}>{p.name}</button>
                <span className={`block text-[12.5px] ${dim}`}>{[atText(f, spotsOf(p).find((s) => s.to === spot.to && s.id === spot.id)?.at), fmtBytes(p.bytes, lang), shortDay(p.addedAt), p.by.trim()].filter(Boolean).join(' · ')}</span>
              </div></div>
              <More width={230}>{(close) => { const at = (g: () => void) => () => { close(); g() }; return <>
                {covers.of(p.id).length ? <>
                  <MenuItem onClick={at(() => void see(p, downloadCovered))}>{f('Download')}<span className={`block text-[12px] ${dim}`}>{f('With what is covered painted over.')}</span></MenuItem>
                  <MenuItem onClick={at(() => void see(p, downloadFile))}>{f('Download the original')}<span data-testid="original-shows" className={`block text-[12px] ${dim}`}>{f('It shows what is covered, and can say where it was taken and with which camera.')}</span></MenuItem>
                </> : <MenuItem onClick={at(() => void see(p, downloadCovered))}>{f('Download')}</MenuItem>}
                {onAll && <MenuItem onClick={at(() => onAll(pageOf(projectId, p)))}>{f('Where else it is')}</MenuItem>}
                <MenuItem onClick={at(() => void off(p))}>{f('Take it off here')}</MenuItem>
              </> }}</More>
            </div>
            {newer && !here && <p data-testid="attached-newer" className="mt-1 ml-[50px] text-[13px] flex flex-wrap items-center gap-x-3 gap-y-1"><span>{f('There is a newer one:')} <button type="button" className={link} onClick={() => open(newer)}>{newer.name}</button></span><Quiet onClick={() => void swap(p, newer)}>{f('Put the new one here')}</Quiet></p>}
            {newer && here && <p data-testid="attached-older" className={`mt-0.5 ml-[50px] text-[12.5px] ${dim}`}>{f('Older version')} · {f('There is a newer one:')} {newer.name}</p>}
            <CameBack id={p.id} className="mt-0.5 ml-[50px]" />
            <SameAsk projectId={projectId} every={every} p={p} act={act} className="mt-1 ml-[50px]" />
          </li>
        )
      })}</ul>}
      {picking && <Suspense fallback={null}><PickPaper papers={all.papers} here={mine} onClose={() => setPicking(false)} onPick={(p) => { setPicking(false); void act(attach().then((m) => m.link(projectId, me, [p.id], spot)).then((id) => (id === null ? null : { text: f('{{name}} is attached here.', { name: p.name }), ...(id ? { undo: async () => (await import('../../../lib/evidence/store')).unsay(projectId, id) } : {}) }))) }} /></Suspense>}
      {looked && <Suspense fallback={null}><LookAt projectId={projectId} p={looked} spot={spot} all={every} onClose={() => setLooking(null)} /></Suspense>}
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => input.current?.click()}><Paperclip aria-hidden size={14} />{f('Attach files')}</Quiet>
        {all.papers.length > 0 && <Quiet className="!h-[44px] sm:!h-[34px]" onClick={() => setPicking(true)}>{f('One of the project')}</Quiet>}
        {!mine.length && !quiet && !going && <span className={`text-[13px] ${dim}`}>{inCompany(projectId) ? f('Or drop them here, or paste them. Your company gets them with the project.') : f('Or drop them here, or paste them. They stay in this browser.')}</span>}
        <input ref={input} type="file" multiple className="sr-only" tabIndex={-1} aria-hidden data-testid="attach-input" onChange={(e) => { const l = [...(e.target.files ?? [])]; e.target.value = ''; latest.current(l) }} />
      </div>
      <div role="status" className="text-[13px]">
        {going?.busy && <p data-testid="attach-busy" className={`mt-1.5 ${dim}`}>{f('Keeping them: {{n}} of {{of}}', { n: Math.min(going.done + 1, going.of), of: going.of })}</p>}
        {got && n > 0 && <p data-testid="attach-done" className="mt-1.5 flex flex-wrap items-center gap-x-3">{n === 1 ? f('1 file attached.') : f('{{n}} files attached.', { n })}<button type="button" className={`${link} min-h-[44px] sm:min-h-[28px]`} onClick={undoGot}>{f('Undo')}</button></p>}
        {said && <p data-testid="attach-said" className="mt-1.5 flex flex-wrap items-center gap-x-3"><span className="[overflow-wrap:anywhere]">{said.text}</span>{said.undo && <button type="button" className={`${link} min-h-[44px] sm:min-h-[28px]`} onClick={() => { const u = said.undo!; void u().then((ok) => { if (ok) setSaid(null); else setBad(f('It could not be saved, and nothing changed. Try again.')) }) }}>{f('Undo')}</button>}</p>}
      </div>
      {(bad || wrong.length > 0 || got?.loose || going?.failed) && <div role="alert" className="mt-1.5 text-[13px] text-[var(--danger)] [overflow-wrap:anywhere]">
        {going?.failed && <p>{f('Something failed while keeping them. Attach them again: nothing is kept twice.')}</p>}{got?.loose && <p>{f('The files are kept in the project, but not here. Attach them again.')}</p>}{wrong.map((x) => <p key={x}>{x}</p>)}{bad && <p>{bad}</p>}
      </div>}
    </section>
  )
}
