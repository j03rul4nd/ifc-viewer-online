import { parsePanelAllowlist } from './ui/panel-rail'
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import {
  parseAppUrlParams,
  resolveEmbedChrome,
  buildEmbedUrl,
  buildIframeSnippet,
  isLoadableUrl,
  parseInvitePath,
  emitEmbedEvent,
  rememberHostOrigin,
  __resetHostOrigin,
  acceptEmbedCommand,
  pinHostOriginEarly,
  analysisParam,
  siteParam,
} from './url-params'

const MODEL = 'https://host.example/model.ifc'

describe('parseAppUrlParams', () => {
  it('returns empty defaults for no params', () => {
    const p = parseAppUrlParams('')
    expect(p.modelUrls).toEqual([])
    expect(p.embed).toBe(false)
    expect(p.autoValidate).toBe(true)
    expect(p.preset).toBe('minimal')
  })

  it('parses a single model URL', () => {
    const p = parseAppUrlParams(`?model=${encodeURIComponent(MODEL)}`)
    expect(p.modelUrls).toEqual([MODEL])
    expect(p.embed).toBe(false) // embed is opt-in
  })

  it('splits comma-separated and repeated model params (with aliases)', () => {
    const p = parseAppUrlParams(
      `?model=${encodeURIComponent('https://h/a.ifc')},${encodeURIComponent('https://h/b.ifc')}` +
      `&src=${encodeURIComponent('https://h/c.ifc')}`,
    )
    expect(p.modelUrls).toEqual(['https://h/a.ifc', 'https://h/b.ifc', 'https://h/c.ifc'])
  })

  it('drops non-http(s) model URLs', () => {
    const p = parseAppUrlParams(`?model=${encodeURIComponent('ftp://h/a.ifc')},${encodeURIComponent(MODEL)}`)
    expect(p.modelUrls).toEqual([MODEL])
  })

  it('treats ?embed (no value) as true', () => {
    expect(parseAppUrlParams('?embed').embed).toBe(true)
    expect(parseAppUrlParams('?embed=1').embed).toBe(true)
    expect(parseAppUrlParams('?embed=0').embed).toBe(false)
    expect(parseAppUrlParams('?embed=false').embed).toBe(false)
  })

  it('a ?ui preset implies embed mode', () => {
    const p = parseAppUrlParams('?ui=kiosk')
    expect(p.embed).toBe(true)
    expect(p.preset).toBe('kiosk')
  })

  it('falls back to minimal for an unknown preset', () => {
    expect(parseAppUrlParams('?ui=bogus&embed=1').preset).toBe('minimal')
  })

  it('parses validate, select, isolate and lang', () => {
    const p = parseAppUrlParams('?validate=0&select=42&isolate=IfcWallStandardCase&lang=es')
    expect(p.autoValidate).toBe(false)
    expect(p.select).toBe(42)
    expect(p.isolate).toBe('IFCWALL') // canonicalized + uppercased
    expect(p.lang).toBe('es')
  })

  it('ignores a non-positive select', () => {
    expect(parseAppUrlParams('?select=0').select).toBeUndefined()
    expect(parseAppUrlParams('?select=abc').select).toBeUndefined()
  })

  it('captures granular overrides only when present', () => {
    const p = parseAppUrlParams('?embed=1&tree=1&sidebar=0')
    expect(p.overrides.tree).toBe(true)
    expect(p.overrides.sidebar).toBe(false)
    expect(p.overrides.toolbar).toBeUndefined()
  })

  it('parses the invite/campaign tag from ?ref and the ?invite alias', () => {
    expect(parseAppUrlParams('?ref=li_ignacy').ref).toBe('li_ignacy')
    expect(parseAppUrlParams('?invite=hn').ref).toBe('hn')
    expect(parseAppUrlParams('?ref=md_duplicate-guids').ref).toBe('md_duplicate-guids')
  })

  it('rejects malformed invite tags (non-PII safety)', () => {
    expect(parseAppUrlParams('').ref).toBeUndefined()
    expect(parseAppUrlParams(`?ref=${encodeURIComponent('<script>')}`).ref).toBeUndefined()
    expect(parseAppUrlParams(`?ref=${encodeURIComponent('a b')}`).ref).toBeUndefined()
    expect(parseAppUrlParams(`?ref=${'a'.repeat(65)}`).ref).toBeUndefined()
  })
})

