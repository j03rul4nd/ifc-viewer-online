import { describe, it, expect } from 'vitest'
import { classifyFixFailure, FixNoModelError, FixWorkerStartError, isRetryableFixFailure, isUsableBuffer } from './worker-failure'

describe('classifyFixFailure', () => {
  it.each([
    [new FixWorkerStartError(), 'startup'],
    [new FixNoModelError(), 'noModel'],
    [new Error('Validator worker script error — WASM may have failed to initialise'), 'startup'],
    [new Error('Export worker script error — WASM may have failed to initialise'), 'startup'],
    [new Error('Probe failed: RangeError: Array buffer allocation failed'), 'memory'],
    [new RangeError('x'), 'memory'],
    [new Error('Cannot perform ArrayBuffer.prototype.slice on a detached ArrayBuffer'), 'noModel'],
    [new Error('No IFC buffer provided'), 'noModel'],
    [new DOMException('aborted', 'AbortError'), 'aborted'],
    [new Error('Probe failed: could not open the model'), 'generic'],
  ] as const)('%s -> %s', (err, kind) => {
    expect(classifyFixFailure(err)).toBe(kind)
  })

  it('retries only startup and memory failures', () => {
    expect(isRetryableFixFailure(new FixWorkerStartError())).toBe(true)
    expect(isRetryableFixFailure(new Error('out of memory'))).toBe(true)
    expect(isRetryableFixFailure(new FixNoModelError())).toBe(false)
    expect(isRetryableFixFailure(new Error('Probe failed: x'))).toBe(false)
  })

  it('treats empty or detached buffers as unusable', () => {
    const b = new ArrayBuffer(4)
    expect(isUsableBuffer(b)).toBe(true)
    structuredClone(b, { transfer: [b] })
    expect(isUsableBuffer(b)).toBe(false)
    expect(isUsableBuffer(null)).toBe(false)
  })
})
