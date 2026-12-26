// The worked example of /blog/ifc-quantity-takeoff-online/: the takeoff of the
// app (src/lib/measure/takeoff.ts) over the walls of a sample model, with the
// quantities each wall carries in the file, so the total can be added by hand.
//   npx tsx scripts/blog/takeoff-example.ts
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { computeTakeoff } from '../../src/lib/measure/takeoff'

export const EXAMPLE_IFC = 'public/samples/ifc/BCN-IVO-ZZ-XX-M3-A-0001.ifc'
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')

/** The walls of the file with the quantities written for each one. */
export function wallsOf(file = EXAMPLE_IFC) {
  const lines = new Map([...readFileSync(path.join(ROOT, file), 'utf8').matchAll(/^#(\d+)\s*=\s*([A-Z0-9]+)\((.*)\);\s*$/gm)].map((m) => [m[1], { type: m[2], args: m[3] }]))
  const refs = (s: string) => [...s.matchAll(/#(\d+)/g)].map((m) => m[1])
  const quantities = new Map<string, Record<string, number>>()
  for (const { type, args } of lines.values()) {
    if (type !== 'IFCRELDEFINESBYPROPERTIES') continue
    const all = refs(args), set = lines.get(all[all.length - 1])
    if (set?.type !== 'IFCELEMENTQUANTITY') continue
    const values = Object.fromEntries(refs(set.args.slice(set.args.lastIndexOf('('))).map((id) => {
      const [, name, rest] = /^'([^']*)',(.*)$/.exec(lines.get(id)!.args)!
      return [name, Number(rest.split(',')[2])]
    }))
    for (const id of all.slice(0, -1)) quantities.set(id, { ...quantities.get(id), ...values })
  }
  return [...lines].filter(([, l]) => /^IFCWALL(STANDARDCASE)?$/.test(l.type)).map(([id, l]) => ({ name: /^'[^']*',[^,]*,'([^']*)'/.exec(l.args)?.[1] ?? '', quantities: quantities.get(id) ?? {} }))
}

/** The same walls through the takeoff of the app. */
export function takeoffOf(walls = wallsOf()) {
  return computeTakeoff(walls.map((w) => ({
    ifcClass: 'IFCWALL', typeName: null, storey: null,
    quantitySets: [{ expressId: 0, name: 'Qto_WallBaseQuantities', quantities: Object.entries(w.quantities).map(([name, value]) => ({ expressId: 0, name, value, quantityType: /Area/.test(name) ? 'Area' : /Volume/.test(name) ? 'Volume' : /Weight/.test(name) ? 'Weight' : 'Length' })) }],
  })) as never, 'class')
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  for (const w of wallsOf()) console.log(w.name.padEnd(28), JSON.stringify(w.quantities))
  console.log(JSON.stringify(takeoffOf().rows, null, 1))
}
