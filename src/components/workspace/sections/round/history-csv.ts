// The history of a project in a spreadsheet, with what tells one version from
// another: three disciplines have three «v1». Also the options, with how each one
// ended, and which option a version that counts was.

import { lineParts } from '../../../../lib/workspace/projects/lines'
import { streamOf, type Delivery, type Project } from '../../../../lib/workspace/projects/model'
import { DISCIPLINE, partText, refOf } from '../../../../lib/workspace/round-send/name'
import type { Tr } from '../../../../lib/workspace/round-send/strings'
import type { CsvMore } from '../projects/RealProjects'

/** `tr`: the words of a paper (round-send/strings), the same as in the table of issues. */
export function csvMore(p: Project, tr: Tr, head: CsvMore['head']): CsvMore {
  return {
    head,
    discipline: (d) => { const r = refOf(p, d); return [DISCIPLINE[r.t] ? tr(DISCIPLINE[r.t]) : r.own, ...r.lines.flatMap((l) => (l.is === 'option' ? [] : [l.name || tr('Part {{n}}', { n: l.tag })]))].filter(Boolean).join(' · ') },
    option: (d) => {
      const was = lineParts(streamOf(d))?.kind === 'option' ? undefined : p.lines?.find((l) => l.end?.what === 'chosen' && l.end.as === d.id)
      // Of the one that counts, the option it was: it is this very version.
      const r = was ? { ...refOf(p, { ...d, id: undefined, stream: was.id }), now: { is: 'chosen' as const, v: d.label } } : refOf(p, d), lines = r.lines.filter((l) => l.is === 'option')
      return lines.length ? partText(tr, { ...r, lines }) : ''
    },
  }
}
