// Bundles a module of the app for node, so the numbers in the articles come
// from the product's own engines (validator, IDS, export) and not from a copy.
import { build } from 'esbuild'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

const moduleUrl = (p) => pathToFileURL(resolve('node_modules', p)).href
const webIfc = {
  name: 'web-ifc-node',
  setup(b) {
    b.onResolve({ filter: /^web-ifc$/ }, (a) => (a.namespace === 'shim' ? { path: 'web-ifc', external: true } : { path: 'web-ifc', namespace: 'shim' }))
    b.onLoad({ filter: /.*/, namespace: 'shim' }, () => ({ contents: "import * as m from 'web-ifc'; export * from 'web-ifc'; export class IfcAPI extends m.IfcAPI { SetWasmPath() {} }", loader: 'js' }))
    b.onResolve({ filter: /^@xmldom\/xmldom$/ }, () => ({ path: 'xmldom', namespace: 'xmldom' }))
    b.onLoad({ filter: /.*/, namespace: 'xmldom' }, () => ({ contents: "import { JSDOM } from 'jsdom'; export const DOMParser = new JSDOM('').window.DOMParser;", loader: 'js' }))
  },
}

/** Imports `entry` as the app would run it. The bundle goes to a temp folder and is deleted. */
export async function appModule(entry) {
  const dir = mkdtempSync(join(tmpdir(), 'article-facts-')), outfile = join(dir, 'm.mjs')
  try {
    await build({
      entryPoints: [entry], outfile, bundle: true, platform: 'node', format: 'esm', target: 'node20', external: ['jsdom'], plugins: [webIfc], logLevel: 'error',
      define: { 'import.meta.env': JSON.stringify({ DEV: false, PROD: true, MODE: 'production', BASE_URL: '/' }) },
      banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
    })
    writeFileSync(outfile, readFileSync(outfile, 'utf8')
      .replace(/from "web-ifc"/g, `from ${JSON.stringify(moduleUrl('web-ifc/web-ifc-api-node.js'))}`)
      .replace(/from "jsdom"/g, `from ${JSON.stringify(moduleUrl('jsdom/lib/api.js'))}`))
    return await import(pathToFileURL(outfile).href)
  } finally { rmSync(dir, { recursive: true, force: true }) }
}