describe('parseInvitePath', () => {
  it('extracts the code from /i/<code> and /invite/<code>', () => {
    expect(parseInvitePath('/i/li_ignacy')).toBe('li_ignacy')
    expect(parseInvitePath('/invite/li_ignacy')).toBe('li_ignacy')
    expect(parseInvitePath('/i/hn/')).toBe('hn')        // trailing slash tolerated
    expect(parseInvitePath('/i/md_duplicate-guids')).toBe('md_duplicate-guids')
  })

  it('returns undefined for non-invite paths and malformed codes', () => {
    expect(parseInvitePath('/')).toBeUndefined()
    expect(parseInvitePath('/viewer')).toBeUndefined()
    expect(parseInvitePath('/i/')).toBeUndefined()
    expect(parseInvitePath('/i/bad code')).toBeUndefined()
    expect(parseInvitePath(`/i/${'a'.repeat(65)}`)).toBeUndefined()
    expect(parseInvitePath('/i/li_ignacy/extra')).toBeUndefined()
  })
})

describe('resolveEmbedChrome', () => {
  it('returns the full app chrome when not embedded', () => {
    const c = resolveEmbedChrome(parseAppUrlParams(`?model=${encodeURIComponent(MODEL)}`))
    expect(c).toMatchObject({ embed: false, showHome: true, showTree: true, openPanel: true })
  })

  it('applies the minimal preset', () => {
    const c = resolveEmbedChrome(parseAppUrlParams('?embed=1'))
    expect(c).toMatchObject({
      embed: true, showToolbar: true, showSidebar: true, showCameraControls: true,
      showTree: false, openPanel: false, showHome: false,
    })
  })

  it('applies the kiosk preset', () => {
    const c = resolveEmbedChrome(parseAppUrlParams('?ui=kiosk'))
    expect(c).toMatchObject({
      showToolbar: false, showTree: false, showSidebar: false,
      openPanel: false, showCameraControls: false, showHome: false,
    })
  })

  it('lets granular params override the preset', () => {
    const c = resolveEmbedChrome(parseAppUrlParams('?embed=1&tree=1&sidebar=0&home=1'))
    expect(c.showTree).toBe(true)
    expect(c.showSidebar).toBe(false)
    expect(c.showHome).toBe(true)
  })
})

describe('isLoadableUrl', () => {
  it('accepts http(s) and rejects other schemes', () => {
    expect(isLoadableUrl('https://h/a.ifc')).toBe(true)
    expect(isLoadableUrl('http://h/a.ifc')).toBe(true)
    expect(isLoadableUrl('ftp://h/a.ifc')).toBe(false)
    expect(isLoadableUrl('javascript:alert(1)')).toBe(false)
    expect(isLoadableUrl('')).toBe(false)
  })
})

describe('buildEmbedUrl / buildIframeSnippet', () => {
  const base = 'https://app.example/base/'

  it('builds a minimal embed URL', () => {
    const url = new URL(buildEmbedUrl({ baseUrl: base, modelUrl: MODEL, preset: 'minimal', autoValidate: true }))
    expect(url.origin + url.pathname).toBe('https://app.example/base/')
    expect(url.searchParams.get('model')).toBe(MODEL)
    expect(url.searchParams.get('embed')).toBe('1')
    expect(url.searchParams.get('ui')).toBeNull()       // minimal omitted
    expect(url.searchParams.get('validate')).toBeNull() // default omitted
  })

  it('serializes non-default options', () => {
    const url = new URL(buildEmbedUrl({
      baseUrl: base, modelUrl: MODEL, fileName: 'a.ifc',
      preset: 'kiosk', autoValidate: false, openPanel: true, lang: 'de',
    }))
    expect(url.searchParams.get('ui')).toBe('kiosk')
    expect(url.searchParams.get('validate')).toBe('0')
    expect(url.searchParams.get('panel')).toBe('1')
    expect(url.searchParams.get('name')).toBe('a.ifc')
    expect(url.searchParams.get('lang')).toBe('de')
  })

  it('round-trips through the parser', () => {
    const url = buildEmbedUrl({ baseUrl: base, modelUrl: MODEL, preset: 'full', autoValidate: false })
    const p = parseAppUrlParams(new URL(url).search)
    expect(p.modelUrls).toEqual([MODEL])
    expect(p.embed).toBe(true)
    expect(p.preset).toBe('full')
    expect(p.autoValidate).toBe(false)
  })

  it('wraps a URL in an iframe snippet', () => {
    const snippet = buildIframeSnippet('https://x/y', { height: 480 })
    expect(snippet).toContain('src="https://x/y"')
    expect(snippet).toContain('height="480"')
    expect(snippet).toContain('loading="lazy"')
    expect(snippet.trim().startsWith('<iframe')).toBe(true)
  })
})

// ── Sun-study deep link (?solar= / ?moon=) ──────────────────────────────────────

