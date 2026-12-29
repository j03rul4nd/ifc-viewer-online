// ─── For the tests only: a heap of 60 things, and what is true of each ───────
// The truth was written by hand, before the code that sorts them. The ZIP is
// written here byte by byte, because it must have what a tidy library does not
// write: names in old letters, paths that climb, a password, sizes that lie.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { deflateSync, strToU8, zipSync } from 'fflate'
import { jpeg } from '../../evidence/photo-fixture'
import { crcOf } from './zip'

export interface Put { /** Bytes when it is not UTF-8. */ name: string | Uint8Array; data: Uint8Array; /** The bit that says that the name is UTF-8. */ utf8?: boolean; locked?: boolean; /** Another size than the one it has. */ says?: number; /** Another sum. */ sum?: number; method?: number; /** It is written in the list and nowhere else: a place inside another one. */ at?: number }

const u16 = (n: number): number[] => [n & 255, (n >>> 8) & 255], u32 = (n: number): number[] => [...u16(n & 0xffff), ...u16(n >>> 16)]
export function makeZip(l: readonly Put[], note = ''): Uint8Array {
  const parts: Uint8Array[] = [], dir: Uint8Array[] = []; let at = 0
  for (const e of l) {
    const name = typeof e.name === 'string' ? strToU8(e.name) : e.name, m = e.method ?? 8, body = m === 8 ? deflateSync(e.data) : e.data, flag = (e.locked ? 1 : 0) | (e.utf8 ? 0x800 : 0)
    const facts = [...u16(20), ...u16(flag), ...u16(m), ...u32(0x5b994000), ...u32(e.sum ?? crcOf(e.data)), ...u32(body.length), ...u32(e.says ?? e.data.length), ...u16(name.length), ...u16(0)]
    dir.push(new Uint8Array([0x50, 0x4b, 1, 2, ...u16(20), ...facts, ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(e.at ?? at), ...name]))
    if (e.at !== undefined) continue
    for (const p of [new Uint8Array([0x50, 0x4b, 3, 4, ...facts, ...name]), body]) { parts.push(p); at += p.length }
  }
  const size = dir.reduce((n, d) => n + d.length, 0), c = strToU8(note), end = new Uint8Array([0x50, 0x4b, 5, 6, 0, 0, 0, 0, ...u16(l.length), ...u16(l.length), ...u32(size), ...u32(at), ...u16(c.length), ...c])
  const all = [...parts, ...dir, end], out = new Uint8Array(all.reduce((n, p) => n + p.length, 0)); let o = 0
  for (const p of all) { out.set(p, o); o += p.length }
  return out
}

/** As Windows writes "ñ" and "á" when it does not say how. */
const OEM: Record<string, number> = { ñ: 0xa4, á: 0xa0, ó: 0xa2, é: 0x82, í: 0xa1, Á: 0xb5 }
export const oem = (s: string): Uint8Array => new Uint8Array([...s].map((c) => OEM[c] ?? c.charCodeAt(0)))

// ── The files ────────────────────────────────────────────────────────────────

const revision = (id: string, which: 'a' | 'b'): Uint8Array => new Uint8Array(readFileSync(join(process.env.R ?? process.cwd(), 'tests/fixtures/revision', id, `${which}.ifc`)))
export const photo = (n: number): Uint8Array => jpeg({ photo: { 0x9003: `2026:12:03 10:${String(n % 60).padStart(2, '0')}:05` }, main: { 0x010f: 'Phone', 0x0110: `n${n}` } } as never)
const png = (n: number): Uint8Array => new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52, 0, 0, 0, n])
const pdf = (n: number): Uint8Array => strToU8(`%PDF-1.7\n1 0 obj << /Title (${n}) >> endobj\n%%EOF`)
const office = (inside: string, n: number): Uint8Array => zipSync({ '[Content_Types].xml': strToU8('<Types/>'), [inside]: strToU8(`<x n="${n}"/>`) })
export const IDS = '<?xml version="1.0" encoding="utf-8"?><ids xmlns="http://standards.buildingsmart.org/IDS"><info><title>Client</title></info><specifications><specification name="Walls have a code" ifcVersion="IFC2X3 IFC4"><applicability minOccurs="0" maxOccurs="unbounded"><entity><name><simpleValue>IFCWALL</simpleValue></name></entity></applicability><requirements><property dataType="IFCLABEL" cardinality="required"><propertySet><simpleValue>Pset_Client</simpleValue></propertySet><baseName><simpleValue>Code</simpleValue></baseName></property></requirements></specification></specifications></ids>'
const bcf = (): Uint8Array => zipSync({ 'bcf.version': strToU8('<Version VersionId="2.1"/>'), 'a1b2c3d4-0000-4000-8000-000000000001/markup.bcf': strToU8('<Markup><Topic Guid="a1b2c3d4-0000-4000-8000-000000000001"><Title>Damp</Title></Topic></Markup>') })
const mp4 = (): Uint8Array => new Uint8Array([0, 0, 0, 20, ...strToU8('ftypisom'), 0, 0, 2, 0, ...strToU8('isom'), 0, 0, 0, 8, ...strToU8('mdat')])
const mail = (n: number): Uint8Array => strToU8(`From: ana@example.com\r\nTo: joan@example.com\r\nSubject: Delivery ${n}\r\nDate: Wed, 03 Dec 2026 10:00:00 +0100\r\n\r\nHello`)

