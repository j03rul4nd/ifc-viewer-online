// @vitest-environment jsdom
import { expect, it } from 'vitest'
import { keepYes, saidYes } from './servers'

it('a yes is for that scene and those servers, and for no other', () => {
  expect(saidYes('a', ['x.org'])).toBe(false); expect(saidYes('a', [])).toBe(true)
  keepYes('a', ['x.org']); expect(saidYes('a', ['x.org'])).toBe(true); expect(saidYes('b', ['x.org'])).toBe(false); expect(saidYes('a', ['x.org', 'y.org'])).toBe(false)
  keepYes('a', ['y.org']); expect(saidYes('a', ['x.org', 'y.org'])).toBe(true)
  localStorage.setItem('ifc-scene-servers:v1', '{broken'); expect(saidYes('a', ['x.org'])).toBe(false)
})
