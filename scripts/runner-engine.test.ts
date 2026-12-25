// @vitest-environment node
import { expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { ENGINE_FILE, engineSource } from './build-runner-engine.mjs'

it('the home converter has the same speed-ups as the site (node scripts/build-runner-engine.mjs)', () => {
  expect(readFileSync(ENGINE_FILE, 'utf8')).toBe(engineSource())
})
