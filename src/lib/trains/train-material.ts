// ─── train-material ───────────────────────────────────────────────────────────
// What the parts of a car look like. One material draws the whole of it, because
// every vertex says what it is (solid.ts): skin in the colour of the line, bare
// steel that shows the sky and the ground, a saloon lit by its own lamps, and
// the lamps. A second one is the glass.
//
// Per car (`iCar`): how far its wheels move out to the gauge, how far the
// collector goes down, light of a station that falls on it, and 1 for the tail
// plus 2 for a car in the dark of a tunnel. `iSeed` seats other
// people in each and says how far along its line the car is.

import * as THREE from 'three'

export interface TrainMaterials {
  body: THREE.MeshStandardMaterial
  /** Clear, for a car with a saloon behind it. */
  glass: THREE.MeshStandardMaterial
  /** With the picture of a saloon on it. */
  far: THREE.MeshStandardMaterial
  setNight(k: number): void
  dispose(): void
}

const PER_CAR = `
attribute vec4 aStuff; attribute vec3 aMove; attribute vec4 iCar; attribute vec2 iSeed;
varying vec4 vStuff; varying vec3 vAt; varying vec3 vLine; varying vec4 vCar; varying float vSeed; varying float vAlong;`

const PLACE = `
vStuff = aStuff; vAt = position; vCar = iCar; vSeed = iSeed.x; vAlong = iSeed.y + position.x;
vLine = instanceColor;
transformed.y += sign(position.y) * aMove.x * iCar.x;
transformed.z += aMove.y * iCar.y;
// Not every seat is taken, and not the same ones in every car.
if (aMove.z > 0.5 && fract(sin(aMove.z * 12.9898 + iSeed.x * 78.233) * 43758.5453) > 0.84) transformed = vec3(0.0, 0.0, 1.0);`

const READ = `
varying vec4 vStuff; varying vec3 vAt; varying vec3 vLine; varying vec4 vCar; varying float vSeed; varying float vAlong;
uniform float uNight;
float trainHash(float n) { return fract(sin(n * 91.3458) * 47453.5453); }
/** Sky over, ground under, as polished metal and glass show them. */
vec3 trainSurround(vec3 r, float night) {
  float up = (vec4(r, 0.0) * viewMatrix).y;
  vec3 sky = mix(vec3(0.62, 0.72, 0.84), vec3(0.3, 0.45, 0.68), smoothstep(0.1, 0.9, up));
  vec3 day = mix(vec3(0.16, 0.155, 0.145), sky, smoothstep(-0.05, 0.16, up));
  vec3 dark = mix(vec3(0.035, 0.03, 0.026), vec3(0.022, 0.026, 0.038), smoothstep(-0.05, 0.3, up));
  return mix(day, dark, night);
}`

