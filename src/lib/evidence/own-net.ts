// A request that does not wait for ever. Apart so that the tests put theirs.
const WAIT_MS = 12_000
export const fetchTimeout = (url: string, init: RequestInit = {}): Promise<Response> => fetch(url, { ...init, signal: AbortSignal.timeout(WAIT_MS) })
