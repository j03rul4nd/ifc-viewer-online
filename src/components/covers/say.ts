// ─── What is seen in a picture, or why there is none, in words ────────────────
// For who does not see it, and for any screen that asked for one by itself
// (lib/covers/one.ts). What was cut, taken out or seen through is always said.

import type { CoverOf, Why } from '../../lib/covers/recipes'
import type { About } from '../../lib/covers/store'
import type { Jt } from '../workspace/sections/projects/strings'

export const thingName = (o: CoverOf): string => (o.kind === 'file' ? o.file.name : o.kind === 'issue' ? o.issue.title : o.kind === 'moment' ? o.says : o.kind === 'project' || o.kind === 'clash' ? o.project.name : `${o.project.name} ${o.delivery.label}`)

/** Of one thing: how it is shown. */
export function howOf(k: Jt, a: About): string[] {
  return [a.under ? k('It is under the floor, and is seen through it.') : a.how === 'cut' ? k('Its floor is open, to see inside.') : a.how === 'through' ? k('It is seen through the building.') : '',
    a.taken ? k('What stood in the way is not drawn.') : '', a.apart ? k('It is far from everything else.') : '', a.little ? k('In a corner, the whole building and where it is.') : ''].filter(Boolean)
}
export function altOf(k: Jt, o: CoverOf, about: About): string {
  const name = thingName(o), and = (first: string): string => [first, ...howOf(k, about)].join(' ')
  if (o.kind === 'changes' || about.marks) return k('What changed in {{name}}: new in green, gone in red, moved in blue, changed in orange', { name })
  if (o.kind === 'rules') return k('The elements of {{name}} that fail one rule, in red', { name })
  if (o.kind === 'clash') return and(`${k('Two elements that cross, one in amber and one in blue')}.`)
  if (o.kind === 'fit') return k('{{name}} in blue, inside {{other}}', { name: `${o.project.name} ${o.delivery.fileName}`, other: o.with.fileName })
  if (o.kind === 'issue' || o.kind === 'moment') return and(`${k('{{name}}: its elements, in colour', { name })}.`)
  if (o.kind === 'element') return and(about.place === 'gone' ? k('An element that is not in {{name}} any more: in red, where it was.', { name }) : about.place === 'moved' ? k('An element of {{name}}: in blue where it is now, in pale blue where it was.', { name }) : k('An element of {{name}}, in colour.', { name }))
  if (o.kind === 'storey') return about.how === 'through' ? k('What there is on a floor of {{name}}, in blue', { name }) : k('A floor of {{name}}, cut from above', { name })
  return k(about.cut ? '{{name}}, cut to see inside' : about.shape === 'services' ? '{{name}}: its pipes, ducts and cables' : '{{name}}, seen from outside', { name }) + (about.left?.length ? ` ${k('Without {{list}}, because of its size.', { list: about.left.join(', ') })}` : '')
}
/** One short line, or nothing when there is nothing that a person can do with it. */
export function whyOf(k: Jt, o: CoverOf, why: Why): string | null {
  switch (why) {
    case 'no-file': return k('Its file is not in this browser')
    case 'nothing': return o.kind === 'project' ? k('No versions yet') : null
    case 'no-shape': return k('It has no shape in the file')
    case 'gone': return k('It is not in this version')
    case 'heavy': return k('Its file is too big for a picture')
    case 'unseen': return k('It cannot be seen from any side')
    case 'failed': return k('Its picture could not be made')
    default: return null
  }
}