describe('parseAppUrlParams · solar deep link', () => {
  it('parses the full YYYY-MM-DDTHH:MM form', () => {
    const p = parseAppUrlParams('?solar=2026-06-21T16:30')
    expect(p.solar).toEqual({ year: 2026, month: 6, day: 21, minutes: 16 * 60 + 30 })
  })

  it('parses the evergreen MM-DDTHH:MM form (no year)', () => {
    const p = parseAppUrlParams('?solar=12-21T09:00')
    expect(p.solar).toEqual({ year: undefined, month: 12, day: 21, minutes: 540 })
  })

  it('rejects malformed or out-of-range values', () => {
    for (const bad of ['?solar=junk', '?solar=13-01T10:00', '?solar=06-32T10:00', '?solar=06-21T25:00', '?solar=06-21T10:75', '?solar=6-21T10:00']) {
      expect(parseAppUrlParams(bad).solar).toBeUndefined()
    }
    expect(parseAppUrlParams('').solar).toBeUndefined()
  })

  it('reads the moon flag independently', () => {
    expect(parseAppUrlParams('?solar=06-21T22:00&moon=1').solarMoon).toBe(true)
    expect(parseAppUrlParams('?solar=06-21T22:00&moon=0').solarMoon).toBe(false)
    expect(parseAppUrlParams('?solar=06-21T22:00').solarMoon).toBeUndefined()
  })
})

// ── Rain-flood deep link (?flood=) ───────────────────────────────────────────

describe('parseAppUrlParams · flood deep link', () => {
  it('takes a storm alone, or with a cell, edges and soil in any order', () => {
    expect(parseAppUrlParams('?flood=extreme').flood).toEqual({ storm: 'extreme' })
    expect(parseAppUrlParams('?flood=closed,1m,storm,loam').flood).toEqual({ storm: 'storm', cellM: 1, boundary: 'closed', infiltration: 'loam' })
    expect(parseAppUrlParams('?flood=Intense,5M,sealed').flood).toEqual({ storm: 'intense', cellM: 5, infiltration: 'none' })
  })

  it('needs a storm, and ignores what it does not know', () => {
    expect(parseAppUrlParams('?flood=1m,closed').flood).toBeUndefined()
    expect(parseAppUrlParams('?flood=').flood).toBeUndefined()
    expect(parseAppUrlParams('?flood=shower,3m,muddy').flood).toEqual({ storm: 'shower' })
  })
})

// ── Solar-analysis deep link (?analysis=) and study site (?site=) ────────────

describe('parseAppUrlParams · analysis deep link', () => {
  it('reads a period and a metric in any order, with : or , between them', () => {
    expect(parseAppUrlParams('?analysis=year:passive').analysis).toEqual({ period: 'year', metric: 'passive' })
    expect(parseAppUrlParams('?analysis=passive,hot').analysis).toEqual({ period: 'hotSeason', metric: 'passive' })
    expect(parseAppUrlParams('?analysis=Cold:Active').analysis).toEqual({ period: 'coldSeason', metric: 'irradiation' })
    expect(parseAppUrlParams('?analysis=winter:sun').analysis).toEqual({ period: 'winterSolstice', metric: 'sunHours' })
    expect(parseAppUrlParams('?analysis=summer,probable').analysis).toEqual({ period: 'summerSolstice', metric: 'probableSun' })
    expect(parseAppUrlParams('?analysis=equinox:sky').analysis).toEqual({ period: 'equinox', metric: 'skyView' })
  })

  it("accepts the panel's own ids as aliases", () => {
    expect(parseAppUrlParams('?analysis=hotSeason:irradiation').analysis).toEqual({ period: 'hotSeason', metric: 'irradiation' })
    expect(parseAppUrlParams('?analysis=coldSeason:sunHours').analysis).toEqual({ period: 'coldSeason', metric: 'sunHours' })
    expect(parseAppUrlParams('?analysis=winterSolstice:probableSun').analysis).toEqual({ period: 'winterSolstice', metric: 'probableSun' })
    expect(parseAppUrlParams('?analysis=summerSolstice:skyView').analysis).toEqual({ period: 'summerSolstice', metric: 'skyView' })
  })

  it('defaults to the year, and `1` (or a bare flag) means just that', () => {
    expect(parseAppUrlParams('?analysis=1').analysis).toEqual({ period: 'year' })
    expect(parseAppUrlParams('?analysis').analysis).toEqual({ period: 'year' })
    expect(parseAppUrlParams('?analysis=passive').analysis).toEqual({ period: 'year', metric: 'passive' })
    expect(parseAppUrlParams('?analysis=fine').analysis).toEqual({ period: 'year', precision: 'fine' })
  })

  it('reads the base temperature in either spelling, decimals and below zero included', () => {
    expect(parseAppUrlParams('?analysis=hot:base21').analysis).toEqual({ period: 'hotSeason', baseC: 21 })
    expect(parseAppUrlParams('?analysis=year:passive:base=15').analysis).toEqual({ period: 'year', metric: 'passive', baseC: 15 })
    expect(parseAppUrlParams('?analysis=base18.5,passive').analysis).toEqual({ period: 'year', metric: 'passive', baseC: 18.5 })
    expect(parseAppUrlParams('?analysis=base-5').analysis).toEqual({ period: 'year', baseC: -5 })
    expect(parseAppUrlParams('?analysis=base=-10:base40').analysis?.baseC).toBe(40)
  })

  it('drops a base outside −10…40 or not a number, and ignores what it does not know', () => {
    expect(parseAppUrlParams('?analysis=passive:base41').analysis).toEqual({ period: 'year', metric: 'passive' })
    expect(parseAppUrlParams('?analysis=passive:base-11').analysis).toEqual({ period: 'year', metric: 'passive' })
    expect(parseAppUrlParams('?analysis=passive:basewarm:base:base1e3').analysis).toEqual({ period: 'year', metric: 'passive' })
    expect(parseAppUrlParams('?analysis=year:glare:ultra:standard').analysis).toEqual({ period: 'year', precision: 'standard' })
    expect(parseAppUrlParams('?analysis=constructor:toString:__proto__').analysis).toEqual({ period: 'year' })
  })

  it('stays off when absent or turned off', () => {
    expect(parseAppUrlParams('').analysis).toBeUndefined()
    expect(parseAppUrlParams('?analysis=0').analysis).toBeUndefined()
    expect(parseAppUrlParams('?analysis=off').analysis).toBeUndefined()
  })
})

