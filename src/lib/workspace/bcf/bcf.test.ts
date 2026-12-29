// @vitest-environment node
import { strFromU8, strToU8, unzipSync } from 'fflate'
import { beforeAll, describe, expect, it } from 'vitest'
import { addComment, addView, fromTopic, newIssue, patchIssue, removeView, toTopic, type Issue } from '../issues/model'
import type { BcfTopic } from '../../../types'
import { attrOf, Edits, esc, kid, kids, readXml, textOf } from './xml'
import type { Kept, Ver, Whole } from './kept'
import type { Losses } from './convert'
import type * as File_ from './test-file'

let F: typeof File_, Z: typeof import('./zip'), K: typeof import('./kept')
// The worker of the app says what it does with `self` as soon as it is read.
beforeAll(async () => { (globalThis as { self?: unknown }).self ??= globalThis; F = await import('./test-file'); Z = await import('./zip'); K = await import('./kept') })

const AT = '2026-12-26T20:00:00.000Z'
interface Came { topics: BcfTopic[]; kept: Kept[]; whole: Whole | null }
const go = (c: Came, f: (i: Issue) => Issue = (i) => i, v: Ver = c.kept[0].v, hide: string[] = [], pictures?: Record<string, string>): { files: Record<string, string>; raw: Record<string, Uint8Array>; lost: Losses } => {
  const pics = pictures ?? Object.fromEntries(c.topics.flatMap((t) => t.viewpoints.flatMap((w) => (w.snapshotBase64 ? [[w.guid, w.snapshotBase64]] : []))))
  const r = Z.makeZip(c.topics.map((t, n) => { const issue = f(fromTopic(t, n + 1, 'yo', undefined, AT)); return { issue, topic: toTopic(issue, pics), kept: c.kept.find((k) => k.guid === t.guid), hidden: new Set(hide) } }), c.whole ? [c.whole] : [], v), raw = unzipSync(r.zip)
  return { raw, files: Object.fromEntries(Object.entries(raw).map(([p, b]) => [p, strFromU8(b)])), lost: r.lost }
}

describe('one part of a text is changed and the rest is not', () => {
  const s = '<a>\n  <b x=\'1\'>uno</b>\n  <!-- <d>no</d> -->\n  <d/>\n</a>'
  it('puts, changes and takes out where the schema says', () => {
    const r = readXml(s)!, e = new Edits(s); e.text(kid(r, 'b')!, 'dos & <tres>'); e.attr(kid(r, 'b')!, 'x', '2'); e.attr(kid(r, 'b')!, 'y', '"'); e.add(r, ['b', 'c1', 'c2', 'd'], 'c2', '<c2/>'); e.add(r, ['b', 'c1', 'c2', 'd'], 'c1', '<c1/>'); e.add(kid(r, 'd')!, ['z'], 'z', '<z/>')
    expect(e.done()).toBe('<a>\n  <b y="&quot;" x="2">dos &amp; &lt;tres&gt;</b>\n  <!-- <d>no</d> -->\n  <c1/>\n  <c2/>\n  <d>\n    <z/>\n  </d>\n</a>')
  })
  it('something new in the place of something that goes', () => { const r = readXml(s)!, e = new Edits(s); e.drop(kid(r, 'd')!); e.add(r, ['b', 'c', 'd'], 'c', '<c/>'); expect(e.done()).toContain('<c/>'); expect(readXml(e.done())!.kids.map((k) => k.tag)).toEqual(['b', 'c']) })
  it('a text that is not closed is nobody\'s to change', () => { for (const bad of ['<a><b></a>', '<a>', '', 'hola', '<a/><b/>']) expect(readXml(bad)).toBeNull() })
  it('reads the text as it was written', () => { const t = '<bim:a><bim:b n="&lt;1&gt;">x &amp;<![CDATA[ <y> &amp; ]]></bim:b></bim:a>', r = readXml(t)!; expect(textOf(t, kid(r, 'b'))).toBe('x & <y> &amp;'); expect(attrOf(t, kid(r, 'b'), 'n')).toBe('<1>') })
  it('letters that XML does not allow do not break the file', () => { expect(esc('a\u0000b\ud800c😀')).toBe('abc😀') })
})

