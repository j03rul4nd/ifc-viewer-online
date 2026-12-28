import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushTwinPersistence, selectBindings, useTwinDeviceStore } from './twinDeviceStore'
import type { Binding } from '../lib/twin/devices'
import { REC_SEQ } from '../lib/twin/device-record'
import { trainRecords, trainSource } from '../lib/trains/train-feed'

const KEY = 'ifc-twin-devices:v1'
const binding = (id: string): Binding => ({ id, name: id, sourceId: 's', deviceId: 'd', targets: [], rules: [], staleColor: null, staleAfterS: 0 })
const source = { id: 's', name: 's', url: 'https://x.test', intervalS: 30, mapping: { listPath: '', idField: '', timeField: '' }, enabled: false }

describe('twin persistence', () => {
  beforeEach(() => {
    useTwinDeviceStore.getState().replaceAll([source], [])
    flushTwinPersistence()
  })

  it('applies an edit at once and writes it after a pause, not per keystroke', () => {
    vi.useFakeTimers()
    const spy = vi.spyOn(Storage.prototype, 'setItem')
    for (let i = 0; i < 20; i++) useTwinDeviceStore.getState().upsertBinding({ ...binding('b'), name: `n${i}` })
    expect(useTwinDeviceStore.getState().bindings[0].name).toBe('n19')
    expect(spy.mock.calls.filter(([k]) => k === KEY)).toHaveLength(0)
    vi.advanceTimersByTime(1000)
    expect(spy.mock.calls.filter(([k]) => k === KEY)).toHaveLength(1)
    expect(JSON.parse(localStorage.getItem(KEY)!).bindings[0].name).toBe('n19')
    spy.mockRestore()
    vi.useRealTimers()
  })

  it('a pending edit reaches the disk when the page leaves', () => {
    useTwinDeviceStore.getState().upsertBinding(binding('late'))
    window.dispatchEvent(new Event('pagehide'))
    expect(JSON.parse(localStorage.getItem(KEY)!).bindings.map((b: Binding) => b.id)).toEqual(['late'])
  })

  it('adds many bindings as one store change', () => {
    const before = useTwinDeviceStore.getState().version
    useTwinDeviceStore.getState().addBindings([binding('a'), binding('b'), binding('c')])
    expect(useTwinDeviceStore.getState().bindings).toHaveLength(3)
    expect(useTwinDeviceStore.getState().version).toBe(before + 1)
  })
})

describe('a source that changes its address', () => {
  const store = () => useTwinDeviceStore.getState()
  const train = (id: string, at: number, seq?: number) => ({ sourceId: 'map-trains', deviceId: id, at, props: [['odpt:fromStation', 'A'], ['odpt:railway', 'R'], ...(seq === undefined ? [] : [[REC_SEQ, seq]])].map(([field, value]) => ({ field: String(field), value })) })
  it('forgets what the old address said: later live trains do not hide the recorded ones', () => {
    store().replaceAll([trainSource('live', 'live')], [])
    store().ingest('map-trains', [train('live', 1_798_000_000_000)] as never, 1)
    store().upsertSource({ ...trainSource('live', 'live'), intervalS: 60 })
    expect(store().readings.size).toBe(1)
    store().upsertSource(trainSource('recorded', 'recorded'))
    expect(store().readings.size).toBe(0)
    expect(store().status['map-trains']).toBeUndefined()
    store().ingest('map-trains', [train('old', 1_797_000_000_000, 30_000)] as never, 2)
    expect(trainRecords(store().readings.values()).map((r) => r.id)).toEqual(['old'])
  })
})

describe('bindings that rest', () => {
  it('are out of force, not out of the scene, and the list is the same while nothing changes', () => {
    const store = () => useTwinDeviceStore.getState()
    store().replaceAll([source], [binding('a'), binding('b')])
    expect(selectBindings(store())).toBe(store().bindings)
    store().setResting(['b'])
    expect(selectBindings(store()).map((b) => b.id)).toEqual(['a'])
    expect(selectBindings(store())).toBe(selectBindings(store()))
    expect(store().bindings).toHaveLength(2)
    store().setResting([])
    expect(selectBindings(store())).toHaveLength(2)
  })
})
