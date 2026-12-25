// ─── shadow policy tests ──────────────────────────────────────────────────────
// THE RULE THIS FILE EXISTS FOR:
//
//   the failure mode here is silence. A layer that never opts into the shadow
//   pass renders perfectly, looks plausible in isolation, and is only wrong
//   next to something that does cast. These tests assert the policy is total
//   and that its two deliberate exclusions stay deliberate.

import { describe, it, expect } from 'vitest'
import { FEATURE_KINDS } from './osm-features'
import { SHADOW_ROLES } from './shadow-policy'

describe('SHADOW_ROLES', () => {
  it('covers every feature kind', () => {
    // A kind added to FEATURE_KINDS without a role here would silently fall
    // back to "no shadows" — the exact bug this module was written to end.
    for (const kind of FEATURE_KINDS) {
      expect(SHADOW_ROLES[kind], `no shadow role for "${kind}"`).toBeDefined()
    }
    expect(Object.keys(SHADOW_ROLES).length).toBe(FEATURE_KINDS.length)
  })

  it('makes standing volumes cast, so context meets the ground it stands on', () => {
    for (const kind of ['building', 'tree', 'pier', 'bridge', 'signal'] as const) {
      expect(SHADOW_ROLES[kind].cast, `"${kind}" must cast`).toBe(true)
    }
  })

  it('never lets a draped ground surface cast onto itself', () => {
    // Shadow acne at district scale is not fixable by bias. If one of these
    // ever flips to cast, the whole ground plane stripes.
    for (const kind of ['green', 'sand', 'rock', 'road', 'rail'] as const) {
      expect(SHADOW_ROLES[kind].cast, `"${kind}" must not cast`).toBe(false)
      expect(SHADOW_ROLES[kind].receive, `"${kind}" must receive`).toBe(true)
    }
  })

  it('keeps water out of the shadow pass while it is transparent', () => {
    expect(SHADOW_ROLES.water).toEqual({ cast: false, receive: false })
  })

  it('gives every kind that casts the ability to receive, except trees', () => {
    // A caster that does not receive is lit inconsistently against its own
    // neighbours: a building shadowed by nothing, standing beside one it
    // shadows itself. Trees are the deliberate exception (T-364): a
    // district-sized shadow map lands on a crown as hard blocky patches.
    for (const kind of FEATURE_KINDS) {
      if (kind === 'tree') continue
      if (SHADOW_ROLES[kind].cast) expect(SHADOW_ROLES[kind].receive).toBe(true)
    }
    expect(SHADOW_ROLES.tree).toEqual({ cast: true, receive: false })
  })
})
