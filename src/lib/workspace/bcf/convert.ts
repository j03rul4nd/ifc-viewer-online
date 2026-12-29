// From one version of BCF to another: the same text with the names and the
// places of the other one, and the list of what has no place in it. That list
// is said before saving: nothing is left out in silence.

import { strFromU8, strToU8 } from 'fflate'
import { safe, type Kept, type Piece, type Ver, type Whole } from './kept'
import { attrOf, attrsText, esc, inner, kid, kids, outer, readXml, textOf, type Node } from './xml'

/** `state`: what each comment said of itself in 2.0. `reply`: to which one it answers. `folder`: a file of the project with the name of another one, from two BCFs. */
/** `camera`: a view that chooses elements in a 3.0, with no place known to look from. */
/** `shape`: how wide a view is for its height, that only the 3.0 can say. `square`: a view that did not say it, and the 3.0 asks for it. */
export type Lost = 'shape' | 'square' | 'camera' | 'server' | 'state' | 'reply' | 'document' | 'due' | 'folder' | 'project' | 'author'
export type Losses = Partial<Record<Lost, number>>
const add = (l: Losses, k: Lost, n = 1): void => { if (n) l[k] = (l[k] ?? 0) + n }

/** The same element with another name, and its attributes with theirs changed. Its text is not touched. */
const as = (s: string, n: Node, tag: string, attr: (a: string) => string = (a) => a, body = inner(s, n)): string => (n.empty || !body ? `<${tag}${attr(attrsText(s, n))} />` : `<${tag}${attr(attrsText(s, n))}>${body}</${tag}>`)
const wrap = (tag: string, l: readonly string[]): string => (l.length ? `<${tag}>${l.join('')}</${tag}>` : '')
/** 3.0 does not take an empty text. */
const full = (s: string, l: readonly Node[]): string => l.filter((n) => n.kids.length || textOf(s, n)).map((n) => outer(s, n)).join('')
const HEAD = '<?xml version="1.0" encoding="UTF-8"?>\n', XSI = ' xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"'
const upper = (a: string): string => a.replace(/(\s)isExternal(\s*=)/, '$1IsExternal$2'), lower = (a: string): string => a.replace(/(\s)IsExternal(\s*=)/, '$1isExternal$2')
const without = (a: string, name: string): string => a.replace(new RegExp(`\\s+${name}\\s*=\\s*("[^"]*"|'[^']*')`), '')

