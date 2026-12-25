// Some places of a walk in one file, for somebody with no account: it opens in
// any browser, asks nothing of the network and looks around by itself. Where its
// script does not run, as in the preview of some phones, the plain pictures stay.

import { esc, type Brand } from '../pro/pro-reports'

export interface WalkPlan { level: string; /** Around the lowest corner, y down. */ w: number; h: number; path: string }
export interface WalkStop { /** The whole turn, a JPEG. */ round: string; /** What is seen first, as a plain picture. */ flat: string; when: string; place: string; text: string; /** From the middle of the picture. */ deg: number; up: number; field: number; /** Degrees of the middle of the picture on the plan. */ centre: number; plan: number | null; x: number; y: number }
export interface WalkFile { title: string; sub: string; stops: WalkStop[]; plans: WalkPlan[]; foot: string; words: { before: string; next: string; drag: string } }

const jpeg = (s: string): string => (/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s) ? s : '')
/** Inside a script: nothing can close it. */
const inside = (v: unknown): string => JSON.stringify(v).replace(/</g, '\\u003c').replace(/\u2028|\u2029/g, '')

/** Lines of a plan around the points that are shown, in metres with one centimetre. */
export function pathOf(lines: ArrayLike<number>, origin: readonly [number, number], points: ReadonlyArray<{ x: number; y: number }>, most = 20_000): (Omit<WalkPlan, 'level'> & { at: (p: { x: number; y: number }) => { x: number; y: number } }) | null {
  if (!lines.length) return null
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  const take = (x: number, y: number): void => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y) }, n = Math.min(lines.length, most * 4)
  for (let i = 0; i < n; i += 2) take(lines[i] + origin[0], lines[i + 1] + origin[1])
  for (const p of points) take(p.x, p.y)
  const f = (v: number): string => String(Math.round(v * 100) / 100), at = (p: { x: number; y: number }) => ({ x: Math.round((p.x - x0) * 100) / 100, y: Math.round((y1 - p.y) * 100) / 100 })
  let path = ''
  for (let i = 0; i < n; i += 4) { const a = at({ x: lines[i] + origin[0], y: lines[i + 1] + origin[1] }), b = at({ x: lines[i + 2] + origin[0], y: lines[i + 3] + origin[1] }); path += `M${f(a.x)} ${f(a.y)}L${f(b.x)} ${f(b.y)}` }
  return { w: Math.max(0.1, x1 - x0), h: Math.max(0.1, y1 - y0), path, at }
}

