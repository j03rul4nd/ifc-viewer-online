// The name of a chain of versions, on the screens that also work without La Ronda.

import { disciplineCode } from '../../../../lib/workspace/projects/discipline-words'
import { lineParts, partName, tradeOf } from '../../../../lib/workspace/projects/lines'
import type { Project } from '../../../../lib/workspace/projects/model'

/** The chains of a project with several disciplines (Delivery.stream). */
const TRADE: Record<string, string> = { A: 'Architecture', S: 'Structure', M: 'Air conditioning', E: 'Electrical', P: 'Plumbing', F: 'Fire protection', C: 'Civil works', L: 'Landscape' }

/** "Structure", "Architecture · INT". */
export const chainName = (j: (t: string) => string, p: Project, s: string): string => { const l = lineParts(s), trade = tradeOf(s), own = TRADE[p.discipline] ?? TRADE[disciplineCode(p.discipline)]; return [trade ? j(TRADE[trade] ?? trade) : own ? j(own) : p.discipline, partName(p, s) || l?.tag].filter(Boolean).join(' · ') }
