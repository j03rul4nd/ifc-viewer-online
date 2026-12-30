// ─── A table that somebody attached ──────────────────────────────────────────
// It is seen at once, it says how many of its rows are in the model and by which
// column, and it is joined only when a person says so. What is kept is that one
// sentence: which rows are of which element is worked out each time.

import { useEffect, useState } from 'react'
import { say, unsay, useEvidence } from '../../../../lib/evidence/store'
import { tableForExcel } from '../../../../lib/evidence/excel'
import { newestOf, olderSaid } from '../../../../lib/evidence/spots'
import type { Proof, TableJoin } from '../../../../lib/evidence/types'
import { loadPerson } from '../../../../lib/workspace/projects/gate'
import type { Project } from '../../../../lib/workspace/projects/model'
import { useRereads } from '../../../../lib/workspace/round/reread'
import { newest } from '../../../../lib/workspace/projects/lines'
import type { Look, LookAsk } from '../../../../lib/workspace/tables/desk'
import { lookAt, lostRows, type Answer } from '../../../../lib/workspace/tables/run'
import type { By } from '../../../../lib/workspace/tables/types'
import { Dialog, Field, inputClass, Primary, Quiet, Skeleton } from '../../ui'
import { saveBlob } from '../../sections/issues/shared'
import { joinOf, useAsking } from './asking'
import { Changed } from './Changed'
import { Counts, Limits } from './Counts'
import { Grid, Sheets } from './Grid'
import { byName, Match } from './Match'
import { dim, Fold, tap, whyText } from './parts'
import { useWords } from './strings'

/** What a person chose to look at. Without it, what is joined, or what is proposed. */
interface Pick { sheet?: number; head?: number; key?: { column: number; by: By } }
type Told = { text: 'joined' | 'off'; undo: string } | { text: 'unsaved' } | null
const MOST_HEAD = 30