// theme-allow-color: a file of its own, that is opened outside of here
const INKS = ':root{--bg:#101214;--ink:#f2f2f0;--dim:#a9adb1;--box:#1b1e21;--hi:#5bd0c5;--edge:#4a4f55}'
const STYLE = `${INKS}*{box-sizing:border-box}html{color-scheme:dark}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans",sans-serif}header,.s,footer{padding:0 18px;max-width:1080px;margin:0 auto}header{padding-top:18px;padding-bottom:12px}header img{max-height:34px;max-width:160px;display:block;margin-bottom:10px}h1{font-size:22px;line-height:1.25;margin:0}.m{color:var(--dim);font-size:14px;margin:4px 0 0}.s{margin-bottom:28px}.s img{width:100%;display:block;border-radius:10px}.s h2{font-size:17px;margin:12px 0 0}.s p{margin:4px 0 0}footer{padding-top:14px;padding-bottom:28px;color:var(--dim);font-size:13px}
#v{display:none;max-width:1080px;margin:0 auto;padding:0 0 12px}.on #v{display:block}.on .s{display:none}#c{display:block;width:100%;height:56vh;height:56dvh;touch-action:none;cursor:grab;background:var(--box)}#c:focus-visible,button:focus-visible{outline:3px solid var(--hi);outline-offset:2px}.b{display:flex;gap:10px;align-items:center;padding:12px 18px 0}.b button{min-width:48px;height:48px;border-radius:10px;border:1px solid var(--edge);background:var(--box);color:inherit;font:inherit;padding:0 14px}.b button:disabled{opacity:.35}.b span{flex:1;text-align:center;font-variant-numeric:tabular-nums}.t{padding:12px 18px 0}.t h2{font-size:18px;margin:0}.t p{margin:4px 0 0}#p{padding:14px 18px 0}#p svg{width:100%;max-height:38vh;background:var(--box);border-radius:10px}#p path{stroke:var(--dim);fill:none}#p g{cursor:pointer}`
// Vertex and fragment as in sphere.ts, in the older dialect that every phone has.
const SCRIPT = `(function(){var D=window.W,i=0,c=document.getElementById('c'),gl=c.getContext('webgl',{antialias:false});if(!gl)return;
function sh(k,s){var x=gl.createShader(k);gl.shaderSource(x,s);gl.compileShader(x);return x}
var P=gl.createProgram();gl.attachShader(P,sh(gl.VERTEX_SHADER,'attribute vec2 p;varying vec2 q;void main(){q=p;gl_Position=vec4(p,0.,1.);}'));
gl.attachShader(P,sh(gl.FRAGMENT_SHADER,'precision highp float;varying vec2 q;uniform sampler2D t;uniform vec3 g;uniform float a;void main(){float k=tan(g.z*.5),c=cos(g.y),s=sin(g.y);vec3 d=vec3(q.x*k*a,q.y*k,1.);d=vec3(d.x,d.y*c+d.z*s,d.z*c-d.y*s);float o=atan(d.x,d.z)+g.x,l=atan(d.y,length(d.xz));gl_FragColor=texture2D(t,vec2(fract(.5+o/6.283185307),.5-l/3.141592654));}'));
gl.linkProgram(P);if(!gl.getProgramParameter(P,gl.LINK_STATUS))return;gl.useProgram(P);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.bindAttribLocation(P,0,'p');var pa=gl.getAttribLocation(P,'p');gl.enableVertexAttribArray(pa);gl.vertexAttribPointer(pa,2,gl.FLOAT,false,0,0);
gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());[[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]].forEach(function(x){gl.texParameteri(gl.TEXTURE_2D,x[0],x[1])});
var g={d:0,u:0,f:75},ready=false,most=gl.getParameter(gl.MAX_TEXTURE_SIZE),R=Math.PI/180,by=function(x){return document.getElementById(x)};
function draw(){if(!ready)return;var r=Math.min(2,window.devicePixelRatio||1),w=Math.max(1,Math.round(c.clientWidth*r)),h=Math.max(1,Math.round(c.clientHeight*r));if(c.width!==w||c.height!==h){c.width=w;c.height=h}gl.viewport(0,0,w,h);gl.uniform3f(gl.getUniformLocation(P,'g'),g.d*R,g.u*R,g.f*R);gl.uniform1f(gl.getUniformLocation(P,'a'),w/h);gl.drawArrays(gl.TRIANGLES,0,3);cone()}
function cone(){var e=by('n');if(!e)return;var a=(D.s[i].centre+g.d)*R,l=+e.getAttribute('data-l'),x=+e.getAttribute('data-x'),y=+e.getAttribute('data-y'),q=.6;e.setAttribute('d','M'+x+' '+y+'L'+(x+Math.sin(a-q)*l)+' '+(y-Math.cos(a-q)*l)+'L'+(x+Math.sin(a+q)*l)+' '+(y-Math.cos(a+q)*l)+'Z')}
function plan(){var s=D.s[i],b=by('p');b.textContent='';if(s.plan===null)return;var p=D.p[s.plan],m=Math.max(p.w,p.h)*.04,N='http://www.w3.org/2000/svg',v=document.createElementNS(N,'svg');v.setAttribute('viewBox',[-m,-m,p.w+2*m,p.h+2*m].join(' '));v.setAttribute('role','group');v.setAttribute('aria-label',p.level);
var l=document.createElementNS(N,'path');l.setAttribute('d',p.path);l.setAttribute('stroke-width',m*.09);v.appendChild(l);var n=document.createElementNS(N,'path');n.id='n';n.setAttribute('style','fill:var(--hi);fill-opacity:.35;stroke:none');n.setAttribute('data-l',m*2.6);n.setAttribute('data-x',s.x);n.setAttribute('data-y',s.y);v.appendChild(n);
D.s.forEach(function(o,k){if(o.plan!==s.plan)return;var e=document.createElementNS(N,'g'),z=document.createElementNS(N,'circle'),y=document.createElementNS(N,'circle');[[z,m*1.3,'transparent'],[y,m*(k===i?.62:.45),k===i?'var(--hi)':'var(--ink)']].forEach(function(j){j[0].setAttribute('cx',o.x);j[0].setAttribute('cy',o.y);j[0].setAttribute('r',j[1]);j[0].style.fill=j[2];e.appendChild(j[0])});e.addEventListener('click',function(){go(k)});v.appendChild(e)});b.appendChild(v)}
function go(k){if(k<0||k>=D.s.length)return;i=k;var s=D.s[k];by('b').disabled=!k;by('x').disabled=k===D.s.length-1;by('k').textContent=(k+1)+' / '+D.s.length;by('h').textContent=s.text||s.place;by('w').textContent=(s.text&&s.place?s.place+' \\u00b7 ':'')+s.when;plan();var m=new Image();m.onload=function(){if(i!==k)return;var t=m;if(m.width>most){t=document.createElement('canvas');t.width=most;t.height=most/2;t.getContext('2d').drawImage(m,0,0,t.width,t.height)}gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,t);g={d:s.deg,u:s.up,f:s.field};ready=true;document.documentElement.className='on';draw()};m.src=s.round}
var hold={},two=0;c.addEventListener('pointerdown',function(e){hold[e.pointerId]=[e.clientX,e.clientY];try{c.setPointerCapture(e.pointerId)}catch(z){}});
function off(e){delete hold[e.pointerId];two=0}c.addEventListener('pointerup',off);c.addEventListener('pointercancel',off);
c.addEventListener('pointermove',function(e){var h=hold[e.pointerId];if(!h)return;var K=Object.keys(hold);if(K.length>1){hold[e.pointerId]=[e.clientX,e.clientY];var a=hold[K[0]],b=hold[K[1]],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(two&&d)g.f=Math.max(25,Math.min(100,g.f*two/d));two=d;draw();return}var k=g.f/c.clientHeight;g.d-=(e.clientX-h[0])*k;g.u=Math.max(-89,Math.min(89,g.u+(e.clientY-h[1])*k));hold[e.pointerId]=[e.clientX,e.clientY];draw()});
c.addEventListener('wheel',function(e){e.preventDefault();g.f=Math.max(25,Math.min(100,g.f*Math.exp(e.deltaY*.001)));draw()},{passive:false});
c.addEventListener('keydown',function(e){var k={ArrowLeft:[-10,0],ArrowRight:[10,0],ArrowUp:[0,8],ArrowDown:[0,-8]}[e.key];if(e.key==='+'||e.key==='-')g.f=Math.max(25,Math.min(100,g.f*(e.key==='+'?.85:1/.85)));else if(!k)return;else{g.d+=k[0];g.u=Math.max(-89,Math.min(89,g.u+k[1]))}e.preventDefault();draw()});
by('b').onclick=function(){go(i-1)};by('x').onclick=function(){go(i+1)};window.addEventListener('resize',draw);c.addEventListener('webglcontextlost',function(){document.documentElement.className=''});go(0)})()`

