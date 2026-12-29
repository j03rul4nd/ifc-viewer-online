// The sign of a project that has nothing to draw yet: its letters on a tone that
// comes from its name. Ten rows with the same little house are ten equal rows.

import type { CSSProperties } from 'react'
import { initials } from '../workspace/work/roster'
import './sign.css'

/** Eight tones around the wheel, never by chance: the same name is the same one in every computer. */
export const toneOf = (name: string): number => { let n = 11; for (const c of name.trim().toLowerCase()) n = (n * 31 + c.codePointAt(0)!) % 99_991; return (n % 8) * 45 + 20 }

export default function Sign({ name, size }: { name: string; size: 'sm' | 'md' | 'lg' }) {
  return (
    <span aria-hidden data-testid="cover-sign" data-tone={toneOf(name)} className="cover-sign absolute inset-0 grid place-items-center" style={{ '--tone': toneOf(name) } as CSSProperties}>
      <span className={`font-semibold leading-none tracking-[-0.02em] ${size === 'sm' ? 'text-[15px]' : size === 'lg' ? 'text-[20px] -translate-y-3' : 'text-[20px] -translate-y-3'}`}>{initials(name)}</span>
    </span>
  )
}
