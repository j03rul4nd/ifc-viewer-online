// The full copy, in a window: how much it is before it is made, what can be left
// out, in how many files it goes, and what stays out, by its name. Of the whole
// workspace, or of one project to give it to somebody.

import { useEffect, useMemo, useRef, useState } from 'react'
import { fmtBytes } from '../../../../../lib/workspace/cde/model'
import { localDayOf } from '../../../../../lib/site/local-date'
import type { Lacking } from '../../../../../lib/workspace/projects/backup'
import { PART_SIZES, planOf, quickSizes, type Copy, type Left, type Sizes, type Why, type Words } from '../../../../../lib/workspace/projects/copy/parts'
import { collect, SORTS, type Collected } from '../../../../../lib/workspace/projects/copy/things'
import { localCdeStore } from '../../../../../lib/workspace/cde/store'
import { markBackup } from '../../../../../lib/workspace/projects/last-backup'
import { wsLocale } from '../../../i18n'
import { Dialog, Field, fmtInt, inputClass, Primary, Quiet } from '../../../ui'
import { save } from '../RealProjects'
import { lacksText } from './restore'
import { useJ } from '../strings'
import { Names, sortText } from './names'
import { useC, type Ct } from './strings'

/** Longer than this and it is counted again before it is made: another tab may have changed something. */
const FRESH = 60_000
type Row = 'waiting' | number | 'sent' | 'failed'
const whyText = (c: Ct, w: Why): string => (w === 'asked' ? c('Originals of photos, left out by you. The picture goes in.') : w === 'not-here' ? c('Their file is not in this browser any more. If you have it, keep it yourself.') : w === 'too-big' ? c('Too big for a ZIP. Download them one by one.') : c('The browser did not let it be read.'))

