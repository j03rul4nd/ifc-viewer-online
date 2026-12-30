// What a rule reached in a file, kept in this browser: the same scene of the same
// file does not read it again. It is a help and nothing else: it can be lost.

const DB = 'ifc-scene-reach', STORE = 'reach', MAX = 400

async function run<T>(mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>[]): Promise<T[]> {
  if (typeof indexedDB === 'undefined') return []
  return new Promise((res) => {
    try {
      const o = indexedDB.open(DB, 1)
      o.onupgradeneeded = () => { o.result.createObjectStore(STORE) }
      o.onerror = o.onblocked = () => res([])
      o.onsuccess = () => {
        const d = o.result, t = d.transaction(STORE, mode), r = f(t.objectStore(STORE))
        t.oncomplete = () => { d.close(); res(r.map((x) => x.result)) }
        t.onerror = t.onabort = () => { d.close(); res([]) }
      }
    } catch { res([]) }
  })
}
export async function reachKept(file: string, rules: readonly string[]): Promise<Array<number[] | null>> {
  const got = await run<unknown>('readonly', (s) => rules.map((r) => s.get(`${file}\n${r}`)))
  return rules.map((_, i) => (got[i] instanceof Int32Array ? [...got[i] as Int32Array] : null))
}
export async function keepReach(file: string, reached: ReadonlyArray<readonly [string, readonly number[]]>): Promise<void> {
  const [all] = await run<IDBValidKey[]>('readonly', (s) => [s.getAllKeys()]), over = (all?.length ?? 0) + reached.length - MAX
  if (over > 0) await run('readwrite', (s) => all.slice(0, over).map((k) => s.delete(k) as IDBRequest<undefined>))
  await run('readwrite', (s) => reached.map(([r, ids]) => s.put(Int32Array.from(ids), `${file}\n${r}`)))
}
