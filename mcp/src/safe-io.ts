// ─── safe-io.ts ───────────────────────────────────────────────────────────────
// Every byte the tools read from disk or the network goes through here, so a
// caller (or a prompt-injected assistant) cannot turn them into a reader of
// arbitrary local files or a probe of the user's private network.
//
//   · Disk: only model, IDS and drawing extensions, checked again after symlinks
//     are resolved; no UNC or device paths; optional confinement to folders
//     listed in IFC_VIEWER_MCP_ROOTS.
//   · Network: http(s) only; the host must resolve to public addresses only
//     (unless IFC_VIEWER_MCP_ALLOW_PRIVATE=1); no redirects; a timeout; the body
//     is streamed and cut at the size limit instead of buffered whole.
//   · Errors never echo file contents.

import { open, realpath, stat, lstat } from 'node:fs/promises'
import { lookup } from 'node:dns/promises'
import { isIP } from 'node:net'
import { resolve, relative, isAbsolute, extname, delimiter, dirname, basename, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const MAX_BYTES = 512 * 1024 * 1024
export const MAX_JSON_BYTES = 32 * 1024 * 1024
export const FETCH_TIMEOUT_MS = 60_000

export type SourceKind = 'ifc' | 'ids' | 'dxf' | 'gis'
export const EXTENSIONS: Record<SourceKind, readonly string[]> = {
  ifc: ['.ifc', '.ifczip', '.ifcxml'],
  ids: ['.ids', '.xml'],
  dxf: ['.dxf', '.dwg'],
  gis: ['.geojson', '.json', '.jsonl', '.gpkg', '.shp', '.dbf', '.prj', '.cpg', '.zip', '.gml', '.citygml'],
}

export class SafeIoError extends Error {}
const no = (msg: string): never => { throw new SafeIoError(msg) }

// ── Disk ──────────────────────────────────────────────────────────────────────

export function allowedRoots(env = process.env): string[] {
  const raw = env.IFC_VIEWER_MCP_ROOTS
  return raw ? raw.split(delimiter).map(r => r.trim()).filter(Boolean).map(r => resolve(r)) : []
}

export function isWithin(file: string, root: string): boolean {
  const rel = relative(root, file)
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel))
}

/** UNC (\\host\share, //host/share) leaks NTLM hashes on Windows; device paths (\\?\, \\.\) skip normalisation. */
export function isUncOrDevicePath(p: string): boolean {
  return /^[\\/]{2}/.test(p)
}

export async function readLocal(source: string, kind: SourceKind, maxBytes = MAX_BYTES): Promise<Uint8Array> {
  if (source.includes('\0')) no('Invalid path.')
  let path = source
  if (/^file:/i.test(source)) {
    let u: URL
    try { u = new URL(source) } catch { return no('Invalid file URL.') }
    if (u.host && u.host !== 'localhost') no('Remote file URLs are not supported.')
    try { path = fileURLToPath(u) } catch { return no('Invalid file URL.') }
  }
  if (isUncOrDevicePath(path)) no('Network and device paths are not supported; copy the file to a local folder.')
  const exts = EXTENSIONS[kind]
  const okExt = (p: string) => exts.includes(extname(p).toLowerCase())
  const typeMsg = `Only ${exts.join(', ')} files can be read here.`
  if (!okExt(path)) no(typeMsg)

  let real: string
  try { real = await realpath(resolve(path)) } catch { return no('File not found or not readable.') }
  if (isUncOrDevicePath(real)) no('Network and device paths are not supported; copy the file to a local folder.')
  if (!okExt(real)) no(typeMsg) // a symlink named model.ifc may point anywhere
  const roots = allowedRoots()
  if (roots.length) {
    const realRoots = await Promise.all(roots.map(r => realpath(r).catch(() => r)))
    if (!realRoots.some(r => isWithin(real, r))) no('This file is outside the folders the server may read (IFC_VIEWER_MCP_ROOTS).')
  }

  // Open once and stat the open handle: no swap between the check and the read.
  const fh = await open(real, 'r').catch(() => no('File not found or not readable.'))
  try {
    const info = await fh.stat()
    if (!info.isFile()) no('Not a regular file.')
    if (info.size > maxBytes) no(`The file is larger than ${Math.round(maxBytes / 1048576)} MB.`)
    const buf = new Uint8Array(info.size)
    let off = 0
    while (off < buf.byteLength) {
      const { bytesRead } = await fh.read(buf, off, buf.byteLength - off, off)
      if (bytesRead === 0) break
      off += bytesRead
    }
    return off === buf.byteLength ? buf : buf.subarray(0, off)
  } finally {
    await fh.close()
  }
}

export const WRITE_EXTENSIONS = ['.bcf', '.bcfzip'] as const

/**
 * Where a tool may write a file: a plain local path with an allowed extension,
 * in an existing folder (inside IFC_VIEWER_MCP_ROOTS when set), that does not
 * exist yet. Returns the path to open with flag 'wx' (which refuses a file that
 * appears in between).
 */
