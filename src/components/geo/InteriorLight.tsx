// ─── InteriorLight ────────────────────────────────────────────────────────────
// The lamps of a model under the ground: on or off, how bright, how warm. Shown
// only while such a model stands on the map with lamps of its own.

import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useGeoStore } from '../../stores/geoStore'
import { DEFAULT_INTERIOR, INTERIOR_KELVIN, INTERIOR_LEVEL, sameInterior } from '../../lib/scene-doc/scene-interior'
import { SwitchRow } from './ui'
import { IconLamp } from './icons'

function Slider({ label, shown, value, range: [min, max], step, onChange }: { label: string; shown: string; value: number; range: readonly [number, number]; step: number; onChange: (v: number) => void }) {
  return (
    <label className="block text-[10.5px] max-md:text-[12.5px] text-[var(--text-dim)]">
      <span className="flex justify-between gap-2"><span>{label}</span><span className="tabular-nums text-[var(--text-faint)]">{shown}</span></span>
      <input type="range" min={min} max={max} step={step} value={value} aria-label={label} aria-valuetext={shown} onChange={(e) => onChange(parseFloat(e.target.value))} className="w-full accent-[var(--accent)] max-md:h-[40px]" />
    </label>
  )
}

export default function InteriorLight() {
  const { t } = useTranslation('geo')
  const light = useGeoStore((s) => s.interior), set = useGeoStore((s) => s.setInterior)
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <div className="absolute bottom-[calc(var(--corner-tools)+var(--legend-bl-h,0px))] left-2 z-20 flex flex-col-reverse items-start gap-1.5" data-testid="interior-light">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 min-h-[32px] max-md:min-h-[44px] px-2.5 rounded-[8px] text-[11.5px] text-[var(--text)] bg-[color-mix(in_srgb,var(--bg-surface)_92%,transparent)] border border-[var(--border-strong)] shadow-lg hover:bg-[var(--surface-2)] transition-colors"
      >
        <span aria-hidden className={light.on ? 'text-[var(--warning)]' : 'text-[var(--text-faint)]'}><IconLamp size={14} /></span>
        {t('interior.title')}
        {!light.on && <span className="text-[var(--text-faint)]">· {t('interior.off')}</span>}
      </button>
      {open && (
        <div id={id} role="group" aria-label={t('interior.title')} className="w-[232px] px-3 py-2 flex flex-col gap-2 rounded-[9px] bg-[color-mix(in_srgb,var(--bg-surface)_95%,transparent)] border border-[var(--border-strong)] shadow-lg">
          <SwitchRow label={t('interior.lamps')} checked={light.on} onChange={(on) => set({ on })} />
          {light.on && <>
            <Slider label={t('interior.level')} value={light.level} range={INTERIOR_LEVEL} step={0.05} shown={`${Math.round(light.level * 100)} %`} onChange={(level) => set({ level })} />
            <Slider label={t('interior.colour')} value={light.kelvin} range={INTERIOR_KELVIN} step={100} shown={`${t(light.kelvin < 3800 ? 'interior.warm' : light.kelvin > 5000 ? 'interior.cool' : 'interior.neutral')} · ${light.kelvin} K`} onChange={(kelvin) => set({ kelvin })} />
          </>}
          {!sameInterior(light, DEFAULT_INTERIOR) && (
            <button type="button" onClick={() => set(DEFAULT_INTERIOR)} className="self-start text-[10.5px] max-md:min-h-[44px] text-[var(--text-dim)] underline underline-offset-2 hover:text-[var(--text)]">{t('interior.reset')}</button>
          )}
        </div>
      )}
    </div>
  )
}
