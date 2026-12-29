// The home page shows no model, so the IFC engine must not start with it. One plain
// `import { X } from './lib/viewer'` anywhere on the way would bring 5 MB back.
import { existsSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import { opensWithoutViewer, opensWorkspace } from '../src/lib/plain-home'

const SRC = path.resolve(__dirname, '../src')

function resolveFrom(file: string, spec: string): string | undefined {
  const base = path.resolve(path.dirname(file), spec)
  return ['', '.ts', '.tsx', '/index.ts', '/index.tsx'].map((e) => base + e).find((f) => existsSync(f) && statSync(f).isFile())
}

/** Modules that start with the app, and the packages they bring, with who asked. */
function startGraph(): { files: Map<string, string | null>; packages: Map<string, string> } {
  const files = new Map<string, string | null>(), packages = new Map<string, string>()
  const queue: Array<[string, string | null]> = [[path.join(SRC, 'main.tsx'), null]]
  for (let next = queue.shift(); next; next = queue.shift()) {
    const [file, from] = next
    if (files.has(file)) continue
    files.set(file, from)
    if (!/\.tsx?$/.test(file)) continue
    const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.ES2022, false, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
    for (const s of source.statements) {
      if (!(ts.isImportDeclaration(s) || ts.isExportDeclaration(s)) || !s.moduleSpecifier) continue
      if (ts.isExportDeclaration(s) ? s.isTypeOnly : s.importClause?.isTypeOnly) continue
      const names = ts.isImportDeclaration(s) && !s.importClause?.name && s.importClause?.namedBindings
      if (names && ts.isNamedImports(names) && names.elements.length > 0 && names.elements.every((e) => e.isTypeOnly)) continue
      const spec = (s.moduleSpecifier as ts.StringLiteral).text
      if (/\?(?:worker|url|raw)/.test(spec)) continue
      if (!spec.startsWith('.')) { if (!packages.has(spec)) packages.set(spec, file); continue }
      const target = resolveFrom(file, spec)
      if (target) queue.push([target, file])
    }
  }
  return { files, packages }
}

describe('the 3D engine loads apart from the app', () => {
  it('nothing that starts with the app imports it', () => {
    const { files, packages } = startGraph()
    expect(files.size).toBeGreaterThan(300)
    const engine = path.join(SRC, 'lib/viewer.ts')
    expect(files.get(engine) ?? null, 'import types only, or go through lib/viewer-engine.ts').toBeNull()
    const ifc = [...packages].filter(([p]) => p === 'web-ifc' || p.startsWith('@thatopen/')).map(([p, f]) => `${p} from ${path.relative(SRC, f)}`)
    expect(ifc).toEqual([])
  })

  it('only the plain home page opens without it', () => {
    const at = (url: string): boolean => opensWithoutViewer(new URL(url, 'https://x.test'))
    for (const u of ['/', '/es/', '/ja/', '/?utm_source=a&utm_medium=b', '/?ref=joel', '/#features']) expect(at(u), u).toBe(true)
    for (const u of ['/?model=a.ifc', '/?embed=1', '/?scene=x', '/?frag=x', '/?utm_source=a&model=b.ifc', '/#scene=x', '/#r=x', '/#report=x', '/workspace', '/account', '/xx/', '/es/blog/']) expect(at(u), u).toBe(false)
  })

  it('the workspace opens without it, unless its address names something to see', () => {
    const at = (url: string): boolean => opensWorkspace(new URL(url, 'https://x.test'))
    for (const u of ['/workspace', '/workspace/', '/workspace/work?preview=pricing&round=1&site=1&lang=es', '/workspace/round/p_1/d_1/review?round=1', '/workspace#top']) expect(at(u), u).toBe(true)
    for (const u of ['/', '/workspaces', '/es/workspace', '/?together=p_1', '/workspace?model=a.ifc', '/workspace?round=1&embed=1', '/workspace?scene=x', '/workspace?frag=x', '/workspace?scan=a.laz', '/workspace#scene=x', '/workspace#r=x']) expect(at(u), u).toBe(false)
  })
})