describe('parseAppUrlParams · site override', () => {
  it('reads lat,lon', () => {
    expect(parseAppUrlParams('?site=43.87,-79.44').site).toEqual({ lat: 43.87, lon: -79.44 })
    expect(parseAppUrlParams('?site=%2043.87%20,%20-79.44%20').site).toEqual({ lat: 43.87, lon: -79.44 })
    expect(parseAppUrlParams('?site=-90,180').site).toEqual({ lat: -90, lon: 180 })
  })

  it('rejects anything that is not two finite numbers on the globe', () => {
    for (const bad of ['', 'toronto', '43.87', '43.87,', ',-79.44', '43.87,-79.44,10', '91,0', '0,181', '-90.5,0', 'NaN,0', 'Infinity,0', '43.87;-79.44']) {
      expect(parseAppUrlParams(`?site=${bad}`).site).toBeUndefined()
    }
    expect(parseAppUrlParams('').site).toBeUndefined()
  })
})

describe('analysisParam / siteParam', () => {
  it('write what the parser reads back, for every period and metric', () => {
    const periods = ['year', 'hotSeason', 'coldSeason', 'winterSolstice', 'summerSolstice', 'equinox'] as const
    const metrics = ['passive', 'irradiation', 'sunHours', 'probableSun', 'skyView'] as const
    for (const period of periods) {
      for (const metric of metrics) {
        const link = { period, metric, baseC: -2.5, precision: 'fine' as const }
        expect(parseAppUrlParams(`?analysis=${encodeURIComponent(analysisParam(link))}`).analysis).toEqual(link)
      }
      expect(parseAppUrlParams(`?analysis=${analysisParam({ period })}`).analysis).toEqual({ period })
    }
    const site = { lat: 43.87, lon: -79.44 }
    expect(parseAppUrlParams(`?site=${encodeURIComponent(siteParam(site))}`).site).toEqual(site)
  })
})

// ── Scene deep links (?map= / ?scan=) ────────────────────────────────────────
// The two params that turn the Poblenou federated set into a single link: the
// building on its real plot, with its survey scan on top of it.

describe('parseAppUrlParams · map deep link', () => {
  it('reads the plain on/off form', () => {
    expect(parseAppUrlParams('?map=1').map).toEqual({ enabled: true })
    expect(parseAppUrlParams('?map').map).toEqual({ enabled: true })
    expect(parseAppUrlParams('?map=true').map).toEqual({ enabled: true })
  })

  it('treats an explicit off exactly like an absent param', () => {
    // Not `{ enabled: false }`: nothing downstream should have to decide
    // between "turn it off" and "was never asked", because they are the same.
    expect(parseAppUrlParams('?map=0').map).toBeUndefined()
    expect(parseAppUrlParams('').map).toBeUndefined()
  })

  it('reads the layer list, and a layer implies the map', () => {
    expect(parseAppUrlParams('?map=terrain').map).toEqual({ enabled: true, terrain: true })
    expect(parseAppUrlParams('?map=terrain,buildings').map)
      .toEqual({ enabled: true, terrain: true, buildings: true })
    expect(parseAppUrlParams('?map=buildings,showcase').map)
      .toEqual({ enabled: true, buildings: true, detail: 'showcase' })
  })

  it('survives a typo in one layer rather than dropping the feature', () => {
    // A host that misspells a layer should lose that layer, not the map.
    expect(parseAppUrlParams('?map=terain,buildings').map)
      .toEqual({ enabled: true, buildings: true })
    expect(parseAppUrlParams('?map=nonsense').map).toEqual({ enabled: true })
  })

  it('is case- and whitespace-insensitive', () => {
    expect(parseAppUrlParams('?map=%20Terrain%20,%20BUILDINGS%20').map)
      .toEqual({ enabled: true, terrain: true, buildings: true })
  })
})

