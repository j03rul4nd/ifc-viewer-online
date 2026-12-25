// ─── shadow policy ────────────────────────────────────────────────────────────
// WHICH CONTEXT LAYERS PARTICIPATE IN SHADOWS.
//
// ── The gap this closes ───────────────────────────────────────────────────────
//
// Before this module `castShadow` appeared exactly zero times across the whole
// of src/lib/geo. Every OSM mesh — buildings, piers, trees, cars, street
// furniture — was lit but cast nothing and received nothing. What looked like a
// tree's shadow in a screenshot was a `green` ground polygon it happened to be
// standing in.
//
// The size and the place of the shadow maps are sun-cascade.ts's business.
//
// ── Why a policy and not a blanket flag ───────────────────────────────────────
//
// `castShadow = true` on everything is worse than nothing. Ground planes are
// the case that matters: a large, near-flat surface that casts onto itself
// produces shadow acne across the entire scene, and no bias setting fixes it at
// district scale. So ground cover RECEIVES and does not CAST. Standing objects
// do both. Water does neither while it is transparent — Three's shadow pass
// does not order transparent receivers correctly, and the result reads worse
// than an unshadowed sea.
//
// PURE: no THREE objects are created here, nothing is mutated, no scene is
// touched. Geometry and policy in, policy out. The caller applies it.

import type { FeatureKind } from './osm-features'

/** What a layer does in the shadow pass. */
export interface ShadowRole {
  /** Blocks light: appears in the shadow map. */
  cast: boolean
  /** Is darkened by the shadow map. */
  receive: boolean
}

const STANDING: ShadowRole = { cast: true, receive: true }
const GROUND: ShadowRole = { cast: false, receive: true }
const NONE: ShadowRole = { cast: false, receive: false }

/**
 * The shadow role of each context layer, and the reason for each departure
 * from "standing objects do both".
 */
export const SHADOW_ROLES: Record<FeatureKind, ShadowRole> = {
  // Standing volumes. The whole point: without these the context has no
  // contact with the ground it stands on.
  building: STANDING,
  // Trees cast but do not receive (T-364): a district-sized shadow map lands
  // on a crown as hard, blocky patches - the faceted look of a 2000s game. A
  // crown shaded by its own soft normals, rim and warm/cool grade reads as
  // painted foliage; its shadow on the ground still anchors it.
  tree: { cast: true, receive: false },
  signal: STANDING,
  // Benches, lamps, fences: small, but standing — a fence with no shadow is a
  // line painted on the lawn.
  furniture: STANDING,
  barrier: STANDING,
  // A pier has real thickness and a real side face, and its shadow on the water
  // is what tells a viewer it stands above rather than floats on it.
  pier: STANDING,
  // Carried structures. A bridge that casts no shadow on what it crosses is the
  // single clearest way to make a deck read as a decal.
  bridge: STANDING,

  // Ground cover. Receives so that buildings and trees land on it; never casts,
  // because a near-flat surface casting onto itself is shadow acne at every
  // bias setting once the shadow camera is district-sized.
  green: GROUND,
  sand: GROUND,
  rock: GROUND,
  // Carriageways are draped ground, with the same self-shadowing problem — and
  // where a road IS elevated it is the bridge layer that carries it.
  road: GROUND,
  rail: GROUND,

  // Water is excluded entirely while it is transparent: Three does not order
  // transparent receivers against the shadow map correctly, and a sea with
  // banded artefacts across it is worse than a sea with no shadows. Revisit
  // when the water layer stops being transparent.
  water: NONE,
}
