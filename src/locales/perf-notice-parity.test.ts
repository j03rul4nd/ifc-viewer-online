// @vitest-environment node
// The struggle notice is shown to users in their own language; every locale
// carries every key with the same placeholders, and no copy mentions AI.
import { describe, it, expect } from 'vitest'

const files = import.meta.glob('./*/toasts.json', { eager: true, import: 'default' }) as Record<string, { perfNotice: Record<string, unknown> }>

function flat(o: Record<string, unknown>, p = ''): Record<string, string> {
  const out: Record<string, string> = {}
  for (const [k, v] of Object.entries(o)) {
    if (v && typeof v === 'object') Object.assign(out, flat(v as Record<string, unknown>, `${p}${k}.`))
    else out[`${p}${k}`] = String(v)
  }
  return out
}
const params = (s: string) => [...s.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]).sort()

describe('perfNotice — every locale', () => {
  const en = flat(files['./en/toasts.json'].perfNotice)
  for (const [path, json] of Object.entries(files)) {
    it(path, () => {
      const t = flat(json.perfNotice)
      expect(Object.keys(t).sort()).toEqual(Object.keys(en).sort())
      for (const k of Object.keys(en)) {
        expect(params(t[k]), `${path} ${k}`).toEqual(params(en[k]))
        expect(t[k], `${path} ${k}`).not.toMatch(/\bAI\b|\bIA\b|\bKI\b|artificial/i)
      }
    })
  }
})
