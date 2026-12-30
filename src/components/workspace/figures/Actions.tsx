// What is done with a graph: keep it with a name, put it in Today or in its
// project, and take it out as a picture or as a table.

import { useState, type RefObject } from 'react'
import { MoreHorizontal } from 'lucide-react'
import { askSaid, newFigure, projectsIn, sayFigure, type Pin } from '../../../lib/workspace/figures/keep'
import type { FigurePlace } from '../../../lib/workspace/figures/place'
import { TextField } from '../kit/Fields'
import { Tick } from '../kit/Bits'
import { MenuItem, Pop } from '../Pop'
import { saveBlob } from '../sections/issues/shared'
import { Dialog, Primary, Quiet } from '../ui'
import type { Block } from '../../../lib/workspace/round-send/minutes'
import { loadCompanyBrand } from '../../../lib/brand/company-brand'
import { printHtml } from '../../delivery/download'
import { longDay } from '../dates'
import { paperHtml } from '../sections/round/minutes'
import ForPaper, { type OnPaper } from './ForPaper'
import type { Figures } from './facts'
import type { Column } from './FigureTable'
import { pictureOf, tableOf } from './picture'
import { useFig } from './strings'
import { useKeptFigures } from './useKeptFigures'
import { byText } from './AskBar'

const tall = '!h-[44px] sm:!h-[34px]'
export default function Actions({ place, x, box, title, how, columns, rows }: { place: FigurePlace; x: Figures; box: RefObject<HTMLElement>; title: string; how: string; columns: readonly Column[]; rows: readonly string[] }) {
  const { t } = useFig(), [naming, setNaming] = useState(false), [said, setSaid] = useState(''), [paper, setPaper] = useState<OnPaper[] | null>(null), kept = useKeptFigures(), mine = kept?.list.find((k) => k.ask === askSaid(place)), first = byText(x.f, place.ask!.by)
  const tell = (s: string): void => { setSaid(s); setTimeout(() => setSaid((now) => (now === s ? '' : now)), 5000) }
  const file = title.replace(/[\\/:*?"<>|]+/g, ' ').trim()
  const picture = async (): Promise<void> => {
    const b = box.current && (await pictureOf(box.current, title, how)); if (!b) { tell(t('The picture could not be made.')); return }
    try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': b })]); tell(t('The picture is copied.')) } catch { saveBlob(`${file}.png`, b); tell(t('The picture is in your downloads.')) }
  }
  const table = async (): Promise<void> => { const s = tableOf(first, columns, rows); try { await navigator.clipboard.writeText(s); tell(t('The table is copied.')) } catch { saveBlob(`${file}.txt`, new Blob([`\uFEFF${s}`], { type: 'text/plain' })); tell(t('The table is in your downloads.')) } }
  const print = (l: Block[]): void => { setPaper(null); const own = loadCompanyBrand(); printHtml(paperHtml([{ is: 'title', text: title, sub: longDay(x.all.today) }, ...l], title, { studio: own?.name ?? '', logo: own?.logo ?? null }, x.f.lang)) }
  return <>
    {paper && <ForPaper list={paper} onBlocks={print} />}
    <span role="status" className="text-[13px] text-[var(--text-dim)] empty:hidden">{said}</span>
    <Quiet className={tall} onClick={() => setNaming(true)}>{mine ? t('Kept') : t('Keep')}</Quiet>
    <Pop label={t('More')} align="end" width={260} button={({ toggle, ref, open }) => <button ref={ref} type="button" aria-label={t('More')} aria-haspopup="dialog" aria-expanded={open} onClick={toggle} className="grid place-items-center w-[44px] h-[44px] sm:w-[34px] sm:h-[34px] rounded-[8px] bg-[var(--soft)] hover:bg-[var(--soft-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--focus-ring)]"><MoreHorizontal size={16} /></button>}>{(close) => <div className="py-1.5">
      <MenuItem onClick={() => { close(); void picture() }}>{t('Copy as a picture')}</MenuItem>
      <MenuItem onClick={() => { close(); void table() }}>{t('Copy as a table')}</MenuItem>
      <MenuItem onClick={() => { close(); setPaper([{ name: title, place }]) }}>{t('Print or save as PDF')}</MenuItem>
    </div>}</Pop>
    {naming && <Keep place={place} was={mine} title={title} by={x.all.me} onClose={() => setNaming(false)} onSaid={tell} />}
  </>
}
function Keep({ place, was, title, by, onClose, onSaid }: { place: FigurePlace; was?: { id: string; name: string; pins: readonly Pin[] }; title: string; by: string; onClose: () => void; onSaid: (s: string) => void }) {
  const { t } = useFig(), [name, setName] = useState(was?.name ?? title.slice(0, 80)), [pins, setPins] = useState<readonly Pin[]>(was?.pins ?? []), [bad, setBad] = useState(false), one = projectsIn(place).length === 1
  const pin = (p: Pin, on: boolean): void => setPins(on ? [...pins, p] : pins.filter((x) => x !== p))
  const save = async (): Promise<void> => { if (!name.trim()) return; const ok = await sayFigure(by, was?.id ?? newFigure(), { name: name.trim(), ask: askSaid(place), pins, gone: false }); if (ok === null) { setBad(true); return } onClose(); onSaid(t('It is kept.')) }
  return (
    <Dialog title={t('Keep this graph')} onClose={onClose} footer={<><Quiet className={tall} onClick={onClose}>{t('Cancel')}</Quiet><Primary className={tall} disabled={!name.trim()} onClick={() => void save()}>{t('Keep')}</Primary></>}>
      <form onSubmit={(e) => { e.preventDefault(); void save() }} className="space-y-4">
        <TextField label={t('Name')} value={name} onChange={setName} autoFocus maxLength={80} />
        <div><p className="mb-1 text-[13px] font-medium">{t('Show it also')}</p>
          <Tick checked={pins.includes('today')} onChange={(on) => pin('today', on)}>{t('In Today')}</Tick>
          {one && <Tick checked={pins.includes('project')} onChange={(on) => pin('project', on)}>{t('In its project')}</Tick>}
          {one && <Tick checked={pins.includes('report')} onChange={(on) => pin('report', on)}>{t('In the report of its project')}</Tick>}</div>
        {bad && <p role="alert" className="text-[13px] text-[var(--danger)]">{t('It was not saved: this browser has no room left.')}</p>}
        <button type="submit" hidden />
      </form>
    </Dialog>
  )
}
