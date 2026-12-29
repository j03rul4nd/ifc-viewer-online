// The tools, under the model where the hand is. Five things people do in a
// viewer, each with its name: look from a side, cut, measure, walk, and change
// how it looks. Everything else stays in the free viewer.

import { Box, Footprints, Maximize, Ruler, Scissors, SlidersHorizontal } from 'lucide-react'
import { useTx, wsLocale } from '../i18n'
import { Pop } from '../Pop'
import { Quiet } from '../ui'
import { planCut, type CloudColour, type CloudLook, type CutAxis, type Level, type SceneCut } from '../../../lib/workspace/scenes/views'

export type Side = 'iso' | 'top' | 'front' | 'back' | 'left' | 'right'

const Tool = ({ label, active, disabled, onClick, icon, btnRef, expanded }: { label: string; active?: boolean; disabled?: boolean; onClick: () => void; icon: React.ReactNode; btnRef?: React.RefObject<HTMLButtonElement>; expanded?: boolean }) => (
  <button ref={btnRef} type="button" onClick={onClick} disabled={disabled} aria-pressed={expanded === undefined ? !!active : undefined} aria-expanded={expanded}
    className={`max-sm:flex-1 min-w-0 h-[52px] sm:h-[40px] px-1 sm:px-3 flex max-sm:flex-col items-center justify-center gap-1 sm:gap-2 rounded-[9px] text-[12px] sm:text-[13px] disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] ${active || expanded ? 'bg-[var(--chosen,var(--surface-2))] text-[var(--text)] font-medium' : 'text-[var(--text-dim)] hover:text-[var(--text)] hover:bg-[var(--surface-2)]'}`}>
    <span className={active ? 'text-[var(--accent-text)]' : ''}>{icon}</span><span className="max-w-full truncate">{label}</span>
  </button>
)

const Seg = <T extends string>({ value, options, onChange, label }: { value: T | null; options: Array<{ id: T; label: string }>; onChange: (v: T) => void; label: string }) => (
  <div role="group" aria-label={label} className="flex flex-wrap gap-1">
    {options.map((o) => (
      <button key={o.id} type="button" onClick={() => onChange(o.id)} aria-pressed={value === o.id}
        className={`min-h-[40px] sm:min-h-[30px] px-2.5 rounded-[7px] border text-[12.5px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] ${value === o.id ? 'border-[var(--accent)] text-[var(--text)] font-medium' : 'border-[var(--border)] text-[var(--text-dim)] hover:text-[var(--text)]'}`}>{o.label}</button>
    ))}
  </div>
)

export interface DockProps {
  ready: boolean
  hasModel: boolean
  hasCloud: boolean
  onFit: () => void
  onSide: (s: Side) => void
  cut: SceneCut | null
  range: { min: number; max: number } | null
  levels: Level[]
  onCut: (c: SceneCut | null) => void
  onCutAxis: (a: CutAxis) => void
  measuring: boolean
  onMeasure: (on: boolean) => void
  walking: boolean
  onWalk: (on: boolean) => void
  background: string
  onBackground: (b: string) => void
  cloud: CloudLook
  onCloud: (c: CloudLook) => void
}