describe('parseAppUrlParams · scan deep link', () => {
  it('accepts one scan, several, and repeats — like ?model=', () => {
    expect(parseAppUrlParams('?scan=https://h/a.las').scanUrls).toEqual(['https://h/a.las'])
    expect(parseAppUrlParams('?scan=https://h/a.las,https://h/b.laz').scanUrls)
      .toEqual(['https://h/a.las', 'https://h/b.laz'])
    expect(parseAppUrlParams('?scan=https://h/a.las&scan=https://h/b.laz').scanUrls)
      .toEqual(['https://h/a.las', 'https://h/b.laz'])
  })

  it('takes same-origin relative paths, which is how our own demo links read', () => {
    expect(parseAppUrlParams('?scan=/models/poblenou/poblenou-site-scan.las').scanUrls)
      .toEqual(['/models/poblenou/poblenou-site-scan.las'])
  })

  it('drops anything that is not http(s)', () => {
    // Same gate as ?model=. A deep link is attacker-controlled input.
    expect(parseAppUrlParams('?scan=javascript:alert(1)').scanUrls).toEqual([])
    expect(parseAppUrlParams('?scan=file:///etc/passwd').scanUrls).toEqual([])
    expect(parseAppUrlParams('?scan=data:text/plain,x').scanUrls).toEqual([])
  })

  it('is an empty list when nobody asked', () => {
    expect(parseAppUrlParams('').scanUrls).toEqual([])
  })
})

// ── Where replies go ──────────────────────────────────────────────────────────
// A previous comment on emitEmbedEvent claimed payloads "never contain model
// contents, only meta". That has not been true for a long time: `result`
// envelopes carry whatever the SDK asked for — getElement returns an element's
// attributes and property sets — and pointcloud-picked carries the survey
// coordinates of a real site. With '*' every one of those is readable by any
// script on the embedding page, not just the host's own code.

