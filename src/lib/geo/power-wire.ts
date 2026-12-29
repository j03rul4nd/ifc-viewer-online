// ─── power-wire ───────────────────────────────────────────────────────────────
// Wires that look like wires at any distance: a strip that faces the eye, as wide as the
// cable is, and never thinner than a pixel: past that point it fades instead, which is what
// a thin thing does. A line of the graphics card is one pixel at every distance: a net of
// them over a valley came out as black scratches.

import * as THREE from 'three'

type P = readonly [number, number, number]

export class WireBuilder {
  private pos: number[] = []
  private other: number[] = []
  private side: number[] = []
  private tone: number[] = []
  private index: number[] = []

  /** One polyline, metres; `w` its diameter. */
  add(line: ReadonlyArray<P>, w: number, tone: P): void {
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i], at = this.pos.length / 3
      for (const [p, q, s] of [[a, b, 1], [a, b, -1], [b, a, -1], [b, a, 1]] as const) {
        this.pos.push(p[0], p[1], p[2]); this.other.push(q[0], q[1], q[2]); this.side.push(s * w); this.tone.push(tone[0], tone[1], tone[2])
      }
      this.index.push(at, at + 1, at + 2, at + 2, at + 1, at + 3)
    }
  }

  get segments(): number { return this.index.length / 6 }

  mesh(name: string): THREE.Mesh | null {
    if (this.index.length === 0) return null
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('aOther', new THREE.Float32BufferAttribute(this.other, 3))
    g.setAttribute('aSide', new THREE.Float32BufferAttribute(this.side, 1))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.tone, 3))
    g.setIndex(this.index)
    g.computeBoundingSphere()
    const mesh = new THREE.Mesh(g, wireMaterial())
    mesh.name = name
    mesh.renderOrder = 6
    // Its own width is only known to its own shader: the shadow pass would draw nothing of it.
    mesh.userData.noShadow = true
    mesh.raycast = () => {}
    const size = (mesh.material as THREE.Material).userData.size as THREE.Vector2
    mesh.onBeforeRender = (renderer) => { const t = renderer.getRenderTarget(); if (t) size.set(t.width, t.height); else renderer.getDrawingBufferSize(size) }
    return mesh
  }
}

function wireMaterial(): THREE.MeshBasicMaterial {
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, name: 'osm-wire' })
  const size = new THREE.Vector2(1280, 720)
  m.userData.size = size
  m.customProgramCacheKey = () => 'osm-wire'
  m.onBeforeCompile = (s) => {
    s.uniforms.uWireSize = { value: size }
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 aOther;\nattribute float aSide;\nuniform vec2 uWireSize;\nvarying float vWire;')
      .replace('#include <project_vertex>', `#include <project_vertex>
      {
        vec4 far = projectionMatrix * modelViewMatrix * vec4(aOther, 1.0);
        // An end behind the eye has no place on the screen: the strip only needs its direction.
        vec2 a = gl_Position.xy / max(1e-4, gl_Position.w), b = far.xy / max(1e-4, far.w);
        vec2 d = (b - a) * uWireSize;
        d = length(d) > 1e-4 ? normalize(d) : vec2(1.0, 0.0);
        // Pixels one metre takes here.
        float px = abs(projectionMatrix[1][1]) * 0.5 * uWireSize.y * length(modelMatrix[0].xyz) / max(1e-4, projectionMatrix[2][3] < -0.5 ? gl_Position.w : 1.0);
        float w = abs(aSide) * px;
        vWire = clamp(w / 1.1, 0.30, 1.0);
        gl_Position.xy += vec2(-d.y, d.x) * sign(aSide) * max(w, 1.1) / uWireSize * gl_Position.w;
      }`)
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vWire;')
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= vWire;')
  }
  return m
}
