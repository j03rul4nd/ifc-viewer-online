// @vitest-environment node
// The guard every tool reads through: local files, URLs and load control.

import { mkdtempSync, writeFileSync, symlinkSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createServer, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { describe, it, expect, beforeAll, afterAll, afterEach } from 'vitest'
import { readSource, readLocal, fetchPublic, isPrivateAddress, assertPublicHost, isUncOrDevicePath, isWithin, limiter, resolveWritePath } from '../src/safe-io'

const dir = mkdtempSync(join(tmpdir(), 'safe-io-'))
const secret = join(dir, 'secret.txt')
const model = join(dir, 'model.ifc')
writeFileSync(secret, 'root:x:0:0:root:/root:/bin/bash')
writeFileSync(model, 'ISO-10303-21;\nHEADER;\nENDSEC;\nDATA;\nENDSEC;\nEND-ISO-10303-21;\n')

afterEach(() => { delete process.env.IFC_VIEWER_MCP_ROOTS; delete process.env.IFC_VIEWER_MCP_ALLOW_PRIVATE })

describe('local files', () => {
  it('reads an allowed file by path and by file URL', async () => {
    expect((await readSource(model, 'ifc')).byteLength).toBeGreaterThan(10)
    expect((await readSource(pathToFileURL(model).href, 'ifc')).byteLength).toBeGreaterThan(10)
  })

  it.each([
    ['plain secret', secret], ['file URL', 'file:///etc/passwd'], ['etc', '/etc/passwd'],
    ['parent walk', '../../../../etc/passwd'], ['windows', 'C:\\Windows\\win.ini'],
    ['env file', join(dir, '.env')], ['NUL byte', model + '\0.txt'],
  ])('refuses %s', async (_n, p) => {
    await expect(readSource(p, 'ifc')).rejects.toThrow()
  })

  it('keeps each tool to its own file types', async () => {
    await expect(readSource(model, 'ids')).rejects.toThrow(/\.ids/)
    await expect(readSource(model, 'dxf')).rejects.toThrow(/\.dxf/)
  })

  it('refuses UNC, device and remote-host file URLs', async () => {
    expect(isUncOrDevicePath('\\\\attacker\\share\\m.ifc')).toBe(true)
    expect(isUncOrDevicePath('//attacker/share/m.ifc')).toBe(true)
    expect(isUncOrDevicePath('\\\\?\\C:\\m.ifc')).toBe(true)
    await expect(readSource('\\\\attacker\\share\\m.ifc', 'ifc')).rejects.toThrow(/Network/)
    await expect(readSource('file://attacker/share/m.ifc', 'ifc')).rejects.toThrow()
  })

  it('refuses other URL schemes', async () => {
    for (const s of ['ftp://x/m.ifc', 'data:text/plain,a.ifc', 'smb://x/m.ifc', 'javascript:alert(1)//.ifc']) {
      await expect(readSource(s, 'ifc')).rejects.toThrow()
    }
  })

  it('follows a symlink only to an allowed type', async () => {
    const link = join(dir, 'link.ifc')
    try { symlinkSync(secret, link) } catch { return } // no symlink rights (Windows without dev mode)
    await expect(readSource(link, 'ifc')).rejects.toThrow(/Only/)
  })

  it('confines reads to IFC_VIEWER_MCP_ROOTS', async () => {
    const inside = join(dir, 'allowed'); mkdirSync(inside, { recursive: true })
    writeFileSync(join(inside, 'a.ifc'), 'ISO-10303-21;')
    process.env.IFC_VIEWER_MCP_ROOTS = inside
    await expect(readSource(join(inside, 'a.ifc'), 'ifc')).resolves.toBeInstanceOf(Uint8Array)
    await expect(readSource(model, 'ifc')).rejects.toThrow(/outside/)
    await expect(readSource(join(inside, '..', 'model.ifc'), 'ifc')).rejects.toThrow(/outside/)
    expect(isWithin(join(inside, 'x'), inside)).toBe(true)
    expect(isWithin(inside + '-evil', inside)).toBe(false)
  })

  it('enforces the size limit', async () => {
    await expect(readLocal(model, 'ifc', 5)).rejects.toThrow(/larger/)
  })

  it('never puts file bytes in an error', async () => {
    const e = await readSource(secret, 'ifc').then(() => new Error(''), (x: Error) => x)
    expect(e.message).not.toContain('root:x')
  })
})

describe('network', () => {
  it.each([
    '127.0.0.1', '10.1.2.3', '172.16.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0',
    '::1', '::', 'fc00::1', 'fe80::1', '::ffff:127.0.0.1', '::ffff:7f00:1', '224.0.0.1',
  ])('treats %s as private', ip => expect(isPrivateAddress(ip)).toBe(true))

  it.each(['8.8.8.8', '1.1.1.1', '2606:4700:4700::1111'])('treats %s as public', ip => expect(isPrivateAddress(ip)).toBe(false))

  it('refuses private hosts and names', async () => {
    for (const h of ['localhost', 'api.localhost', 'printer.local', 'metadata.google.internal', '127.0.0.1', '[::1]']) {
      await expect(assertPublicHost(h)).rejects.toThrow(/public/)
    }
  })

  it('refuses credentials in URLs and non-http schemes', async () => {
    await expect(fetchPublic('https://user:pw@example.com/a.ifc')).rejects.toThrow(/credentials/)
    await expect(fetchPublic('ftp://example.com/a.ifc')).rejects.toThrow()
  })

  describe('against a local server (private allowed)', () => {
    let server: Server, base = ''
    beforeAll(async () => {
      server = createServer((req, res) => {
        if (req.url === '/big') { res.writeHead(200); res.end(Buffer.alloc(4096)) }
        else if (req.url === '/huge-declared') { res.writeHead(200, { 'content-length': String(10 ** 12) }); res.end() }
        else if (req.url === '/redirect') { res.writeHead(302, { location: 'http://169.254.169.254/' }); res.end() }
        else if (req.url === '/slow') { setTimeout(() => res.end('x'), 2000) }
        else { res.writeHead(200); res.end('ok') }
      })
      await new Promise<void>(r => server.listen(0, '127.0.0.1', r))
      base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
    })
    afterAll(() => new Promise<void>(r => server.close(() => r())))

    it('is refused by default', async () => {
      await expect(fetchPublic(base + '/ok')).rejects.toThrow(/public/)
    })
    it('downloads when private is allowed', async () => {
      process.env.IFC_VIEWER_MCP_ALLOW_PRIVATE = '1'
      expect(new TextDecoder().decode(await fetchPublic(base + '/ok'))).toBe('ok')
    })
    it('cuts a body that grows past the limit', async () => {
      process.env.IFC_VIEWER_MCP_ALLOW_PRIVATE = '1'
      await expect(fetchPublic(base + '/big', { maxBytes: 1000 })).rejects.toThrow(/larger/)
      await expect(fetchPublic(base + '/huge-declared')).rejects.toThrow(/larger/)
    })
    it('does not follow redirects', async () => {
      process.env.IFC_VIEWER_MCP_ALLOW_PRIVATE = '1'
      await expect(fetchPublic(base + '/redirect')).rejects.toThrow(/redirect/)
    })
    it('times out', async () => {
      process.env.IFC_VIEWER_MCP_ALLOW_PRIVATE = '1'
      await expect(fetchPublic(base + '/slow', { timeoutMs: 200 })).rejects.toThrow(/timed out/)
    })
  })
})

describe('limiter', () => {
  it('never runs more than n jobs at once, and runs them all', async () => {
    const run = limiter(2)
    let active = 0, peak = 0
    const job = async (i: number) => { active++; peak = Math.max(peak, active); await new Promise(r => setTimeout(r, 5)); active--; return i }
    const out = await Promise.all(Array.from({ length: 10 }, (_, i) => run(() => job(i))))
    expect(out).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])
    expect(peak).toBe(2)
  })
  it('frees the slot when a job fails', async () => {
    const run = limiter(1)
    await expect(run(async () => { throw new Error('x') })).rejects.toThrow('x')
    await expect(run(async () => 1)).resolves.toBe(1)
  })
})