describe('emitEmbedEvent target origin', () => {
  let posted: Array<{ message: unknown; target: string }> = []
  let originalParent: unknown

  beforeEach(() => {
    posted = []
    __resetHostOrigin()
    originalParent = Object.getOwnPropertyDescriptor(window, 'parent')
    Object.defineProperty(window, 'parent', {
      configurable: true,
      value: {
        postMessage: (message: unknown, target: string) => { posted.push({ message, target }) },
      },
    })
  })

  afterEach(() => {
    if (originalParent) {
      Object.defineProperty(window, 'parent', originalParent as PropertyDescriptor)
    }
  })

  it('broadcasts before any host has identified itself', () => {
    // Lifecycle events can fire before the host sends a single command. A
    // message nobody can receive would be strictly worse than a broadcast one.
    emitEmbedEvent('ready')
    expect(posted[0].target).toBe('*')
  })

  it('addresses replies to the origin that asked', () => {
    rememberHostOrigin('https://cde.example.com')
    emitEmbedEvent('result', { requestId: 'r1', ok: true, data: { secret: 1 } })
    expect(posted[0].target).toBe('https://cde.example.com')
  })

  it('ignores an opaque origin rather than sending to a target postMessage rejects', () => {
    // A sandboxed or file:// parent reports "null", and postMessage throws on it
    // as a target. Those hosts keep the broadcast behaviour deliberately.
    rememberHostOrigin('null')
    emitEmbedEvent('ready')
    expect(posted[0].target).toBe('*')
  })

  it('ignores undefined, which is what a synthetic event carries', () => {
    rememberHostOrigin(undefined)
    emitEmbedEvent('ready')
    expect(posted[0].target).toBe('*')
  })

  it('pins the first host and ignores a later origin (no reply hijack)', () => {
    expect(rememberHostOrigin('https://first.example')).toBe(true)
    expect(rememberHostOrigin('https://evil.example')).toBe(false)
    emitEmbedEvent('result', { requestId: 'r', ok: true })
    expect(posted[0].target).toBe('https://first.example')
  })

  it('never sends data-carrying events to * before the host is pinned; flushes them once pinned', () => {
    emitEmbedEvent('model-loaded', { modelId: 'm1' })
    emitEmbedEvent('result', { requestId: 'r', ok: true, data: { secret: 1 } })
    expect(posted).toHaveLength(0)
    rememberHostOrigin('https://cde.example.com')
    expect(posted.map((p) => p.target)).toEqual(['https://cde.example.com', 'https://cde.example.com'])
    expect(posted.every((p) => p.target !== '*')).toBe(true)
  })

  it('accepts commands only from the parent window, and only from the pinned origin', () => {
    const parent = window.parent
    expect(acceptEmbedCommand({ source: window, origin: 'https://cde.example.com' })).toBe(false)
    expect(acceptEmbedCommand({ source: null, origin: 'https://cde.example.com' })).toBe(false)
    expect(acceptEmbedCommand({ source: parent, origin: 'https://cde.example.com' })).toBe(true)
    expect(acceptEmbedCommand({ source: parent, origin: 'https://other.example' })).toBe(false)
    expect(acceptEmbedCommand({ source: parent, origin: 'https://cde.example.com' })).toBe(true)
  })

  it('pins early from ?origin= when nothing better is available', () => {
    const fake = { parent: {}, location: { search: '?embed=1&origin=https%3A%2F%2Fhost.example' }, document: { referrer: '' } } as unknown as Window
    pinHostOriginEarly(fake)
    emitEmbedEvent('model-loaded', { modelId: 'm' })
    expect(posted[0].target).toBe('https://host.example')
  })

  it('prefers ancestorOrigins over ?origin= and ignores junk', () => {
    const fake = {
      parent: { get location(): never { throw new Error('cross-origin') } },
      location: { ancestorOrigins: ['https://real.example'], search: '?origin=https%3A%2F%2Fspoof.example' },
      document: { referrer: '' },
    } as unknown as Window
    pinHostOriginEarly(fake)
    emitEmbedEvent('ready')
    expect(posted[0].target).toBe('https://real.example')
    __resetHostOrigin()
    pinHostOriginEarly({ parent: {}, location: { search: '?origin=javascript:alert(1)' }, document: { referrer: '' } } as unknown as Window)
    emitEmbedEvent('ready')
    expect(posted[1].target).toBe('*')
  })

  it('never throws when the parent rejects the message', () => {
    // A cross-origin parent can refuse; the viewer must carry on regardless.
    Object.defineProperty(window, 'parent', {
      configurable: true,
      value: { postMessage: () => { throw new Error('refused') } },
    })
    expect(() => emitEmbedEvent('ready')).not.toThrow()
  })
})

describe('isLoadableUrl gate for ifcviewer:load / compare', () => {
  it('accepts http(s) and same-origin paths, rejects other schemes', () => {
    expect(isLoadableUrl('https://x.example/a.ifc')).toBe(true)
    expect(isLoadableUrl('/models/a.ifc')).toBe(true)
    for (const bad of ['javascript:alert(1)', 'data:text/plain,x', 'file:///etc/passwd', 'blob:https://x/1', '', 'ftp://x/a.ifc']) {
      expect(isLoadableUrl(bad)).toBe(false)
    }
  })
})

describe('embed URL: the tool rail', () => {
  const base = {
    baseUrl: 'https://app.example.com/',
    modelUrl: 'https://host/a.ifc',
    preset: 'minimal' as const,
    autoValidate: true,
  }

  it('adds no parameter when the host has no opinion', () => {
    // The common case, and the snippet a reader copies most often.
    expect(buildEmbedUrl(base)).not.toContain('panels=')
  })

  it('carries the chosen tools', () => {
    const url = new URL(buildEmbedUrl({ ...base, panels: ['scene', 'map'] }))
    expect(url.searchParams.get('panels')).toBe('scene,map')
  })

  it('serialises an empty list rather than dropping it as falsy', () => {
    // `panels=` with nothing after it is a host saying "no rail", which is not
    // the same as saying nothing. Skipping it as falsy would silently give the
    // reader the full rail they just switched off.
    const url = new URL(buildEmbedUrl({ ...base, panels: [] }))
    expect(url.searchParams.has('panels')).toBe(true)
    expect(url.searchParams.get('panels')).toBe('')
  })

  it('round-trips through the parser that reads it back', () => {
    // The builder and the reader must agree, or an embed silently loses tools.
    const url = new URL(buildEmbedUrl({ ...base, panels: ['scene', 'solar'] }))
    expect(parsePanelAllowlist(url.searchParams.get('panels'))).toEqual(['scene', 'solar'])
  })

  it('round-trips the empty list as "no rail", not as "no opinion"', () => {
    const url = new URL(buildEmbedUrl({ ...base, panels: [] }))
    expect(parsePanelAllowlist(url.searchParams.get('panels'))).toEqual([])
  })
})

