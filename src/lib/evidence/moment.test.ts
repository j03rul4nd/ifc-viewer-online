// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { readPhotoFile } from './meta'
import { clock } from './spots'
import { inName, inTrack, photoOf, trackOf } from './moment'

const SRT = `1\r\n00:00:00,000 --> 00:00:01,000\r\n2026-12-01 10:00:00.120\r\n[latitude: 41.403630] [longitude: 2.174360] [rel_alt: 52.100 abs_alt: 120.4]\r\n\r\n2\r\n00:00:05,000 --> 00:00:06,000\r\n2026-12-01 10:00:05.120\r\n[latitude: -41.500000] [longitude: -2.500000] [rel_alt: 52.100 abs_alt: 120.4]\r\n`
const JPEG = Uint8Array.from([0xff, 0xd8, 0xff, 0xdb, 0, 4, 1, 1, 0xff, 0xd9])
describe('one picture of a video', () => {
  it('takes the hour and the place from the track of the drone, only near them', () => {
    expect(inTrack(SRT, 0.4)).toEqual({ at: '2026-12-01T10:00:00', place: { lat: 41.40363, lon: 2.17436 } }); expect(inTrack(SRT, 6)).toEqual({ at: '2026-12-01T10:00:05', place: { lat: -41.5, lon: -2.5 } })
    expect(inTrack(SRT, 60)).toEqual({ at: null, place: null }); expect(inTrack('1\n00:00:00,000 --> 00:00:01,000\nHello', 0)).toEqual({ at: null, place: null })
  })
  it('or the hour from its name, and none when nobody says it', () => { expect(inName('VID_20261201_235950.mp4', 15)).toBe('2026-12-02T00:00:05'); expect(inName('DJI_20261201100000_0001.MP4', 0)).toBe('2026-12-01T10:00:00'); expect(inName('MVI_0012.mov', 3)).toBeNull(); expect(inName('20269901_100000.mp4', 3)).toBeNull() })
  it('what is written is what is read back', async () => {
    const { file } = photoOf(JPEG, 'DJI_0007.MP4', 6, SRT), r = await readPhotoFile(file); expect(file.name).toBe('DJI_0007 00.00.06.jpg'); expect(r.at).toContain('2026-12-01T10:00:05'); expect(r.place!.lat).toBeCloseTo(-41.5, 5); expect(r.place!.lon).toBeCloseTo(-2.5, 5)
    const n = photoOf(JPEG, 'MVI_0012.mov', 6, null); expect(n.moment).toEqual({ at: null, place: null }); expect((await readPhotoFile(n.file)).at).toBeNull(); expect(n.file.size).toBe(JPEG.length)
    const d = await readPhotoFile(photoOf(JPEG, 'VID_20261201_100000.mp4', 95, null).file); expect(d.at).toContain('2026-12-01T10:01:35'); expect(d.place).toBeNull()
  })
  it('its track is the one with its name', () => { const l = [{ name: 'DJI_0008.SRT' }, { name: 'dji_0007.srt' }, { name: 'DJI_0007.LRF' }]; expect(trackOf(l, 'DJI_0007.MP4')).toBe(l[1]); expect(trackOf(l, 'DJI_0009.MP4')).toBeNull(); expect([clock(5), clock(95.4), clock(3725)]).toEqual(['0:05', '1:35', '1:02:05']) })
})
