import { describe, expect, it } from 'vitest'
// @ts-expect-error plain browser module, no types
import * as core from './client/embed-core.js'

const APP = 'https://www.ifcvieweronline.eu/'
const form = { ui: 'article', validate: true, accent: '#0a8481', height: 520 }
const url = (text: string, f: object = {}) => core.embedUrl(core.parseInput(text, APP), { ...form, ...f }, APP)

describe('what was pasted', () => {
  it('turns page links into file links', () => {
    expect(core.parseInput('https://github.com/a/b/blob/main/x/m.ifc', APP)).toMatchObject({ kind: 'model', files: ['https://raw.githubusercontent.com/a/b/main/x/m.ifc'], fixed: 'GitHub' })
    expect(core.parseInput('https://www.dropbox.com/scl/fi/k/m.ifc?rlkey=z&dl=0', APP)).toMatchObject({ files: ['https://dl.dropboxusercontent.com/scl/fi/k/m.ifc?rlkey=z'], fixed: 'Dropbox' })
  })
  it('names the hosts no web page can read', () => {
    expect(core.parseInput('https://drive.google.com/file/d/1/view', APP).blocked).toBe('Google Drive')
    expect(core.parseInput('https://acme.sharepoint.com/:u:/s/x', APP).blocked).toBe('SharePoint')
  })
  it('reads several models, scenes and nonsense', () => {
    expect(core.parseInput('https://a.b/1.ifc, https://a.b/2.ifc', APP).files).toHaveLength(2)
    expect(core.parseInput('https://a.b/x.scene.json', APP).kind).toBe('scene')
    expect(core.parseInput('model.ifc', APP).kind).toBe('invalid')
    expect(core.parseInput('javascript:alert(1)', APP).kind).toBe('invalid')
    expect(core.parseInput('', APP).kind).toBe('none')
  })
  it('keeps what a viewer link carries: tours, scenes and deep links', () => {
    const tour = url(`${APP}?model=https://a.b/1.ifc&ui=client&camera=1,2,3,4,5,6#tour=eyJ2Ijox+/=`)
    expect(tour).toContain('#tour=eyJ2Ijox+/=')
    expect(new URL(tour).searchParams.get('camera')).toBe('1,2,3,4,5,6')
    expect(core.parseInput(`${APP}es/#scene=abc_-1`, APP)).toMatchObject({ kind: 'scene', hash: 'scene=abc_-1' })
    expect(url(`${APP}?model=/models/x.ifc`)).toContain(encodeURIComponent(`${APP}models/x.ifc`))
    expect(core.parseInput(`${APP}pricing/`, APP).kind).toBe('invalid')
  })
})

describe('the code', () => {
  const src = core.parseInput('https://a.b/m.ifc?x=1&y=2', APP)
  const u = core.embedUrl(src, form, APP)
  it('asks only for what differs from the default', () => {
    expect(url('https://a.b/m.ifc', { ui: 'minimal' })).toBe(`${APP}?model=https%3A%2F%2Fa.b%2Fm.ifc&embed=1`)
    expect(url('https://a.b/m.ifc', { start: 'analysis=year:passive', accent: '#FF0000' })).toContain('accent=ff0000&analysis=year%3Apassive')
  })
  it('iframe: survives quotes in the description and loads on click without a script', () => {
    const doc = new DOMParser().parseFromString(core.iframeCode(u, { ...form, title: '"><script>x</script>' }, 'Open'), 'text/html')
    expect(doc.querySelectorAll('script')).toHaveLength(0)
    expect(doc.querySelector('iframe')!.getAttribute('src')).toBe(u)
    const cover = new DOMParser().parseFromString(core.iframeCode(u, { ...form, click: true }, 'Open <b>'), 'text/html').querySelector('iframe')!
    expect(cover.hasAttribute('src')).toBe(false)
    const inner = new DOMParser().parseFromString(cover.getAttribute('srcdoc')!, 'text/html')
    expect(inner.querySelector('a')!.getAttribute('href')).toBe(u)
    expect(inner.querySelector('b')).toBeNull()
  })
  it('shortcode and tag only when they can say it all', () => {
    expect(core.wordpressCode(src, form)).toBe('[ifc_viewer model="https://a.b/m.ifc?x=1&y=2" ui="article" wheel="ctrl" height="520"]')
    expect(core.wordpressCode(src, { ...form, panel: true })).toBeNull()
    expect(core.tagCode(src, { ...form, bg: 'white' }, APP)).toContain('background="white"')
    const tour = core.parseInput(`${APP}?model=https://a.b/1.ifc#tour=abc`, APP)
    expect(core.wordpressCode(tour, form)).toBeNull()
    expect(core.tagCode(tour, form, APP)).toBeNull()
  })
})

describe('can a visitor open it?', () => {
  const res = (body: string, init?: ResponseInit) => async () => new Response(body, init)
  it('tells the cases apart', async () => {
    expect(await core.checkFile('https://a.b/m.ifc', { fetch: res('ISO-10303-21;', { headers: { 'content-length': '2048' } }) })).toEqual({ state: 'ok', size: 2048 })
    expect((await core.checkFile('https://a.b/m', { fetch: res('<!DOCTYPE html><p>') })).state).toBe('page')
    expect(await core.checkFile('https://a.b/m.ifc', { fetch: res('', { status: 404 }) })).toEqual({ state: 'http', status: 404 })
    expect((await core.checkFile('http://a.b/m.ifc', { secure: true })).state).toBe('mixed')
    expect((await core.checkFile('https://a.b/m.ifc', { fetch: async () => { throw new TypeError('Failed to fetch') } })).state).toBe('cors')
  })
})