describe('parseAppUrlParams — bg', () => {
  it('reads a preset, a colour or a gradient', () => {
    expect(parseAppUrlParams('?bg=white').background?.preset).toBe('white')
    expect(parseAppUrlParams('?bg=f4f4f5').background).toMatchObject({ mode: 'solid', top: '#f4f4f5' })
    expect(parseAppUrlParams('?bg=dbeafe,ffffff').background).toMatchObject({ mode: 'gradient', bottom: '#ffffff' })
  })

  it('ignores a value it cannot read', () => {
    expect(parseAppUrlParams('?bg=rainbow').background).toBeUndefined()
    expect(parseAppUrlParams('').background).toBeUndefined()
  })
})

describe('article presentation (v1.14)', () => {
  it('kiosk is canvas only, as documented: no rail, info chip, validation bar or load chrome', () => {
    const c = resolveEmbedChrome(parseAppUrlParams('?ui=kiosk'))
    expect(c).toMatchObject({ showRail: false, showModelInfo: false, showValidation: false, quiet: true })
  })

  it('minimal, full and client keep their tools', () => {
    for (const ui of ['minimal', 'full', 'client']) {
      const c = resolveEmbedChrome(parseAppUrlParams(`?ui=${ui}`))
      expect(c).toMatchObject({ showRail: true, showModelInfo: true, showValidation: true, quiet: false })
    }
    expect(resolveEmbedChrome(parseAppUrlParams(''))).toMatchObject({ showRail: true, quiet: false })
  })

  it('article is the kiosk canvas plus a tight iso framing and a page-scrolling wheel', () => {
    const p = parseAppUrlParams('?ui=article')
    expect(p.embed).toBe(true)
    expect(p.view).toBe('iso')
    expect(p.wheel).toBe('ctrl')
    expect(resolveEmbedChrome(p)).toMatchObject({ showToolbar: false, showRail: false, quiet: true })
  })

  it('explore is forced on or off by the URL, and left to the preset otherwise', () => {
    expect(parseAppUrlParams('?ui=article').explore).toBeUndefined()
    expect(parseAppUrlParams('?ui=article&explore=0').explore).toBe(false)
    expect(parseAppUrlParams('?embed=1&explore=1').explore).toBe(true)
  })

  it('view, fill and wheel can be set or overridden on any preset', () => {
    const p = parseAppUrlParams('?ui=article&view=top&fill=70&wheel=always')
    expect(p).toMatchObject({ view: 'top', fill: 0.7, wheel: 'always' })
    expect(parseAppUrlParams('?embed=1&view=front&fill=0.9')).toMatchObject({ view: 'front', fill: 0.9 })
    expect(parseAppUrlParams('?embed=1').view).toBeUndefined()
    expect(parseAppUrlParams('?embed=1&view=sideways&fill=x').view).toBeUndefined()
    expect(parseAppUrlParams('?embed=1&fill=150').fill).toBe(0.98)
    expect(parseAppUrlParams('?embed=1&fill=3').fill).toBe(0.2)   // read as 3 %
  })

  it('rail and stats override the preset', () => {
    const c = resolveEmbedChrome(parseAppUrlParams('?ui=article&rail=1&stats=1'))
    expect(c).toMatchObject({ showRail: true, showModelInfo: true })
  })
})

describe('grid and finish (v1.20)', () => {
  it('reads grid=0 and finish=clay, ignores anything else', () => {
    expect(parseAppUrlParams('?embed=1&grid=0').grid).toBe(false)
    expect(parseAppUrlParams('?embed=1&grid=1').grid).toBe(true)
    expect(parseAppUrlParams('?embed=1').grid).toBeUndefined()
    expect(parseAppUrlParams('?embed=1&finish=clay').finish).toBe('clay')
    expect(parseAppUrlParams('?embed=1&finish=Daylight').finish).toBe('daylight')
    expect(parseAppUrlParams('?embed=1&finish=neon').finish).toBeUndefined()
  })

  it('reads anchor=first, ignores anything else', () => {
    expect(parseAppUrlParams('?model=/a.ifc,/b.ifc&map=terrain&anchor=first').anchor).toBe('first')
    expect(parseAppUrlParams('?model=/a.ifc&map=terrain&anchor=last').anchor).toBeUndefined()
  })
})

describe('turntable (v1.15)', () => {
  it('reads on, off and a speed, capped', () => {
    expect(parseAppUrlParams('?embed=1&turntable=1').turntable).toBe(6)
    expect(parseAppUrlParams('?embed=1&turntable=12').turntable).toBe(12)
    expect(parseAppUrlParams('?embed=1&turntable=500').turntable).toBe(90)
    expect(parseAppUrlParams('?embed=1&turntable=0').turntable).toBeUndefined()
    expect(parseAppUrlParams('?embed=1').turntable).toBeUndefined()
  })
})

