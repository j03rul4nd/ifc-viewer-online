// Byte ranges for the films. Cloudflare Pages answers a Range request with the
// whole file and 200, and Safari (every browser on an iPhone) will not play a
// video from a server that does that. This cuts the asked stretch out of the
// asset as it streams by.

/** The stretch one `Range` header asks for; null when there is none to honour, false when it lies outside the file. */
export function parseRange(header, size) {
  const m = /^bytes=(\d*)-(\d*)$/.exec((header ?? '').trim())
  if (!m || (!m[1] && !m[2])) return null
  if (!m[1]) return +m[2] && size ? { start: Math.max(0, size - +m[2]), end: size - 1 } : false
  const start = +m[1], end = m[2] ? Math.min(+m[2], size - 1) : size - 1
  if (m[2] && +m[2] < start) return null
  return start < size ? { start, end } : false
}

/** Only the bytes from start to end of a stream; it stops reading once it has them. */
export function slice(body, { start, end }) {
  const reader = body.getReader()
  let at = 0
  return new ReadableStream({
    async pull(out) {
      for (;;) {
        const { done, value } = await reader.read()
        if (done) return out.close()
        const from = Math.max(0, start - at), to = Math.min(value.length, end + 1 - at)
        at += value.length
        if (to > from) out.enqueue(value.subarray(from, to))
        if (at > end) { out.close(); await reader.cancel().catch(() => {}); return }
        if (to > from) return
      }
    },
    cancel: (why) => reader.cancel(why),
  })
}

/** The answer to `request`, given the whole asset. Pages may stream it without a length, so the size comes from the deploy. */
export function ranged(request, asset, known = 0) {
  const size = known || Number(asset.headers.get('content-length'))
  if (asset.status !== 200 || !size || asset.headers.get('content-encoding')) return asset
  const headers = new Headers(asset.headers)
  headers.set('accept-ranges', 'bytes')
  // Workers only announce a length the stream itself guarantees.
  const sized = (body, n) => (body && typeof FixedLengthStream !== 'undefined' ? body.pipeThrough(new FixedLengthStream(n)) : body)
  const full = () => { headers.set('content-length', String(size)); return new Response(sized(asset.body, size), { status: 200, headers }) }
  if (request.method !== 'GET') return new Response(asset.body, { status: 200, headers })
  const since = request.headers.get('if-range')
  if (since && since !== asset.headers.get('etag')) return full()
  const range = parseRange(request.headers.get('range'), size)
  if (range === null) return full()
  if (!range) {
    asset.body?.cancel().catch(() => {})
    headers.set('content-range', `bytes */${size}`); headers.delete('content-length')
    return new Response(null, { status: 416, headers })
  }
  const length = range.end - range.start + 1
  headers.set('content-range', `bytes ${range.start}-${range.end}/${size}`)
  headers.set('content-length', String(length))
  return new Response(sized(length === size ? asset.body : slice(asset.body, range), length), { status: 206, headers })
}
