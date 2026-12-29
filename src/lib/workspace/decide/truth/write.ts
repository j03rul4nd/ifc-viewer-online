// node write.ts <folder>: writes every case in it, with its esperado.json, the LEEME.md and this generator.
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { cases, ifcOf } from './cases.ts'

const here = dirname(fileURLToPath(import.meta.url)), out = resolve(process.argv[2] ?? join(here, '..')), mine = join(out, 'generador')
const readme = [
  '# Modelos con verdad conocida', '',
  'Cada carpeta es un caso. Crea un proyecto por carpeta y suelta los archivos en orden: P01, P02… Lo que tiene que salir está en palabras aquí abajo y con todos los identificadores y medidas en el `esperado.json` de cada carpeta.', '',
  'Las medidas se sacan de las cajas con las que se ha dibujado cada modelo, no de la app. Si la app dice otra cosa, uno de los dos se equivoca: hay que mirarlo.', '',
  'La estructura está en IFC2X3, como la escribe Revit, y la revisión pide IFC4: por eso cada archivo de estructura trae siempre un aviso del archivo, el mismo en todas las versiones.', '',
  'Para volver a hacerlos todos: `node generador/write.ts` (Node 24).', '',
]
for (const c of cases()) {
  const dir = join(out, c.name)
  mkdirSync(dir, { recursive: true })
  for (const m of c.models) writeFileSync(join(dir, m.file), ifcOf(m), 'latin1')
  if (c.ids) writeFileSync(join(dir, 'requisitos.ids'), c.ids)
  writeFileSync(join(dir, 'esperado.json'), `${JSON.stringify(c.expected, null, 1)}\n`)
  readme.push(`## ${c.name}`, '', c.what, '', ...c.lines.map(([file, text]) => `- \`${file}\`: ${text}`), '')
}
writeFileSync(join(out, 'LEEME.md'), readme.join('\n'))
mkdirSync(mine, { recursive: true })
if (mine !== here) for (const f of ['ifc.ts', 'cases.ts', 'write.ts']) copyFileSync(join(here, f), join(mine, f))
