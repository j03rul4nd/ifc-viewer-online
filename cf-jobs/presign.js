// AWS SigV4 query-string presigning (S3 / R2) with WebCrypto only — no deps.
// Files never pass through the Worker (100 MB body cap on the free plan):
// the browser and the runner PUT/GET directly against R2 with these URLs.

const enc = new TextEncoder()

const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')

async function sha256Hex(text) {
  return hex(await crypto.subtle.digest('SHA-256', enc.encode(text)))
}

async function hmac(key, text) {
  const k = await crypto.subtle.importKey(
    'raw', typeof key === 'string' ? enc.encode(key) : key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'],
  )
  return crypto.subtle.sign('HMAC', k, enc.encode(text))
}

/** RFC 3986 encoding as S3 expects it (keeps `/` in paths when asked). */
export function uriEncode(s, keepSlash = false) {
  return [...enc.encode(s)].map((b) => {
    const c = String.fromCharCode(b)
    if (/[A-Za-z0-9\-._~]/.test(c) || (keepSlash && c === '/')) return c
    return '%' + b.toString(16).toUpperCase().padStart(2, '0')
  }).join('')
}

const amzDate = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')

/**
 * Presigns a request. `headers` are signed (lowercase names) and the client
 * MUST send exactly those values (e.g. content-length, content-type).
 * @returns {Promise<string>} the URL
 */
export async function presign({
  method, host, path, accessKeyId, secretAccessKey, region = 'auto', service = 's3',
  expiresIn = 900, date = new Date(), headers = {},
}) {
  const stamp = amzDate(date)
  const day = stamp.slice(0, 8)
  const scope = `${day}/${region}/${service}/aws4_request`
  const allHeaders = { host, ...Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), String(v).trim()])) }
  const names = Object.keys(allHeaders).sort()
  const signedHeaders = names.join(';')
  const query = {
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${accessKeyId}/${scope}`,
    'X-Amz-Date': stamp,
    'X-Amz-Expires': String(expiresIn),
    'X-Amz-SignedHeaders': signedHeaders,
  }
  const canonicalQuery = Object.keys(query).sort()
    .map((k) => `${uriEncode(k)}=${uriEncode(query[k])}`).join('&')
  const canonicalPath = uriEncode(path, true)
  const canonicalHeaders = names.map((n) => `${n}:${allHeaders[n]}\n`).join('')
  const canonicalRequest = [method, canonicalPath, canonicalQuery, canonicalHeaders, signedHeaders, 'UNSIGNED-PAYLOAD'].join('\n')
  const toSign = ['AWS4-HMAC-SHA256', stamp, scope, await sha256Hex(canonicalRequest)].join('\n')
  let key = await hmac('AWS4' + secretAccessKey, day)
  key = await hmac(key, region)
  key = await hmac(key, service)
  key = await hmac(key, 'aws4_request')
  const signature = hex(await hmac(key, toSign))
  return `https://${host}${canonicalPath}?${canonicalQuery}&X-Amz-Signature=${signature}`
}

/** Presigned URL for an object in the jobs bucket on R2. */
export function presignR2(env, method, key, { expiresIn = 900, headers = {}, date } = {}) {
  return presign({
    method,
    host: `${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    path: `/${env.R2_BUCKET_NAME || 'ifc-jobs'}/${key}`,
    accessKeyId: env.R2_ACCESS_KEY_ID,
    secretAccessKey: env.R2_SECRET_ACCESS_KEY,
    expiresIn,
    headers,
    date,
  })
}