/** 3.0 only takes its code in small letters. */
const related = (s: string, n: Node): string => as(s, n, 'RelatedTopic', (a) => a.replace(/(\sGuid\s*=\s*["'])([^"']*)/, (_, before: string, id: string) => before + id.toLowerCase()))

export interface Doc { name: string; about: string; b: Uint8Array }
const base = (p: string): string => p.slice(p.lastIndexOf('/') + 1)

/** The documents of a 3.0, by their code: they are of the whole file, and each issue only names them. */
export function docsOf(w: Whole | null | undefined): Map<string, Doc> {
  const out = new Map<string, Doc>(), f = w?.files.find((x) => x.p.toLowerCase() === 'documents.xml'); if (!w || !f) return out
  const s = strFromU8(f.b)
  for (const d of kids(kid(readXml(s), 'Documents'), 'Document')) {
    const id = attrOf(s, d, 'Guid'), b = w.files.find((x) => x.p.toLowerCase() === `documents/${id.toLowerCase()}`)?.b
    if (id && b) out.set(id, { name: textOf(s, kid(d, 'Filename')) || id, about: textOf(s, kid(d, 'Description')), b })
  }
  return out
}

// ── From 2.0 to 2.1 ──────────────────────────────────────────────────────────

function from20(k: Kept, lost: Losses): Kept {
  const s = k.markup, root = readXml(s)!, t = kid(root, 'Topic')!
  const comment = (c: Node): string => {
    const said = kid(c, 'VerbalStatus'), state = textOf(s, kid(c, 'Status')); if (said && textOf(s, said) || state && state !== 'Unknown') add(lost, 'state'); if (kid(c, 'ReplyToComment')) add(lost, 'reply')
    return as(s, c, 'Comment', undefined, ['Date', 'Author', 'Comment', 'Viewpoint', 'ModifiedDate', 'ModifiedAuthor'].map((x) => { const n = kid(c, x); return n ? outer(s, n) : x === 'Comment' ? '<Comment></Comment>' : '' }).join(''))
  }
  const names: Record<string, string> = { DocumentReferences: 'DocumentReference', RelatedTopics: 'RelatedTopic' }, held = t.kids.filter((n) => n.tag !== 'Comment').map((n) => (names[n.tag] ? as(s, n, names[n.tag]) : outer(s, n)))
  const need = (tag: string, or: string): void => { if (!kid(t, tag)) { const at = t.kids.filter((n) => ['ReferenceLink', 'Title', 'Priority', 'Index', 'Labels', ...(tag === 'CreationAuthor' ? ['CreationDate'] : [])].includes(n.tag)).length; held.splice(tag === 'CreationAuthor' && !kid(t, 'CreationDate') ? at + 1 : at, 0, `<${tag}>${esc(or)}</${tag}>`) } }
  need('CreationDate', k.base.creationDate || k.base.comments[0]?.date || '1970-01-01T00:00:00Z'); need('CreationAuthor', k.base.creationAuthor || k.base.comments[0]?.author || '-')
  const head = kid(root, 'Header')
  const markup = `${HEAD}<Markup${XSI}>${head ? outer(s, head) : ''}${as(s, t, 'Topic', undefined, held.join(''))}${kids(root, 'Comment').map(comment).join('')}${kids(root, 'Viewpoints').map((n) => outer(s, n)).join('')}</Markup>`
  const codes = new Map(kids(root, 'Viewpoints').map((n) => [textOf(s, kid(n, 'Viewpoint')).toLowerCase(), attrOf(s, n, 'Guid')]))
  return { ...k, v: '2.1', markup, files: k.files.map((f) => (/\.bcfv$/i.test(f.p) ? { p: f.p, b: view20(f.b, codes.get(f.p.toLowerCase()) || attrIn(f.b) || k.guid) } : f)) }
}
const attrIn = (b: Uint8Array): string => { const s = strFromU8(b); return attrOf(s, readXml(s) ?? undefined, 'Guid') }

/** In 2.0 each element says of itself if it is selected, seen or painted; from 2.1 on there are lists. */
function view20(b: Uint8Array, guid: string): Uint8Array {
  const s = strFromU8(b), root = readXml(s); if (!root) return b
  const box = kid(root, 'Components'), l = kids(box, 'Component'), is = (n: Node, a: string): boolean => ['true', '1'].includes(attrOf(s, n, a)), bare = (n: Node): string => as(s, n, 'Component', (a) => ['Selected', 'Visible', 'Color'].reduce(without, a))
  // The app reads the ones that say nothing as chosen: the same here, or they would be nowhere.
  const chosen = l.filter((n) => (attrOf(s, n, 'Selected') ? is(n, 'Selected') : !attrOf(s, n, 'Visible') || is(n, 'Visible'))), seen = l.filter((n) => is(n, 'Visible')), hidden = l.filter((n) => attrOf(s, n, 'Visible') && !is(n, 'Visible')), paint = new Map<string, Node[]>()
  for (const n of l) { const c = attrOf(s, n, 'Color'); if (c) { const g = paint.get(c); if (g) g.push(n); else paint.set(c, [n]) } }
  // Only seen ones named: the rest was hidden. Some hidden: the rest is seen.
  const all = hidden.length > 0 || !seen.length, except = all ? hidden : seen
  const comps = box ? `<Components>${wrap('Selection', chosen.map(bare))}<Visibility DefaultVisibility="${all}">${wrap('Exceptions', except.map(bare))}</Visibility>${wrap('Coloring', [...paint].map(([c, g]) => `<Color Color="${esc(c)}">${g.map(bare).join('')}</Color>`))}</Components>` : ''
  const rest = root.kids.filter((n) => n.tag !== 'Components').map((n) => (n.tag === 'Bitmaps' ? as(s, n, 'Bitmap') : outer(s, n)))
  return strToU8(`${HEAD}<VisualizationInfo${XSI} Guid="${esc(guid)}">${comps}${rest.join('')}</VisualizationInfo>`)
}

// ── Between 2.1 and 3.0 ──────────────────────────────────────────────────────

function to30(k: Kept, lost: Losses, docs: Map<string, Doc>, rest: readonly Piece[]): Kept {
  const s = k.markup, root = readXml(s)!, t = kid(root, 'Topic')!, one = (tag: string): string => full(s, kids(t, tag)), files = [...k.files]
  const refs = kids(t, 'DocumentReference').flatMap((n) => {
    const to = textOf(s, kid(n, 'ReferencedDocument')), about = kid(n, 'Description'), out = ['true', '1'].includes(attrOf(s, n, 'isExternal')), guid = attrOf(s, n, 'Guid') || crypto.randomUUID(), more = about && textOf(s, about) ? outer(s, about) : ''
    if (out || /^[a-z][a-z\d+.-]+:/i.test(to)) return [`<DocumentReference Guid="${esc(guid)}">${to ? `<Url>${esc(to)}</Url>` : ''}${more}</DocumentReference>`]
    const at = files.findIndex((f) => f.p.toLowerCase() === to.replace(/^\.\//, '').toLowerCase()), far = at < 0 ? rest.find((f) => f.p.toLowerCase() === to.replace(/^(\.\.?\/)+/, '').toLowerCase()) : undefined, b = at >= 0 ? files[at].b : far?.b
    if (!b) { add(lost, 'document'); return [] }
    if (at >= 0) files.splice(at, 1)
    // Two issues may name the same file: a 3.0 has it once.
    const twin = [...docs].find(([, d]) => d.b === b && d.name === base(to))?.[0], id = twin ?? crypto.randomUUID(); if (!twin) docs.set(id, { name: base(to), about: textOf(s, about), b }); return [`<DocumentReference Guid="${esc(guid)}"><DocumentGuid>${id}</DocumentGuid>${more}</DocumentReference>`]
  })
  const comment = (c: Node): string => as(s, c, 'Comment', undefined, c.kids.filter((n) => n.tag !== 'Comment' || textOf(s, n)).map((n) => outer(s, n)).join(''))
  const snippet = kid(t, 'BimSnippet'), head = kid(root, 'Header'), type = (a: string): string => (/\sTopicType\s*=\s*["'][^"']/.test(a) ? a : `${without(a, 'TopicType')} TopicType="${esc(k.base.topicType || 'Issue')}"`), state = (a: string): string => (/\sTopicStatus\s*=\s*["'][^"']/.test(a) ? a : `${without(a, 'TopicStatus')} TopicStatus="${esc(k.base.status || 'Open')}"`)
  const body = [wrap('ReferenceLinks', kids(t, 'ReferenceLink').filter((n) => textOf(s, n)).map((n) => outer(s, n))), textOf(s, kid(t, 'Title')) ? one('Title') : `<Title>${esc(k.base.title || k.guid)}</Title>`, one('Priority'), one('Index'), wrap('Labels', kids(t, 'Labels').filter((n) => textOf(s, n)).map((n) => as(s, n, 'Label'))),
    ...['CreationDate', 'CreationAuthor', 'ModifiedDate', 'ModifiedAuthor', 'DueDate', 'AssignedTo', 'Stage', 'Description'].map((x) => one(x) || (x === 'CreationAuthor' ? '<CreationAuthor>-</CreationAuthor>' : '')), snippet ? as(s, snippet, 'BimSnippet', upper) : '', wrap('DocumentReferences', refs), wrap('RelatedTopics', kids(t, 'RelatedTopic').map((n) => related(s, n))), wrap('Comments', kids(root, 'Comment').map(comment)), wrap('Viewpoints', kids(root, 'Viewpoints').map((n) => as(s, n, 'ViewPoint')))].join('')
  const markup = `${HEAD}<Markup${XSI}>${head ? `<Header>${wrap('Files', kids(head, 'File').map((n) => as(s, n, 'File', upper, full(s, n.kids))))}</Header>` : ''}${as(s, t, 'Topic', (a) => state(type(a)), body)}</Markup>`
  return { ...k, v: '3.0', markup, files: files.map((f) => (/\.bcfv$/i.test(f.p) ? { p: f.p, b: view30(f.b, lost) } : f)) }
}

function view30(b: Uint8Array, lost: Losses): Uint8Array {
  const s = strFromU8(b), root = readXml(s); if (!root) return b
  if (eyeIn(root) && !kid(eyeIn(root), 'AspectRatio')) add(lost, 'square')
  const camera = (n: Node): string => (kid(n, 'AspectRatio') ? outer(s, n) : as(s, n, n.tag, undefined, `${inner(s, n)}<AspectRatio>1</AspectRatio>`)), box = kid(root, 'Components'), hints = kid(box, 'ViewSetupHints'), see = kid(box, 'Visibility'), paint = kid(box, 'Coloring'), pick = kid(box, 'Selection')
  const comps = box ? `<Components>${pick ? outer(s, pick) : ''}${see || hints ? `<Visibility${see && attrsText(s, see).trim() ? attrsText(s, see) : ' DefaultVisibility="true"'}>${hints ? outer(s, hints) : ''}${see && kid(see, 'Exceptions') ? outer(s, kid(see, 'Exceptions')!) : ''}</Visibility>` : ''}${paint ? wrap('Coloring', kids(paint, 'Color').map((c) => as(s, c, 'Color', undefined, wrap('Components', kids(c, 'Component').map((n) => outer(s, n)))))) : ''}</Components>` : ''
  const bits = kids(root, 'Bitmap').map((n) => as(s, n, 'Bitmap', undefined, n.kids.map((x) => (x.tag === 'Bitmap' ? as(s, x, 'Format', undefined, textOf(s, x).toLowerCase()) : outer(s, x))).join('')))
  const get = (tag: string): string => { const n = kid(root, tag); return n ? outer(s, n) : '' }, eye = kid(root, 'OrthogonalCamera') ?? kid(root, 'PerspectiveCamera')
  return strToU8(`${HEAD}<VisualizationInfo${XSI}${attrsText(s, root).replace(/\s+(xmlns:xsi|xsi:\w+)\s*=\s*("[^"]*"|'[^']*')/g, '')}>${comps}${eye ? camera(eye) : ''}${get('Lines')}${get('ClippingPlanes')}${wrap('Bitmaps', bits)}</VisualizationInfo>`)
}

function to21(k: Kept, lost: Losses, docs: ReadonlyMap<string, Doc>): Kept {
  const s = k.markup, root = readXml(s)!, t = kid(root, 'Topic')!, one = (tag: string): string => { const n = kid(t, tag); return n ? outer(s, n) : '' }, files = [...k.files], low = new Map([...docs].map(([id, d]) => [id.toLowerCase(), d])), all = (box: string, tag: string): Node[] => kids(kid(t, box), tag)
  if (attrOf(s, t, 'ServerAssignedId')) add(lost, 'server')
  const refs = all('DocumentReferences', 'DocumentReference').flatMap((n) => {
    const url = textOf(s, kid(n, 'Url')), id = textOf(s, kid(n, 'DocumentGuid')), d = low.get(id.toLowerCase()), about = kid(n, 'Description')
    if (!url && !d) { add(lost, 'document'); return [] }
    let to = url
    if (d && !url) { const own = base(d.name.replace(/\\/g, '/')).replace(/[<>:"|?*\u0000-\u001f]/g, '_') || id; to = safe(own) && !files.some((f) => f.p.toLowerCase() === own.toLowerCase()) ? own : `${id}-${own}`; files.push({ p: to, b: d.b }) }
    const more = about ? outer(s, about) : d?.about ? `<Description>${esc(d.about)}</Description>` : ''
    return [as(s, n, 'DocumentReference', (a) => `${a} isExternal="${!!url}"`, `<ReferencedDocument>${esc(to)}</ReferencedDocument>${more}`)]
  })
  const snippet = kid(t, 'BimSnippet'), files21 = kids(kid(kid(root, 'Header'), 'Files'), 'File'), comment = (c: Node): string => as(s, c, 'Comment', undefined, ['Date', 'Author', 'Comment', 'Viewpoint', 'ModifiedDate', 'ModifiedAuthor'].map((x) => { const n = kid(c, x); return n ? outer(s, n) : x === 'Comment' ? '<Comment></Comment>' : '' }).join(''))
  const body = [...all('ReferenceLinks', 'ReferenceLink').map((n) => outer(s, n)), one('Title'), one('Priority'), one('Index'), ...all('Labels', 'Label').map((n) => as(s, n, 'Labels')), ...['CreationDate', 'CreationAuthor', 'ModifiedDate', 'ModifiedAuthor', 'DueDate', 'AssignedTo', 'Stage', 'Description'].map(one), snippet ? as(s, snippet, 'BimSnippet', lower) : '', ...refs, ...all('RelatedTopics', 'RelatedTopic').map((n) => outer(s, n))].join('')
  const markup = `${HEAD}<Markup${XSI}>${wrap('Header', files21.map((n) => as(s, n, 'File', lower)))}${as(s, t, 'Topic', (a) => without(a, 'ServerAssignedId'), body)}${all('Comments', 'Comment').map(comment).join('')}${all('Viewpoints', 'ViewPoint').map((n) => as(s, n, 'Viewpoints')).join('')}</Markup>`
  return { ...k, v: '2.1', markup, files: files.map((f) => (/\.bcfv$/i.test(f.p) ? { p: f.p, b: view21(f.b, lost) } : f)) }
}

function view21(b: Uint8Array, lost: Losses): Uint8Array {
  const s = strFromU8(b), root = readXml(s); if (!root) return b
  if (kid(eyeIn(root), 'AspectRatio')) add(lost, 'shape')
  const box = kid(root, 'Components'), see = kid(box, 'Visibility'), hints = kid(see, 'ViewSetupHints'), pick = kid(box, 'Selection'), paint = kid(box, 'Coloring'), odd = kid(see, 'Exceptions'), get = (tag: string): string => { const n = kid(root, tag); return n && (n.kids.length || tag === 'ClippingPlanes') ? outer(s, n) : '' }
  // With no word in it the 3.0 hides all the rest, and the 2.1 has no word for "not said": it is written.
  const comps = box ? `<Components>${hints ? outer(s, hints) : ''}${pick?.kids.length ? outer(s, pick) : ''}<Visibility DefaultVisibility="${attrOf(s, see, 'DefaultVisibility') || 'false'}">${odd?.kids.length ? outer(s, odd) : ''}</Visibility>${wrap('Coloring', kids(paint, 'Color').map((c) => as(s, c, 'Color', undefined, kid(c, 'Components') ? inner(s, kid(c, 'Components')!) : '')))}</Components>` : ''
  const camera = (n: Node): string => as(s, n, n.tag, undefined, n.kids.filter((x) => x.tag !== 'AspectRatio').map((x) => outer(s, x)).join('')), eye = kid(root, 'OrthogonalCamera') ?? kid(root, 'PerspectiveCamera')
  const bits = kids(kid(root, 'Bitmaps'), 'Bitmap').map((n) => as(s, n, 'Bitmap', undefined, n.kids.map((x) => (x.tag === 'Format' ? as(s, x, 'Bitmap', undefined, textOf(s, x).toUpperCase()) : outer(s, x))).join('')))
  return strToU8(`${HEAD}<VisualizationInfo${XSI}${attrsText(s, root).replace(/\s+(xmlns:xsi|xsi:\w+)\s*=\s*("[^"]*"|'[^']*')/g, '')}>${comps}${eye ? camera(eye) : ''}${get('Lines')}${get('ClippingPlanes')}${bits.join('')}</VisualizationInfo>`)
}

const eyeIn = (root: Node): Node | undefined => kid(root, 'OrthogonalCamera') ?? kid(root, 'PerspectiveCamera')

/** One issue in the other version. `docs`: the documents of a 3.0; the ones that become of the whole file are added to it. `rest`: what was beside the folders. */
export function convert(k: Kept, to: Ver, lost: Losses, docs: Map<string, Doc>, rest: readonly Piece[] = []): Kept {
  let x = k
  if (x.v === to) return x
  if (x.v === '2.0') x = from20(x, lost)
  if (to === '3.0' && x.v === '2.1') x = to30(x, lost, docs, rest)
  if (to === '2.1' && x.v === '3.0') x = to21(x, lost, docs)
  // Asked for, and the file does not say who.
  const who = (y: Kept): string => textOf(y.markup, kid(kid(readXml(y.markup), 'Topic'), 'CreationAuthor')); if (!who(k) && who(x) === '-') add(lost, 'author')
  return x
}
