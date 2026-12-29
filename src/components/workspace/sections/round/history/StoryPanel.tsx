// Since when is this element like that, and who decided it? Its story, at the
// side of the 3D on a big screen and from below on a phone. The one thing to do
// here is to read it, and to fill a gap when it can be filled.

import { Suspense, useEffect, useId, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { bare, numOf } from '../../../../../lib/workspace/share/number'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { Quiet, Skeleton } from '../../../ui'
import { shortDay } from '../../../dates'
import { wsLocale } from '../../../i18n'
import { useRoundText } from '../useRoundText'
import { useDecisionsChanged } from '../../../../../lib/workspace/decide/log'
import { useIssues } from '../../../../../lib/workspace/issues/store'
import type { Issue } from '../../../../../lib/workspace/issues/model'
import type { Project } from '../../../../../lib/workspace/projects/model'
import { ruleText } from '../../../../../lib/workspace/round-send/minutes'
import { fieldOf } from '../../../../../lib/workspace/round-send/examples'
import { sendT } from '../../../../../lib/workspace/round-send/strings'
import { lengthText } from '../../../../../lib/workspace/round/length'
import type { Story, StoryStep } from '../../../../../lib/workspace/round/story'
import { readStory } from '../../../../../lib/workspace/round/story-read'
import { openWorkspace } from '../../MyChecklist'
import { goToIssue } from '../../issues/shared'
import { changeText } from '../Lists'
import { shortName } from '../review/say'
import { session } from '../session'
import { useR } from '../strings'
import { roundPath } from '../view'
import Stop from './Stop'
import { told, type Told } from './story-lines'
import { useH } from './strings'
import { useMaking } from './Timeline'
import What from '../../../what/What'
import { isSiteOn } from '../../../../../lib/evidence/flag'
import { page } from '../../../page'
import { gapText, whatText, type Said } from './words'

const OnSite = page(() => import('../../../what/OnSite'), true)
const ring = 'focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]'
const STATUS = { open: 'Open', in_progress: 'In progress', resolved: 'Resolved', closed: 'Closed' } as const
const CLASH = { new: 'It starts to clash with {{x}}', found: 'It clashes with {{x}}', resolved: 'It no longer clashes with {{x}}', gone: 'Its clash with {{x}} went away with the element', unknown: 'It is not known if it still clashes with {{x}}' } as const

/** Over the list and not over the 3D, which is what the story is about; null = there is no 3D beside it, and it goes to the edge. */
function useBeside(opener: HTMLElement | null): CSSProperties | null {
  const [at, set] = useState<CSSProperties | null>(null)
  useLayoutEffect(() => {
    const place = (): void => {
      // Over the comparison, it takes the place of its list.
      if (opener?.closest('[data-over]') && innerWidth >= 1024) { set({ left: 0, width: 'min(380px, 48vw)', right: 'auto', borderRightWidth: 1 }); return }
      const stage = opener?.closest('[data-stage]')?.getBoundingClientRect(), main = document.getElementById('workspace-main'), left = main ? main.getBoundingClientRect().left + parseFloat(getComputedStyle(main).paddingLeft) : 0, room = stage ? stage.left - left - 16 : 0
      set(innerWidth >= 1024 && room >= 300 ? { left, width: Math.min(room, 480), right: 'auto', borderRightWidth: 1 } : null)
    }
    place(); addEventListener('resize', place)
    return () => removeEventListener('resize', place)
  }, [opener])
  return at
}

const sameHead = (a: Told | undefined, b: Told): boolean => !!a && !a.since && !b.since && a.step.label === b.step.label && !a.step.deliveryId === !b.step.deliveryId && shortDay(a.step.at) === shortDay(b.step.at)

export default function StoryPanel({ project: p, stream, at, g, unseen, onClose }: { project: Project; stream: string; at: string; g: string; unseen?: true; onClose: () => void }) {
  const h = useH(), r = useR(), lang = wsLocale(), said: Said = { h, r, lang }, text = useRoundText(), title = useId(), box = useRef<HTMLDivElement>(null), close = useRef(onClose), [opener] = useState(() => document.activeElement as HTMLElement | null)
  const { now: making, ended } = useMaking(), decided = useDecisionsChanged(), issues = useIssues(), [got, set] = useState<{ of: string; story: Story | null | 'failed' }>(), of = `${stream}|${at}|${g}`
  const beside = useBeside(opener)
  close.current = onClose
  useEffect(() => {
    const c = new AbortController()
    void readStory({ project: p, stream, g, at, making, ...(unseen ? { unseen } : {}), signal: c.signal }).then((story) => { if (!c.signal.aborted) set({ of, story }) }, () => { if (!c.signal.aborted) set({ of, story: 'failed' }) })
    return () => c.abort()
  }, [p, stream, g, at, unseen, of, making, ended, decided, issues])
  useEffect(() => {
    box.current?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true })
    // It can be opened from a dialog, and then its keys are not of the dialog that is under it. One that is over it has its own.
    const from = opener?.closest('[aria-modal="true"][aria-labelledby]'), over = (): boolean => [...document.querySelectorAll('[aria-modal="true"][aria-labelledby]')].some((x) => x !== from)
    const key = (e: KeyboardEvent): void => {
      if (over()) return
      if (e.key === 'Escape') { e.stopPropagation(); close.current(); return }
      if (e.key !== 'Tab' || !from || !box.current?.contains(document.activeElement)) return
      e.stopPropagation()
      const all = [...box.current.querySelectorAll<HTMLElement>('button')], end = e.shiftKey ? all[0] : all[all.length - 1]
      if (document.activeElement === end || !all.includes(document.activeElement as HTMLElement)) { e.preventDefault(); (e.shiftKey ? all[all.length - 1] : all[0]).focus() }
    }
    addEventListener('keydown', key, true)
    return () => { removeEventListener('keydown', key, true); if (opener?.isConnected) opener.focus({ preventScroll: true }) }
  }, [opener])

  // While another one is read, the one before is not shown as if it were its own.
  const story = got?.of === of ? got.story : undefined, el = story && story !== 'failed' && !story.twice ? story.el : null
  const name = el ? shortName(el.n) || `${text.className(el.c) || r('Element')} …${g.slice(-6)}` : `…${g.slice(-6)}`
  const rule = (x: string): string => ruleText((t, v) => sendT(lang, t, v), x, lang)

  /** Two empty fields of one element are two things: each says which. */
  const problem = (i: { rule: string; m?: string }): string => [rule(i.rule), fieldOf(i.m ?? '')].filter(Boolean).join(' · ')

  const issue = (i: Issue, unsure?: boolean): ReactNode => <>
    <button type="button" onClick={() => goToIssue(i.guid)} className={`text-left min-h-[44px] sm:min-h-0 text-[var(--accent-text)] hover:underline rounded-[4px] ${ring}`}>{bare(h('Issue #{{n}}: {{title}}', { n: numOf(i), title: i.title }))}</button>
    <span className="block text-[var(--text-dim)]">{[h(STATUS[i.status]), i.assignee && h('{{who}} has it', { who: i.assignee })].filter(Boolean).join(' · ')}{unsure && <> · {h('It does not say of which discipline it is.')}</>}</span>
    {i.events.filter((e) => e.what === 'status' && e.to).slice(-4).map((e, k) => <span key={k} className="block text-[12.5px] text-[var(--text-dim)]">{[shortDay(e.at), e.by, h(STATUS[e.to as Issue['status']] ?? 'Open')].filter(Boolean).join(' · ')}</span>)}
  </>
  const body = (s: StoryStep): ReactNode => {
    switch (s.kind) {
      case 'appeared': return s.first ? h('It was already in the first version') : s.back ? h('It is back') : h('It appears')
      case 'changed': return changeText(r, text, s.change)
      case 'removed': return h('It was deleted')
      case 'failed': return h(s.first ? 'It already failed: {{rule}}' : s.item.again ? 'It fails again: {{rule}}' : 'It fails: {{rule}}', { rule: problem(s.item) })
      case 'fixed': return h('Fixed: {{rule}}', { rule: problem(s.item) })
      case 'quiet': return s.soft ? h('No change was seen, but part of that comparison could not be measured') : h('It did not change')
      case 'issue': return issue(s.issue, s.unsure)
      case 'decided': {
        const d = s.of ?? s.decision, why = d.why ? ` «${d.why}»` : ''
        return <>{s.of ? h('Taken back: {{what}}', { what: whatText(h, d) }) : whatText(h, d)}{why}{s.decision.by && <span className="text-[var(--text-dim)]"> · <What of={{ kind: 'person', who: s.decision.by }}>{s.decision.by}</What></span>}{s.undone && <span className="block text-[var(--text-dim)]">{h('Somebody took it back later.')}</span>}</>
      }
      case 'clash': {
        const [one] = s.with, x = `${one.n ? shortName(one.n) : text.className(one.c)}${one.depth !== undefined && (s.state === 'new' || s.state === 'found') ? ` (${lengthText(one.depth, lang)})` : ''}${s.with.length > 1 ? ` ${h('and {{n}} more', { n: s.with.length - 1 })}` : ''}`
        return h(CLASH[s.state], { x })
      }
      case 'gap': return <>{s.rule ? h('It is not known if this still fails: {{rule}}', { rule: rule(s.rule) }) : s.why === 'lost' ? null : h('It is not known if it changed')}<span className="block text-[var(--text-dim)]">{gapText(said, s.why, s.label, s.from, s.fill === 'file-this')}</span></>
    }
  }
  const fill = (t: Told): ReactNode => {
    if (t.step.kind !== 'gap' || !t.step.fill) return null
    if (t.step.fill === 'compare') return <Quiet className="mt-1.5 !h-[44px] sm:!h-[32px]" onClick={() => { for (const id of [...t.ids].reverse()) { const d = p.deliveries.find((x) => x.id === id); if (d) session.make(p.id, d.id, d.fileName, `${p.name} · ${d.label}`) } }}>{r('Compare it now')}</Quiet>
    const id = t.ids[0]
    return id ? <Quiet className="mt-1.5 !h-[44px] sm:!h-[32px]" onClick={() => openWorkspace(roundPath(p.id, id))}>{h('Open the version')}</Quiet> : null
  }
  const here = p.deliveries.find((x) => x.id === at)
  const lines = story && story !== 'failed' && !story.twice ? told(story.steps) : []
  return createPortal(
    <div ref={box} style={beside ?? undefined} role="dialog" aria-labelledby={title} data-testid="story"
      className="fixed z-50 inset-x-0 bottom-0 max-h-[82dvh] rounded-t-[16px] border-t sm:inset-x-auto sm:right-0 sm:top-0 sm:bottom-0 sm:max-h-none sm:w-[380px] sm:rounded-none sm:border-t-0 sm:border-l border-[var(--border)] bg-[var(--surface)] text-[var(--text)] shadow-2xl flex flex-col">
      <div className="flex items-start gap-3 pl-5 pr-3 pt-4 pb-2">
        <div className="flex-1 min-w-0"><h2 id={title} tabIndex={-1} className="text-[17px] font-semibold outline-none [overflow-wrap:anywhere]">{h('Story of {{name}}', { name })}</h2>{el && <p className="mt-0.5 text-[12.5px] text-[var(--text-dim)] [overflow-wrap:anywhere]">{[el.n && text.className(el.c), el.storey].filter(Boolean).join(' · ')}</p>}</div>
        <button type="button" onClick={onClose} aria-label={h('Close')} className={`shrink-0 w-11 h-11 sm:w-9 sm:h-9 grid place-items-center rounded-[7px] text-[var(--text-dim)] hover:bg-[var(--surface-2)] ${ring}`}><X aria-hidden size={17} /></button>
      </div>
      <div className="flex-1 overflow-y-auto overscroll-contain px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]" aria-busy={story === undefined || undefined}>
        {story === undefined || story === null ? <Skeleton rows={4} /> : story === 'failed' ? <p className="py-4 text-[14px]">{h('Its story could not be read in this browser.')}</p>
          : story.twice ? <p className="py-4 text-[14px] leading-[1.5]">{h('This element has no story of its own: in {{label}} its identifier is on several elements, and nobody can say which one each thing is about.', { label: story.twice.label })}</p>
            : <>{/* What stands on the site is of no version: it goes first, and with its own day. */}
              {isSiteOn() && here && el && <Suspense fallback={null}><div data-testid="story-site" className="mb-3"><OnSite p={p} d={here} g={g} storey={el.storey} i={{ go: openWorkspace }} /></div></Suspense>}
              <ol>{lines.map((t, i) => (
              <Stop key={t.key} last={i === lines.length - 1} mark={t.step.kind === 'gap' ? 'gap' : t.step.kind === 'quiet' ? 'small' : 'full'}>
                <div className="pt-2.5 pb-2 text-[13.5px] leading-[1.45] [overflow-wrap:anywhere]" data-kind={t.step.kind}>
                  {/* Several things of one version and one day: said once, on the first. */}
                  <p className={sameHead(lines[i - 1], t) ? 'sr-only' : 'mb-0.5 text-[12.5px] text-[var(--text-dim)]'}><span className="font-medium text-[var(--text)]">{t.since ? `${t.since.label} – ${t.step.label}` : t.step.label}</span> {t.step.deliveryId ? shortDay(t.step.at) : `· ${h('a version that was taken away')} · ${shortDay(t.step.at)}`}</p>
                  <div>{body(t.step)}</div>{fill(t)}
                </div>
              </Stop>
            ))}</ol></>}
      </div>
    </div>, opener?.closest<HTMLElement>('[data-over]') ?? document.getElementById('workspace-main') ?? document.body)
}