describe('what is read of an issue is its own', () => {
  const doc = '<DocumentReference Guid="d" isExternal="true"><ReferencedDocument>https://example.com/a</ReferencedDocument><Description>Foto con lugar</Description></DocumentReference>'
  const topic = (inside: string) => `<Markup><Topic Guid="${F.T1}"><Title>T</Title><CreationDate>2026-12-01T10:00:00Z</CreationDate><CreationAuthor>Ana</CreationAuthor>${inside}</Topic></Markup>`
  const read = async (inside: string) => (await F.bring({ [`${F.T1}/markup.bcf`]: strToU8(topic(inside)) })).topics[0]
  it('and not the description of a document that it names', async () => {
    for (const x of [doc, doc.replace(/DocumentReference\b/g, 'DocumentReferences'), `<DocumentReferences>${doc}</DocumentReferences>`, `<DocumentReference Guid="e" isExternal="true" />${doc}`]) expect((await read(x)).description).toBeUndefined()
    expect((await read(`${doc}<Description>La suya &amp; más</Description>`)).description).toBe('La suya & más'); expect((await read(`<Description>La suya</Description>${doc}`)).description).toBe('La suya')
  })
})

describe('a BCF goes out as it came', () => {
  it('with nothing changed, the same letters and the same files', async () => {
    const c = await F.bring(F.FILE21), { raw } = go(c)
    for (const [p, b] of Object.entries(F.FILE21)) if (p !== 'bcf.version') expect(strFromU8(raw[p]), p).toBe(strFromU8(b))
    expect(Object.keys(raw).sort()).toEqual(Object.keys(F.FILE21).sort())
  })
  it('one field: that one, and who and when; their status and their dates stay theirs', async () => {
    const c = await F.bring(F.FILE21), { files } = go(c, (i) => patchIssue(i, { title: 'Otro' }, 'Iván', AT)), m = files[`${F.T1}/markup.bcf`], t = kid(readXml(m), 'Topic')!
    expect(textOf(m, kid(t, 'Title'))).toBe('Otro'); expect(m).toContain('TopicStatus="In review"'); expect(m).toContain('<Priority>Medium</Priority>'); expect(m).toContain('<CreationDate>2026-12-01T10:00:00+02:00</CreationDate>'); expect(m).toContain('<![CDATA[a < b]]>'); expect(m).toContain('<!-- made by another program -->')
    expect(t.kids.map((k) => k.tag)).toEqual(['ReferenceLink', 'Title', 'Priority', 'Index', 'Labels', 'Labels', 'CreationDate', 'CreationAuthor', 'ModifiedDate', 'ModifiedAuthor', 'Stage', 'Description', 'BimSnippet', 'DocumentReference', 'RelatedTopic'])
  })
  it('who is told by what they did, and an empty field is taken out', async () => {
    const c = await F.bring(F.FILE21), m = go(c, (i) => patchIssue(i, { status: 'closed', assignee: 'Marta', due: '2027-01-15', description: '' }, 'Iván', AT)).files[`${F.T1}/markup.bcf`], t = kid(readXml(m), 'Topic')!
    expect(attrOf(m, t, 'TopicStatus')).toBe('Closed'); expect(t.kids.map((k) => k.tag).slice(6, 13)).toEqual(['CreationDate', 'CreationAuthor', 'ModifiedDate', 'ModifiedAuthor', 'DueDate', 'AssignedTo', 'Stage']); expect(textOf(m, kid(t, 'ModifiedAuthor'))).toBe('Iván'); expect(kid(t, 'Description')).toBeUndefined()
  })
  it('a word that their list does not have is added to it, or their program would refuse it', async () => {
    const c = await F.bring(F.FILE21); expect(go(c, (i) => patchIssue(i, { status: 'closed' }, 'Iván', AT)).files['extensions.xsd']).toMatch(/In review[\s\S]*Done[\s\S]*Closed/)
  })
  it('a new comment, a new view and a new element go beside theirs', async () => {
    const c = await F.bring(F.FILE21), N = 'a1b2c3d4-0000-4000-8000-0000000000a2', { files } = go(c, (i) => ({ ...addView(addComment(i, 'Hecho', 'Iván', AT, N), { guid: N, cameraPosition: { x: 0, y: 0, z: 0 }, cameraDirection: { x: 0, y: 0, z: -1 }, cameraUp: { x: 0, y: 1, z: 0 } }, undefined, AT), elements: [...i.elements, { g: F.H }] })), m = files[`${F.T1}/markup.bcf`], r = readXml(m)!
    expect(r.kids.map((k) => k.tag)).toEqual(['Header', 'Topic', 'Comment', 'Comment', 'Viewpoints', 'Viewpoints', 'Viewpoints']); expect(textOf(m, kid(kids(r, 'Comment')[1], 'Comment'))).toBe('Hecho')
    const mine = kids(r, 'Viewpoints').slice(1).map((v) => files[`${F.T1}/${textOf(m, kid(v, 'Viewpoint'))}`]); expect(mine.every((v) => v.includes('CameraViewPoint'))).toBe(true); expect(mine.filter((v) => v.includes(F.H))).toHaveLength(1); expect(files[`${F.T1}/Vista.bcfv`]).toBe(F.VIEW21)
  })
  it('a view that was taken off here goes, with its files and with no comment left pointing at it', async () => {
    const c = await F.bring(F.FILE21), { files } = go(c, (i) => removeView(i, F.V1, AT)), m = files[`${F.T1}/markup.bcf`]; expect(m).not.toContain(F.V1); expect(m).toContain('Mira esto'); expect(files[`${F.T1}/Vista.bcfv`]).toBeUndefined(); expect(files[`${F.T1}/Foto.png`]).toBeUndefined(); expect(files[`${F.T1}/nota.pdf`]).toBe('PDF')
  })
  it('a picture that is painted now is the painted one; one that cannot be given does not go', async () => {
    const c = await F.bring(F.FILE21), painted = go(c, undefined, '2.1', [], { [F.V1]: `data:image/jpeg;base64,${btoa('pintada')}` }), m = painted.files[`${F.T1}/markup.bcf`], name = textOf(m, kid(kid(readXml(m), 'Viewpoints'), 'Snapshot'))
    expect(name).toMatch(/\.jpg$/); expect(painted.files[`${F.T1}/${name}`]).toBe('pintada'); expect(painted.files[`${F.T1}/Foto.png`]).toBeUndefined()
    const none = go(c, undefined, '2.1', [F.V1], {}); expect(none.files[`${F.T1}/Foto.png`]).toBeUndefined(); expect(none.files[`${F.T1}/markup.bcf`]).not.toContain('Snapshot'); expect(none.files[`${F.T1}/Vista.bcfv`]).toBe(F.VIEW21)
  })
})