export default function TableLook({ project, proof, onClose }: { project: Project; proof: Proof; onClose(): void }) {
  const words = useWords(), { t, many, num, lang } = words, e = useEvidence(project.id), [at, setAt] = useState(proof.id), asking = useAsking(project, lang), { busy: reads, ended } = useRereads()
  const papers = e === 'loading' ? [] : e.papers, live = papers.find((p) => p.id === at) ?? proof, join = joinOf(live), newer = newestOf(papers, live.id), olderId = olderSaid(live), older = olderId ? papers.find((p) => p.id === olderId) : undefined
  const [pick, setPick] = useState<Pick | null>(null), [got, setGot] = useState<{ ask: string; of: string; a: Answer<Look> } | null>(null), [told, setTold] = useState<Told>(null), [busy, setBusy] = useState(false)

  const ask = asking && e !== 'loading' ? JSON.stringify({ ...asking, file: { id: live.id, name: live.name }, ...(pick ?? { key: join }) } satisfies LookAsk) : null
  useEffect(() => { if (!ask) return; let on = true; void lookAt(JSON.parse(ask) as LookAsk).then((a) => { if (on) setGot({ ask, of: live.id, a }) }); return () => { on = false } }, [ask, live.id, ended])

  const a = got?.of === live.id ? got.a : null, look = a?.ok ? a.value : null, waiting = got?.ask !== ask, sheet = look?.sheets[look.sheet]?.name ?? ''
  const isJoined = !!join && !!look?.key && join.sheet === sheet && join.head === look.head && join.column === look.key.name && join.by === look.key.by
  const put = async (value: TableJoin | null): Promise<void> => {
    setBusy(true); const id = await say(project.id, loadPerson(), new Map([[live.id, [{ what: 'table', value }]]])); setBusy(false)
    if (id) { setPick(null); setTold({ text: value ? 'joined' : 'off', undo: id }) } else setTold({ text: 'unsaved' })
  }
  const back = async (id: string): Promise<void> => { setBusy(true); const ok = await unsay(project.id, id); setBusy(false); setPick(null); setTold(ok ? null : { text: 'unsaved' }) }
  const save = async (): Promise<void> => { if (!ask) return; const r = await lostRows(JSON.parse(ask) as LookAsk); if (r.ok) saveBlob(`${live.name.replace(/\.[a-z0-9]+$/i, '')} - ${t('not-found')}.csv`, tableForExcel(r.value, lang)) }

  return (
    <Dialog title={live.name} onClose={onClose} size="lg">
      {newer && <div className="mb-3 flex flex-wrap items-center gap-x-3 gap-y-1"><p className={dim}>{t('There is a newer version: {{name}}', { name: newer.name })}</p><Quiet className={tap} onClick={() => { setAt(newer.id); setPick(null); setTold(null) }}>{t('See the table')}</Quiet></div>}
      {!a ? <div role="status"><p className={`${dim} mb-3`}>{t('Looking at the table…')}</p><Skeleton rows={3} /></div>
        : !a.ok ? <p role="alert" data-testid="table-fault" className="text-[14px] leading-relaxed max-w-[60ch]">{whyText(words, a.why)}</p>
          : look && <>
            <div aria-live="polite" data-testid="table-says" data-joined={isJoined}>
              <Match reading={newest(project).some((d) => reads.has(d.id))} look={look} words={words} joined={isJoined} chosen={!!pick?.key || isJoined} onChoose={(f) => setPick({ sheet: look.sheet, head: look.head, key: { column: f.column, by: f.by } })} />
              {told && <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px]">{told.text === 'joined' ? t('Now each element shows its row.') : told.text === 'off' ? t('It is not joined any more.') : t('It could not be saved in this browser. Nothing changed.')}{'undo' in told && <Quiet className={tap} disabled={busy} onClick={() => void back(told.undo)}>{t('Undo')}</Quiet>}</p>}
            </div>
            {join && join.sheet !== sheet && <p className={`mt-2 ${dim}`}>{t('It is joined by the sheet “{{name}}”.', { name: join.sheet })}</p>}
            {look.key && look.joined && (isJoined
              ? told?.text !== 'joined' && <div className="mt-3"><Quiet className={tap} disabled={busy} onClick={() => void put(null)}>{t('Separate it from the model')}</Quiet></div>
              : (!look.tie || pick?.key) && look.joined.matched > 0 && <div className="mt-3"><Primary className="!h-[44px] sm:!h-[36px]" disabled={busy || waiting} onClick={() => void put({ sheet, head: look.head, column: look.key!.name, by: look.key!.by })}>{t('Join it with the model')}</Primary><p className={`mt-1.5 ${dim}`}>{t('Once it is joined, each element shows its row. The file is not changed.')}</p></div>)}
            {older && <Changed before={{ id: older.id, name: older.name, key: joinOf(older) }} after={{ id: live.id, name: live.name, key: look.key ? { sheet, head: look.head, column: look.key.name, by: look.key.by } : null }} asking={asking!} sheet={sheet} words={words} />}
            <Sheets look={look} words={words} onPick={(i) => { setTold(null); setPick(join && look.sheets[i].name === join.sheet ? null : { sheet: i }) }} />
            {look.rows.length > 0 && <Grid look={look} words={words} name={sheet || live.name} busy={waiting} />}
            <Limits look={look} words={words} />
            <Counts look={look} words={words} onSave={() => void save()} />
            {look.rows.length > 0 && <Fold testid="table-column" title={t('Is it another column?')}>
              <div className="grid gap-3 sm:grid-cols-2">
                {look.fits.length > 0 && <Field label={t('Column that names the elements')} hint={t('The number is of the rows that are found with it.')}>
                  <select className={inputClass} value={look.key ? `${look.key.column}|${look.key.by}` : ''} onChange={(ev) => { const [c, by] = ev.target.value.split('|'); setTold(null); setPick({ sheet: look.sheet, head: look.head, key: { column: Number(c), by: by as By } }) }}>
                    {look.key && !look.fits.some((f) => f.column === look.key!.column && f.by === look.key!.by) && <option value={`${look.key.column}|${look.key.by}`}>{look.key.name} · {byName(words, look.key.by)} · 0</option>}
                    {look.fits.map((f) => <option key={`${f.column}|${f.by}`} value={`${f.column}|${f.by}`}>{f.name} · {byName(words, f.by)} · {num(f.hit)}</option>)}
                  </select>
                </Field>}
                <Field label={t('Row of the headings')}>
                  <select className={inputClass} value={look.head} onChange={(ev) => { setTold(null); setPick({ sheet: look.sheet, head: Number(ev.target.value) }) }}>
                    <option value={0}>{t('It has no headings')}</option>
                    {Array.from({ length: Math.max(look.head, Math.min(MOST_HEAD, look.read)) }, (_, i) => <option key={i} value={i + 1}>{t('Row {{n}}', { n: num(i + 1) })}</option>)}
                  </select>
                </Field>
              </div>
            </Fold>}
          </>}
    </Dialog>
  )
}
