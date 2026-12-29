// ─── What the tables of the project say of one element ───────────────────────
// For its card. With no table joined there is nothing here, and no file is read.

import { Suspense, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { isSiteOn } from '../../../../lib/evidence/flag'
import { newestOf } from '../../../../lib/evidence/spots'
import { useEvidence } from '../../../../lib/evidence/store'
import type { Proof, TableJoin } from '../../../../lib/evidence/types'
import { loadProjects } from '../../../../lib/workspace/projects/store'
import type { RowsAsk, RowsOfElement } from '../../../../lib/workspace/tables/desk'
import type { Answer } from '../../../../lib/workspace/tables/run'
import { page } from '../../page'
import { Quiet } from '../../ui'
import { joinOf, usesComma } from './asking'
import { dim, tap, whyText } from './parts'
import { useWords } from './strings'

const TableLook = page(() => import('./TableLook'), true)
/** Of each row, at most these data. The rest is in the table. */
const DATA = 6

export default function RowsOf({ projectId, deliveryId, guid }: { projectId: string; deliveryId: string; guid: string }) {
  const e = useEvidence(isSiteOn() ? projectId : undefined); if (e === 'loading' || !guid) return null
  // Of a document with several versions that are joined, the last one speaks.
  const joined = e.papers.flatMap((p) => { const join = joinOf(p); return join ? [{ p, join, newer: newestOf(e.papers, p.id) }] : [] }).filter((x) => !x.newer || !joinOf(x.newer))
  return joined.length ? <>{joined.map((x) => <One key={x.p.id} {...x} projectId={projectId} deliveryId={deliveryId} guid={guid} />)}</> : null
}

function One({ p, join, newer, projectId, deliveryId, guid }: { p: Proof; join: TableJoin; newer: Proof | null; projectId: string; deliveryId: string; guid: string }) {
  const words = useWords(), { t, many, num, lang } = words, box = useRef<HTMLElement>(null), [got, setGot] = useState<Answer<RowsOfElement | null> | null>(null), [open, setOpen] = useState<HTMLElement | null>(null)
  const ask = JSON.stringify({ comma: usesComma(lang), file: { id: p.id, name: p.name }, key: join, copy: deliveryId, guid, zones: [] } satisfies RowsAsk)
  useEffect(() => { let on = true; setGot(null); void import('../../../../lib/workspace/tables/run').then((m) => m.rowsOfElement(JSON.parse(ask) as RowsAsk)).then((a) => { if (on) setGot(a) }).catch(() => undefined); return () => { on = false } }, [ask])
  const project = open ? loadProjects().find((x) => x.id === projectId) : undefined
  if (!got || (got.ok && !got.value)) return null
  const v = got.ok ? got.value! : null
  return (
    <section ref={box} data-testid="rows-of" className="mt-3">
      <h4 className="text-[13px] font-semibold [overflow-wrap:anywhere]">{p.name}</h4>
      {!v ? !got.ok && <p className={dim}>{whyText(words, got.why)}</p> : <>
        {v.rows.map((r) => (
          <dl key={r.row} data-row={r.row} className="mt-1 m-0 grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-x-3 gap-y-0.5 text-[13px] [overflow-wrap:anywhere]">
            {r.cells.slice(0, DATA).map((c) => <div key={c.name} className="contents"><dt className="text-[var(--text-dim)]">{c.name}</dt><dd className="m-0">{c.value ?? <em className="text-[var(--text-dim)]">{t('no result saved')}</em>}</dd></div>)}
            {r.cells.length > DATA && <div className="col-span-2 text-[12.5px] text-[var(--text-dim)]">{many('{{n}} more/{{n}} more', r.cells.length - DATA)}</div>}
          </dl>))}
        {v.more > 0 && <p className={`mt-1 ${dim}`}>{many('{{n}} more row of this table/{{n}} more rows of this table', v.more)}</p>}
        {v.shared > 0 && <p className={`mt-1 ${dim}`}>{t('This row is of the {{n}} elements that are called the same.', { n: num(v.shared) })}</p>}
        {join.by === 'name' && v.rows.length > 0 && v.shared <= 0 && <p data-testid="by-name" className={`mt-1 ${dim}`}>{t('It is here because it has the same name. In another version, that name can be of another piece.')}</p>}
      </>}
      {newer && <p className={`mt-1 ${dim}`}>{t('There is a newer version: {{name}}', { name: newer.name })}</p>}
      <Quiet className={`${tap} mt-1.5`} onClick={() => setOpen(box.current?.closest<HTMLElement>('[role="dialog"]') ?? document.getElementById('workspace-main') ?? document.body)}>{t('See the table')}</Quiet>
      {open && project && createPortal(<span onClick={(ev) => ev.stopPropagation()}><Suspense fallback={null}><TableLook project={project} proof={p} onClose={() => setOpen(null)} /></Suspense></span>, open)}
    </section>
  )
}
