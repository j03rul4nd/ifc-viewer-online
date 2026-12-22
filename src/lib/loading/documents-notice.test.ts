import { describe, it, expect } from 'vitest'
import { documentsNotice, planDrop } from './drop-plan'

const f = (name: string) => new File(['x'], name)

describe('documentsNotice', () => {
  it('a GPS-less photo from the Add sheet is announced even off the full toolbar', () => {
    const photo = f('IMG_0001.jpg')
    const plan = planDrop([photo], {} as never)
    expect(plan.documents).toEqual([photo])
    expect(documentsNotice(plan.documents, 1, { interactive: false, via: 'menu', quiet: false }))
      .toEqual({ key: 'drop.photosKept', count: 1 })
  })
  it('mixed documents from the sheet get the generic note', () => {
    expect(documentsNotice([f('a.jpg'), f('b.pdf')], 2, { interactive: false, via: 'menu', quiet: false })?.key).toBe('drop.documentsKept')
  })
  it('a desktop drop keeps the usual note', () => {
    expect(documentsNotice([f('a.jpg')], 1, { interactive: true, via: 'drop', quiet: false })?.key).toBe('drop.documentsKept')
  })
  it('stays silent for quiet hosts, non-interactive drops and duplicates', () => {
    expect(documentsNotice([f('a.jpg')], 1, { interactive: true, via: 'menu', quiet: true })).toBeNull()
    expect(documentsNotice([f('a.jpg')], 1, { interactive: false, via: 'drop', quiet: false })).toBeNull()
    expect(documentsNotice([f('a.jpg')], 0, { interactive: true, via: 'menu', quiet: false })).toBeNull()
  })
})