export interface FullCopyProps { title: string; /** What it is for, before the numbers. */ children: React.ReactNode; /** One project alone. */ one?: string; /** What to do with it, once it is made. */ after?: string; /** The name of the file, without what it ends in. */ file: string; onClose: () => void }
export default function FullCopy({ title, children, one, file, after, onClose }: FullCopyProps) {
  const c = useC(), j = useJ(), size = (n: number): string => fmtBytes(n, wsLocale())
  const [quick, setQuick] = useState<Sizes | null>(null), [got, setGot] = useState<{ all: Collected; at: number } | null>(null), [light, setLight] = useState(false), [most, setMost] = useState<number>(PART_SIZES[0])
  const [copy, setCopy] = useState<Copy | null>(null), [rows, setRows] = useState<Row[]>([]), [busy, setBusy] = useState(false), [failed, setFailed] = useState(false), live = useRef(true)
  const count = async (): Promise<Collected> => { const all = await collect(localCdeStore, one); if (live.current) setGot({ all, at: Date.now() }); return all }
  useEffect(() => {
    live.current = true
    // The sizes first, that open nothing; then the texts, that have to be read.
    void quickSizes(one).then((s) => { if (live.current) setQuick(s) }).catch(() => undefined).then(count).catch(() => { if (live.current) setFailed(true) })
    return () => { live.current = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [one])
  const words = useMemo<Words>(() => ({
    head: [c('Name'), c('Kind'), c('Size (bytes)'), c('Why it is not in the copy')], sort: Object.fromEntries(SORTS.map((s) => [s, sortText(c, s)])) as Words['sort'],
    why: { asked: whyText(c, 'asked'), 'not-here': whyText(c, 'not-here'), 'too-big': whyText(c, 'too-big'), unread: whyText(c, 'unread') },
    lacking: Object.fromEntries((['projects', 'issues', 'work', 'problems', 'rounds', 'decisions', 'clashes', 'files', 'photos'] as Lacking[]).map((l) => [l, lacksText(j, [l])])) as Words['lacking'], lang: wsLocale(),
  }), [c, j])
  const plan = useMemo(() => copy ?? (got && planOf(got.all, { most, light, words })), [copy, got, most, light, words])

  const nameOf = (p: Copy, part: number): string => `${file} ${localDayOf(p.at)}${p.parts.length > 1 ? ` ${part}-${p.parts.length}` : ''}.zip`
  const put = (i: number, r: Row): void => { if (live.current) setRows((l) => l.map((x, k) => (k === i ? r : x))) }
  const make = async (p: Copy, i: number): Promise<boolean> => {
    let said = -1; put(i, 0)
    try { save(nameOf(p, i + 1), await p.make(i + 1, (f) => { const n = Math.floor(f * 100); if (n > said) { said = n; put(i, n) } }), 'application/zip'); put(i, 'sent'); return true } catch { put(i, 'failed'); return false }
  }
  const start = async (): Promise<void> => {
    setBusy(true); setFailed(false)
    try {
      const all = got && Date.now() - got.at < FRESH ? got.all : await count(), p = planOf(all, { most, light, words }); let whole = true
      if (!live.current) return
      setRows(p.parts.map(() => 'waiting')); setCopy(p)
      // One after another: two at once would need twice the room.
      for (let i = 0; i < p.parts.length && live.current; i++) whole = (await make(p, i)) && whole
      if (whole && live.current && !one && !p.missing.length) markBackup(p.at)
    } catch { if (live.current) setFailed(true) }
    if (live.current) setBusy(false)
  }
  const again = async (i: number): Promise<void> => { if (!copy) return; setBusy(true); const ok = await make(copy, i); if (!live.current) return; setBusy(false); if (ok && !one && !copy.missing.length && rows.every((r, k) => k === i || r === 'sent')) markBackup(copy.at) }

  const sizes = plan?.sizes ?? quick, shown = sizes && { ...sizes.by, photo: { n: sizes.by.photo.n, bytes: sizes.by.photo.bytes - (light ? sizes.spare.bytes : 0) } }, files = sizes ? sizes.bytes - (light ? sizes.spare.bytes : 0) : 0
  const left = plan?.left.filter((l) => l.why !== 'unread') ?? [], big = plan?.parts.flatMap((p) => p.big ?? [])[0], done = !!copy && !busy
  return (
    <Dialog title={title} onClose={onClose} footer={copy
      ? <Primary disabled={busy} onClick={onClose}>{busy ? c('Making the copy…') : c('Close')}</Primary>
      : <><Quiet onClick={onClose}>{c('Cancel')}</Quiet><Primary disabled={busy} onClick={() => void start()}>{busy ? c('Making the copy…') : c('Make the copy')}</Primary></>}>
      {!copy && children}
      {!copy && <table className="w-full text-[14px]" data-testid="copy-sizes">
        <caption className="sr-only">{c('What goes in the copy')}</caption>
        <tbody>
          {(['model', 'photo', 'document', 'heavy'] as const).filter((s) => !shown || shown[s].n > 0).map((s) => <Size key={s} name={sortText(c, s)} n={shown ? fmtInt(shown[s].n) : ''} size={shown ? size(shown[s].bytes) : '…'} />)}
          <Size name={c('Everything else')} hint={c('What you have written, the issues, the comparisons and the rules.')} n="" size={plan ? size(Math.max(0, plan.bytes - files)) : c('adding up…')} />
          <Size strong name={c('Total')} n="" size={plan ? size(plan.bytes) : c('adding up…')} />
        </tbody>
      </table>}
      {!copy && !!sizes?.spare.n && <label className="mt-4 flex items-start gap-2.5 min-h-[var(--tap,0px)] text-[14px] cursor-pointer"><input type="checkbox" checked={light} disabled={busy} onChange={(e) => setLight(e.target.checked)} className="mt-1 w-4 h-4 shrink-0 accent-[var(--accent)]" /><span>{c('Without the originals of the photos')}<span className="block text-[13px] text-[var(--text-dim)]">{c('Photos: {{n}}. The copy is {{size}} smaller. The picture you see here goes in anyway.', { n: fmtInt(sizes.spare.n), size: size(sizes.spare.bytes) })}</span></span></label>}
      {!copy && !!shown?.photo.n && <p data-testid="copy-bare" className="mt-4 text-[14px]">{c('The photos go as they were taken, also what you covered in them. This copy is for you, not for a client.')}</p>}
      {!copy && files > PART_SIZES[2] && <Field label={c('Size of each file')} className="mt-4"><select value={most} disabled={busy} onChange={(e) => setMost(Number(e.target.value))} className={inputClass}>{PART_SIZES.map((n, i) => <option key={n} value={n}>{i ? c('Up to {{size}} each', { size: n >= 1e9 ? `${fmtInt(n / 1e9)} GB` : `${fmtInt(n / 1e6)} MB` }) : c('As few files as possible')}</option>)}</select></Field>}
      {!copy && plan && plan.parts.length > 1 && <p role="status" className="mt-3 text-[14px]">{c('It goes in {{n}} files. Keep them all: together they are the copy.', { n: fmtInt(plan.parts.length) })}{big && ` ${c('{{name}} is bigger than that and goes in a file of its own.', { name: big })}`}</p>}
      {copy && <ul data-testid="copy-parts">{copy.parts.map((p, i) => { const r = rows[i]; return (
        <li key={p.part} className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 border-b border-[var(--border)] text-[14px]">
          <span className="flex-1 min-w-[180px]"><span className="block [overflow-wrap:anywhere]">{copy.parts.length > 1 ? c('File {{n}} of {{of}}', { n: p.part, of: copy.parts.length }) : nameOf(copy, 1)}</span><span role="status" className={`block text-[13px] ${r === 'failed' ? 'text-[var(--danger)]' : 'text-[var(--text-dim)]'}`}>{size(p.size)} · {r === 'waiting' ? c('waiting') : r === 'sent' ? c('sent to your downloads') : r === 'failed' ? c('could not be made') : `${r} %`}</span></span>
          {(r === 'sent' || r === 'failed') && <Quiet disabled={busy} onClick={() => void again(i)}>{c('Save it again')}</Quiet>}
        </li>) })}</ul>}
      {done && <p role="status" className="mt-3 text-[14px]">{c('Look in your downloads. If the browser asks to save several files, say yes. If one is not there, save it again here before closing.')}</p>}
      {done && after && <p className="mt-3 text-[14px]">{after}</p>}
      {!!plan?.missing.length && <p role="alert" className="mt-3 text-[14px] text-[var(--danger)]">{c('This browser has not let us read {{list}}: they are not in this copy. Keep the copies you had.', { list: lacksText(j, plan.missing) })}</p>}
      {left.length > 0 && <section className="mt-4" data-testid="copy-left">
        <h3 className="text-[14px] font-medium">{c('What stays out: {{n}}', { n: fmtInt(left.length) })}</h3>
        {(['too-big', 'not-here', 'asked'] as const).map((w) => { const l: Left[] = left.filter((x) => x.why === w); return l.length > 0 && <div key={w} className="mt-2"><p className="text-[13px]">{whyText(c, w)}</p><Names of={l} open={w !== 'asked' && l.length < 6} /></div> })}
        <p className="mt-2 text-[13px] text-[var(--text-dim)]">{c('The same list is in the copy, in left.csv.')}</p>
      </section>}
      {failed && <p role="alert" className="mt-3 text-[14px] text-[var(--danger)]">{c('The copy could not be prepared. Nothing changed. Try again.')}</p>}
    </Dialog>
  )
}

function Size({ name, hint, n, size, strong }: { name: string; hint?: string; n: string; size: string; strong?: boolean }) {
  return (
    <tr className={`border-b border-[var(--border)] last:border-0 ${strong ? 'font-medium' : ''}`}>
      <th scope="row" className="py-2 pr-3 text-left align-top font-[inherit]">{name}{hint && <span className="block text-[13px] font-normal text-[var(--text-dim)]">{hint}</span>}</th>
      <td className="py-2 pr-3 text-right align-top tabular-nums text-[var(--text-dim)]">{n}</td>
      <td className="py-2 text-right align-top tabular-nums whitespace-nowrap">{size}</td>
    </tr>
  )
}
