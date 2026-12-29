import { Vector2 } from 'three'
import type { NumberSink } from './growable-array'

type Tone = [number, number, number] // reflectance: rust on the web, bright steel on the head
/** Batched engineering-scale detail; all inputs and output are in the map frame. */
export function appendRailDetail(positions: NumberSink, colors: NumberSink, line: Vector2[], unit: number,
  height: (x: number, y: number) => number, gauge = 1.435, detailed = true, focus?: Vector2, overhead: boolean | ((x: number, y: number) => boolean | number) = false, inStreet=false,
  /** Whoever dresses the sleepers near the eye (track-detail) is told where each lies. */
  lay?: (x: number, y: number, z: number, yaw: number) => void): void {
  const near=(p:Vector2)=>!focus || p.distanceTo(focus)<450*unit
  // Faces nobody can see are not made: a length of rail ends against the next one, its
  // web is under its head, and what lies in the ballast has no underside. They were more
  // than half the triangles of a station throat.
  const SIDES = [[0,1,5,4],[2,3,7,6]], TOP = [4,5,6,7], UNDER = [0,3,2,1], START = [3,0,4,7], END = [1,2,6,5]
  const lengthOf = (i: number, n: number, ...faces: number[][]) => [...SIDES, ...faces, ...(i === 1 ? [START] : []), ...(i === n - 1 ? [END] : [])]
  const box = (a: Vector2, b: Vector2, width: number, bottom: number, top: number, tone: Tone, faces: number[][]) => {
    const d = b.clone().sub(a), length = d.length()
    if (length < unit * .001) return
    const n = new Vector2(-d.y, d.x).multiplyScalar(width * unit / length / 2)
    const xy = [a.clone().sub(n), b.clone().sub(n), b.clone().add(n), a.clone().add(n)]
    const vertices = [bottom, top].flatMap(z => xy.map(p => [p.x, p.y, height(p.x, p.y) + z * unit]))
    for (const face of faces) {
      for (const i of [face[0],face[1],face[2],face[0],face[2],face[3]]) {
        positions.push(...vertices[i]); colors.push(...tone)
      }
    }
  }
  // What the carrier wire holds the contact wire by, every five metres near the eye's own station.
  let sinceDropper=0
  const droppers=(a:Vector2,b:Vector2,low:number,high:number)=>{
    const d=b.clone().sub(a),length=d.length(),step=5*unit
    if(length<unit*.001) return
    const n=new Vector2(-d.y,d.x).multiplyScalar(.009*unit/length),u=d.clone().multiplyScalar(.009*unit/length)
    let s=step-sinceDropper
    for(;s<length;s+=step) {
      const p=a.clone().addScaledVector(d,s/length); if(!near(p)) continue
      const z=height(p.x,p.y)
      for(const w of [n,u]) for(const [k,h] of [[-1,low],[1,low],[1,high],[-1,low],[1,high],[-1,high]]) { positions.push(p.x+w.x*k,p.y+w.y*k,z+h*unit); colors.push(.04,.042,.045) }
    }
    sinceDropper=length-(s-step)
  }
  // Mitred offsets preserve both running rails through mapped curves.
  const offsets = [-1,1].map(side => line.map((p,i) => {
    const before = line[Math.max(0,i-1)], after = line[Math.min(line.length-1,i+1)]
    const u = p.clone().sub(before).normalize(), v = after.clone().sub(p).normalize()
    if (i===0) u.copy(v)
    if (i===line.length-1) v.copy(u)
    const n = new Vector2(-u.y-v.y,u.x+v.x).normalize()
    const scale = Math.min(2, 1 / Math.max(.5,n.dot(new Vector2(-u.y,u.x))))
    return p.clone().addScaledVector(n, side*(gauge/2+.035)*unit*scale)
  }))
  // In a street the rails lie in the asphalt: a groove and the steel in it, flush.
  if (inStreet) for (const [wide, tone] of [[.17,[.02,.02,.022]],[.07,[.29,.31,.34]]] as Array<[number, Tone]>) for (const rail of offsets) for (let i=1;i<rail.length;i++) {
    const a=rail[i-1],b=rail[i],d=b.clone().sub(a),length=d.length()
    if(length<unit*.001) continue
    const n=new Vector2(-d.y,d.x).multiplyScalar(wide*unit/length/2)
    const at=[a.clone().sub(n),b.clone().sub(n),b.clone().add(n),a.clone().add(n)]
    for(const k of [0,1,2,0,2,3]) { positions.push(at[k].x,at[k].y,height(at[k].x,at[k].y)); colors.push(...tone) }
  }
  else for (const rail of offsets) for(let i=1;i<rail.length;i++) {
    if(detailed && near(rail[i-1].clone().lerp(rail[i],.5))) {
      box(rail[i-1],rail[i],.15,.15,.18,[.082,.066,.055],lengthOf(i,rail.length,TOP))
      box(rail[i-1],rail[i],.025,.18,.29,[.096,.078,.066],lengthOf(i,rail.length))
    }
    box(rail[i-1],rail[i],.07,.29,.33,[.29,.31,.34],lengthOf(i,rail.length,TOP))
  }
  if (!detailed) return
  if(overhead) for(let i=1;i<line.length;i++) {
    // A number is the room there is: under a low bridge both wires come down to fit.
    const room=overhead===true||overhead((line[i-1].x+line[i].x)/2,(line[i-1].y+line[i].y)/2)
    if(room===false) continue
    const top=room===true?Infinity:room, low=Math.min(5.6,top-.5), high=Math.min(6.15,top-.25)
    if(low<4.3) continue
    droppers(line[i-1],line[i],low,high)
    box(line[i-1],line[i],.022,low,low+.022,[.035,.04,.045],lengthOf(i,line.length,TOP,UNDER))
    box(line[i-1],line[i],.022,high,high+.022,[.045,.05,.055],lengthOf(i,line.length,TOP,UNDER))
  }
  if(inStreet) return
  let carried=.3*unit, count=0
  for(let i=1;i<line.length;i++) {
    const a=line[i-1],d=line[i].clone().sub(a),length=d.length()
    if(length<unit*.001) continue
    const n=new Vector2(-d.y,d.x).multiplyScalar((gauge+.95)*unit/length/2)
    let s=carried
    for(;s<length && count<6000;s+=.6*unit) {
      const p=a.clone().addScaledVector(d,s/length)
      if(!near(p)) continue
      count++
      lay?.(p.x, p.y, height(p.x, p.y), Math.atan2(d.y, d.x))
      box(p.clone().sub(n),p.clone().add(n),.24,.015,.15,[.25,.235,.205],[...SIDES,TOP,START,END])
    }
    carried=s-length
  }
}

