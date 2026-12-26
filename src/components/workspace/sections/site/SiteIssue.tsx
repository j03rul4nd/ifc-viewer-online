// From what is seen on the site to somebody who has to put it right: the photo,
// where and when it was, and who. It is an issue like the others, with the photo
// as its first view: it goes in its BCF and in the paper for the client.

import { useEffect, useState } from 'react'
import { copyToGive } from '../../../../lib/evidence/share'
import type { Camera } from '../../../../lib/evidence/beside'
import { downloadFile, prefersShareSheet, shareOrDownload } from '../../../../lib/share-file'
import { isOpen, newIssue, patchIssue, people, type Issue, type SiteSpot } from '../../../../lib/workspace/issues/model'
import { changeIssues, useIssues } from '../../../../lib/workspace/issues/store'
import type { Project } from '../../../../lib/workspace/projects/model'
import { Field, inputClass, Primary, Quiet } from '../../ui'
import { AssigneeField, goToIssue, PersonField, statusText, usePerson } from '../issues/shared'
import { useJ } from '../projects/strings'
import { messagePath } from '../round/send/message-path'
import { useTeamTx } from '../team/i18n'
import { openWorkspace } from '../MyChecklist'
import Drawn, { type Box } from './Drawn'
import { useS } from './strings'

const tap = '!h-[44px] sm:!h-[38px]'
const asUrl = (b: Blob): Promise<string> => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result)); r.onerror = () => no(r.error); r.readAsDataURL(b) })

export interface Seen { /** The photo as it is seen now. */ picture: () => Promise<Blob | null>; spot: SiteSpot; /** "Vestíbulo · Vestíbulo de pago · 12 nov, 00:26". */ where: string; /** What was already written of it: nobody writes it twice. */ title?: string; /** The piece it shows. */ element?: { g: string; n?: string }; /** Where it was taken from, when the model is where the photo thinks. */ camera: Camera | null }

