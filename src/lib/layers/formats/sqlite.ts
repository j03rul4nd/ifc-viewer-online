// ─── sqlite ───────────────────────────────────────────────────────────────────
// A read-only reader of the SQLite file format, enough to walk the tables of a
// GeoPackage. SQLite compiled to WASM is ~1 MB for features nobody needs here
// (SQL, indexes, writes); a full scan of a table is a b-tree walk.
// Format: https://www.sqlite.org/fileformat2.html
//
// Not read: WITHOUT ROWID tables (the GeoPackage standard forbids them for
// features) and pages still in a `-wal` file beside the database.

export type SqlValue = number | string | Uint8Array | null

export interface SqliteTable { name: string; rootPage: number; columns: string[]; rowidColumn: number }

export interface SqliteDb {
  tables: Map<string, SqliteTable>
  /** Every row of a table, as an object by column name. */
  rows(table: string): Generator<Record<string, SqlValue>>
}

const MAGIC = 'SQLite format 3\0'

export function isSqlite(bytes: Uint8Array): boolean {
  if (bytes.length < 100) return false
  for (let i = 0; i < MAGIC.length; i++) if (bytes[i] !== MAGIC.charCodeAt(i)) return false
  return true
}

export function openSqlite(bytes: Uint8Array): SqliteDb {
  if (!isSqlite(bytes)) throw new Error('notSqlite')
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const rawSize = view.getUint16(16)
  const pageSize = rawSize === 1 ? 65536 : rawSize
  const usable = pageSize - bytes[20]
  const encoding = view.getUint32(56)
  const text = new TextDecoder(encoding === 2 ? 'utf-16le' : encoding === 3 ? 'utf-16be' : 'utf-8')
  const pageCount = Math.floor(bytes.length / pageSize)

  /** Big-endian base-128, at most 9 bytes. Offsets and sizes fit a double. */
  let cursor = 0
  const varint = (at: number): number => {
    let v = 0
    for (let i = 0; i < 8; i++) {
      const b = bytes[at + i]
      v = v * 128 + (b & 0x7f)
      if (b < 0x80) { cursor = at + i + 1; return v }
    }
    cursor = at + 9
    return v * 256 + bytes[at + 8]
  }

  /** The payload of a table leaf cell, following its overflow pages. */
  const payload = (at: number, size: number): Uint8Array => {
    const maxLocal = usable - 35
    if (size <= maxLocal) return bytes.subarray(at, at + size)
    const minLocal = Math.floor(((usable - 12) * 32) / 255) - 23
    const k = minLocal + ((size - minLocal) % (usable - 4))
    const local = k <= maxLocal ? k : minLocal
    const out = new Uint8Array(size)
    out.set(bytes.subarray(at, at + local))
    let filled = local
    let next = view.getUint32(at + local)
    while (next !== 0 && filled < size) {
      if (next > pageCount) throw new Error('corrupt')
      const p = (next - 1) * pageSize
      const n = Math.min(usable - 4, size - filled)
      out.set(bytes.subarray(p + 4, p + 4 + n), filled)
      filled += n
      next = view.getUint32(p)
    }
    return out
  }

  const record = (data: Uint8Array): SqlValue[] => {
    const dv = new DataView(data.buffer, data.byteOffset, data.byteLength)
    const read = (at: number): [number, number] => {
      let v = 0
      for (let i = 0; i < 9; i++) {
        const b = data[at + i]
        if (i === 8) return [v * 256 + b, at + 9]
        v = v * 128 + (b & 0x7f)
        if (b < 0x80) return [v, at + i + 1]
      }
      return [v, at + 9]
    }
    let [headerSize, h] = read(0)
    let body = headerSize
    const out: SqlValue[] = []
    while (h < headerSize) {
      let type: number
      [type, h] = read(h)
      switch (type) {
        case 0: out.push(null); break
        case 1: out.push(dv.getInt8(body)); body += 1; break
        case 2: out.push(dv.getInt16(body)); body += 2; break
        case 3: out.push(dv.getInt8(body) * 65536 + dv.getUint16(body + 1)); body += 3; break
        case 4: out.push(dv.getInt32(body)); body += 4; break
        case 5: out.push(dv.getInt16(body) * 4294967296 + dv.getUint32(body + 2)); body += 6; break
        case 6: out.push(Number(dv.getBigInt64(body))); body += 8; break
        case 7: out.push(dv.getFloat64(body)); body += 8; break
        case 8: out.push(0); break
        case 9: out.push(1); break
        default: {
          const n = (type - (type % 2 ? 13 : 12)) / 2
          const slice = data.subarray(body, body + n)
          out.push(type % 2 ? text.decode(slice) : slice)
          body += n
        }
      }
    }
    return out
  }

  function* walk(root: number): Generator<{ rowid: number; values: SqlValue[] }> {
    const stack = [root]
    let visited = 0
    while (stack.length) {
      const page = stack.pop()!
      // A page visited twice means a loop: a damaged file must not hang the tab.
      if (page < 1 || page > pageCount || ++visited > pageCount) throw new Error('corrupt')
      const base = (page - 1) * pageSize
      const head = base + (page === 1 ? 100 : 0)
      const kind = bytes[head]
      const cells = view.getUint16(head + 3)
      if (kind === 0x05) {
        const children: number[] = []
        for (let i = 0; i < cells; i++) children.push(view.getUint32(base + view.getUint16(head + 12 + i * 2)))
        children.push(view.getUint32(head + 8))
        for (let i = children.length - 1; i >= 0; i--) stack.push(children[i])
      } else if (kind === 0x0d) {
        for (let i = 0; i < cells; i++) {
          const size = varint(base + view.getUint16(head + 8 + i * 2))
          const rowid = varint(cursor)
          yield { rowid, values: record(payload(cursor, size)) }
        }
      } else {
        throw new Error('corrupt')
      }
    }
  }

  const tables = new Map<string, SqliteTable>()
  for (const { values } of walk(1)) {
    const [type, name, , rootPage, sql] = values
    if (type !== 'table' || typeof name !== 'string' || typeof sql !== 'string' || typeof rootPage !== 'number' || rootPage === 0) continue
    const cols = columnsOf(sql)
    tables.set(name.toLowerCase(), { name, rootPage, columns: cols.names, rowidColumn: cols.rowid })
  }

  return {
    tables,
    *rows(table) {
      const t = tables.get(table.toLowerCase())
      if (!t) return
      for (const { rowid, values } of walk(t.rootPage)) {
        const row: Record<string, SqlValue> = {}
        // A row written before an ALTER TABLE ADD COLUMN is shorter: null.
        for (let i = 0; i < t.columns.length; i++) row[t.columns[i]] = values[i] ?? null
        // INTEGER PRIMARY KEY is stored as NULL: the value is the rowid.
        if (t.rowidColumn >= 0) row[t.columns[t.rowidColumn]] = rowid
        yield row
      }
    },
  }
}

