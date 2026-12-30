// @vitest-environment node
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { requireWithdrawalApi } from './generate-withdrawal-pages'

const API = 'https://api.example.test'

describe('a build that sells needs the API', () => {
  it.each(['true', '1'])('billing %s without its address: stops, and says what to set', (on) => {
    for (const api of [undefined, '', '  ', 'api.example.test']) {
      expect(() => requireWithdrawalApi({ VITE_BILLING_ENABLED: on, VITE_API_URL: api })).toThrow(/VITE_API_URL/)
    }
  })
  it('goes on with it, and with billing off', () => {
    expect(() => requireWithdrawalApi({ VITE_BILLING_ENABLED: 'true', VITE_API_URL: `${API}/` })).not.toThrow()
    for (const off of [undefined, '', 'false', '0']) expect(() => requireWithdrawalApi({ VITE_BILLING_ENABLED: off })).not.toThrow()
  })
  // Loading the whole config here takes half a minute, so its text is read.
  it('the build asks before it starts, with its own env', () => {
    const plugin = readFileSync(join(resolve(__dirname, '../..'), 'vite.config.ts'), 'utf8').split("name: 'generate-legal-page-shells'")[1]
    expect(plugin.slice(0, plugin.indexOf('closeBundle'))).toMatch(/apply: 'build'[\s\S]*configResolved\(c\) \{ requireWithdrawalApi\(c\.env\)/)
  })
})
