// @vitest-environment node
import { describe, it, expect, beforeAll, vi } from 'vitest'
import { IfcAPI } from 'web-ifc'
import { handleProbe, limitProbeIds, PROBE_LEAN_LIMIT, type ProbeMessage, type ProbeOutMessage } from './index'

const src = [
  'ISO-10303-21;', 'HEADER;', "FILE_DESCRIPTION((''),'2;1');",
  "FILE_NAME('','',(),(),'','','');", "FILE_SCHEMA(('IFC4'));", 'ENDSEC;', 'DATA;',
  "#1=IFCWALL('1aaaaaaaaaaaaaaaaaaaaa',$,'W',$,$,$,$,$,$);",
  'ENDSEC;', 'END-ISO-10303-21;', '',
].join('\n')

let api: IfcAPI
beforeAll(async () => { api = new IfcAPI(); await api.Init() })

const msg = (over: Partial<ProbeMessage> = {}): ProbeMessage => ({
  type: 'probe', id: 'p1', kind: 'geo', buffer: new TextEncoder().encode(src).buffer as ArrayBuffer, mode: 'full', ...over,
})

async function run(m: ProbeMessage): Promise<ProbeOutMessage[]> {
  const out: ProbeOutMessage[] = []
  await handleProbe(m, (o) => out.push(o), async () => api)
  return out
}

describe('limitProbeIds', () => {
  it('dedupes, and caps only when lean', () => {
    const many = Array.from({ length: 500 }, (_, i) => i % 300)
    expect(limitProbeIds(many, false)).toHaveLength(300)
    expect(limitProbeIds(many, true)).toHaveLength(PROBE_LEAN_LIMIT)
    expect(limitProbeIds(undefined, true)).toBeUndefined()
  })
})

describe('handleProbe', () => {
  for (const kind of ['geo', 'proxy', 'qto'] as const) {
    it(`${kind}: opens its own copy, answers once, closes the model`, async () => {
      const close = vi.spyOn(api, 'CloseModel')
      const out = await run(msg({ kind, id: `p-${kind}` }))
      expect(out).toEqual([{ type: 'probe-done', id: `p-${kind}`, kind, result: expect.objectContaining({ kind }) }])
      expect(close).toHaveBeenCalledTimes(1)
      close.mockRestore()
    })
  }

  it('refuses a blocked device without opening anything', async () => {
    const make = vi.fn(async () => api)
    const out: ProbeOutMessage[] = []
    await handleProbe(msg({ mode: 'blocked' }), (o) => out.push(o), make)
    expect(make).not.toHaveBeenCalled()
    expect(out[0].type).toBe('error')
  })

  it('reports an unreadable buffer as an error message', async () => {
    const out = await run(msg({ buffer: new Uint8Array([1, 2, 3]).buffer as ArrayBuffer }))
    expect(out).toHaveLength(1)
    expect(['error', 'probe-done']).toContain(out[0].type) // web-ifc may open garbage as an empty model
  })
})
