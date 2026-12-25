// What somebody moved in the viewer of a model that the project had already.
// The project is not changed by saving from the viewer: here it is said yes or no.

import { useState } from 'react'
import { positionId, positionsOf, sameMove, type Position } from '../../../../lib/evidence/positions'
import { tellRows, untellRows, type Row, type Telling } from '../../../../lib/evidence/rows'
import { lookRow } from '../../../../lib/workspace/open-together'
import { loadPerson } from '../../../../lib/workspace/projects/gate'
import { newest } from '../../../../lib/workspace/projects/lines'
import { streamOf, type Project } from '../../../../lib/workspace/projects/model'
import { Quiet } from '../../ui'
import { searchPlaced } from '../round/clash/alone'
import { useR } from '../round/strings'
import { chainText } from '../round/words'
import { howText } from './how'
import { useS } from './strings'

export default function AskedLines({ project, rows, lang }: { project: Project; rows: readonly Row[]; lang: string }) {
  const { t } = useS(), r = useR(), [did, setDid] = useState<{ id: string; text: string; /** The version that was put in its place. */ moved?: string } | 'failed' | null>(null)
  const look = lookRow(rows), now = positionsOf(rows), today = newest(project), tall = '!h-[44px] sm:!h-[34px]'
  const left = (look?.v.asked ?? []).filter((p) => today.some((d) => streamOf(d) === p.stream) && !sameMove(p, now.get(p.stream)))
  const say = (what: Telling, text: string, moved?: string): void => { void tellRows(project.id, loadPerson(), 'person', [what]).then((id) => { setDid(id ? { id, text, moved } : 'failed'); if (id && moved) searchPlaced(project.id, moved) }) }
  const label = (id: string): string => project.deliveries.find((d) => d.id === id)?.label ?? ''
  return <>
    {left.map((p: Position) => {
      const d = today.find((x) => streamOf(x) === p.stream)!, b = chainText(r, project, d) || d.fileName, still = !p.dx && !p.dy && !p.dz && !p.turnDeg
      return (
        <section key={p.stream} data-testid="project-asked" aria-label={b} className="mt-3 rounded-[10px] border border-[var(--border)] bg-[var(--surface)] px-4 py-3 text-[14px] leading-snug">
          <p>{still ? t('In “{{name}}”, {{b}} was as in its file. Here nothing was moved.', { name: look!.v.name, b }) : t('In “{{name}}”, {{b}} was not where its file says: {{how}}. Here nothing was moved.', { name: look!.v.name, b, how: howText(t, lang, p) })}{p.from !== d.id && label(p.from) ? ` ${t('That was {{old}}; the one of today is {{label}}.', { old: label(p.from), label: d.label })}` : ''}</p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <Quiet className={tall} onClick={() => say({ id: positionId(p.stream), kind: 'position', set: p }, t('{{b}} is in its new place', { b }), d.id)}>{t('Put it there')}</Quiet>
            <Quiet className={tall} onClick={() => say({ id: look!.id, kind: 'look', set: { asked: look!.v.asked!.filter((x) => x.stream !== p.stream) } }, t('{{b}} stays where it was', { b }))}>{t('Leave it where it is')}</Quiet>
          </div>
        </section>
      )
    })}
    <div role="status" className="empty:hidden mt-2 text-[13.5px]">{did === 'failed' ? <span className="text-[var(--danger)]">{t('It could not be saved, and nothing changed. Try again.')}</span> : did && <>{did.text} <Quiet className="ml-2 !h-[44px] sm:!h-[28px]" onClick={() => { void untellRows(project.id, did.id).then((ok) => { setDid(ok ? null : 'failed'); if (ok && did.moved) searchPlaced(project.id, did.moved) }) }}>{t('Undo')}</Quiet></>}</div>
  </>
}
