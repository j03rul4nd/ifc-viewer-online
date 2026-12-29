// Of which project a file is, what is said of what does not fit, and the words of a discipline.
import { strFromU8, strToU8, unzipSync } from 'fflate'
import { beforeAll, expect, it } from 'vitest'
import { DICT } from '../../../components/workspace/sections/projects/strings'
import { chainName } from '../../../components/workspace/sections/projects/chain-name'
import { projT } from '../../../components/workspace/sections/projects/strings'
import { disciplineCode } from '../projects/discipline-words'
import type { Project } from '../projects/model'
import { fromTopic, toTopic } from '../issues/model'
import { headerOf, projectsFor } from './which-project'
import type { Kept, Whole } from './kept'

let F: typeof import('./test-file'), Z: typeof import('./zip')
beforeAll(async () => { (globalThis as { self?: unknown }).self ??= globalThis; F = await import('./test-file'); Z = await import('./zip') })
const p = (id: string, files: Array<[string, string?]>): Project => ({ id, name: id, discipline: '', deliveries: files.map(([fileName, gid], n) => ({ id: `${id}${n}`, fileName, label: `v${n + 1}`, ...(gid ? { gid } : {}) })) }) as unknown as Project
const found = (n: Record<string, number>) => async (x: Project): Promise<number> => n[x.id] ?? 0, names = async (l: Promise<Project[]>): Promise<string[]> => (await l).map((x) => x.id)

it('the project is the one with its pieces, then its IfcProject, then the name of its file; a tie is asked', async () => {
  const h = headerOf((await F.bring(F.FILE21)).kept); expect([[...h.ids], [...h.names]]).toEqual([['0h$ksovXH3Jeg0w$H7a1Xc'], ['casa.ifc']])
  const last = p('last', [['Otra.ifc']]), name = p('name', [['CASA.ifc']]), code = p('code', [['x.ifc', '0h$ksovXH3Jeg0w$H7a1Xc']]), all = [last, name, code]
  expect(await names(projectsFor(h, all, found({ last: 2 })))).toEqual(['last']); expect(await names(projectsFor(h, all, found({})))).toEqual(['code']); expect(await names(projectsFor(h, [last, name], found({})))).toEqual(['name'])
  expect(await names(projectsFor(h, [last, name, p('copy', [['Casa.ifc']])], found({ name: 3, copy: 3 })))).toEqual(['name', 'copy']); expect(await names(projectsFor(h, [last], found({})))).toEqual([])
  const h3 = headerOf([{ markup: '<Markup><Header><Files><File IfcProject="A"><Filename>C:\\obra\\Uno.ifc</Filename></File></Files></Header></Markup>' }]); expect([[...h3.ids], [...h3.names]]).toEqual([['A'], ['uno.ifc']])
})
it('the code of a related issue goes in small letters to 3.0, and what is put in or left out is said', async () => {
  const up = 'A1B2C3D4-0000-4000-8000-000000000002', c = await F.bring({ ...F.FILE21, [`${F.T1}/markup.bcf`]: strToU8(F.MARKUP21.replace('a1b2c3d4-0000-4000-8000-000000000002', up).replace('<CreationAuthor>ana@example.com</CreationAuthor>', '')) })
  const go = (k: Kept[], w: Whole[], v: '2.1' | '3.0') => Z.makeZip(k.map((kept) => { const issue = fromTopic(kept.base, 1, 'yo'); return { issue, topic: toTopic(issue), kept } }), w, v), r = go(c.kept, [c.whole!], '3.0'), m = strFromU8(unzipSync(r.zip)[`${F.T1}/markup.bcf`])
  expect(m).toContain(`<RelatedTopic Guid="${up.toLowerCase()}"`); expect(m).toContain('<CreationAuthor>-</CreationAuthor>'); expect(r.lost).toMatchObject({ author: 1 }); expect(r.lost.project).toBeUndefined()
  // Two projects in one file: a BCF only says one, so it says none, and that is told.
  const other = await F.bring({ ...F.FILE21, 'project.bcfp': strToU8('<ProjectExtension><Project ProjectId="P-2"><Name>Torre</Name></Project><ExtensionSchema/></ProjectExtension>'), [`${F.T1}/markup.bcf`]: strToU8(F.MARKUP21.replace(F.T1, up.toLowerCase())) }), two = go([...c.kept, ...other.kept], [c.whole!, other.whole!], '2.1')
  expect(two.lost).toMatchObject({ project: 2 }); expect(strFromU8(unzipSync(two.zip)['project.bcfp'] ?? new Uint8Array())).not.toContain('Torre')
})
it('a discipline of ours is said in the language of the screen, and one written by hand stays', () => {
  for (const [code, w] of [['A', 'Architecture'], ['S', 'Structure'], ['M', 'Air conditioning'], ['E', 'Electrical'], ['P', 'Plumbing'], ['F', 'Fire protection'], ['C', 'Civil works'], ['L', 'Landscape']]) for (const x of [w, ...DICT[w]]) expect([x, disciplineCode(x)]).toEqual([x, code])
  const say = (discipline: string): string => chainName((t) => projT('de', t), { ...p('x', []), discipline }, ''); expect([say('Arquitectura'), say('Fassade und Dach')]).toEqual(['Architektur', 'Fassade und Dach'])
})
it('a file of 3.0 always has its lists, with the words of its issues when no file brought any', async () => {
  const c = await F.bring({ 'bcf.version': F.FILE21['bcf.version'], [`${F.T1}/markup.bcf`]: strToU8(F.MARKUP21) }), issue = fromTopic(c.kept[0].base, 1, 'yo'), z = unzipSync(Z.makeZip([{ issue, topic: toTopic(issue), kept: c.kept[0] }], [], '3.0').zip)
  expect(strFromU8(z['extensions.xml'])).toMatch(/<Extensions>[\s\S]*<TopicStatus>[^<]+<\/TopicStatus>/)
})