describe('write paths', () => {
  const out = mkdtempSync(join(tmpdir(), 'safe-io-out-'))

  it('accepts a new .bcf/.bcfzip file in an existing folder', async () => {
    expect(await resolveWritePath(join(out, 'a.bcfzip'))).toMatch(/a\.bcfzip$/)
    expect(await resolveWritePath(join(out, 'b.BCF'))).toMatch(/b\.BCF$/)
  })

  it('never points at an existing file', async () => {
    const taken = join(out, 'taken.bcfzip')
    writeFileSync(taken, 'x')
    await expect(resolveWritePath(taken)).rejects.toThrow(/already exists/)
  })

  it.each([['txt', 'a.txt'], ['none', 'a'], ['ifc', 'a.ifc'], ['double', 'a.bcfzip.exe']])('refuses the %s extension', async (_n, name) => {
    await expect(resolveWritePath(join(out, name))).rejects.toThrow(/must end in/)
  })

  it('refuses a missing folder', async () => {
    await expect(resolveWritePath(join(out, 'nope', 'a.bcfzip'))).rejects.toThrow(/folder does not exist/)
  })

  it.each(['\\\\server\\share\\a.bcfzip', '//server/share/a.bcfzip', '\\\\?\\C:\\a.bcfzip', '\\\\.\\C:\\a.bcfzip'])('refuses UNC and device paths: %s', async (p) => {
    await expect(resolveWritePath(p)).rejects.toThrow(/Network and device/)
  })

  it('refuses URLs and NUL bytes', async () => {
    await expect(resolveWritePath('https://example.com/a.bcfzip')).rejects.toThrow()
    await expect(resolveWritePath(join(out, 'a\0.bcfzip'))).rejects.toThrow(/Invalid/)
  })

  it('stays inside IFC_VIEWER_MCP_ROOTS when set', async () => {
    const root = mkdtempSync(join(tmpdir(), 'safe-io-root-'))
    mkdirSync(join(root, 'sub'))
    process.env.IFC_VIEWER_MCP_ROOTS = root
    expect(await resolveWritePath(join(root, 'sub', 'a.bcfzip'))).toMatch(/a\.bcfzip$/)
    await expect(resolveWritePath(join(out, 'a.bcfzip'))).rejects.toThrow(/outside/)
    await expect(resolveWritePath(join(root, '..', 'escape.bcfzip'))).rejects.toThrow(/outside/)
  })
})

describe('write paths outside roots', () => {
  it('does not reveal whether a file exists outside IFC_VIEWER_MCP_ROOTS', async () => {
    const root = mkdtempSync(join(tmpdir(), 'safe-io-root2-'))
    const other = mkdtempSync(join(tmpdir(), 'safe-io-other-'))
    const taken = join(other, 'taken.bcfzip')
    writeFileSync(taken, 'x')
    process.env.IFC_VIEWER_MCP_ROOTS = root
    await expect(resolveWritePath(taken)).rejects.toThrow(/outside/)
    await expect(resolveWritePath(join(other, 'free.bcfzip'))).rejects.toThrow(/outside/)
  })
})
