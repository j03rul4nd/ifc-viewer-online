import base from './vite.config'
export default (async (env: never) => { const c = typeof base === 'function' ? await (base as (e: never) => unknown)(env) : base; return { ...(c as object), cacheDir: '/tmp/claude-1000/s/938121117544/scratchpad/vite-cache' } })
