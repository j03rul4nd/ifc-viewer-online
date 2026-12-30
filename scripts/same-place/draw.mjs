// Our own drawing of the made-up house: a ray for each pixel over its boxes. It
// is for the truth of docs/PHOTOS_SAME_PLACE.md, so it shares nothing with src/.
// It is run in a page of the dev server, that has a canvas:
//   const { photo } = await import('/scripts/same-place/draw.mjs')
//   await photo(shot, house, days, { w: 4000, h: 3000 })   → a JPEG, without data

const RAD = Math.PI / 180, SUN = [-0.45, -0.6, 0.66]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
/** Right, up and ahead of whoever holds the camera. */
function axes({ look, tilt, roll }) {
  const l = look * RAD, t = tilt * RAD, o = roll * RAD, r = [Math.cos(l), -Math.sin(l), 0], a = [Math.sin(l) * Math.cos(t), Math.cos(l) * Math.cos(t), Math.sin(t)], u = cross(r, a), c = Math.cos(o), s = Math.sin(o)
  return { a, r: r.map((x, i) => x * c - u[i] * s), u: u.map((x, i) => x * c + r[i] * s) }
}
const grain = (x, y, z) => { const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return n - Math.floor(n) }

/** The colours of one picture, four numbers for each pixel. `day`: which of the twelve. */
export function draw(house, cam, day, w, h) {
  const out = new Uint8ClampedArray(w * h * 4), there = house.filter((b) => b.on <= day), { a, r, u } = axes({ look: 0, tilt: 0, roll: 0, ...cam }), k = Math.tan((Math.min(170, cam.field) * RAD) / 2), e = cam.eye ?? [5, 3.5, 1.6], all = cam.sphere
  for (let y = 0, p = 0; y < h; y++) for (let x = 0; x < w; x++, p += 4) {
    let dx, dy, dz
    if (all) { const t = (x / w - 0.5) * 2 * Math.PI, f = (0.5 - y / h) * Math.PI; dx = Math.sin(t) * Math.cos(f); dy = Math.cos(t) * Math.cos(f); dz = Math.sin(f) } else { const i = ((x + 0.5) / w - 0.5) * 2 * k, j = (0.5 - (y + 0.5) / h) * 2 * k * (h / w); dx = a[0] + r[0] * i + u[0] * j; dy = a[1] + r[1] * i + u[1] * j; dz = a[2] + r[2] * i + u[2] * j; const q = 1 / Math.hypot(dx, dy, dz); dx *= q; dy *= q; dz *= q }
    let best = Infinity, hit = null, side = 0
    for (const b of there) {
      let n = -Infinity, f = Infinity, s = 0
      for (let i = 0; i < 3; i++) {
        const d = i === 0 ? dx : i === 1 ? dy : dz, inv = 1 / (d || 1e-12), t0 = (b.from[i] - e[i]) * inv, t1 = (b.to[i] - e[i]) * inv, lo = t0 < t1 ? t0 : t1, hi = t0 < t1 ? t1 : t0
        if (lo > n) { n = lo; s = d > 0 ? -(i + 1) : i + 1 } if (hi < f) f = hi
      }
      if (n < f && n > 0.02 && n < best) { best = n; hit = b; side = s }
    }
    let c
    if (hit) {
      const X = e[0] + dx * best, Y = e[1] + dy * best, Z = e[2] + dz * best, i = Math.abs(side) - 1, light = 0.62 + 0.38 * Math.max(0, Math.sign(side) * SUN[i]), U = i === 0 ? Y : X, V = i === 2 ? Y : Z
      let v = light * (0.96 + 0.08 * grain(Math.round(U * 160), Math.round(V * 160), i))
      if (hit.c === 'IFCWALL') { const row = Math.floor(V / 0.12), fu = (U + (row % 2) * 0.12) / 0.24; if (V / 0.12 - row < 0.12 || fu - Math.floor(fu) < 0.06) v *= 0.78 }
      if (hit.c === 'IFCSLAB') { if (U - Math.floor(U) < 0.02 || V - Math.floor(V) < 0.02) v *= 0.8 }
      c = hit.ink.map((q) => q * v)
      if (hit.c === 'IFCWINDOW') c = [c[0] * 0.6 + 90, c[1] * 0.6 + 96, c[2] * 0.6 + 100]
    } else if (dz < 0) {
      const t = -(e[2] + 0.3) / dz, X = e[0] + dx * t, Y = e[1] + dy * t, g = 0.86 + 0.14 * grain(Math.round(X * 24), Math.round(Y * 24), 1), haze = Math.min(1, t / 160); c = [148, 134, 104].map((q, i) => q * g * (1 - haze) + [206, 214, 220][i] * haze)
    } else c = [206 - dz * 120, 214 - dz * 90, 222 - dz * 30]
    out[p] = c[0]; out[p + 1] = c[1]; out[p + 2] = c[2]; out[p + 3] = 255
  }
  return out
}

/** The same as a file: drawn at half its size, which is as much as a lens gives, and written at the whole. Turned: stored lying, as a phone does. */
export async function photo(shot, house, days, { w = 4000, h = 3000, label = true } = {}) {
  const tall = shot.shape < 1, [W, H] = shot.sphere ? [w, w / 2] : tall ? [h, w] : [w, h], half = [W / 2, H / 2], day = shot.day ? days.indexOf(shot.day) : days.length - 1
  const c = new OffscreenCanvas(half[0], half[1]); c.getContext('2d').putImageData(new ImageData(draw(house, shot, day, half[0], half[1]), half[0], half[1]), 0, 0)
  const out = shot.turned ? new OffscreenCanvas(H, W) : new OffscreenCanvas(W, H), x = out.getContext('2d')
  // Orientation 6: the top of the photo is at its right side.
  if (shot.turned) { x.translate(0, W); x.rotate(-Math.PI / 2) }
  x.imageSmoothingQuality = 'high'; x.drawImage(c, 0, 0, W, H)
  if (label) { const s = Math.round(H / 34); x.font = `600 ${s}px sans-serif`; x.fillStyle = 'rgba(0,0,0,.55)'; const text = `${shot.id} · ${shot.day ?? 'sin fecha'} · ${shot.look === null ? '?' : `${shot.look}°`}`; x.fillRect(0, H - s * 1.7, x.measureText(text).width + s, s * 1.7); x.fillStyle = '#fff'; x.fillText(text, s / 2, H - s * 0.55) }
  return out.convertToBlob({ type: 'image/jpeg', quality: 0.9 })
}
