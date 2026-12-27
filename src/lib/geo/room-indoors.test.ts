import { describe, expect, it } from 'vitest'
import { markIndoors } from './room-indoors'

const cells: [number, number, number] = [30, 14, 30], cellM = 0.5
const at = (x: number, y: number, z: number): number => x + 30 * (y + 14 * z)
/** A house 14 x 5 x 14 m: walls, a floor between two storeys, a roof that sticks out 2 m, and one window. */
function house(): { solid: Uint8Array; shell: Uint8Array } {
  const solid = new Uint8Array(30 * 14 * 30), shell = solid.slice()
  for (let x = 4; x < 26; x++) for (let z = 4; z < 26; z++) for (let y = 0; y < 11; y++) {
    const wall = x === 4 || x === 25 || z === 4 || z === 25
    if (wall || y === 0 || y === 5 || y === 10) solid[at(x, y, z)] = 1
  }
  for (let x = 0; x < 30; x++) for (let z = 0; z < 5; z++) solid[at(x, 10, z)] = 1
  for (let x = 12; x < 16; x++) for (let y = 2; y < 5; y++) { solid[at(x, y, 4)] = 0; shell[at(x, y, 4)] = 1 }
  return { solid, shell }
}

describe('indoors and outdoors of a house', () => {
  const { solid, shell } = house(), r = markIndoors(solid, shell, cells, cellM)
  it('leaves the street, the roof and what lies under the eaves to the day', () => {
    expect(r[at(1, 2, 28)]).toBe(0)
    expect(r[at(15, 12, 15)]).toBe(0)
    expect(r[at(14, 8, 2)]).toBe(0)
  })
  it('gives the rooms to the lamps, less so by a window', () => {
    expect(r[at(15, 8, 15)]).toBe(255)
    expect(r[at(14, 3, 6)]).toBeGreaterThan(110); expect(r[at(14, 3, 6)]).toBeLessThan(170)
    expect(r[at(14, 3, 20)]).toBe(255)
  })
  it('knows a hole in the wall from a window: there the open air comes in, and fades', () => {
    const open = house(); open.shell.fill(0)
    const s = markIndoors(open.solid, open.shell, cells, cellM)
    expect(s[at(14, 3, 6)]).toBe(0)
    expect(s[at(14, 3, 16)]).toBeGreaterThan(100)
    expect(s[at(15, 8, 15)]).toBe(255)
  })
  it('sees the sky down a light well', () => {
    const { solid: a, shell: b } = house()
    for (let y = 5; y < 11; y += 5) for (let x = 14; x < 18; x++) for (let z = 14; z < 18; z++) a[at(x, y, z)] = 0
    expect(markIndoors(a, b, cells, cellM)[at(16, 3, 16)]).toBe(0)
  })
})