export type Truth = 'model' | 'photo' | 'picture' | 'pdf' | 'table' | 'document' | 'rules' | 'issues' | 'video' | 'unknown' | 'empty' | 'repeated' | 'junk'
export interface One { path: string; data: Uint8Array; is: Truth; /** How its name is once it is read. */ name: string; old?: true }
const one = (path: string, data: Uint8Array, is: Truth, name = path.split('/').pop()!): One => ({ path, data, is, name })
const range = (a: number, b: number): number[] => Array.from({ length: b - a + 1 }, (_, i) => a + i)

/** In the inner ZIP: 5 photos, two of them already in the outer one, and a picture. */
export const INNER: readonly One[] = [...range(16, 20).map((n) => one(`WhatsApp/IMG_${n}.jpg`, photo(n > 18 ? n - 18 : n), n > 18 ? 'repeated' : 'photo')), one('WhatsApp/Captura 4.png', png(4), 'picture')]
/** 60: 2 models, 20 photos (3 of them repeated), 4 pictures, 12 PDF, 5 tables, 4 documents, 2 of rules (one broken), 1 of issues, 2 mails, 1 video, 1 that nobody knows, 1 empty and 5 of the system. */
export const SIXTY: readonly One[] = [
  one('Obra/Modelos/CASA-IVO-ZZ-XX-M3-A-0001-P01.ifc', revision('F2', 'a'), 'model'),
  one('Obra/Modelos/CASA-IVO-ZZ-XX-M3-S-0001-P01.ifc', revision('A3', 'a'), 'model'),
  ...range(1, 15).map((n) => one(`Obra/Fotos/IMG_${n}.jpg`, photo(n === 15 ? 7 : n), n === 15 ? 'repeated' : 'photo')),
  ...INNER,
  ...range(1, 3).map((n) => one(`Obra/Captura de pantalla ${n}.png`, png(n), 'picture')),
  ...range(1, 10).map((n) => one(`Obra/Planos/Plano ${n}.pdf`, pdf(n), 'pdf')),
  { ...one('Obra/Planos/Señalización planta baja.pdf', pdf(11), 'pdf'), old: true },
  one('../../escapado.pdf', pdf(12), 'pdf'),
  ...range(1, 3).map((n) => one(`Obra/Mediciones ${n}.xlsx`, office('xl/workbook.xml', n), 'table')),
  ...range(1, 2).map((n) => one(`Obra/Puertas ${n}.csv`, strToU8(`Marca;Ancho\nP${n};80\n`), 'table')),
  ...range(1, 4).map((n) => one(`Obra/Acta ${n}.docx`, office('word/document.xml', n), 'document')),
  one('Obra/Requisitos.ids', strToU8(IDS), 'rules'),
  one('Obra/Requisitos viejos.ids', strToU8(IDS.slice(0, 300)), 'rules'),
  one('Obra/Incidencias.bcf', bcf(), 'issues'),
  ...range(1, 2).map((n) => one(`Obra/Correo ${n}.eml`, mail(n), 'document')),
  one('Obra/Visita.mp4', mp4(), 'video'),
  one('Obra/cosa.q7z9', new Uint8Array([7, 0, 9, 255, 3, 1, 0, 0, 200]), 'unknown'),
  one('Obra/vacio.docx', new Uint8Array(0), 'empty'),
  one('__MACOSX/Obra/._IMG_1.jpg', strToU8('mac'), 'junk'), one('Obra/.DS_Store', strToU8('ds'), 'junk'), one('Obra/Fotos/Thumbs.db', strToU8('db'), 'junk'), one('Obra/desktop.ini', strToU8('ini'), 'junk'), one('Obra/~$Mediciones 1.xlsx', strToU8('lock'), 'junk'),
]
/** Written by hand. They add up to 60. */
export const TRUTH = { things: 60, model: 2, photo: 17, picture: 4, pdf: 12, table: 5, document: 6, rules: 2, issues: 1, video: 1, unknown: 1, empty: 1, repeated: 3, junk: 5 } as const

export function theZip(): File {
  const inner = zipSync(Object.fromEntries(INNER.map((x) => [x.path, x.data])))
  const outer = SIXTY.filter((x) => !INNER.includes(x)).map((x): Put => ({ name: x.old ? oem(x.path) : x.path, data: x.data, utf8: !x.old }))
  outer.splice(9, 0, { name: 'Obra/Fotos de WhatsApp.zip', data: inner })
  return new File([makeZip([{ name: 'Obra/', data: new Uint8Array(0), method: 0 }, ...outer]) as BlobPart], 'Todo.zip')
}
/** A folder dropped on the page, as the browser gives it. */
export function folderOf(name: string, files: ReadonlyArray<{ path: string; data: Uint8Array }>): FileSystemEntry {
  type Dir = Map<string, Dir | File>
  const top: Dir = new Map()
  for (const f of files) { const p = f.path.split('/'), last = p.pop()!; let d = top; for (const s of p) { if (!d.has(s)) d.set(s, new Map()); d = d.get(s) as Dir } d.set(last, new File([f.data as BlobPart], last)) }
  const entry = (n: string, x: Dir | File, path: string): FileSystemEntry => (x instanceof File
    ? { isFile: true, isDirectory: false, name: n, fullPath: path, file: (ok: (f: File) => void) => ok(x) }
    : { isFile: false, isDirectory: true, name: n, fullPath: path, createReader: () => { let left = [...x].map(([k, v]) => entry(k, v, `${path}/${k}`)); return { readEntries: (ok: (l: FileSystemEntry[]) => void) => { const now = left.slice(0, 100); left = left.slice(100); ok(now) } } } }) as unknown as FileSystemEntry
  return entry(name, top, `/${name}`)
}