export function Dock(p: DockProps) {
  const tx = useTx()
  const m = new Intl.NumberFormat(wsLocale(), { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const sides: Array<{ id: Side; label: string }> = [
    { id: 'iso', label: tx('Corner') }, { id: 'top', label: tx('Top') }, { id: 'front', label: tx('Front') }, { id: 'back', label: tx('Back') }, { id: 'left', label: tx('Left') }, { id: 'right', label: tx('Right') },
  ]
  const colours: Array<{ id: CloudColour; label: string }> = [
    { id: 'rgb', label: tx('Real colour') }, { id: 'elevation', label: tx('Height') }, { id: 'intensity', label: tx('Intensity') }, { id: 'classification', label: tx('Class') }, { id: 'flat', label: tx('One colour') },
  ]
  const cut = p.cut
  return (
    <div role="toolbar" aria-label={tx('Viewer tools')} data-testid="studio-dock"
      className="max-sm:order-2 max-sm:w-full max-sm:border-t max-sm:px-1 sm:absolute sm:inset-x-0 sm:mx-auto sm:w-fit sm:bottom-4 sm:rounded-[13px] sm:border sm:p-1 sm:shadow-lg flex items-center gap-0.5 border-[var(--border)] bg-[var(--surface)] z-10">
      <Tool label={tx('Fit')} icon={<Maximize aria-hidden size={17} />} disabled={!p.ready} onClick={p.onFit} />
      <Pop label={tx('Look from')} side="above" align="center" width={250} button={({ toggle, ref, open }) => <Tool label={tx('Look from')} icon={<Box aria-hidden size={17} />} disabled={!p.ready} onClick={toggle} btnRef={ref} expanded={open} />}>
        {() => <div className="p-3 grid grid-cols-3 gap-1.5">{sides.map((s) => (
          <button key={s.id} type="button" onClick={() => p.onSide(s.id)} className="min-h-[44px] sm:min-h-[34px] px-1 rounded-[7px] border border-[var(--border)] text-[12.5px] hover:bg-[var(--surface-2)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)]">{s.label}</button>))}</div>}
      </Pop>
      <Pop label={tx('Cut')} side="above" align="center" width={320} button={({ toggle, ref, open }) => (
        <Tool label={tx('Cut')} icon={<Scissors aria-hidden size={17} />} active={!!cut} disabled={!p.ready || !p.hasModel} btnRef={ref} expanded={open}
          onClick={() => { if (!open && !cut) p.onCutAxis('z'); toggle() }} />)}>
        {(close) => (
          <div className="p-3 space-y-3" data-testid="cut-panel">
            <Seg<CutAxis> label={tx('Direction of the cut')} value={cut?.axis ?? null} onChange={p.onCutAxis} options={[{ id: 'z', label: tx('Floor plan') }, { id: 'x', label: tx('Section A') }, { id: 'y', label: tx('Section B') }]} />
            {cut?.axis === 'z' && p.levels.length > 1 && (
              <div>
                <p className="mb-1.5 text-[12px] text-[var(--text-dim)]">{tx('Cut at a storey')}</p>
                <div className="flex flex-wrap gap-1 max-h-[132px] overflow-y-auto">
                  {p.levels.map((l, i) => {
                    const at = planCut(p.levels, i), on = Math.abs(cut.offset - at) < 0.05
                    return <button key={`${l.name}${i}`} type="button" aria-pressed={on} onClick={() => p.onCut({ axis: 'z', offset: at, flipped: cut.flipped })}
                      className={`max-w-full truncate min-h-[40px] sm:min-h-[28px] px-2 rounded-[7px] border text-[12px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent)] ${on ? 'border-[var(--accent)] font-medium' : 'border-[var(--border)] text-[var(--text-dim)] hover:text-[var(--text)]'}`}>{l.name}</button>
                  })}
                </div>
              </div>
            )}
            {cut && p.range && (
              <label className="block text-[12px] text-[var(--text-dim)]">
                <span className="flex justify-between gap-3"><span>{cut.axis === 'z' ? tx('Height') : tx('Position')}</span><span className="tabular-nums text-[var(--text)]">{m.format(cut.offset)} m</span></span>
                <input type="range" min={p.range.min} max={p.range.max} step={0.05} value={cut.offset} onChange={(e) => p.onCut({ ...cut, offset: Number(e.target.value) })} className="mt-1 w-full h-[24px] accent-[var(--accent)]" />
              </label>
            )}
            <div className="flex gap-2">
              <Quiet onClick={() => cut && p.onCut({ ...cut, flipped: !cut.flipped })} disabled={!cut}>{tx('Other side')}</Quiet>
              <Quiet onClick={() => { p.onCut(null); close() }} disabled={!cut}>{tx('Remove cut')}</Quiet>
            </div>
          </div>
        )}
      </Pop>
      <Tool label={tx('Measure')} icon={<Ruler aria-hidden size={17} />} active={p.measuring} disabled={!p.ready || !p.hasModel} onClick={() => p.onMeasure(!p.measuring)} />
      <Tool label={tx('Walk')} icon={<Footprints aria-hidden size={17} />} active={p.walking} disabled={!p.ready || !p.hasModel} onClick={() => p.onWalk(!p.walking)} />
      <Pop label={tx('Appearance')} side="above" align="end" width={310} button={({ toggle, ref, open }) => <Tool label={tx('Appearance')} icon={<SlidersHorizontal aria-hidden size={17} />} disabled={!p.ready} onClick={toggle} btnRef={ref} expanded={open} />}>
        {() => (
          <div className="p-3 space-y-3.5">
            <div>
              <p className="mb-1.5 text-[12px] text-[var(--text-dim)]">{tx('Background')}</p>
              <Seg label={tx('Background')} value={p.background} onChange={p.onBackground} options={[{ id: 'paper', label: tx('Paper') }, { id: 'white', label: tx('White') }, { id: 'sky', label: tx('Sky') }, { id: 'studio', label: tx('Dark') }, { id: 'blueprint', label: tx('Blueprint') }]} />
            </div>
            {p.hasCloud && (
              <>
                <div>
                  <p className="mb-1.5 text-[12px] text-[var(--text-dim)]">{tx('Colour the points by')}</p>
                  <Seg<CloudColour> label={tx('Colour the points by')} value={p.cloud.colour} onChange={(colour) => p.onCloud({ ...p.cloud, colour })} options={colours} />
                </div>
                <label className="block text-[12px] text-[var(--text-dim)]">
                  <span className="flex justify-between"><span>{tx('Point size')}</span><span className="tabular-nums text-[var(--text)]">{m.format(p.cloud.size)}</span></span>
                  <input type="range" min={0.5} max={6} step={0.25} value={p.cloud.size} onChange={(e) => p.onCloud({ ...p.cloud, size: Number(e.target.value) })} className="mt-1 w-full h-[24px] accent-[var(--accent)]" />
                </label>
              </>
            )}
          </div>
        )}
      </Pop>
    </div>
  )
}
