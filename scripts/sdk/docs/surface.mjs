// Reads the public surface out of the SDK itself, so the reference cannot say
// something the code does not: signatures, types and their comments from the
// published .d.ts; time limits from the source.
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const parse = (path) => ts.createSourceFile(path, readFileSync(path, 'utf8'), ts.ScriptTarget.Latest, true)
const nameOf = (m) => (ts.isConstructorDeclaration(m) ? 'constructor' : m.name?.getText())
const oneLine = (s) => s.replace(/\s+/g, ' ').replace(/; }/g, ' }').replace(/\{ /g, '{ ').trim()

/** `name(a: T, b?: U): R`, on several lines when it is long. */
function signature(m, label) {
  if (ts.isGetAccessor(m) || ts.isPropertyDeclaration(m)) return `${label}: ${m.type ? oneLine(m.type.getText()) : 'string'}`
  const params = m.parameters.map((p) => oneLine(p.getText()))
  const ret = m.type ? `: ${oneLine(m.type.getText())}` : ''
  const generics = m.typeParameters ? `<${m.typeParameters.map((t) => t.getText()).join(', ')}>` : ''
  const flat = `${label}${generics}(${params.join(', ')})${ret}`
  return flat.length <= 58 ? flat : `${label}${generics}(${params.map((p) => `\n  ${p},`).join('')}\n)${ret}`
}

export function readSurface(typesPath, sourcePath) {
  const dts = parse(typesPath), types = new Map(), classes = new Map()
  for (const s of dts.statements) {
    if (ts.isClassDeclaration(s)) classes.set(s.name.text, s)
    else if (ts.isInterfaceDeclaration(s) || ts.isTypeAliasDeclaration(s)) types.set(s.name.text, s)
  }
  const refs = (node) => {
    const found = []
    const walk = (n) => {
      if ((ts.isTypeReferenceNode(n) && types.has(n.typeName.getText())) || (ts.isExpressionWithTypeArguments(n) && types.has(n.expression.getText()))) {
        const name = (n.typeName ?? n.expression).getText()
        if (!found.includes(name)) found.push(name)
      }
      ts.forEachChild(n, walk)
    }
    walk(node)
    return found
  }
  // Time limits: the third argument of this.request(), or its default.
  const src = parse(sourcePath), limits = new Map()
  const viewer = src.statements.find((s) => ts.isClassDeclaration(s) && s.name.text === 'IfcViewer')
  const consts = Object.fromEntries(src.statements.filter(ts.isVariableStatement).flatMap((s) => s.declarationList.declarations).filter((d) => d.initializer && ts.isNumericLiteral(d.initializer)).map((d) => [d.name.getText(), Number(d.initializer.getText().replace(/_/g, ''))]))
  const value = (n) => { if (consts[n.getText()] != null) return consts[n.getText()]; try { return Function(`return (${n.getText().replace(/_/g, '')})`)() } catch { return null } }
  const standard = value(viewer.members.find((m) => nameOf(m) === 'request').parameters[2].initializer)
  if (!standard) throw new Error('SDK docs: the default time limit of request() could not be read')
  for (const m of viewer.members) {
    const walk = (n) => {
      if (ts.isCallExpression(n) && n.expression.getText() === 'this.request') limits.set(nameOf(m), n.arguments[2] ? value(n.arguments[2]) : standard)
      ts.forEachChild(n, walk)
    }
    if (m.body && ts.isMethodDeclaration(m)) walk(m.body)
  }
  const members = (cls) => {
    const out = new Map()
    for (const m of classes.get(cls).members) {
      if (ts.getCombinedModifierFlags(m) & (ts.ModifierFlags.Private | ts.ModifierFlags.Protected)) continue
      const n = nameOf(m), own = n === 'constructor' ? `new ${cls.replace(/Base$/, '')}` : ts.getCombinedModifierFlags(m) & ts.ModifierFlags.Static ? `IfcViewer.${n}` : n
      out.set(n, [...(out.get(n) ?? []), { signature: signature(m, own), refs: refs(m) }])
    }
    return out
  }
  const cloudClass = [...classes.keys()].find((k) => /^IfcCloudBase$/.test(k)) ?? [...classes.keys()].find((k) => k === 'IfcCloud')
  const fn = dts.statements.find((s) => ts.isFunctionDeclaration(s) && s.name.text === 'packScene')
  return {
    viewer: members('IfcViewer').set('packScene', [{ signature: signature(fn, 'packScene'), refs: refs(fn) }]),
    cloud: members(cloudClass).set('constructor', members('IfcCloud').get('constructor')),
    limits, standard,
    refs: (name) => refs(types.get(name)).filter((x) => x !== name),
    hasType: (name) => types.has(name),
    /** Source of a type with its comments, two-space indent. */
    typeSource: (name) => types.get(name).getFullText().trim().replace(/^( {4})+/gm, (s) => ' '.repeat(s.length / 2)).replace(/^export (declare )?/m, ''),
    /** event name → payload type */
    events: Object.fromEntries(types.get('IfcViewerEventMap').members.map((m) => [m.name.text, m.type.getText()])),
  }
}