describe('?look= (map art direction)', () => {
  it('opens in a look, or plays from one to another', async () => {
    const { withLook } = await import('./url-params')
    expect(withLook({ enabled: true }, 'night')).toEqual({ enabled: true, look: 'night' })
    expect(withLook({ enabled: true }, 'Daylight..NIGHT')).toEqual({ enabled: true, look: 'daylight', lookTo: 'night' })
  })
  it('needs the map, and drops what it does not know', async () => {
    const { withLook } = await import('./url-params')
    expect(withLook(undefined, 'night')).toBeUndefined()
    expect(withLook({ enabled: true }, 'neon')).toEqual({ enabled: true })
    expect(withLook({ enabled: true }, 'night..night')).toEqual({ enabled: true, look: 'night' })
  })
})

describe('?layers= (data-layer setup)', () => {
  it('takes one loadable URL and ignores anything else', () => {
    expect(parseAppUrlParams('?layers=https://host.org/twin.json').layersUrl).toBe('https://host.org/twin.json')
    expect(parseAppUrlParams('?layers=javascript:alert(1)').layersUrl).toBeUndefined()
    expect(parseAppUrlParams('?model=https://h/a.ifc').layersUrl).toBeUndefined()
  })
})

describe("the `embed` preset (SDK 1.18)", () => {
  it('a compact toolbar with Validate and Measure, properties on selection, the rail scoped to properties, quiet', () => {
    const c = resolveEmbedChrome(parseAppUrlParams('?ui=embed'))
    expect(c).toMatchObject({
      embed: true, showToolbar: true, toolbarVariant: 'compact', toolbarTools: ['validate', 'measure'],
      showSidebar: true, propertiesOnSelect: true, panels: ['properties'],
      showTree: false, showHome: false, showModelInfo: false, quiet: true, showValidation: true,
    })
  })

  it('tools= narrows the toolbar, and without Validate the validation bar goes too', () => {
    expect(resolveEmbedChrome(parseAppUrlParams('?ui=embed&tools=measure'))).toMatchObject({ toolbarTools: ['measure'], showValidation: false })
    expect(resolveEmbedChrome(parseAppUrlParams('?ui=embed&tools='))).toMatchObject({ toolbarTools: [], showValidation: false })
    // unknown names are ignored, duplicates collapse
    expect(resolveEmbedChrome(parseAppUrlParams('?ui=embed&tools=measure,share,measure'))).toMatchObject({ toolbarTools: ['measure'] })
  })

  it('toolbar=0 and panels= still apply on top of it', () => {
    const c = resolveEmbedChrome(parseAppUrlParams('?ui=embed&toolbar=0&panels=properties,measurement'))
    expect(c.showToolbar).toBe(false)
    expect(c.panels).toEqual(['properties', 'measurement'])
  })

  it('leaves the other presets with the full toolbar, as before', () => {
    for (const q of ['', '?embed=1', '?ui=full', '?ui=kiosk', '?ui=client', '?ui=article']) {
      const c = resolveEmbedChrome(parseAppUrlParams(q))
      expect(c.toolbarVariant, q).toBe('full')
      expect(c.propertiesOnSelect, q).toBe(false)
    }
  })

  it('autoframe= is read as a boolean, absent by default', () => {
    expect(parseAppUrlParams('?embed=1').autoFrame).toBeUndefined()
    expect(parseAppUrlParams('?embed=1&autoframe=0').autoFrame).toBe(false)
    expect(parseAppUrlParams('?embed=1&autoframe=1').autoFrame).toBe(true)
  })
})

describe('parseRuleParam', () => {
  it('accepts validator rule ids, case-insensitively', async () => {
    const { parseRuleParam } = await import('./url-params')
    expect(parseRuleParam('RULE_MISSING_TYPE')).toBe('RULE_MISSING_TYPE')
    expect(parseRuleParam(' rule_duplicate_name ')).toBe('RULE_DUPLICATE_NAME')
  })
  it('rejects anything else', async () => {
    const { parseRuleParam } = await import('./url-params')
    for (const v of [null, '', 'MISSING_TYPE', 'RULE_<script>', 'RULE_X']) expect(parseRuleParam(v)).toBeUndefined()
  })
})

describe('a page that hands over a file of its own', () => {
  it('says a file is coming and with which rules it is checked', () => {
    expect(parseAppUrlParams('?embed=1&expect=1&profile=quality')).toMatchObject({ embed: true, expect: true, profile: 'quality' })
    const plain = parseAppUrlParams('?embed=1&profile=%3Cb%3E')
    expect([plain.expect, plain.profile]).toEqual([undefined, undefined])
  })
})
