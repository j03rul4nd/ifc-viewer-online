import { ranged } from '../../lib/range.js'
import sizes from '../../lib/media-sizes.json' // written by prepare.mjs on every deploy

// Films play on an iPhone only from a server that answers byte ranges.
export const onRequest = async ({ request, next }) => {
  const size = sizes[new URL(request.url).pathname]
  if (!size) return next()
  // Asked whole: a 304 stays possible, a half answer does not.
  const plain = new Request(request); plain.headers.delete('range'); plain.headers.delete('if-range')
  return ranged(request, await next(plain), size)
}
