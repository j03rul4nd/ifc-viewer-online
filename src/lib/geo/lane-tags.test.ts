import { describe, expect, it } from 'vitest'
import { pickLaneTags, reservedLanes } from './lane-tags'

const road = { lanes: 4, oneway: true, reverse: false, drivesLeft: false }

describe('reservedLanes', () => {
  it('puts a bus lane at the kerb of the driving side', () => {
    expect(reservedLanes({ busway: 'lane' }, road).bus).toEqual([3])
    expect(reservedLanes({ busway: 'lane' }, { ...road, drivesLeft: true }).bus).toEqual([0])
    expect(reservedLanes({ 'lanes:bus': '1' }, road).bus).toEqual([3])
    expect(reservedLanes({ 'busway:left': 'lane' }, road).bus).toEqual([0])
  })

  it('reads the lanes one by one, and only a count that matches', () => {
    expect(reservedLanes({ 'bus:lanes': 'designated|yes|yes|yes' }, road).bus).toEqual([0])
    expect(reservedLanes({ 'bus:lanes': 'no|no|no|yes' }, road).bus).toEqual([3])
    expect(reservedLanes({ 'bus:lanes': 'yes|designated' }, road).bus).toEqual([])
    expect(reservedLanes({ 'bus:lanes': 'yes|yes|yes|yes' }, road).bus).toEqual([])
  })

  it('puts a cycle lane at the kerb, both sides of a two-way street', () => {
    expect(reservedLanes({ cycleway: 'lane' }, road).cycle).toEqual([0, 1.5])
    expect(reservedLanes({ cycleway: 'lane' }, { ...road, drivesLeft: true }).cycle).toEqual([1.5, 0])
    expect(reservedLanes({ cycleway: 'lane' }, { ...road, oneway: false }).cycle).toEqual([1.5, 1.5])
    expect(reservedLanes({ 'cycleway:left': 'track', 'cycleway:left:width': '2.2' }, road).cycle).toEqual([2.2, 0])
  })

  it('invents nothing: a separate track is drawn from its own way', () => {
    expect(reservedLanes({ 'cycleway:right': 'separate' }, road)).toEqual({ bus: [], cycle: [0, 0] })
    expect(pickLaneTags({ highway: 'primary', lanes: '4' })).toBeUndefined()
  })
})
