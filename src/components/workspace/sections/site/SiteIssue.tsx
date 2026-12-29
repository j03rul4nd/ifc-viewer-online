// From what is seen on the site to somebody who has to put it right: the photo,
// where and when it was, and who. It is an issue like the others, with the photo
// as its first view: it goes in its BCF and in the paper for the client.

import { Suspense, useEffect, useMemo, useState } from 'react'
import { bare, numOf, tagOf } from '../../../../lib/workspace/share/number'
import { coversNow, sayCovers } from '../../../../lib/evidence/covered'
import { isAt } from '../../../../lib/evidence/spots'
import { useEvidence } from '../../../../lib/evidence/store'
import { copyToGive, type Cover } from '../../../../lib/evidence/share'
import type { Camera } from '../../../../lib/evidence/beside'
import { downloadFile, prefersShareSheet, shareOrDownload } from '../../../../lib/share-file'
import { useTogether } from '../../../../lib/workspace/live/together'
import { everybody } from '../all-work/names'
import { useA } from '../all-work/strings'
import { putTold } from '../../../../lib/workspace/first-steps'
import { fullDay } from '../../dates'
import { isOpen, newIssue, patchIssue, type Issue, type SiteSpot } from '../../../../lib/workspace/issues/model'
import { draft, keepDraft } from '../../../../lib/workspace/keep/draft'
import { changeIssues, useIssues } from '../../../../lib/workspace/issues/store'
import type { Project } from '../../../../lib/workspace/projects/model'
import { Field, inputClass, Primary, Quiet } from '../../ui'
import { AssigneeField, dueLabel, goToIssue, PersonField, statusText, usePerson } from '../issues/shared'
import { useJ } from '../projects/strings'
import { messagePath } from '../round/send/message-path'
import { useTeamTx } from '../team/i18n'
import { openWorkspace } from '../MyChecklist'
import Drawn, { type Box } from './Drawn'
import { useS } from './strings'
import { page } from '../../page'

const UsualLine = page(() => import('../all-work/UsualLine'))

const tap = '!h-[44px] sm:!h-[38px]'
const asUrl = (b: Blob): Promise<string> => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => no(r.error); r.readAsDataURL(b) })

/** What was being written, and nobody created. */
interface Left { title: string; who: string; due: string; boxes: Box[] }
const draftOf = (projectId: string, proof: string): string => `site-issue:${projectId}|${proof}`
/** An issue of this photo was left without creating it: it opens again as it was. */
export const halfWritten = (projectId: string, proof: string): boolean => draft<Left>(draftOf(projectId, proof)) !== null
export interface Seen { /** The photo as it is seen now. */ picture: () => Promise<Blob | null>; /** It is the photo itself, and not a look of a panorama: what is covered in it is in its place here too. */ flat?: boolean; spot: SiteSpot; /** "Vestíbulo · Vestíbulo de pago · 12 nov, 00:26". */ where: string; /** What was already written of it: nobody writes it twice. */ title?: string; /** The piece it shows. */ element?: { g: string; n?: string }; /** Where it was taken from, when the model is where the photo thinks. */ camera: Camera | null }