export async function resolveWritePath(target: string, exts: readonly string[] = WRITE_EXTENSIONS): Promise<string> {
  const p = target.trim()
  if (!p || p.includes('\0')) no('Invalid path.')
  if (/^[a-z][a-z0-9+.-]*:/i.test(p) && !/^[a-z]:[\\/]/i.test(p)) no('Give a plain local file path.')
  if (isUncOrDevicePath(p)) no('Network and device paths are not supported; write to a local folder.')
  if (!exts.includes(extname(p).toLowerCase())) no(`The output file must end in ${exts.join(' or ')}.`)
  const full = resolve(p)
  let parent: string
  try { parent = await realpath(dirname(full)) } catch { return no('The output folder does not exist.') }
  if (isUncOrDevicePath(parent)) no('Network and device paths are not supported; write to a local folder.')
  if (!(await stat(parent)).isDirectory()) no('The output folder does not exist.')
  const out = join(parent, basename(full))
  const roots = allowedRoots()
  if (roots.length) {
    const realRoots = await Promise.all(roots.map(r => realpath(r).catch(() => r)))
    if (!realRoots.some(r => isWithin(out, r))) no('This path is outside the folders the server may use (IFC_VIEWER_MCP_ROOTS).')
  }
  if (await lstat(out).then(() => true, () => false)) no('A file with that name already exists; choose a new name (files are never overwritten).')
  return out
}

// ── Network ───────────────────────────────────────────────────────────────────

function ipv4Private(ip: string): boolean {
  const [a, b] = ip.split('.').map(Number)
  return a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) || // CGNAT
    (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) || (a === 192 && b === 0) || (a === 198 && (b === 18 || b === 19))
}

/** Loopback, private, link-local, CGNAT, multicast, metadata: not "public". */
export function isPrivateAddress(ip: string): boolean {
  const h = ip.replace(/^\[|\]$/g, '').toLowerCase()
  if (isIP(h) === 4) return ipv4Private(h)
  if (isIP(h) === 6) {
    const mapped = h.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/)
    if (mapped) return ipv4Private(mapped[1])
    if (h.startsWith('::ffff:') || h.startsWith('64:ff9b:')) return true
    return h === '::' || h === '::1' || /^f[cd]/.test(h) || /^fe[89ab]/.test(h) || h.startsWith('ff')
  }
  return true // not an IP: callers resolve names first
}

const privateAllowed = (env = process.env) => env.IFC_VIEWER_MCP_ALLOW_PRIVATE === '1'

/** Throws unless every address the host resolves to is public. */
export async function assertPublicHost(hostname: string, env = process.env): Promise<void> {
  if (privateAllowed(env)) return
  const h = hostname.replace(/^\[|\]$/g, '').toLowerCase()
  if (!h || h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal')) {
    no('Only public http(s) URLs can be read (set IFC_VIEWER_MCP_ALLOW_PRIVATE=1 for a local server).')
  }
  const addrs = isIP(h) ? [h] : (await lookup(h, { all: true, verbatim: true }).catch(() => no('The host could not be resolved.'))).map(a => a.address)
  if (!addrs.length || addrs.some(isPrivateAddress)) {
    no('Only public http(s) URLs can be read (set IFC_VIEWER_MCP_ALLOW_PRIVATE=1 for a local server).')
  }
}

export interface FetchOptions { maxBytes?: number; headers?: Record<string, string>; timeoutMs?: number }

/** GET a public URL into memory, streamed and capped. */
export async function fetchPublic(source: string, opts: FetchOptions = {}): Promise<Uint8Array> {
  const maxBytes = opts.maxBytes ?? MAX_BYTES
  let url: URL
  try { url = new URL(source) } catch { return no('Invalid URL.') }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') no('Only http(s) URLs are supported.')
  if (url.username || url.password) no('URLs with credentials are not supported.')
  await assertPublicHost(url.hostname)

  let res: Response
  try {
    res = await fetch(url, { redirect: 'error', headers: opts.headers, signal: AbortSignal.timeout(opts.timeoutMs ?? FETCH_TIMEOUT_MS) })
  } catch (e) {
    const name = (e as Error)?.name
    return no(name === 'TimeoutError' ? 'The download timed out.' : 'Could not download the file (network error or redirect).')
  }
  if (!res.ok) { await res.body?.cancel().catch(() => {}); no(`Could not download the file: HTTP ${res.status}`) }
  const tooBig = `The file is larger than ${Math.round(maxBytes / 1048576)} MB.`
  const declared = Number(res.headers.get('content-length'))
  if (Number.isFinite(declared) && declared > maxBytes) { await res.body?.cancel().catch(() => {}); no(tooBig) }
  if (!res.body) return new Uint8Array(0)

  const chunks: Uint8Array[] = []
  let total = 0
  const reader = res.body.getReader()
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > maxBytes) { await reader.cancel().catch(() => {}); no(tooBig) }
    chunks.push(value)
  }
  const out = new Uint8Array(total)
  let off = 0
  for (const c of chunks) { out.set(c, off); off += c.byteLength }
  return out
}

/** A local path, file:// URL or public http(s) URL → bytes. */
export async function readSource(source: string, kind: SourceKind): Promise<Uint8Array> {
  const s = source.trim()
  if (/^https?:\/\//i.test(s)) return fetchPublic(s)
  if (/^[a-z][a-z0-9+.-]*:/i.test(s) && !/^file:/i.test(s) && !/^[a-z]:[\\/]/i.test(s)) no('Only local paths and http(s) URLs are supported.')
  return readLocal(s, kind)
}

// ── Load control ──────────────────────────────────────────────────────────────

/** At most `n` heavy jobs at once (each can hold a 512 MB model in WASM memory). */
export function limiter(n: number) {
  let active = 0
  const queue: Array<() => void> = []
  return async function run<T>(job: () => Promise<T>): Promise<T> {
    if (active >= n) await new Promise<void>(r => queue.push(r)) // the slot is handed over, not re-counted
    else active++
    try { return await job() } finally {
      const next = queue.shift()
      if (next) next()
      else active--
    }
  }
}
