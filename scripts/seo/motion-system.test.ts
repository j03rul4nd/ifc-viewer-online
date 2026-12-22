// The shared motion layer (end of public/fonts.css) keeps the promises of docs/MOTION_SYSTEM.md.
import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import path from 'path'

const css = readFileSync(path.resolve(__dirname, '..', '..', 'public', 'fonts.css'), 'utf8')
const motion = css.slice(css.indexOf('══ Motion ══'))
const gate = motion.indexOf('@media (prefers-reduced-motion: no-preference)')
const ungated = motion.slice(0, gate)

describe('shared motion layer', () => {
  it('keeps every movement behind the reduced-motion query', () => {
    expect(gate).toBeGreaterThan(0)
    expect(ungated).not.toMatch(/\n[^\n]*\b(transform|translate|rotate|scale):/)
    expect(ungated).not.toMatch(/animation:/)
  })
  it('answers fast: interface times stay at or under 300 ms', () => {
    const ms = [...motion.matchAll(/--dur-[a-z]+:\s*(\d+)ms/g)].map((m) => Number(m[1]))
    expect(ms).toHaveLength(4)
    expect(Math.max(...ms)).toBeLessThanOrEqual(300)
  })
  it('never brightens a button, which would cost it its contrast', () => {
    for (const m of motion.matchAll(/brightness\(([\d.]+)\)/g)) expect(Number(m[1])).toBeLessThanOrEqual(1)
  })
  it('asks for browser support before hiding anything to reveal it', () => {
    expect(motion.indexOf('@supports (animation-timeline: view())')).toBeLessThan(motion.indexOf('@keyframes m-arrive'))
    expect(motion.indexOf('@supports (interpolate-size: allow-keywords)')).toBeLessThan(motion.indexOf('details::details-content'))
  })
})