export default function SiteIssue({ project, seen, onClose }: { project: Project; seen: Seen; onClose: () => void }) {
  const { t } = useS(), tt = useTeamTx(), j = useJ(), all = useIssues() ?? [], [me, setMe] = usePerson(), [asked] = useState(!me)
  const [got] = useState(seen), [raw, setRaw] = useState<{ blob: Blob; url: string; shape: number } | null | 'none'>(null), [boxes, setBoxes] = useState<Box[]>([]), [pointing, setPointing] = useState(true)
  const [title, setTitle] = useState((seen.title ?? '').slice(0, 200)), [who, setWho] = useState(''), [due, setDue] = useState(''), [busy, setBusy] = useState(false), [failed, setFailed] = useState(false), [made, setMade] = useState<{ issue: Issue; blob: Blob | null } | null>(null)
  useEffect(() => {
    let live = true, url = ''
    void got.picture().then(async (blob) => {
      if (!blob) { if (live) setRaw('none'); return }
      const b = await createImageBitmap(blob, { imageOrientation: 'from-image' }).catch(() => null); if (!live) { b?.close(); return }
      if (!b) { setRaw('none'); return }
      url = URL.createObjectURL(blob); setRaw({ blob, url, shape: b.width / b.height }); b.close()
    })
    return () => { live = false; if (url) URL.revokeObjectURL(url) }
  }, [got])

  const create = async (): Promise<void> => {
    setBusy(true); setFailed(false)
    const blob = raw && raw !== 'none' ? await copyToGive(raw.blob, boxes.filter((b) => !b.point), boxes.filter((b) => b.point), 1600) : null, picture = blob ? await asUrl(blob).catch(() => null) : null
    const view = crypto.randomUUID(), c = got.camera, aim = c && c.target.map((v, k) => v - c.eye[k]), far = aim ? Math.hypot(...aim) || 1 : 1
    let issue: Issue | null = null
    const ok = (!blob || !!picture) && await changeIssues((l, next) => {
      issue = newIssue({ title, description: got.where, assignee: who, due: due || null, projectId: project.id, site: { ...got.spot, view }, ...(got.element ? { elements: [got.element] } : {}) }, next(), me)
      if (issue && (picture || c)) issue = { ...issue, viewpoints: [{ guid: view, ...(c && aim ? { cameraPosition: { x: c.eye[0], y: c.eye[1], z: c.eye[2] }, cameraDirection: { x: aim[0] / far, y: aim[1] / far, z: aim[2] / far }, cameraUp: { x: 0, y: 1, z: 0 }, fieldOfView: c.field } : {}) }] }
      return { issues: issue ? [...l, issue] : l, ...(picture ? { pictures: { [view]: picture } } : {}) }
    })
    setBusy(false); if (ok && issue) setMade({ issue, blob }); else setFailed(true)
  }

  if (made) {
    const { issue: i, blob } = made, path = i.assignee && !me.trim().toLowerCase().startsWith(i.assignee.toLowerCase()) ? messagePath(i, project) : null, words = [`#${i.n} · ${i.title}`, i.description, project.name].filter(Boolean).join('\n'), name = `#${i.n}.jpg`
    return (
      <div data-testid="site-issue-made" className="mb-5 max-w-[720px]">
        <p role="status" className="text-[17px] font-medium">{i.assignee ? t('Issue #{{n}} is for {{who}}', { n: i.n, who: i.assignee }) : t('Issue #{{n}} is created', { n: i.n })}</p>
        <p className="mt-1 text-[14px] leading-relaxed text-[var(--text-dim)]">{path && blob ? t('The message for {{who}} takes the words and not the photo: send them the photo as well.', { who: i.assignee }) : t('It keeps the photo, and says where and when it was.')}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {blob && prefersShareSheet() ? <Primary className={tap} onClick={() => void shareOrDownload(blob, name, { title: i.title, text: words })}>{t('Send the photo and the words')}</Primary> : path && <Primary className={tap} onClick={() => openWorkspace(path)}>{t('Open the message for {{who}}', { who: i.assignee })}</Primary>}
          {blob && !prefersShareSheet() && <Quiet className={tap} onClick={() => downloadFile(blob, name)}>{t('Save the photo')}</Quiet>}
          <Quiet className={tap} onClick={() => goToIssue(i.n)}>{t('See the issue')}</Quiet><Quiet className={tap} onClick={onClose}>{t('Go on with the photos')}</Quiet>
        </div>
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
        <div className="grid gap-4 sm:grid-cols-2"><AssigneeField value={who} people={people(all, me)} onChange={setWho} tt={tt} /><Field label={tt('Due')}><input type="date" className={inputClass} value={due} onChange={(e) => setDue(e.target.value)} /></Field></div>
        {asked && <PersonField me={me} setMe={setMe} />}
        {got.where && <p className="text-[14px] text-[var(--text-dim)]">{t('It will say: {{where}}', { where: got.where })}</p>}
        {failed && <p role="alert" className="text-[14px] text-[var(--danger)]">{j('Not saved: this browser has no storage left. Delete an old project or free some space.')}</p>}
        <div className="flex flex-wrap items-center gap-2"><Primary type="submit" className={tap} disabled={busy || !raw || !title.trim() || !me.trim()}>{t('Create the issue')}</Primary><Quiet className={tap} onClick={onClose}>{t('Leave it')}</Quiet>{(!title.trim() || !me.trim()) && <span className="text-[13.5px] text-[var(--text-dim)]">{!title.trim() ? t('Say what is wrong first') : t('It needs your name')}</span>}</div>
      </div>
    </form>
  )
}

/** The issues that came out of these photos. */
export function IssuesOf({ proofs = [], projectId, about }: { proofs?: readonly string[]; projectId: string; /** Any other way of being about what is on screen. */ about?: (i: Issue) => boolean }) {
  const { t } = useS(), tt = useTeamTx(), l = (useIssues() ?? []).filter((i) => i.projectId === projectId && (about ? about(i) : !!i.site && proofs.includes(i.site.proof)))
  if (!l.length) return null
  return <ul data-testid="site-issues" className="mt-3 m-0 p-0 list-none max-w-[720px]">{l.map((i) => <li key={i.guid}><button type="button" onClick={() => goToIssue(i.n)} className="min-h-[44px] sm:min-h-[30px] text-left text-[14.5px] rounded-[5px] hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)] [overflow-wrap:anywhere]"><span className="text-[var(--accent-text)]">{t('Issue #{{n}}', { n: i.n })}</span> · {i.title}<span className="text-[var(--text-dim)]"> · {[statusText(tt, i.status), i.assignee].filter(Boolean).join(' · ')}</span></button></li>)}</ul>
}

/** What was mended in the report may still be somebody's work in the list of issues: both are closed from here. */
export function CloseIssues({ proofs, projectId }: { proofs: readonly string[]; projectId: string }) {
  const { t } = useS(), [me] = usePerson(), l = (useIssues() ?? []).filter((i) => i.projectId === projectId && !!i.site && proofs.includes(i.site.proof) && isOpen(i))
  return <>{l.map((i) => <button key={i.guid} type="button" onClick={() => void changeIssues((all) => ({ issues: all.map((x) => (x.guid === i.guid ? patchIssue(x, { status: 'closed' }, me) : x)) }))} className="min-h-[44px] sm:min-h-[24px] text-[var(--accent-text)] hover:underline rounded-[5px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]">{t('Close issue #{{n}} too', { n: i.n })}</button>)}</>
}
