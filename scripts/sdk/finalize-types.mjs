// Renames the tsc output to the name the hosted module advertises, and stamps a
// header so nobody hand-edits it again.
//
//   public/sdk/ifc-viewer-sdk.d.ts  →  public/sdk/ifc-viewer.es.d.ts
//
// Runs right after `tsc -p tsconfig.sdk.json`, as part of `npm run build:sdk`.

import { readFileSync, writeFileSync, rmSync, existsSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, resolve } from 'node:path'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..')
const EMITTED = resolve(ROOT, 'public/sdk/ifc-viewer-sdk.d.ts')
const TARGET = resolve(ROOT, 'public/sdk/ifc-viewer.es.d.ts')

if (!existsSync(EMITTED)) {
  console.error(`  ✗ SDK types: expected ${EMITTED} — did tsc -p tsconfig.sdk.json run?`)
  process.exit(1)
}

const header = [
  '// Type definitions for the IFC Viewer SDK (ifc-viewer.es.js).',
  '// GENERATED from src/sdk/ifc-viewer-sdk.ts by `npm run build:sdk` — do not edit.',
  '',
].join('\n')

// The hosted types are ONE file. cloud.ts is a module of its own in the source,
// so its declarations are put in here in place of the import and re-exports.
const cloud = readFileSync(resolve(ROOT, 'public/sdk/cloud.d.ts'), 'utf8')
  .replace('export declare class IfcCloud {', 'declare class IfcCloudBase {')
const main = readFileSync(EMITTED, 'utf8')
  .replace(/^import \{[^}]*\} from '\.\/cloud';\n/m, '')
  .replace(/^export (type )?\{[^}]*\} from '\.\/cloud';\n/gm, '')
if (/from '\.\//.test(main)) {
  console.error('  ✗ SDK types: the declarations still import another file')
  process.exit(1)
}
writeFileSync(TARGET, header + cloud + main, 'utf8')
rmSync(EMITTED)
// tsc also emits declarations for the SDK's own internal modules (base-url.ts):
// they are bundled into the .js and nothing public refers to them.
for (const f of readdirSync(dirname(TARGET))) {
  if (f.endsWith('.d.ts') && f !== 'ifc-viewer.es.d.ts') rmSync(resolve(dirname(TARGET), f))
}
console.log('  ✓ SDK types: public/sdk/ifc-viewer.es.d.ts')
