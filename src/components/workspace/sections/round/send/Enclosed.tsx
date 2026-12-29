// The photos and the files of what is in a message: they do not go in it, and
// here it is said and they are given in one press. On a phone they go with the
// words to the app that is chosen; where that cannot be, they are saved to be
// attached by hand. Nobody here knows whether they arrive, and it is not said.

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useCovers } from '../../../../../lib/evidence/covered'
import { onEvidence } from '../../../../../lib/evidence/store'
import { canShareFiles, prefersShareSheet, shareOrDownloadAll } from '../../../../../lib/share-file'
import { picturesToSee } from '../../../../../lib/workspace/issues/given'
import { outsideOf, readyOf, saysWhere, type Outside, type Thing } from '../../../../../lib/workspace/round-send/files'
import { loadPerson } from '../../../../../lib/workspace/projects/gate'
import { and } from '../../../../../lib/workspace/round-send/strings'
import { Quiet, fmtInt } from '../../../ui'
import CoverPhoto, { Covered } from '../../site/CoverPhoto'
import Failed from '../Failed'
import { useS } from './strings'

const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]', FEW = 6

/** Null while it is looked for. */
export function useOutside(things: readonly Thing[]): Outside[] | null {
  const key = things.map((t) => `${t.projectId}|${t.to}|${t.id}|${t.issue?.site?.view ?? ''}`).join(), homes = [...new Set(things.map((t) => t.projectId).filter(Boolean))].join(), [got, setGot] = useState<{ key: string; l: Outside[] } | null>(null), [turn, setTurn] = useState(0)
  // One attached meanwhile, in this window or in another, is one more that does not go.
  useEffect(() => { const off = homes.split(',').filter(Boolean).map((id) => onEvidence(id, () => setTurn((n) => n + 1))); return () => off.forEach((f) => f()) }, [homes])
  useEffect(() => { let live = true; void outsideOf(things).catch(() => []).then((l) => { if (live) setGot({ key, l }) }); return () => { live = false } }, [key, turn]) // eslint-disable-line react-hooks/exhaustive-deps -- the key says which things they are
  return got?.key === key ? got.l : null
}

/** As it goes, and a press to cover a face in it. */
function Photo({ o, onCover, turn }: { o: Outside; onCover: () => void; turn: number }) {
  const { s } = useS(), covers = useCovers(o.projectId).of(o.proof ?? ''), [url, setUrl] = useState(''), view = o.issue?.site?.view
  useEffect(() => { if (!o.issue || !view) return; let live = true; void picturesToSee([o.issue]).then((l) => { if (live) setUrl(l[view] ?? '') }, () => undefined); return () => { live = false } }, [view, covers.length, turn]) // eslint-disable-line react-hooks/exhaustive-deps
  const inside = view ? (url ? <img src={url} alt="" className="w-full h-full object-cover" /> : <span className="block w-full h-full bg-[var(--surface-2)]" />) : <Covered id={o.proof!} covers={covers} />, box = 'block w-[84px] h-[63px] overflow-hidden rounded-[8px] border border-[var(--border)]'
  return o.proof ? <button type="button" onClick={onCover} aria-label={s('Cover something in {{name}}', { name: o.name })} className={`${box} ${ring}`}>{inside}</button> : <span className={box}>{inside}</span>
}
function Cover({ o, onDone, onClose }: { o: Outside; onDone: () => void; onClose: () => void }) {
  const c = useCovers(o.projectId)
  return <CoverPhoto id={o.proof!} covers={c.of(o.proof!)} onCovers={(l) => c.put(o.proof!, loadPerson(), l).then((ok) => { if (ok) onDone(); return ok })} onClose={onClose} />
}