export function walkHtml(d: WalkFile, brand: Brand, lang: string): string {
  const logo = brand.logo && /^data:image\/(png|jpeg|webp|svg\+xml)[;,]/.test(brand.logo) ? `<img src="${esc(brand.logo)}" alt="${esc(brand.studio)}">` : ''
  const stops = d.stops.map((s) => ({ ...s, round: jpeg(s.round), flat: '' }))
  return `<!DOCTYPE html><html lang="${esc(lang)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${esc(d.title)}</title><style>${STYLE}</style></head><body><header>${logo}<h1>${esc(d.title)}</h1><p class="m">${esc([!logo && brand.studio, d.sub].filter(Boolean).join(' · '))}</p></header>`
    + `<main><div id="v"><canvas id="c" tabindex="0" role="img" aria-label="${esc(d.words.drag)}"></canvas><div class="b"><button id="b" type="button" aria-label="${esc(d.words.before)}">‹</button><span id="k"></span><button id="x" type="button" aria-label="${esc(d.words.next)}">›</button></div><div class="t" aria-live="polite"><h2 id="h"></h2><p class="m" id="w"></p></div><div id="p"></div><p class="m t">${esc(d.words.drag)}</p></div>`
    + d.stops.map((s) => `<section class="s">${jpeg(s.flat) ? `<img src="${jpeg(s.flat)}" alt="">` : ''}<h2>${esc(s.text || s.place)}</h2><p class="m">${esc([s.text && s.place, s.when].filter(Boolean).join(' · '))}</p></section>`).join('')
    + `</main><footer>${esc(d.foot)}</footer><script>window.W=${inside({ s: stops, p: d.plans })};${SCRIPT}</script></body></html>`
}