/** Column names of a CREATE TABLE statement, and which one aliases the rowid. */
export function columnsOf(sql: string): { names: string[]; rowid: number } {
  const open = sql.indexOf('(')
  const parts: string[] = []
  let depth = 0, quote = '', start = open + 1
  for (let i = open; i < sql.length && open >= 0; i++) {
    const c = sql[i]
    if (quote) { if (c === quote) quote = ''; continue }
    if (c === '"' || c === "'" || c === '`') { quote = c; continue }
    if (c === '[') { quote = ']'; continue }
    if (c === '(') depth++
    else if (c === ')') { if (--depth === 0) { parts.push(sql.slice(start, i)); break } }
    else if (c === ',' && depth === 1) { parts.push(sql.slice(start, i)); start = i + 1 }
  }
  const names: string[] = []
  let rowid = -1
  for (const raw of parts) {
    const p = raw.trim()
    const m = /^(?:"((?:[^"]|"")*)"|`([^`]*)`|\[([^\]]*)\]|([^\s(]+))\s*([\s\S]*)$/.exec(p)
    if (!m) continue
    const bare = m[4]
    if (bare && /^(constraint|primary|unique|check|foreign)$/i.test(bare)) continue
    if (/^integer\b[\s\S]*\bprimary\s+key\b/i.test(m[5])) rowid = names.length
    names.push(m[1]?.replace(/""/g, '"') ?? m[2] ?? m[3] ?? bare)
  }
  return { names, rowid }
}
