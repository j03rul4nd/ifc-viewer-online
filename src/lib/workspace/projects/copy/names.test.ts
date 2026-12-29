// @vitest-environment node
// A name with accents, out of our ZIP, with the program that a computer has.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { writeZip } from './zip'

const has = ((): boolean => { try { execFileSync('unzip', ['-v'], { stdio: 'ignore' }); return true } catch { return false } })()
it.skipIf(!has)('comes out with its letters, and can be opened', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'zip-'))
  try {
    writeFileSync(join(dir, 'x.zip'), new Uint8Array(await (await writeZip([['Imágenes/niño 図面.txt', async () => new Blob(['hola'])]])).arrayBuffer()))
    execFileSync('unzip', ['-qo', 'x.zip'], { cwd: dir, env: { ...process.env, LANG: 'es_ES.UTF-8', LC_ALL: 'C.UTF-8' } })
    expect(readdirSync(dir).sort()).toEqual(['Imágenes', 'x.zip']); const f = join(dir, 'Imágenes', 'niño 図面.txt')
    expect(readFileSync(f, 'utf8')).toBe('hola'); expect(statSync(f).mode & 0o600).toBe(0o600)
  } finally { rmSync(dir, { recursive: true, force: true }) }
})
