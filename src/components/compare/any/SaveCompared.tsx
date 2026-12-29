// What is taken away from the comparison on screen: a report to send, a list, or
// issues for another program. Who has projects does not go to another screen for it.

import { useState, type RefObject } from 'react'
import { FileSpreadsheet, FileText, MessagesSquare, SlidersHorizontal } from 'lucide-react'
import { MAX_CARDS, MAX_PICTURES, reportDiff } from '../../../lib/compare/any/report'
import { modelOf } from '../../../lib/compare/any/read'
import type { CompareStage } from '../../../lib/compare/any/stage'
import type { Version } from '../../../lib/compare/any/version'
import type { RevisionChange } from '../../../lib/compare/revision-types'
import { SHOWN_KINDS } from '../../../lib/compare/revision-view'
import type { ModelComparison } from '../../../lib/workspace/round/types'
import { downloadBlob, stamp } from '../ui'
import type { useRevisionText } from '../useRevisionText'
import type { BcfExportVersion } from '../../../types'
import { useA } from './strings'

type Kind = 'pdf' | 'xlsx' | 'bcf'
const stem = (v: Version): string => v.fileName.replace(/\.ifc$/i, '').replace(/[^\p{L}\p{N}._-]+/gu, '_').slice(0, 60)

export default function SaveCompared({ before, now, m, stage, text, way, left, what: said, onClassic, onBusy, onDone, className }: {
  before: Version; now: Version; m: ModelComparison; stage: RefObject<CompareStage | null>; text: ReturnType<typeof useRevisionText>; way: (dir: string) => string; /** What was not compared, as the screen says it. */ left: readonly string[]; /** What changed in it, as its row says it. */ what: (c: RevisionChange) => string
  /** The tools of always, for the tolerances. */ onClassic?: () => void
  /** The pictures move the camera: meanwhile nothing else does. */ onBusy: (on: boolean) => void; onDone: () => void; className: string
}) {
  const a = useA(), all = SHOWN_KINDS.reduce((n, k) => n + (m.byKind[k] ?? 0), 0), listed = m.changes.length, cut = listed < all ? a('There are {{of}} changes. This has the first {{n}}.', { n: text.num(listed), of: text.num(all) }) : ''
  const [busy, setBusy] = useState<Kind | null>(null), [at, setAt] = useState(''), [bad, setBad] = useState(false), [ver, setVer] = useState<BcfExportVersion>('2.1')
  /** The piece by its name first, as in the list. */
  const titleOf = (c: RevisionChange): string => `${c.name || `${text.className(c.ifcClass)} …${c.globalId.slice(-6)}`} · ${c.kind === 'added' || c.kind === 'removed' ? (text.t as unknown as (key: string) => string)(`rc.kind.${c.kind}`) : said(c)}`

  async function run(kind: Kind): Promise<void> {
    if (busy) return
    setBusy(kind); setBad(false); setAt(''); onBusy(true)
    try {
      const [x, y, rr] = await Promise.all([modelOf(before), modelOf(now), import('../../../lib/compare/report-revision')])
      const diff = reportDiff(x, y, m, { base: before.name, head: now.name }), words = { ...rr.revisionReportText(text.t as never, a.lang), sentence: text.phrase }
      const shown = { ...diff, changes: diff.changes.map((c) => ({ ...c, ifcClass: text.className(c.ifcClass), delta: c.delta?.direction ? { ...c.delta, direction: way(c.delta.direction) } : c.delta })) }
      const out = { title: a('Not compared'), lines: left }
      const name = `${stamp()}_${stem(before)}_${stem(now)}`
      if (kind === 'xlsx') { downloadBlob(new Blob([await rr.revisionToXlsx(shown, words, out) as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), `${name}.xlsx`); onDone(); return }
      const cc = await import('../../../lib/compare/capture-change'), s = stage.current, api = s?.viewer()
      const caps = s && api ? await cc.createChangeCapturer(api as never, cc.resolverFromDiff(diff, (_f, side) => s.modelOf(side === 'base' ? before.key : now.key)))
        .captureAll(rr.orderedChanges(diff).slice(0, MAX_PICTURES).map((c) => c.globalId), (n, of) => setAt(a('Taking the pictures: {{n}} of {{of}}', { n, of }))) : {}
      setAt('')
      if (kind === 'pdf') {
        const brandLogo = (await import('../../../lib/brand/brand-logo')).loadBrandLogo(), many = listed > MAX_CARDS, note = [cut, many ? a('The pages that follow show the first {{n}}. The Excel list has them all.', { n: text.num(MAX_CARDS) }) : ''].filter(Boolean).join(' ')
        downloadBlob(new Blob([await rr.revisionToPdf(shown, cc.captureImages(caps), words, { brandLogo, left: out, noPicture: a('This one has no picture.'), ...(note ? { cards: { max: MAX_CARDS, note } } : {}) }) as BlobPart], { type: 'application/pdf' }), `${name}.pdf`)
      } else downloadBlob(new Blob([(await import('../../../lib/compare/bcf-sync')).revisionChangesToBcfZip(diff, { author: 'IFC Viewer Online', sentence: titleOf }, caps, undefined, ver).bytes as BlobPart], { type: 'application/zip' }), `${name}.bcfzip`)
      onDone()
    } catch { setBad(true) } finally { setBusy(null); setAt(''); onBusy(false) }
  }

  const rows: Array<{ id: Kind; icon: typeof FileText; name: string; what: string }> = [
    { id: 'pdf', icon: FileText, name: a('Report (PDF)'), what: listed <= MAX_PICTURES ? a('To send it: the summary and each change with its picture.') : a('To send it: the summary and the changes, the first {{n}} with their picture.', { n: MAX_PICTURES }) },
    { id: 'xlsx', icon: FileSpreadsheet, name: a('List (Excel)'), what: a('One row for each thing that changed.') },
    { id: 'bcf', icon: MessagesSquare, name: a('Issues for another program (BCF)'), what: a('One for each change, with its view.') },
  ]
  const row = 'w-full flex items-start gap-3 px-3 py-2.5 min-h-[44px] rounded-[8px] text-left enabled:hover:bg-[var(--surface-2)] disabled:opacity-60 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent)]'
  return (
    <div role="group" aria-label={a('Download')} data-testid="compare-save" className={className}>
      {cut && <p className="px-3 py-2 text-[12.5px] text-[var(--text-dim)]">{cut}</p>}
      {rows.map(({ id, icon: Icon, name, what }, k) => (
        <button key={id} type="button" autoFocus={!k} disabled={!!busy} aria-busy={busy === id} data-testid={`compare-save-${id}`} onClick={() => void run(id)} className={row}>
          <Icon size={17} aria-hidden className="shrink-0 mt-0.5 text-[var(--text-dim)]" />
          <span className="min-w-0"><span className="block text-[14px]">{name}</span><span className="block text-[12.5px] text-[var(--text-dim)]" role={busy === id ? 'status' : undefined}>{busy === id ? at || a('Getting it ready…') : what}</span></span>
        </button>
      ))}
      {/* The same choice as the issues of the project have. */}
      <div role="radiogroup" aria-label={a('BCF version')} data-testid="compare-bcf-version" className="mb-1 pl-[41px] pr-3 flex flex-wrap gap-x-4">
        {(['2.1', '3.0'] as const).map((v) => <label key={v} className="flex items-center gap-2 min-h-[44px] sm:min-h-[28px] text-[13px] cursor-pointer"><input type="radio" name="compare-bcf" value={v} checked={ver === v} disabled={!!busy} onChange={() => setVer(v)} className="w-4 h-4 accent-[var(--accent)]" />BCF {v}</label>)}
      </div>
      {onClassic && <button type="button" disabled={!!busy} data-testid="compare-classic" onClick={onClassic} className={row}><SlidersHorizontal size={17} aria-hidden className="shrink-0 mt-0.5 text-[var(--text-dim)]" /><span className="min-w-0"><span className="block text-[14px]">{a('Compare with other tolerances')}</span><span className="block text-[12.5px] text-[var(--text-dim)]">{a('Opens the detailed comparison in the viewer.')}</span></span></button>}
      {bad && <p role="alert" className="px-3 py-2 text-[13px] text-[var(--danger)]">{a('It could not be made. Nothing has been lost: try again.')}</p>}
    </div>
  )
}
