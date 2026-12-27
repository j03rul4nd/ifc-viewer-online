import { describe, expect, it, vi } from 'vitest'
import { holdLinkedCamera } from './linked-camera'

function bench() {
  let on = false, cb = (): void => {}
  const apply = vi.fn(), input = new EventTarget(), stopped = vi.fn()
  const cam = holdLinkedCamera({ apply, input, mapIsOn: () => on, onMapChange: (f) => { cb = f; return stopped } })
  return { apply, input, cam, stopped, open: () => { on = true; cb() }, change: () => cb() }
}

describe('the camera of a link on a map', () => {
  it('goes in when the map opens and again when the city is built', () => {
    const b = bench()
    b.change()
    expect(b.apply).not.toHaveBeenCalled()
    b.open(); b.change()
    expect(b.apply).toHaveBeenCalledTimes(1)
    b.cam.settled()
    expect(b.apply).toHaveBeenCalledTimes(2)
  })
  it.each(['pointerdown', 'wheel', 'keydown'])('leaves the camera alone after a %s', (type) => {
    const b = bench()
    b.open()
    b.input.dispatchEvent(new Event(type))
    b.cam.settled()
    expect(b.apply).toHaveBeenCalledTimes(1)
  })
  it('does not take the click on the map consent for a movement', () => {
    const b = bench()
    b.input.dispatchEvent(new Event('pointerdown'))
    b.open(); b.cam.settled()
    expect(b.apply).toHaveBeenCalledTimes(2)
  })
  it('goes in at once on a map that is already open', () => {
    const apply = vi.fn()
    holdLinkedCamera({ apply, input: new EventTarget(), mapIsOn: () => true, onMapChange: () => () => {} })
    expect(apply).toHaveBeenCalledTimes(1)
  })
  it('works when the map never said it was opening', () => {
    const b = bench()
    b.cam.settled()
    expect(b.apply).toHaveBeenCalledTimes(1)
    expect(b.stopped).toHaveBeenCalled()
  })
})
