// The pages that sell, from the moment billing opens. The build leaves them in
// /_open/ beside the ones of today, and prepare.mjs writes the moment and their
// addresses in opening.json, and one function for each address.

/** The page of today, or the one for sale once it is time. Any trouble: today's. */
export async function salePage({ request, env, next }, { at, pages }, now = Date.now()) {
  const url = new URL(request.url)
  const time = Date.parse(at ?? '')
  if (!(now >= time) || !['GET', 'HEAD'].includes(request.method) || !pages.includes(url.pathname)) return next()
  try {
    const r = await env.ASSETS.fetch(new Request(new URL(`/_open${url.pathname}`, url), request))
    if (r.status === 200 || r.status === 304) return r
  } catch { /* today's page below */ }
  return next()
}

/** The folder itself is not an address of the site. */
export async function hidden({ request, env }) {
  const page = await env.ASSETS.fetch(new URL('/404.html', request.url)).catch(() => null)
  return new Response(page?.ok ? page.body : 'Not found', { status: 404, headers: { 'content-type': page?.ok ? 'text/html; charset=utf-8' : 'text/plain', 'x-robots-tag': 'noindex' } })
}

/** What prepare.mjs writes: [folder in functions/, code], one for each address that covers the others, and the hidden folder. */
export function openingFunctions({ at, pages }) {
  if (!at) return []
  const roots = pages.filter((p) => !pages.some((q) => q !== p && p.startsWith(q)))
  const file = (path, name, call) => {
    const dir = path.replace(/^\/|\/$/g, ''), up = '../'.repeat(dir.split('/').length + 1)
    return [dir, `// Written by cf-pages/prepare.mjs\nimport { ${name} } from '${up}lib/opening.js'\n${call.replace('UP', up)}\n`]
  }
  return [
    ...roots.map((p) => file(p, 'salePage', "import opening from 'UPlib/opening.json'\nexport const onRequest = (c) => salePage(c, opening)")),
    file('/_open/', 'hidden', 'export const onRequest = hidden'),
  ]
}
