// How an issue made from clashes stands after a search, in words.

import type { ClashWhy, IssueProposal } from '../../../../../lib/workspace/round/types'
import type { Jt } from '../../projects/strings'
import { form } from '../strings'

/** In one line, without the reasons. */
export function clashStand(c: Jt, p: IssueProposal): string {
  const one = p.of === 1, v = (n: number) => ({ n, of: p.of })
  if (p.suggest === 'resolve') return one ? c('The clash is not there any more') : c('None of the {{n}} clashes is there any more', { n: p.of })
  if (p.suggest === 'reopen') return one ? c('The clash is there again') : form(c('{{n}} of {{of}} clashes is there again/{{n}} of {{of}} clashes are there again', v(p.left)), p.left, '')
  return [
    p.gone > 0 && (one ? c('One of its elements was deleted') : c('In {{n}} of {{of}} clashes an element was deleted', v(p.gone))),
    p.unknown > 0 && (one ? c('It is not known whether the clash is still there') : c('It is not known whether {{n}} of {{of}} clashes are still there', v(p.unknown))),
  ].filter(Boolean).join(' · ')
}

function why(c: Jt, w: ClashWhy): string {
  switch (w) {
    case 'not-searched': return c('Look for clashes in this version to know whether they are still there.')
    case 'no-version': return c('One of the two disciplines has no version in the project.')
    case 'no-file': return c('The file of one of the two models is not in this browser.')
    case 'too-big': return c('One of the two models is too big for this computer.')
    case 'unreadable': return c('One of the two models could not be read.')
    case 'apart': return c('The two models do not meet anywhere.')
    case 'model-moved': return c('One of the two models moved as a whole and the other did not go with it.')
    case 'cut': return c('There are too many clashes to check them all.')
    case 'no-shape': return c('Some of its elements have no shape in this version, so they cannot be measured.')
    case 'repeated-id': return c('Several elements have the same identifier.')
    case 'normal': return c('They still cross, but now it counts as a normal crossing.')
    default: return c('Some of its elements were not found in this version, and it is not known whether they were deleted.')
  }
}
/** Why nobody can tell about some of them: the two reasons with the most. */
export const clashWhy = (c: Jt, p: IssueProposal): string => (p.suggest === 'ask' ? Object.entries(p.clash?.why ?? {}) as Array<[ClashWhy, number]> : []).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([w]) => why(c, w)).join(' ')
/** All of it, for the comment that stays in the issue. */
export const clashSaid = (c: Jt, p: IssueProposal): string => [clashStand(c, p), clashWhy(c, p)].filter(Boolean).join('. ').replace(/\.$/, '')
/** Under the pictures: they come from the 3D of one version against the one before. */
export const onlyThisModel = (c: Jt): string => c('The pictures show only this model, not the one it clashes with.')
