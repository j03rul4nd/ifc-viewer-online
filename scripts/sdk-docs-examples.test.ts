// Every example of the SDK reference is compiled, in strict mode, against the
// published types. A sample that does not match the SDK fails here, not in the
// reader's editor.
import { describe, it, expect } from 'vitest'
import { resolve } from 'node:path'
import ts from 'typescript'
// @ts-expect-error plain JavaScript module of the docs generator
import { ACCOUNT_SAMPLES, CLOUD_EXAMPLES, EXAMPLES } from './sdk/docs/examples.mjs'

const root = resolve(__dirname, '..')
const TYPES = resolve(root, 'public/sdk/ifc-viewer.es.d.ts')
// What a sample may take for granted: things of the reader's own page.
const AMBIENT = `
type V = import("sdk").IfcViewer
declare const viewer: V, cloud: import("sdk").IfcCloud, model: any, file: File, bytes: ArrayBuffer, gltf: ArrayBuffer, bin: ArrayBuffer
declare const modelId: string, groupId: string, cloudId: string, meshId: string, layer: { id: string }, cut: { id: string }, scene: import("sdk").SceneDocument
declare const input: HTMLInputElement & { files: FileList }, bar: HTMLProgressElement, image: HTMLImageElement, player: HTMLVideoElement
declare const next: HTMLElement, back: HTMLElement, start: HTMLElement, expand: HTMLElement, button: HTMLElement, phoneButton: HTMLElement, signInButton: HTMLElement
declare const listener: (e: import("sdk").ElementSelectedEvent) => void
declare function addRow(...a: unknown[]): void; declare function showError(...a: unknown[]): void; declare function showCredits(a: unknown): void
declare function showScore(a: unknown): void; declare function showCard(...a: unknown[]): void; declare function showPoint(a: unknown): void
declare function showMessage(a: string): void; declare function hideSpinner(): void; declare function render(a: boolean): void
`

describe('examples of the SDK reference', () => {
  const all: Record<string, string> = Object.fromEntries([['ref', EXAMPLES], ['cloud', CLOUD_EXAMPLES], ['page', ACCOUNT_SAMPLES]]
    .flatMap(([k, set]) => Object.entries(set as Record<string, string>).map(([name, code]) => [`${k}-${name}`, code])))
  it('all compile against the published types', () => {
    const files = new Map<string, string>([['/x/ambient.d.ts', AMBIENT]])
    for (const [name, code] of Object.entries(all)) {
      const imports = /from "URL"/.test(code) ? '' : 'import { IfcViewer, IfcCloud, IfcCloudError, packScene } from "sdk";\n'
      // A block, so an example may declare the names it takes for granted.
      const body = imports ? `${imports}{\n${code}\n}` : code.replace('"URL"', '"sdk"')
      files.set(`/x/${name}.ts`, `${body}\nexport {}`)
    }
    const options: ts.CompilerOptions = { strict: true, noEmit: true, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, moduleResolution: ts.ModuleResolutionKind.Bundler, lib: ['lib.es2022.d.ts', 'lib.dom.d.ts', 'lib.dom.iterable.d.ts'], types: [], skipLibCheck: true, paths: { sdk: [TYPES] } }
    const host = ts.createCompilerHost(options), read = host.getSourceFile.bind(host), exists = host.fileExists.bind(host)
    host.getSourceFile = (f, l) => (files.has(f) ? ts.createSourceFile(f, files.get(f)!, l) : read(f, l))
    host.fileExists = (f) => files.has(f) || exists(f)
    const program = ts.createProgram([...files.keys()], options, host)
    const problems = ts.getPreEmitDiagnostics(program).map((d) => `${d.file?.fileName}: ${ts.flattenDiagnosticMessageText(d.messageText, ' ')}`)
    expect(problems).toEqual([])
    expect(files.size).toBeGreaterThan(100)
  }, 60_000)
  it('are plain JavaScript, so a paste into a page runs', () => {
    const files = new Map(Object.entries(all).map(([name, code]) => [`/x/${name}.js`, `${code}\nexport {}`]))
    const options: ts.CompilerOptions = { allowJs: true, noEmit: true, noLib: true, noResolve: true, target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext, types: [] }
    const host = ts.createCompilerHost(options)
    host.getSourceFile = (f, l) => (files.has(f) ? ts.createSourceFile(f, files.get(f)!, l) : undefined)
    host.fileExists = (f) => files.has(f)
    const problems = ts.createProgram([...files.keys()], options, host).getSyntacticDiagnostics().map((d) => `${d.file?.fileName}: ${ts.flattenDiagnosticMessageText(d.messageText, ' ')}`)
    expect(problems).toEqual([])
  })
})