describe('to the other version and back', () => {
  it('everything has its place in 3.0, and comes back', async () => {
    const c = await F.bring(F.FILE21), up = go(c, undefined, '3.0'), m = up.files[`${F.T1}/markup.bcf`], t = kid(readXml(m), 'Topic')!, v = up.files[`${F.T1}/Vista.bcfv`]
    expect(up.lost).toEqual({ square: 1 }); expect(readXml(m)!.kids.map((k) => k.tag)).toEqual(['Header', 'Topic']); expect(textOf(m, kids(kid(t, 'Labels'), 'Label')[1])).toBe('Structure'); expect(kid(kid(t, 'Comments'), 'Comment')).toBeTruthy(); expect(m).toContain('IsExternal="false"')
    const id = textOf(m, kid(kid(kid(t, 'DocumentReferences'), 'DocumentReference'), 'DocumentGuid')); expect(up.files[`documents/${id}`]).toBe('PDF'); expect(up.files['documents.xml']).toContain('nota.pdf'); expect(up.files['extensions.xml']).toContain('<TopicStatus>In review</TopicStatus>'); expect(up.files['project.bcfp']).toContain('ProjectInfo')
    expect(readXml(v)!.kids.map((k) => k.tag)).toEqual(['Components', 'OrthogonalCamera', 'Bitmaps']); expect(v).toContain('<ViewToWorldScale>12.5</ViewToWorldScale><AspectRatio>'); expect(v).toContain('<Format>png</Format>'); expect(v).toMatch(/<Color Color="FF0000"><Components>/)
    const back = go(await F.bring(up.raw), undefined, '2.1'), b = back.files[`${F.T1}/markup.bcf`], x = kid(readXml(b), 'Topic')!
    expect(back.lost).toEqual({ shape: 1 }); expect(x.kids.map((k) => [k.tag, textOf(b, k)])).toEqual(kid(readXml(F.MARKUP21), 'Topic')!.kids.map((k) => [k.tag, textOf(F.MARKUP21, k)])); expect(back.files[`${F.T1}/nota.pdf`]).toBe('PDF'); expect(back.files[`${F.T1}/Vista.bcfv`]).toMatch(/<ViewSetupHints SpacesVisible="true" OpeningsVisible="false" \/><Selection>/)
  })
  it('what does not fit is counted: the number of the other server, and a document that is not in the file', async () => {
    const c = await F.bring(F.FILE21), up = go(c, undefined, '3.0'), m = up.files[`${F.T1}/markup.bcf`].replace('<Topic ', '<Topic ServerAssignedId="77" '); delete up.raw['documents.xml']; const back = go(await F.bring({ ...up.raw, [`${F.T1}/markup.bcf`]: strToU8(m) }), undefined, '2.1')
    expect(back.lost).toEqual({ server: 1, document: 1, shape: 1 }); expect(back.files[`${F.T1}/markup.bcf`]).not.toContain('ServerAssignedId')
  })
  it('one of 2.0: what each comment said of itself does not fit, and what each element hid does', async () => {
    const s = `<Markup><Topic Guid="${F.T1}"><Title>T</Title><DocumentReferences isExternal="true"><ReferencedDocument>https://example.com</ReferencedDocument></DocumentReferences></Topic><Comment Guid="${F.C1}"><VerbalStatus>Closed</VerbalStatus><Status>Error</Status><Date>2026-12-01T10:00:00Z</Date><Author>ana</Author><Comment>x</Comment><Topic Guid="${F.T1}"/></Comment><Viewpoints Guid="${F.V1}"><Viewpoint>v.bcfv</Viewpoint></Viewpoints></Markup>`
    const c = await F.bring({ [`${F.T1}/markup.bcf`]: strToU8(s), [`${F.T1}/v.bcfv`]: strToU8(`<VisualizationInfo><Components><Component IfcGuid="${F.G}" Selected="true" Color="00FF00"/><Component IfcGuid="${F.H}" Visible="false"/></Components></VisualizationInfo>`) })
    expect(c.kept[0].v).toBe('2.0'); expect(go(c).files[`${F.T1}/markup.bcf`]).toBe(s)
    const { files, lost } = go(c, undefined, '2.1'), m = files[`${F.T1}/markup.bcf`], v = files[`${F.T1}/v.bcfv`]; expect(lost).toEqual({ state: 1 }); expect(m).toContain('<DocumentReference isExternal="true">'); expect(m).not.toContain('VerbalStatus'); expect(kid(readXml(m), 'Topic')!.kids.map((k) => k.tag)).toEqual(['Title', 'CreationDate', 'CreationAuthor', 'DocumentReference'])
    expect(v).toContain(`<Selection><Component IfcGuid="${F.G}" /></Selection><Visibility DefaultVisibility="true"><Exceptions><Component IfcGuid="${F.H}" /></Exceptions></Visibility><Coloring><Color Color="00FF00">`)
  })
})