/** Does a point lie on one of these carriageways? Asked for every couple of metres of track. */
export function carriagewayTest(ways: ReadonlyArray<{ line: ReadonlyArray<Vector2>; half: number }>, cell: number): (x: number, y: number) => boolean {
  const cells = new Map<string, Array<[Vector2, Vector2, number]>>()
  for (const { line, half } of ways) for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i]
    for (let gx = Math.floor((Math.min(a.x, b.x) - half) / cell); gx <= Math.floor((Math.max(a.x, b.x) + half) / cell); gx++) {
      for (let gy = Math.floor((Math.min(a.y, b.y) - half) / cell); gy <= Math.floor((Math.max(a.y, b.y) + half) / cell); gy++) {
        const k = `${gx}:${gy}`, had = cells.get(k)
        if (had) had.push([a, b, half]); else cells.set(k, [[a, b, half]])
      }
    }
  }
  return (x, y) => (cells.get(`${Math.floor(x / cell)}:${Math.floor(y / cell)}`) ?? []).some(([a, b, half]) => {
    const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy
    const t = l2 ? Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / l2)) : 0
    return Math.hypot(x - a.x - dx * t, y - a.y - dy * t) < half
  })
}

/** Cut a track where it enters a street and where it leaves it, to within a step. */
export function trackRuns(line: ReadonlyArray<Vector2>, inStreet: (x: number, y: number) => boolean, step: number): Array<{ street: boolean; line: Vector2[] }> {
  const out: Array<{ street: boolean; line: Vector2[] }> = []
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], n = Math.max(1, Math.ceil(a.distanceTo(b) / step))
    for (let k = 0; k < n; k++) {
      const m = a.clone().lerp(b, (k + 0.5) / n), street = inStreet(m.x, m.y), last = out[out.length - 1]
      if (last?.street === street) { if (k === n - 1) last.line.push(b) } else {
        const from = a.clone().lerp(b, k / n)
        if (last && k > 0) last.line.push(from)
        out.push({ street, line: k === n - 1 ? [from, b] : [from] })
      }
    }
  }
  return out
}
