// What each browser is asked for, and when the reader is needed.

import { afterEach, describe, expect, it, vi } from 'vitest'
import { acceptFor, drawable, heicTo, isHeicName, lanesFor, needsReader } from './heic'

const UA = {
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1',
  // Every browser of an iPhone is WebKit inside.
  chromeIos: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0.6778.73 Mobile/15E148 Safari/604.1',
  mac: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15',
  android: 'Mozilla/5.0 (Linux; Android 15; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36',
  chrome: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36',
  firefox: 'Mozilla/5.0 (X11; Linux x86_64; rv:145.0) Gecko/20100101 Firefox/145.0',
}
const kinds = (way: 'gallery' | 'files', ua: string): string[] => acceptFor(way, ['video/*', '.mp4', '.pdf'], ua).split(',')

describe('what the dialog is asked for', () => {
  it('Safari: pictures as they are, and no name of one kind that would turn the others into it', () => {
    for (const ua of [UA.iphone, UA.chromeIos, UA.mac]) { const l = kinds('files', ua); expect(l).toContain('image/*'); expect(l).toContain('.pdf'); expect(l.some((x) => /hei[cf]/.test(x))).toBe(false) }
  })
  it('Android: the gallery opens only with pictures and videos, and the files with something else', () => {
    expect(kinds('gallery', UA.android)).toEqual(['image/*', 'video/*'])
    expect(kinds('files', UA.android)).toContain('application/octet-stream')
  })
  it('the others name the kind, because their computer may not count it as a picture', () => {
    for (const ua of [UA.chrome, UA.firefox]) expect(kinds('files', ua)).toEqual(expect.arrayContaining(['image/*', '.heic', '.heif', '.pdf']))
  })
})

it('one at a time on a phone, two where there is room', () => {
  expect(lanesFor({ userAgent: UA.android, hardwareConcurrency: 8, deviceMemory: 4 })).toBe(1)
  expect(lanesFor({ userAgent: UA.android, hardwareConcurrency: 8, deviceMemory: 8 })).toBe(2)
  expect(lanesFor({ userAgent: UA.iphone, hardwareConcurrency: 8 })).toBe(1)
  expect(lanesFor({ userAgent: UA.chrome, hardwareConcurrency: 8 })).toBe(2)
  expect(lanesFor({ userAgent: UA.chrome, hardwareConcurrency: 4, deviceMemory: 8 })).toBe(1)
})

describe('the reader', () => {
  afterEach(() => vi.unstubAllGlobals())
  const heic = new File([Uint8Array.from('\0\0\0\x18ftypheic\0\0\0\0mif1heic', (c) => c.charCodeAt(0))], 'IMG_1.HEIC'), jpg = new File([new Uint8Array(32)], 'a.jpg', { type: 'image/jpeg' })
  it('is not needed for the others, nor where the browser opens it', async () => {
    const open = vi.fn(async () => ({ close: () => undefined })); vi.stubGlobal('createImageBitmap', open)
    expect(await needsReader(jpg)).toBe(false); expect(open).not.toHaveBeenCalled()
    expect(await needsReader(heic)).toBe(false); expect(open).toHaveBeenCalledOnce()
    expect(await drawable(heic)).toBe(heic)
  })
  it('is needed where it does not, whatever the name says', async () => {
    vi.stubGlobal('createImageBitmap', async () => { throw new Error('no') })
    expect(await needsReader(heic)).toBe(true); expect(await needsReader(new File([heic], 'renamed.jpg', { type: 'image/jpeg' }))).toBe(true)
    // Nothing here to run it with: said, and not left waiting.
    await expect(heicTo(heic, [{ px: 100, quality: 0.8 }])).rejects.toMatchObject({ why: 'reader' })
  })
  it('knows the names', () => { expect(['a.HEIC', 'b.heif', 'c.heic.jpg', 'heic'].map((name) => isHeicName({ name }))).toEqual([true, true, false, false]); expect(isHeicName({ name: 'x', type: 'image/heic' })).toBe(true) })
})
