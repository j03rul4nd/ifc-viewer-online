// The issues of one model, one after another in 3D: what a coordination
// meeting does. The newest file of the project opens once; each issue flies to
// its saved view or to its elements. Saving a view adds camera, cuts, picture
// and the element that is selected.

import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { Primary, inputClass } from '../../ui'
import { wsLocale } from '../../i18n'
import { useTeamTx } from '../team/i18n'
import { useJ } from '../projects/strings'
import type { CdeFile } from '../../../../lib/workspace/cde/model'
import { localCdeStore } from '../../../../lib/workspace/cde/store'
import type { BcfViewpoint } from '../../../../types'
import { addView, patchIssue, STATUSES, type Element, type Issue, type Status } from '../../../../lib/workspace/issues/model'
import { changeIssue } from '../../../../lib/workspace/issues/store'
import { useViewer, viewerSrc } from '../../studio/useViewer'
import { statusText } from './shared'

/** BCF pictures are PNG or JPEG; a full-size PNG of the screen is megabytes. */
async function toJpeg(url: string | undefined, paper: string, width = 1280): Promise<string | undefined> {
  if (!url) return undefined
  try {
    const img = new Image(); img.src = url; await img.decode()
    const s = Math.min(1, width / img.width), c = document.createElement('canvas')
    c.width = Math.round(img.width * s); c.height = Math.round(img.height * s)
    // The canvas of the scene can be see-through, and JPEG turns that black.
    const g = c.getContext('2d')!
    g.fillStyle = paper; g.fillRect(0, 0, c.width, c.height)
    g.drawImage(img, 0, 0, c.width, c.height)
    return c.toDataURL('image/jpeg', 0.85)
  } catch { return undefined }
}

/** Plain and light: the model is faded, so what is painted has to stand out. */
// theme-allow-color: goes into the 3D scene and the saved picture, not into the page
const PAPER = '#f4f3f0'

const iconBtn = 'w-10 h-10 sm:w-8 sm:h-8 shrink-0 grid place-items-center rounded-[7px] hover:bg-[var(--surface-2)] disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]'

