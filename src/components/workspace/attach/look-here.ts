// Which files are looked at here, and how a point inside one is told. Apart from
// Look.tsx, that comes only when one is opened.

import { clock, lookOf } from '../../../lib/evidence/spots'
import type { Link, Proof } from '../../../lib/evidence/types'
import type { Ft } from './strings'

/** The ones that open here. A photo of the site has its own page. */
export const looksHere = (p: Pick<Proof, 'kind' | 'name' | 'kept'>): boolean => p.kind === 'document' && p.kept.original && (['pdf', 'video', 'table'].includes(lookOf(p.name)) || /\.(png|jpe?g|webp)$/i.test(p.name))
export const atText = (f: Ft, at: Link['at']): string => (!at ? '' : at.second !== undefined ? f('Minute {{time}}', { time: clock(at.second) }) : at.page ? f('Page {{n}}', { n: at.page }) : '')
