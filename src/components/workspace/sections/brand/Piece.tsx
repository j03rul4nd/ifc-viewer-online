// A piece of the workspace as it would be, with the real buttons and the real
// tokens of each theme. The danger is there on purpose: with a red of the company
// beside it, they have to be told apart.

import type { CSSProperties } from 'react'
import { accentOf, GROUNDS, signsOf, varsOf, type Theme } from '../../../../lib/brand/accent'
import { logoOn, MODE_CSS, plateOf } from '../../../../lib/brand/logo-on'
import type { Look } from '../../../../lib/brand/look'
import { Banner, Primary } from '../../ui'
import { Tick } from '../../kit/Bits'
import { useB } from './strings'

const STILL = { inert: '', 'aria-hidden': true } as Record<string, unknown>
const css = (s: string): CSSProperties => Object.fromEntries(s.split(';').filter(Boolean).map((x) => { const [k, v] = x.split(':'); return [k, v] }))
/** A light piece inside a dark page takes the ground of the page (kit/ground.css): it is given its own. */
const groundCss = (t: Theme): Record<string, string> => { const g = GROUNDS[t]; return { '--bg': g.bg, '--surface': g.surface, '--surface-2': g.raised, '--border': g.border, '--text': g.text, '--text-dim': g.dim, '--text-faint': g.faint } }
/** The logo on a ground of the workspace: as it is, in one ink, or on a plate. */
export function Mark({ logo, look, ground, alt = '', className = '' }: { logo: string; look: Pick<Look, 'inks' | 'clear'> | undefined; ground: string; alt?: string; className?: string }) {
  const m = logoOn(look, ground)
  return <img src={logo} alt={alt} className={`object-contain ${m === 'plate' ? 'rounded-[6px] px-1.5 py-1' : ''} ${className}`} style={m === 'plate' ? { background: plateOf(look!) } : css(MODE_CSS[m])} />
}
export default function Piece({ theme, accent, name, logo, look }: { theme: Theme; accent: string; name: string; logo?: string; look: Pick<Look, 'inks' | 'clear'> }) {
  const { t } = useB(), a = accentOf(accent, theme)
  return (
    <div data-piece data-theme={theme} {...signsOf(accent, theme)} {...STILL} className="rounded-[12px] overflow-hidden border border-[var(--border)]" style={{ colorScheme: theme }}>
      <div data-kit="" className="bg-[var(--bg)] text-[var(--text)]" style={{ ...groundCss(theme), ...varsOf(a) } as CSSProperties}>
        <div className="flex items-center gap-2.5 h-[44px] px-4 border-b border-[var(--border)]">{logo ? <Mark logo={logo} look={look} ground={GROUNDS[theme].bg} className="h-[28px] max-w-[130px]" /> : <span className="text-[13px] font-semibold truncate">{name}</span>}</div>
        <div className="grid gap-3 p-4">
          <div className="flex flex-wrap items-center gap-3"><Primary>{t('Add a model')}</Primary><button type="button" className="text-[13px] text-[var(--accent-text)]">{t('See its problems')}</button></div>
          <div className="flex items-center gap-3"><Tick checked onChange={() => undefined}>{t('Checked')}</Tick><span className="h-[4px] flex-1 rounded-full bg-[var(--border)] overflow-hidden"><span className="block h-full w-2/3 rounded-full bg-[var(--accent)]" /></span></div>
          <div className="[&>*]:!mb-0"><Banner tone="danger" title={t('3 serious problems')} /></div>
        </div>
      </div>
    </div>
  )
}