export default function SiteIssue({ project, seen, onClose }: { project: Project; seen: Seen; onClose: () => void }) {
  const { t } = useS(), a = useA(), tt = useTeamTx(), j = useJ(), all = useIssues() ?? [], [me, setMe] = usePerson(), [asked] = useState(!me), { people: company } = useTogether(), known = useMemo(() => everybody(all, me), [all, me, company])
  // What is half written is there after a reload, or after looking at another photo.
  const at = draftOf(project.id, seen.spot.proof), [left] = useState(() => draft<Left>(at))
  const [got] = useState(seen), [raw, setRaw] = useState<{ blob: Blob; url: string; shape: number } | null | 'none'>(null), [boxes, setBoxes] = useState<Box[]>(left?.boxes ?? []), [pointing, setPointing] = useState(true)
  const [title, setTitle] = useState(left?.title ?? (seen.title ?? '').slice(0, 200)), [who, setWho] = useState(left?.who ?? ''), [due, setDue] = useState(left?.due ?? ''), [busy, setBusy] = useState(false), [failed, setFailed] = useState(false), [made, setMade] = useState<{ issue: Issue; blob: Blob | null } | null>(null)
  const [gave, setGave] = useState<'' | 'copied' | 'photo'>('')
  useEffect(() => {
    let live = true, url = ''
    void got.picture().then(async (blob) => {
      if (!blob) { if (live) setRaw('none'); return }
      const b = await createImageBitmap(blob, { imageOrientation: 'from-image' }).catch(() => null); if (!live) { b?.close(); return }
      if (!b) { setRaw('none'); return }
      // What was covered once is covered here: it can be taken off, and nobody has to remember it.
      const had = got.flat ? (await coversNow(project.id).catch(() => null))?.get(got.spot.proof) ?? [] : []; if (!live) { b.close(); return }
      if (had.length) setBoxes((l) => [...had.filter((c) => !l.some((b) => !b.point && b.x0 === c.x0 && b.y0 === c.y0 && b.x1 === c.x1 && b.y1 === c.y1)), ...l])
      url = URL.createObjectURL(blob); setRaw({ blob, url, shape: b.width / b.height }); b.close()
    })
    return () => { live = false; if (url) URL.revokeObjectURL(url) }
  }, [got]) // eslint-disable-line react-hooks/exhaustive-deps

  const own = (seen.title ?? '').slice(0, 200), marked = boxes.some((b) => b.point)
  useEffect(() => { if (!made) keepDraft(at, (title.trim() && title !== own) || who.trim() || due || marked ? { title, who, due, boxes } : null) }, [at, title, own, who, due, boxes, marked, made])

  const create = async (): Promise<void> => {
    setBusy(true); setFailed(false)
    const blob = raw && raw !== 'none' ? await copyToGive(raw.blob, boxes.filter((b) => !b.point), boxes.filter((b) => b.point), 1500) : null, picture = blob ? await asUrl(blob).catch(() => null) : null
    const view = crypto.randomUUID(), c = got.camera, aim = c && c.target.map((v, k) => v - c.eye[k]), far = aim ? Math.hypot(...aim) || 1 : 1
    let issue: Issue | null = null
    // Covered here, it is covered in the photo too: the report of the week took it out bare. One taken off here stays on there.
    const hide = got.flat ? boxes.filter((b) => !b.point) : [], same = (a: Cover, b: Cover): boolean => a.x0 === b.x0 && a.y0 === b.y0 && a.x1 === b.x1 && a.y1 === b.y1
    let safe = true
    if (hide.length) try {
      const had = (await coversNow(project.id)).get(got.spot.proof) ?? [], more = hide.filter((b) => !had.some((c) => same(b, c)))
      if (more.length) safe = await sayCovers(project.id, me, got.spot.proof, [...had, ...more])
    } catch { safe = false }
    const ok = safe && (!blob || !!picture) && await changeIssues((l, next) => {
      issue = newIssue({ title, description: got.where, assignee: who, due: due || null, projectId: project.id, site: { ...got.spot, view }, ...(got.element ? { elements: [got.element] } : {}) }, next(), me)
      if (issue && (picture || c)) issue = { ...issue, viewpoints: [{ guid: view, ...(c && aim ? { cameraPosition: { x: c.eye[0], y: c.eye[1], z: c.eye[2] }, cameraDirection: { x: aim[0] / far, y: aim[1] / far, z: aim[2] / far }, cameraUp: { x: 0, y: 1, z: 0 }, fieldOfView: c.field, ...(raw && raw !== 'none' ? { aspectRatio: raw.shape } : {}) } : {}) }] }
      return { issues: issue ? [...l, issue] : l, ...(picture ? { pictures: { [view]: picture } } : {}) }
    })
    setBusy(false); if (ok && issue) { keepDraft(at, null); setMade({ issue, blob }) } else setFailed(true)
  }

  /** Where nothing can be sent from the page the photo is kept, and its words are not lost without a word. */
  const send = async (blob: Blob, name: string, title: string, text: string): Promise<void> => {
    setGave(''); const how = await shareOrDownload(blob, name, { title, text }); if (how !== 'cancelled') putTold(); if (how !== 'downloaded') return
    setGave(await navigator.clipboard.writeText(text).then(() => 'copied' as const, () => 'photo' as const).catch(() => 'photo' as const))
  }
  if (made) {
    const { issue: i, blob } = made, path = i.assignee && !me.trim().toLowerCase().startsWith(i.assignee.toLowerCase()) ? messagePath(i, project) : null, words = [i.assignee && a('Hello, {{who}}:', { who: i.assignee }), [`${tagOf(i, ' · ')}${i.title}`, i.due && a('For {{day}}', { day: fullDay(i.due) }), i.description && t('Photo: {{where}}', { where: i.description }), project.name].filter(Boolean).join('\n'), i.assignee && a('When it is done, or if something is not clear, answer this message.')].filter(Boolean).join('\n\n'), name = `${tagOf(i, '') || i.title.replace(/[\\/:*?"<>|]/g, ' ').slice(0, 60)}.jpg`
    return (
      <div data-testid="site-issue-made" className="mb-5 max-w-[720px]">
        <p role="status" className="text-[17px] font-medium">{i.assignee ? bare(t('Issue #{{n}} is for {{who}}', { n: numOf(i), who: i.assignee })) : bare(t('Issue #{{n}} is created', { n: numOf(i) }))}</p>
        <p className="mt-1 text-[14px] leading-relaxed text-[var(--text-dim)]">{path && blob && !prefersShareSheet() ? t('The message for {{who}} takes the words and not the photo: send them the photo as well.', { who: i.assignee }) : blob && i.description ? t('It goes with the photo and this: {{where}}.', { where: i.description }) : blob ? t('It keeps the photo.') : i.description ? t('It says: {{where}}.', { where: i.description }) : ''}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {blob && prefersShareSheet() ? <Primary className={tap} onClick={() => void send(blob, name, i.title, words)}>{t('Send the photo and the words')}</Primary> : path && <Primary className={tap} onClick={() => openWorkspace(path)}>{t('Open the message for {{who}}', { who: i.assignee })}</Primary>}
          {blob && !prefersShareSheet() && <Quiet className={tap} onClick={() => downloadFile(blob, name)}>{t('Save the photo')}</Quiet>}
          <Quiet className={tap} onClick={() => goToIssue(i.guid)}>{t('See the issue')}</Quiet><Quiet className={tap} onClick={onClose}>{t('Go on with the photos')}</Quiet>
        </div>
        {blob && prefersShareSheet() && <p className="mt-2 text-[13px] text-[var(--text-dim)]">{t('You choose where to send it from: your messages, your mail… Whoever gets it installs nothing.')}</p>}
        <p role="status" className="empty:hidden mt-2 text-[14px]">{gave === 'copied' ? t('The photo is saved and the words are copied: paste them in your message.') : gave === 'photo' ? t('Only the photo is saved: this browser cannot send the words with it.') : ''}</p>
      </div>
    )
  }
  const tool = (on: boolean, text: string) => <Quiet className={tap} aria-pressed={pointing === on} onClick={() => setPointing(on)}>{text}</Quiet>
  return (
    <form data-testid="site-issue" className="mb-5" onSubmit={(e) => { e.preventDefault(); void create() }}>
      {raw && raw !== 'none' && <>
        <Drawn url={raw.url} alt={got.where} label={t('Photo. With the arrows you move the point; Space marks one corner and then the other; Backspace takes the last one away.')} shape={raw.shape} boxes={boxes} onBoxes={setBoxes} pointing={pointing} />
        <p className="mt-3 text-[15px] font-medium">{pointing ? t('Drag around what is wrong.') : t('Drag over what must not be seen: a face, a number plate.')}</p>
        <div role="group" aria-label={t('What to draw')} className="mt-2 flex flex-wrap gap-2">{tool(true, t('Point at it'))}{tool(false, t('Cover something'))}{boxes.length > 0 && <Quiet className={tap} onClick={() => setBoxes((l) => l.slice(0, -1))}>{t('Take the last one off')}</Quiet>}</div>
      </>}
      {raw === 'none' && <p className="text-[14px] text-[var(--text-dim)]">{t('The picture is not in this browser, so the issue goes without it.')}</p>}
      <div className="mt-5 max-w-[720px] flex flex-col gap-4">
        <Field label={t('What is wrong here?')}><input autoFocus={raw === 'none'} className={inputClass} value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} /></Field>
        <div className="grid gap-4 sm:grid-cols-2"><AssigneeField value={who} people={known} onChange={setWho} tt={tt} /><Field label={dueLabel(tt)}><input type="date" className={inputClass} value={due} onChange={(e) => setDue(e.target.value)} /></Field></div>
        <Suspense fallback={null}><UsualLine className="-mt-2" like={{ projectId: project.id, title }} who={who} day={due} me={me} onWho={setWho} onDay={setDue} /></Suspense>
        {asked && <PersonField me={me} setMe={setMe} />}
        {got.where && <p className="text-[14px] text-[var(--text-dim)]">{t('It will say: {{where}}', { where: got.where })}</p>}
        {failed && <p role="alert" className="text-[14px] text-[var(--danger)]">{j('Not saved: this browser has no storage left. Delete an old project or free some space.')}</p>}
        <div className="flex flex-wrap items-center gap-2"><Primary type="submit" className={tap} disabled={busy || !raw || !title.trim() || !me.trim()}>{t('Create the issue')}</Primary><Quiet className={tap} onClick={() => { keepDraft(at, null); onClose() }}>{t('Leave it')}</Quiet>{(!title.trim() || !me.trim()) && <span className="text-[13.5px] text-[var(--text-dim)]">{!title.trim() ? t('Say what is wrong first') : t('It needs your name')}</span>}</div>
      </div>
    </form>
  )
}