export default function IssueView({ issues, start, viewpoint, file, me, onClose }: { issues: readonly Issue[]; start: string; viewpoint?: string; file: CdeFile; me: string; onClose: (guid: string) => void }) {
  const tt = useTeamTx(), j = useJ()
  const { frame, ready, send } = useViewer()
  const [guid, setGuid] = useState(start)
  const [state, setState] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  /** The issue that is on screen: until it gets there, a picture would be of the one before. */
  const [shown, setShown] = useState('')
  const picked = useRef<Element | null>(null)
  const at = issues.findIndex((i) => i.guid === guid), i = issues[at]

  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => { if (e.key === 'Escape') onClose(guid) }
    const onMsg = (e: MessageEvent): void => {
      const d = e.data as { source?: string; type?: string; globalId?: string | null; name?: string; ifcType?: string } | null
      if (e.source !== frame.current?.contentWindow || e.origin !== location.origin || d?.source !== 'ifc-validator' || d.type !== 'element-selected') return
      picked.current = d.globalId ? { g: d.globalId, ...(d.name ? { n: d.name } : {}), ...(d.ifcType ? { c: d.ifcType } : {}) } : null
    }
    addEventListener('keydown', onKey); addEventListener('message', onMsg)
    const was = document.body.style.overflow; document.body.style.overflow = 'hidden'
    return () => { removeEventListener('keydown', onKey); removeEventListener('message', onMsg); document.body.style.overflow = was }
  }, [frame, guid, onClose])

  useEffect(() => {
    if (!ready) return
    let live = true
    void (async () => {
      const blob = await localCdeStore.getBlob(file.id)
      const bytes = await blob?.arrayBuffer()
      const r = bytes ? await send('load-bytes', { name: file.name, bytes }, [bytes]) : { ok: false }
      if (r.ok) await send('set-background', { background: PAPER })
      if (live) setState(r.ok ? 'ready' : 'failed')
    })()
    return () => { live = false }
  }, [ready, file, send])

  const show = useCallback(async (x: Issue, vp?: string): Promise<void> => {
    picked.current = null; setMsg('')
    const view = x.viewpoints.find((v) => v.guid === vp) ?? x.viewpoints.find((v) => v.cameraPosition)
    const guids = [...new Set([...(view?.componentGuids ?? []), ...x.elements.map((e) => e.g)])]
    if (!view && !guids.length) { await send('view', { preset: 'iso', scope: 'all', fill: 0.8 }); setMsg(j('No view saved yet. Move to the problem and save the view.')); return }
    const r = await send('set-viewpoint', { viewpoint: { ...(view ?? { guid: 'elements' }), componentGuids: guids } })
    const n = r.data as { found: number; of: number; total?: number } | undefined
    if (!n || !n.of) return
    const said = [n.found < n.of && j('Elements found in this file: {{found}} of {{of}}', { found: n.found, of: n.of }), n.total && j('Only the first {{n}} of {{total}} elements are looked for.', { n: n.of, total: n.total })].filter(Boolean)
    if (said.length) setMsg(said.join(' · '))
  }, [send, j])

  const first = useRef<string | undefined>(viewpoint)
  useEffect(() => {
    if (state !== 'ready') return
    const x = issues.find((y) => y.guid === guid)
    let live = true
    if (x) void show(x, first.current).then(() => { if (live) setShown(guid) })
    first.current = undefined
    return () => { live = false }
    // Only when the issue changes: saving a view must not fly the camera away from it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, guid])

  const keep = async (): Promise<void> => {
    setBusy(true)
    const r = await send('get-viewpoint'), vp = r.data as BcfViewpoint | null | undefined
    let ok = false
    if (r.ok && vp) {
      const picture = await toJpeg(vp.snapshotBase64, PAPER), el = picked.current ?? undefined
      ok = await changeIssue(guid, (x) => addView(x, { ...vp, snapshotBase64: undefined, ...(el ? { componentGuids: [el.g] } : {}) }, el), picture ? { [vp.guid]: picture } : undefined)
    }
    setMsg(ok ? j('View saved in issue #{{n}}.', { n: i?.n ?? '' }) : j('The view could not be saved.')); setBusy(false)
  }
  if (!i) return null
  const go = (d: number): void => { const x = issues[at + d]; if (x) setGuid(x.guid) }
  return (
    <div role="dialog" aria-modal="true" aria-label={`#${i.n} · ${i.title}`} className="fixed inset-0 z-50 flex flex-col bg-[var(--bg)] text-[var(--text)]" data-testid="issue-view">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1.5 px-3 sm:px-4 py-2 border-b border-[var(--border)]">
        <div className="flex items-center gap-1 min-w-0 flex-1 basis-[260px]">
          <button className={iconBtn} disabled={at <= 0} onClick={() => go(-1)} aria-label={j('Previous issue')}><ChevronLeft size={17} aria-hidden /></button>
          <button className={iconBtn} disabled={at >= issues.length - 1} onClick={() => go(1)} aria-label={j('Next issue')}><ChevronRight size={17} aria-hidden /></button>
          <span className="ml-1 text-[12.5px] tabular-nums text-[var(--text-dim)] whitespace-nowrap">{at + 1} / {issues.length}</span>
          <span className="ml-2 truncate text-[14px] font-medium">#{i.n} · {i.title}</span>
        </div>
        <div className="flex items-center gap-2 w-full sm:w-auto">
          <select aria-label={tt('Status')} className={`${inputClass} !w-auto`} value={i.status} onChange={(e) => void changeIssue(guid, (x) => patchIssue(x, { status: e.target.value as Status }, me))}>{STATUSES.map((s) => <option key={s} value={s}>{statusText(tt, s)}</option>)}</select>
          <Primary disabled={state !== 'ready' || shown !== guid || busy} onClick={() => void keep()}>{j('Save this view')}</Primary>
          <button className={`${iconBtn} ml-auto`} onClick={() => onClose(guid)} aria-label={tt('Close')}><X size={17} aria-hidden /></button>
        </div>
        <p role="status" className="basis-full m-0 min-h-[18px] text-[12.5px] text-[var(--text-dim)] truncate">{state === 'loading' ? j('Opening {{name}}…', { name: file.name }) : state === 'ready' && shown !== guid ? j('Opening {{name}}…', { name: `#${i.n}` }) : state === 'failed' ? j('This file could not be opened.') : msg || file.name}</p>
      </div>
      <iframe ref={frame} title={file.name} src={viewerSrc(wsLocale())} className="flex-1 min-h-0 w-full border-0" />
    </div>
  )
}
