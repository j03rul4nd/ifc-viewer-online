// The pieces of data that the sentence of a decision names: what they are, and
// what they say in the first of its elements.

import type { ReviewInput } from '../../../../../lib/workspace/decide/review'
import type { ReviewItem } from '../../../../../lib/workspace/decide/types'
import { dataIn, type About } from '../../../../../lib/workspace/what/about'
import { versionOf } from './story-of'

export function dataOf(i: ReviewItem, input: ReviewInput, text: string): Array<readonly [string, About]> {
  const empty = i.prints.flatMap((p) => (p.k === 'problem' ? /Property "(.*?)"/.exec(p.m)?.[1] ?? [] : [])), e = i.els.find((x) => x.g), d = e && versionOf(input, i, e.g)
  return dataIn(text, e && d ? { project: input.project, delivery: d, el: e } : undefined, empty)
}
