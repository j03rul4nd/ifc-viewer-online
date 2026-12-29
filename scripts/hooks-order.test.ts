import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'

/** The hooks of a component go before its first way out: one after it takes the page down when that way is not taken any more. */
export function hooksAfterReturn(name: string, text: string): string[] {
  const src = ts.createSourceFile(name, text, ts.ScriptTarget.Latest, true, name.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS), bad: string[] = []
  const fn = (n: ts.Node): boolean => ts.isFunctionLike(n)
  const has = (n: ts.Node, ok: (x: ts.Node) => boolean): ts.Node | null => { if (fn(n)) return null; if (ok(n)) return n; let got: ts.Node | null = null; n.forEachChild((c) => { if (!got) got = has(c, ok) }); return got }
  const isHook = (n: ts.Node): boolean => ts.isCallExpression(n) && /^(React\.)?use[A-Z]\w*$/.test(n.expression.getText(src))
  const walk = (n: ts.Node): void => {
    if (ts.isFunctionLike(n) && 'body' in n && n.body && ts.isBlock(n.body as ts.Node)) {
      let out = false
      for (const s of (n.body as ts.Block).statements) {
        const h = out ? has(s, isHook) : ts.isIfStatement(s) ? has(s.thenStatement, isHook) ?? (s.elseStatement ? has(s.elseStatement, isHook) : null) : null
        if (h) bad.push(`${name}:${src.getLineAndCharacterOfPosition(h.getStart(src)).line + 1} ${h.getText(src).slice(0, 40)}`)
        if (!ts.isReturnStatement(s) && has(s, (x) => ts.isReturnStatement(x))) out = true
      }
    }
    n.forEachChild(walk)
  }
  walk(src)
  return bad
}

const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : /\.tsx?$/.test(e.name) && !/\.test\./.test(e.name) ? [join(dir, e.name)] : []))

describe('the hooks go before the first way out', () => {
  it('sees one that is after it, and not the ones of a function inside', () => {
    expect(hooksAfterReturn('a.tsx', 'function A({ x }) { const [a] = useState(0)\n if (!x) return null\n const b = useMemo(() => 1, [])\n return b }')).toEqual(['a.tsx:3 useMemo(() => 1, [])'])
    expect(hooksAfterReturn('b.tsx', 'function A({ x }) { const f = () => { if (x) return 1; return 2 }\n function g() { return 3 }\n const b = useMemo(f, [])\n if (!x) return null\n return b }')).toEqual([])
  })
  it('in the whole workspace', () => { expect(['src/components/workspace', 'src/lib/workspace', 'src/lib/evidence'].flatMap(files).flatMap((f) => hooksAfterReturn(f, readFileSync(f, 'utf8')))).toEqual([]) }, 60000)
})
