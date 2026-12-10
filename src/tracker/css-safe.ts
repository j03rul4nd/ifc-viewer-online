/**
 * Guards for values the embedding page controls (the `config` attribute) that
 * end up inside a <style> block. Only plain colour / number tokens get through,
 * so a crafted config cannot close the rule and inject its own CSS.
 */

const HEX = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i
const FUNC = /^(?:rgb|rgba|hsl|hsla)\(\s*[0-9.%\s,/+-]+\)$/i
const NAMED = /^[a-z]{3,20}$/i

/** A safe CSS colour token, or undefined. */
export function cssColor(v: unknown): string | undefined {
  if (typeof v !== 'string') return undefined
  const s = v.trim()
  return HEX.test(s) || FUNC.test(s) || NAMED.test(s) ? s : undefined
}

/** A finite, non-negative number, or undefined. */
export function cssNumber(v: unknown): number | undefined {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN
  return Number.isFinite(n) && n >= 0 ? n : undefined
}