/** The issues that came out of these photos, and the ones they are attached to. */
export function IssuesOf({ proofs = [], projectId, about }: { proofs?: readonly string[]; projectId: string; /** Any other way of being about what is on screen. */ about?: (i: Issue) => boolean }) {
  const { t } = useS(), tt = useTeamTx(), e = useEvidence(about ? undefined : projectId), its = e === 'loading' ? [] : e.proofs.filter((p) => proofs.includes(p.id)), l = (useIssues() ?? []).filter((i) => i.projectId === projectId && (about ? about(i) : (!!i.site && proofs.includes(i.site.proof)) || its.some((p) => isAt(p, 'issue', i.guid))))
  if (!l.length) return null
  return <ul data-testid="site-issues" className="mt-3 m-0 p-0 list-none max-w-[720px]">{l.map((i) => <li key={i.guid}><button type="button" onClick={() => goToIssue(i.guid)} className="min-h-[44px] sm:min-h-[30px] text-left text-[14.5px] rounded-[5px] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)] [overflow-wrap:anywhere]"><span className="text-[var(--accent-text)]">{bare(t('Issue #{{n}}', { n: numOf(i) }))}</span> · {i.title}<span className="text-[var(--text-dim)]"> · {[statusText(tt, i.status), i.assignee].filter(Boolean).join(' · ')}</span></button></li>)}</ul>
}

/** What was mended in the report may still be somebody's work in the list of issues: both are closed from here. */
export function CloseIssues({ proofs, projectId }: { proofs: readonly string[]; projectId: string }) {
  const { t } = useS(), [me] = usePerson(), l = (useIssues() ?? []).filter((i) => i.projectId === projectId && !!i.site && proofs.includes(i.site.proof) && isOpen(i))
  return <>{l.map((i) => <button key={i.guid} type="button" onClick={() => void changeIssues((all) => ({ issues: all.map((x) => (x.guid === i.guid ? patchIssue(x, { status: 'closed' }, me) : x)) }))} className="min-h-[44px] sm:min-h-[24px] text-[var(--accent-text)] hover:underline rounded-[5px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{bare(t('Close issue #{{n}} too', { n: numOf(i) }))}</button>)}</>
}
