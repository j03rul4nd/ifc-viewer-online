// ─── IFC → .frag, for the hp-server runner ────────────────────────────────────
//
// The conversion itself is the browser's: engine.mjs is src/workers/ifc-parser.worker.ts
// bundled by scripts/build-runner-engine.mjs (the container ships only this folder).
// Here: the header check, reading the IFC from disk and the result line.
//
// Run as a child process (index.mjs does it, so an OOM kills only the child):
//   node --max-old-space-size=2000 convert.mjs <in.ifc> <out.frag>
// Prints one JSON line {ok, revision, inBytes, outBytes, ms, peakRssMb} on success.

import { closeSync, fstatSync, openSync, readSync } from 'node:fs'
import { open, writeFile } from 'node:fs/promises'
import { basename, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

// ── Header check ──────────────────────────────────────────────────────────────
const SCHEMA_RE = /FILE_SCHEMA\s*\(\s*\(\s*'\s*(IFC2X3|IFC4X3[A-Z0-9_]*|IFC4[A-Z0-9_]*)\s*'/i

/** {ok:true, schema} or {ok:false, errorKind:'not_ifc'|'bad_schema'} from the first bytes of a file. */
export function checkIfcHeader(head) {
  let text = typeof head === 'string' ? head : Buffer.from(head).toString('latin1')
  text = text.replace(/^﻿|^\xEF\xBB\xBF/, '').trimStart()
  if (!text.startsWith('ISO-10303-21;')) return { ok: false, errorKind: 'not_ifc' }
  const m = SCHEMA_RE.exec(text)
  if (!m) return { ok: false, errorKind: 'bad_schema' }
  return { ok: true, schema: m[1].toUpperCase() }
}

export async function checkIfcFile(path, bytes = 65536) {
  const fh = await open(path, 'r')
  try {
    const buf = Buffer.alloc(bytes)
    const { bytesRead } = await fh.read(buf, 0, bytes, 0)
    return checkIfcHeader(buf.subarray(0, bytesRead))
  } finally { await fh.close() }
}

// ── Conversion ────────────────────────────────────────────────────────────────
/**
 * The file open at `fd`, as the conversion worker reads it. One buffer for every read:
 * the worker and web-ifc are done with a piece (or have copied it) before the next one.
 */
export function diskReader(fd) {
  const size = fstatSync(fd).size
  let buf = Buffer.alloc(0)
  let error = null
  return {
    size,
    get error() { return error },
    read(offset, length) {
      const want = Math.max(0, Math.min(length, size - offset))
      if (buf.length < want) buf = Buffer.allocUnsafeSlow(want)
      let got = 0
      try {
        // readSync may return less than asked.
        for (let n = 1; got < want && n > 0; got += n) n = readSync(fd, buf, got, want - got, offset + got)
      } catch (e) { error ??= e; throw e }
      return new Uint8Array(buf.buffer, buf.byteOffset, got)
    },
  }
}

export async function convertFile(inPath, outPath) {
  const t0 = Date.now()
  const head = await checkIfcFile(inPath)
  if (!head.ok) return head
  // Loaded here: index.mjs imports this file only for the header check, with little memory.
  const { convertIfc, CONVERTER_REVISION } = await import('./engine.mjs')
  const fd = openSync(inPath, 'r')
  try {
    const file = diskReader(fd)
    const inBytes = file.size
    const frag = await convertIfc(file, basename(inPath))
    await writeFile(outPath, frag)
    const peakRssMb = Math.round(process.resourceUsage().maxRSS / 1024)
    return { ok: true, revision: CONVERTER_REVISION, schema: head.schema, inBytes, outBytes: frag.length, ms: Date.now() - t0, peakRssMb }
  } finally { closeSync(fd) }
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])
if (isMain) {
  const [inPath, outPath] = process.argv.slice(2)
  // stdout carries the result line only; the importer's chatter goes to stderr.
  console.log = console.warn = console.info = console.error
  convertFile(inPath, outPath).then((r) => {
    process.stdout.write(JSON.stringify(r) + '\n')
    process.exit(r.ok ? 0 : 3)
  }, (e) => {
    const msg = String(e?.message ?? e)
    process.stdout.write(JSON.stringify({ ok: false, errorKind: e?.code === 'out-of-memory' || /memory|allocation/i.test(msg) ? 'oom' : 'convert_error', message: msg.slice(0, 200) }) + '\n')
    process.exit(4)
  })
}
