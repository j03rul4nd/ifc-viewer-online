// The signs of ours that go where one of the library goes (the menu, the
// search): the same props, so whoever draws it does not have to know.

import { forwardRef } from 'react'
import type { LucideIcon, LucideProps } from 'lucide-react'
import { THINGS } from './draw'

const icon = (k: keyof typeof THINGS): LucideIcon => {
  const [lines, filled] = THINGS[k] as readonly [string, string?]
  const I = forwardRef<SVGSVGElement, LucideProps>(({ size = 16, strokeWidth, absoluteStrokeWidth: _, color = 'currentColor', ...rest }, ref) => (
    <svg ref={ref} data-sign={k} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth ?? (1.4 * 24) / Number(size)} strokeLinecap="round" strokeLinejoin="round" {...rest}>
      {filled && <path d={filled} fill={color} stroke="none" />}
      <path d={lines} />
    </svg>
  ))
  I.displayName = k
  return I as LucideIcon
}
export const ProjectSign = icon('project'), RuleSign = icon('rule'), ModelSign = icon('model')
