import { describe, expect, it } from 'vitest'
import { playRecording, recordedAnswer, recordingOf, rewindRecording, REC_SEQ, isDeviceRecording } from './device-record'
import { parseReadings } from './devices'
import { TOEI_RECORDING, trainModeOf, trainRecords, trainSource } from '../trains/train-feed'
import { trackRows } from '../trains/train-platforms'
import type { TrainPlace } from '../trains/train-layer'

const F = ['owl:sameAs', 'dc:date', 'odpt:railway', 'odpt:fromStation', 'odpt:toStation', 'odpt:trainNumber', 'odpt:delay']
const train = (id: string, date: string, from: string, to: string | null, delay = 0) => ({ 'owl:sameAs': id, 'dc:date': date, 'odpt:railway': 'R', 'odpt:fromStation': from, 'odpt:toStation': to, 'odpt:trainNumber': id, 'odpt:delay': delay })
const rec = recordingOf([
  { t: 1000, items: [train('a', '2026-12-28T07:00:00+09:00', 'X', null), train('b', '2026-12-28T07:00:00+09:00', 'Y', 'X', 120)] },
  { t: 31_000, items: [train('b', '2026-12-28T07:00:30+09:00', 'X', null, 120)] },
], F, { credit: 'c', licence: 'l', source: 's' })

describe('a feed played again', () => {
  it('gives back what was said, field by field, and leaves out what was not', () => {
    expect(isDeviceRecording(JSON.parse(JSON.stringify(rec)))).toBe(true)
    const [a, b] = recordedAnswer(rec, 0)
    expect(a).toEqual({ [REC_SEQ]: 0, ...Object.fromEntries(Object.entries(train('a', '2026-12-28T07:00:00+09:00', 'X', null)).filter(([, v]) => v !== null)) })
    expect(b['odpt:delay']).toBe(120)
    expect(recordedAnswer(rec, 29_999)).toHaveLength(2)
    expect(recordedAnswer(rec, 30_000)).toHaveLength(1)
  })
  it('begins again after its end, and its last answer is still the last', () => {
    const src = trainSource('recorded', ''), readings = new Map<string, ReturnType<typeof parseReadings>[number]>()
    const at = (ms: number) => { for (const r of parseReadings(recordedAnswer(rec, ms), src, 5e12)) readings.set(r.deviceId, r); return trainRecords(readings.values()) }
    expect(at(0).map((r) => [r.id, r.from, r.to, r.delayS])).toEqual([['a', 'X', null, 0], ['b', 'Y', 'X', 120]])
    expect(at(30_000).map((r) => r.id).sort()).toEqual(['a', 'b'])
    const again = at(60_000)
    expect(again).toHaveLength(2)
    expect(again.find((r) => r.id === 'b')!.from).toBe('Y')
    // Its date is the day it was recorded, never now.
    expect(again.every((r) => r.at === Date.parse('2026-12-28T07:00:00+09:00'))).toBe(true)
  })
  it('is asked for once, from its own site or a secure one only', async () => {
    let asked = 0
    const get = (async () => { asked++; return new Response(JSON.stringify(rec)) }) as unknown as typeof fetch
    expect(await playRecording('rec:/a.json', 1e6, get)).toHaveLength(2)
    expect(await playRecording('rec:/a.json', 1e6 + 30_000, get)).toHaveLength(1)
    expect(asked).toBe(1)
    rewindRecording('rec:/a.json')
    expect(await playRecording('rec:/a.json', 9e6, get)).toHaveLength(2)
    expect(await playRecording('rec://evil.example/a.json', 0, get)).toBeUndefined()
    expect(await playRecording('rec:http://a.example/a.json', 0, get)).toBeUndefined()
    expect(asked).toBe(1)
  })
  it('is called a recording', () => {
    expect(trainSource('recorded', '').url).toBe(TOEI_RECORDING)
    expect(trainModeOf([trainSource('recorded', '')])).toBe('recorded')
    expect(trainModeOf([trainSource('live', '')])).toBe('live')
  })
})

describe('what a track has on it', () => {
  const place = (o: Partial<TrainPlace>): TrainPlace => ({ id: 'x', number: '1', line: 'Oedo', colour: null, cars: [], speed: 0, stop: 'S', standing: true, reported: true, guess: false, delayS: null, ways: ['w1'], ...o })
  it('one row for each way; who stands there goes before who is coming', () => {
    const rows = trackRows([place({ number: '2', standing: false, speed: 9, reported: false, ways: ['w1', 'w2'] }), place({ delayS: 90 })], ['w1', 'w2', 'w3', 'w1'], 'recorded', 0)
    expect(rows.map((r) => [r.id, r.state, r.train, r.delay_min, r.basis])).toEqual([['w1', 'standing', '1', 1.5, 'feed'], ['w2', 'coming', '2', null, 'worked-out'], ['w3', 'clear', '', null, '']])
    expect(rows.every((r) => r.trains === 'recorded')).toBe(true)
  })
})
