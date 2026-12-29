// The site sentence of a change of shape: key + params (compare.revision.* texts).

import type { GeoDelta, RevisionChange } from './revision-types'

const mm = (m: number): number => Math.round(m * 1000)
export function shapeSummary(d: GeoDelta): RevisionChange['summary'] {
  if (d.sizeBefore && d.sizeAfter) {
    const diffs = [0, 1, 2].map((k) => Math.abs(d.sizeAfter![k] - d.sizeBefore![k]))
    const axis = diffs.indexOf(Math.max(...diffs))
    if (diffs[axis] > 0) {
      const params = { before: mm(d.sizeBefore[axis]), after: mm(d.sizeAfter[axis]) }
      return axis === 2 ? { key: 'height_mm', params } : { key: 'size_mm', params: { ...params, axis: 'xyz'[axis] } }
    }
  }
  if (d.volumeBefore != null && d.volumeAfter != null) {
    const pct = d.volumeBefore > 0 ? Math.round(((d.volumeAfter - d.volumeBefore) / d.volumeBefore) * 1000) / 10 : 0
    return { key: 'volume_m3', params: { before: d.volumeBefore, after: d.volumeAfter, pct } }
  }
  return { key: 'reshaped', params: {} }
}