describe('text of others', () => {
  it('a name that leaves its folder is not kept, and one that is too big is named', async () => {
    const c = await F.bring({ ...F.FILE21, [`${F.T1}/../../x.sh`]: strToU8('no'), [`${F.T1}/grande.bin`]: new Uint8Array(K.MOST + 1) }); expect(c.kept[0].left).toEqual([{ p: 'grande.bin', size: K.MOST + 1 }]); expect(c.kept[0].files.map((f) => f.p).sort()).toEqual(['Foto.png', 'Vista.bcfv', 'nota.pdf', 'sello.png'])
    for (const bad of ['../a', '/a', 'a/../b', 'C:\\a', 'a\\b', '', 'a//b']) expect(K.safe(bad), bad).toBe(false)
  })
  it('one that is not well closed is not kept, and is still read', async () => { const c = await F.bring({ [`${F.T1}/markup.bcf`]: strToU8(F.MARKUP21.replace('</Header>', '')) }); expect(c.kept).toEqual([]); expect(c.topics).toHaveLength(1) })
  it('two files in one export: their lists are added up, and no project is chosen for them', async () => {
    const a = await F.bring(F.FILE21), T2 = F.T1.replace(/1$/, '9'), b = await F.bring({ ...F.FILE21, 'extensions.xsd': strToU8(strFromU8(F.FILE21['extensions.xsd']).replace('Done', 'Waiting')), 'project.bcfp': strToU8(strFromU8(F.FILE21['project.bcfp']).replace('P-1', 'P-22')), [`${F.T1}/markup.bcf`]: strToU8(F.MARKUP21.replace(F.T1, T2)) })
    const r = Z.makeZip([a, b].map((c) => { const issue = fromTopic(c.topics[0], 1, 'yo'); return { issue, topic: toTopic(issue), kept: c.kept[0] } }), [a.whole!, b.whole!], '2.1'), z = unzipSync(r.zip), x = strFromU8(z['extensions.xsd'])
    expect(['In review', 'Done', 'Waiting'].every((w) => x.includes(`"${w}"`))).toBe(true); expect(strFromU8(z['project.bcfp'])).not.toContain('ProjectId'); expect(Object.keys(z).filter((p) => p.endsWith('markup.bcf'))).toHaveLength(2)
  })
})

