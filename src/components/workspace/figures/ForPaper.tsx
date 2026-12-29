// A graph on paper: still, with its values written, always on white, and with
// its table under it. It is drawn out of sight, as it is drawn on a page, and
// handed over as the blocks that every report is made of.

import { useEffect, useMemo, useRef } from 'react'
import { asked, type FigurePlace } from '../../../lib/workspace/figures/place'
import { projectsIn } from '../../../lib/workspace/figures/keep'
import type { Block } from '../../../lib/workspace/round-send/minutes'
import { today } from '../../../lib/workspace/work/work-all'
import { byText } from './AskBar'
import { askNames } from './beside-asks'
import { useFigures, type Asked } from './facts'
import { Drawing } from './Figure'
import { cellOf, type Column } from './FigureTable'
import { pictureOf } from './picture'
import { useFig } from './strings'

export interface OnPaper { name: string; place: FigurePlace }
/** It tells one person from another, or speaks of one. */
export const namesPeople = (p: FigurePlace): boolean => [p.ask, ...p.beside].some((a) => a && a !== 'before' && (a.by === 'person' || a.split === 'person' || !!a.where.person?.length))
const WIDE = 680, nothing = (): void => undefined
const dataUrl = (b: Blob): Promise<string> => new Promise((res, no) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = no; r.readAsDataURL(b) })

export default function ForPaper({ list, onBlocks, head = false }: { list: readonly OnPaper[]; /** With the word "Graphs" over them. */ head?: boolean; onBlocks: (l: Block[]) => void }) {
  const { t } = useFig(), key = list.map((k) => `${k.name}|${JSON.stringify(k.place)}`).join('||'), day = today(), home = useRef<HTMLDivElement>(null), told = useRef(onBlocks); told.current = onBlocks
  const all = useMemo(() => list.map((k) => ({ ...k, asks: asked(k.place, day) })), [key, day]) // eslint-disable-line react-hooks/exhaustive-deps
  const x = useFigures(useMemo(() => all.flatMap((k) => k.asks), [all]))
  const here = (k: OnPaper): boolean => projectsIn(k.place).every((id) => x.all.projects.some((p) => p.id === id)), away = x.ready ? all.filter((k) => !here(k)).map((k) => k.name) : []
  const got = !x.ready ? null : all.filter(here).map((k) => ({ ...k, its: k.asks.map((q) => x.of(q)) })), ready = got?.every((k) => k.its.every(Boolean)) ?? false, turn = ready ? got!.flatMap((k) => k.its.map((i) => i!.a)) : []
  useEffect(() => {
    if (!ready || !got) return; let on = true
    void (async () => {
      await new Promise((r) => { requestAnimationFrame(() => requestAnimationFrame(r)) }); if (!on) return
      const out: Block[] = head && all.length ? [{ is: 'head', text: t('Graphs') }] : []
      // One that cannot be drawn takes no other with it, and a paper never keeps quiet about what is missing.
      for (const [n, k] of got.entries()) try {
        const its: Block[] = [], names = askNames(x.f, x.name, k.asks)
        for (const [m, one] of (k.its as Asked[]).entries()) {
          const box = home.current?.querySelector<HTMLElement>(`[data-paper="${n}.${m}"]`), title = m ? names[m] : k.name, png = box?.querySelector('[data-testid=fig]') ? await pictureOf(box, title, one.say.how, 2).catch(() => null) : null, first = byText(x.f, one.q.by)
          if (png) its.push({ is: 'photos', whole: true, wide: true, items: [{ text: '', pictures: [{ src: await dataUrl(png), under: '' }] }] }); else its.push({ is: 'small-head', text: title }, { is: 'line', text: box?.textContent ?? '' })
          const columns = (one.q.split ? one.a.series : [one.a.all]).map((s, i): Column => ({ key: s.key, name: one.q.split ? one.say.series(s) : one.say.title, a: one.a, say: one.say, s: i, at: (r) => r, hold: nothing }))
          if (one.a.steps.length) its.push({ is: 'table', head: [first, ...columns.map((c) => c.name)], rows: one.a.steps.map((_, i) => [one.say.step(i), ...columns.map((c) => cellOf(c, i))]) })
        }
        out.push(...its)
      } catch { out.push({ is: 'small-head', text: k.name }, { is: 'line', text: t('This graph could not be drawn. Open the report again to try once more.') }) }
      for (const name of away) out.push({ is: 'small-head', text: name }, { is: 'line', text: t('This graph is not here: the project it is about is not in this browser.') })
      if (on) told.current(out)
    })()
    return () => { on = false }
  }, [ready, key, away.length, ...[0, 1, 2, 3, 4, 5].map((i) => turn[i])]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={home} aria-hidden data-theme="light" className="fixed left-0 top-0 h-0 overflow-hidden pointer-events-none invisible">
      {/* A page of paper is always white. */}
      <div data-kit data-white style={{ width: WIDE }} className="text-[var(--text)]">{ready && got!.map((k, n) => (k.its as Asked[]).map((one, m) => <div key={`${n}.${m}`} data-paper={`${n}.${m}`}><Drawing a={one.a} say={one.say} form={one.q.form} height={220} written at={null} onAt={nothing} held={null} onHold={nothing} /></div>))}</div>
    </div>
  )
}