export default function Enclosed({ items, who, text, onTaken, className = '' }: { items: readonly Outside[] | null; who: string; /** The whole message, as it is now. */ text: () => string; /** The words left with them. */ onTaken?: () => void; className?: string }) {
  const { s, lang } = useS(), [all, setAll] = useState(false), [covering, setCovering] = useState<Outside | null>(null), [turn, setTurn] = useState(0), [ready, setReady] = useState<Awaited<ReturnType<typeof readyOf>> | null>(null), [busy, setBusy] = useState(false), [told, setTold] = useState<{ how: 'saved' | 'given'; names: string[]; words: boolean } | null>(null), [missing, setMissing] = useState<string[]>([])
  const l = useMemo(() => items ?? [], [items]), key = l.map((o) => o.key).join(), photos = l.filter((o) => o.photo), files = l.length - photos.length, touch = prefersShareSheet(), direct = !!ready && canShareFiles(ready.files)
  // A phone opens its list of apps only at once after the press: they are made before it.
  useEffect(() => { setReady(null); setTold(null); setMissing([]); if (!touch || !l.length) return; let live = true; void readyOf(l).then((r) => { if (live) { setReady(r); setMissing(r.missing) } }, () => { if (live) { setReady({ files: [], missing: [] }); setMissing(l.map((o) => o.name)) } }); return () => { live = false } }, [key, turn, touch]) // eslint-disable-line react-hooks/exhaustive-deps -- the key says which ones they are
  const said = useRef<HTMLParagraphElement>(null); useEffect(() => { if (told) said.current?.scrollIntoView?.({ block: 'nearest' }) }, [told])
  const give = useCallback(async (): Promise<void> => {
    setBusy(true); setTold(null)
    try {
      const words = text()
      // Not waited for: the press would be spent before the list of apps opens.
      const copied = direct ? navigator.clipboard?.writeText(words).then(() => true, () => false) ?? Promise.resolve(false) : Promise.resolve(false)
      const r = ready ?? await readyOf(l), how = r.files.length ? await shareOrDownloadAll(r.files, { text: words }) : 'cancelled'; setMissing(r.missing)
      if (how !== 'cancelled') { setTold({ how: how === 'shared' ? 'given' : 'saved', names: r.files.map((f) => f.name), words: await copied }); if (how === 'shared') onTaken?.() }
    } catch { setMissing(l.map((o) => o.name)) } finally { setBusy(false) }
  }, [ready, l, direct, text, onTaken])
  if (!l.length) return null
  const n = photos.length, what = and([n === 1 ? s('1 photo') : n > 1 && s('{{n}} photos', { n: fmtInt(n) }), files === 1 ? s('1 file') : files > 1 && s('{{n}} files', { n: fmtInt(files) })].filter((x): x is string => !!x), lang)
  const act = touch && (!ready || direct) ? (files ? s('Send the files and the words') : n === 1 ? s('Send the photo and the words') : s('Send the photos and the words')) : files ? s('Save the files') : n === 1 ? s('Save the photo') : s('Save the photos')
  const listed = (x: readonly string[]): string => x.slice(0, 4).join(', ') + (x.length > 4 ? '…' : ''), whole = l.filter(saysWhere).map((o) => o.name), dim = 'text-[13px] text-[var(--text-dim)]'
  return (
    <section data-testid="enclosed" className={`rounded-[10px] border border-[var(--border)] px-4 py-3 text-[14px] ${className}`}>
      <p className="font-medium">{s('It does not go in the message: {{what}}.', { what })}</p>
      {n > 0 && <><p className={`mt-1 ${dim}`}>{s('Look at the photos before you send them: people can be recognised. Press one to cover a face or a number plate.')} {s('They go without their place and without the data of the phone.')}</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">{(all ? photos : photos.slice(0, FEW)).map((o) => <Photo key={o.key} o={o} turn={turn} onCover={() => setCovering(o)} />)}{!all && n > FEW && <Quiet className="!h-[44px]" onClick={() => setAll(true)}>{s('See all of them ({{n}})', { n: fmtInt(n) })}</Quiet>}</div></>}
      {whole.length > 0 && <p className={`mt-2 ${dim} [overflow-wrap:anywhere]`}>{s('It goes as it is, and it can say where it was recorded: {{list}}.', { list: listed(whole) })}</p>}
      <Quiet className="mt-3 !h-[44px] sm:!h-[34px]" disabled={busy || (touch && !ready) || (!!ready && !ready.files.length)} onClick={() => void give()}>{act}</Quiet>
      <p ref={said} role="status" className="scroll-mt-[60px] scroll-mb-[80px] sm:scroll-mb-4 mt-2 empty:hidden text-[13.5px] [overflow-wrap:anywhere]">{told ? told.how === 'saved' ? s('Saved on this device: {{list}}. Attach it yourself to the message for {{who}}.', { list: listed(told.names), who }) : `${s('The app you chose has it now. Whether it arrives is not known here.')}${told.words ? ` ${s('The words are copied too: paste them if that app left them out.')}` : ''}` : touch && !ready ? s('Getting it ready…') : ''}</p>
      {missing.length > 0 && <Failed className="mt-2 text-[13.5px]">{s('This one does not go: it is not in this browser, or it could not be made ready: {{list}}.', { list: listed(missing) })}</Failed>}
      {covering && <Cover o={covering} onDone={() => setTurn((x) => x + 1)} onClose={() => setCovering(null)} />}
    </section>
  )
}