describe('what went out comes back', () => {
  it('an element added here, in 3.0 with a camera, is not a new view of theirs', async () => {
    const { cameBack, isNews } = await import('./back'), c = await F.bring(F.FILE21), i = { ...fromTopic(c.topics[0], 1, 'yo', undefined, AT), elements: [{ g: F.G }, { g: 'NEW' }] }, topic = toTopic(i), r = Z.makeZip([{ issue: i, topic, kept: c.kept[0] }], [c.whole!], '3.0')
    const back = await F.bring(unzipSync(r.zip)); expect(back.topics[0].viewpoints.every((v) => v.cameraPosition)).toBe(true)
    const b = cameBack(i, back.topics[0], back.kept[0], { guid: F.T1, known: [{ at: r.at.get(F.T1)!, gave: true, t: topic }] }); expect([isNews(b), b.ask]).toEqual([false, []])
  })
  it('one that was born here too', async () => {
    const { cameBack, isNews } = await import('./back'), c = await F.bring(F.FILE21), i = { ...fromTopic(c.topics[0], 1, 'yo', undefined, AT), elements: [{ g: F.G }, { g: 'NEW' }] }, topic = toTopic(i)
    for (const v of ['2.1', '3.0'] as const) { const r = Z.makeZip([{ issue: i, topic }], [], v), back = await F.bring(unzipSync(r.zip)), b = cameBack(i, back.topics[0], back.kept[0], { guid: F.T1, known: [{ at: r.at.get(F.T1)!, gave: true, t: topic }] }); expect([v, isNews(b), b.ask]).toEqual([v, false, []]) }
  })
  it('a photo without a camera goes as a picture, and never with the camera of another view', async () => {
    const PIC = 'data:image/png;base64,iVBORw0KGgo=', i = { ...newIssue({ title: 'Hueco' }, 1, 'yo', AT)!, viewpoints: [{ guid: 'aaaaaaaa-0000-4000-8000-000000000001', cameraPosition: { x: 1, y: 2, z: 3 }, cameraDirection: { x: 0, y: 0, z: -1 }, cameraUp: { x: 0, y: 1, z: 0 }, fieldOfView: 50, aspectRatio: 0.75 }, { guid: 'aaaaaaaa-0000-4000-8000-000000000002' }] }
    const topic = toTopic(i); topic.viewpoints = topic.viewpoints.map((w) => ({ ...w, snapshotBase64: PIC }))
    for (const v of ['2.1', '3.0'] as const) {
      const files = unzipSync(Z.makeZip([{ issue: i, topic }], [], v).zip), views = Object.keys(files).filter((n) => n.endsWith('.bcfv')), markup = strFromU8(files[`${i.guid}/markup.bcf`])
      expect([v, views.length, Object.keys(files).filter((n) => n.endsWith('.png')).length]).toEqual([v, 1, 2])
      expect(markup.match(/<Viewpoint>/g)).toHaveLength(1); expect(markup.match(/<Snapshot>/g)).toHaveLength(2)
      if (v === '3.0') expect(strFromU8(files[views[0]])).toContain('<AspectRatio>0.75</AspectRatio>')
      expect((await F.bring(files)).topics[0].viewpoints.map((w) => [!!w.cameraPosition, !!w.snapshotBase64])).toEqual([[true, true], [false, true]])
    }
  })
})