export function createTrainMaterials(picture: THREE.Texture): TrainMaterials {
  const uNight = { value: 0 }
  const make = (o: THREE.MeshStandardMaterialParameters, body: boolean, light: string): THREE.MeshStandardMaterial => {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, ...o })
    m.onBeforeCompile = (s) => {
      s.uniforms.uNight = uNight
      s.vertexShader = s.vertexShader.replace('#include <color_pars_vertex>', `#include <color_pars_vertex>${PER_CAR}`)
        .replace('#include <color_vertex>', 'vColor.rgb = color.rgb;').replace('#include <begin_vertex>', `#include <begin_vertex>${PLACE}`)
      s.fragmentShader = s.fragmentShader.replace('#include <color_pars_fragment>', `#include <color_pars_fragment>${READ}`)
      if (body) {
        s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `
          float within = vStuff.y, metal = vStuff.w * (1.0 - vStuff.x), outside = 1.0 - step(0.05, within);
          diffuseColor.rgb = mix(vColor.rgb, vLine * vColor.rgb, vStuff.x);
          // Sheets of the skin differ a little, and dust climbs from the track.
          float sheet = floor(vAt.x / 1.63 + 40.0);
          diffuseColor.rgb *= 1.0 + outside * 0.05 * (trainHash(sheet + vSeed * 17.0) - 0.5);
          // Where two sheets meet, and the pressed ribs, once one is near enough to see them.
          vec2 fine = fwidth(vAt.xz) + 1e-5; float skinSide = outside * step(0.6, metal) * step(1.0, abs(vAt.y)) * step(1.15, vAt.z) * step(vAt.z, 3.2);
          float seam = 1.0 - smoothstep(0.005, 0.005 + fine.x * 1.5, (0.5 - abs(fract(vAt.x / 1.63 + 40.0) - 0.5)) * 1.63);
          float ribs = (1.0 - smoothstep(0.008, 0.022, fine.y)) * skinSide * (step(vAt.z, 1.6) + step(2.95, vAt.z)), ribAt = vAt.z * 6.2832 / 0.05;
          diffuseColor.rgb *= 1.0 - 0.35 * skinSide * seam * (1.0 - smoothstep(0.02, 0.09, fine.x)) - 0.07 * ribs * (0.5 + 0.5 * cos(ribAt));
          // Lamps that are out are only dark glass.
          float tailCar = step(0.5, mod(vCar.w, 2.0));
          if (vStuff.z > 0.2 && vStuff.z < 0.4) diffuseColor.rgb *= mix(0.16, 1.0, tailCar);
          if (vStuff.z > 0.4 && vStuff.z < 0.6) diffuseColor.rgb *= mix(1.0, 0.3, tailCar);
          // A fast train is dark from the floor down, nose and plates alike.
          diffuseColor.rgb *= 1.0 - 0.45 * outside * step(0.08, vStuff.w) * step(vStuff.w, 0.12) * (1.0 - smoothstep(1.03, 1.05, vAt.z));
          float low = outside * (1.0 - smoothstep(0.35, 1.55, vAt.z));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.105, 0.08), 0.32 * low * (0.6 + 0.4 * trainHash(floor(vAt.x * 3.1) + 7.0)));`)
          .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          vec3 upward = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
          normal = normalize(normal + upward * 0.34 * ribs * sin(ribAt));`)
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(0.42, 0.3, vStuff.w), 0.7, within);')
          .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = 0.62 * metal;')
          // The sun does not reach through the roof.
          .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse *= 1.0 - 0.94 * within; reflectedLight.directSpecular *= 1.0 - within;')
      }
      s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', light)
    }
    m.customProgramCacheKey = () => `train-${body ? 'body' : o.transparent ? 'glass' : 'far'}`
    // Solid in the see-through view: a train is what one looks for there.
    m.userData.subsurfaceOwned = true
    return m
  }
  const common = `
    float tail = step(0.5, mod(vCar.w, 2.0)), dark = max(uNight, step(1.5, vCar.w));
    vec3 toEye = normalize(vViewPosition), mirror = reflect(-toEye, normal);
    float graze = pow(1.0 - clamp(dot(normal, toEye), 0.0, 1.0), 4.0);`
  const body = make({ metalness: 0, roughness: 0.5 }, true, `${common}
    mirror.y += outside * 0.05 * (trainHash(floor(vAt.x / 1.63 + 40.0) + 3.0) - 0.5);
    // Skin: what stands round it, more at a flat angle; and the light of a station.
    totalEmissiveRadiance += outside * trainSurround(mirror, dark) * (0.02 + 0.22 * metal * diffuseColor.rgb + 0.24 * graze) * (0.35 + 0.65 * smoothstep(0.6, 1.6, vAt.z));
    totalEmissiveRadiance += outside * diffuseColor.rgb * (vCar.z + 0.16 * dark);
    // Lamps on the wall of a tunnel, one after the other: a moving light on the skin and a thin edge along the roof.
    float under = step(1.5, vCar.w), pass = under * exp(-pow((fract(vAlong / 13.0) - 0.5) * 13.0 / 2.1, 2.0));
    totalEmissiveRadiance += outside * vec3(1.0, 0.86, 0.66) * (pass * (0.5 * diffuseColor.rgb + 0.35 * graze) + under * 0.16 * graze * smoothstep(2.6, 3.0, vAt.z));
    // Saloon: lit from the ceiling down, dimmer under the seats.
    float high = smoothstep(0.9, 3.2, vAt.z), face = (vec4(normal, 0.0) * viewMatrix).y, facing = 0.74 + 0.3 * max(face, 0.0) - 0.22 * max(-face, 0.0);
    totalEmissiveRadiance += within * diffuseColor.rgb * vec3(1.0, 0.965, 0.9) * mix(0.4, 0.85, dark) * (0.34 + 0.78 * high) * facing;
    float lamp = vStuff.z;
    totalEmissiveRadiance += step(0.6, lamp) * lamp * mix(1.3, 2.2, dark) * vec3(1.0, 0.97, 0.9);
    totalEmissiveRadiance += step(0.4, lamp) * step(lamp, 0.6) * (1.0 - tail) * mix(1.6, 5.0, dark) * vec3(1.0, 0.96, 0.84);
    totalEmissiveRadiance += step(0.2, lamp) * step(lamp, 0.4) * tail * mix(1.2, 3.2, dark) * vec3(1.0, 0.045, 0.03);
    totalEmissiveRadiance += step(0.02, lamp) * step(lamp, 0.1) * diffuseColor.rgb * 2.0;`)
  const glass = make({ transparent: true, depthWrite: false, metalness: 0, roughness: 0.06, color: 0xffffff, side: THREE.FrontSide }, false, `${common}
    diffuseColor.rgb = vec3(0.02, 0.03, 0.034);
    float shown = 0.16 + 0.84 * graze;
    totalEmissiveRadiance += trainSurround(mirror, dark) * shown;
    // Tinted; the windscreen more, and by day a window is darker than what is before it.
    diffuseColor.a = clamp(mix(0.46, 0.2, dark) + 0.12 * vStuff.y + 0.5 * graze, 0.0, 0.95);`)
  const far = make({ metalness: 0, roughness: 0.12, emissive: 0xffffff, emissiveMap: picture }, false, `${common}
    diffuseColor.rgb = vec3(0.03, 0.042, 0.055);
    vec3 saloon = vEmissiveMapUv.x < 0.0 ? vec3(0.03) : texture2D(emissiveMap, vEmissiveMapUv).rgb;
    totalEmissiveRadiance = saloon * mix(0.12, 2.1, dark) + trainSurround(mirror, dark) * (0.06 + 0.7 * graze);`)
  return {
    body, glass, far,
    setNight(k) { uNight.value = k },
    dispose() { body.dispose(); glass.dispose(); far.dispose() },
  }
}
