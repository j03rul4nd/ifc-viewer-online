import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { patientTimeout } from './patient-timeout'

describe('patientTimeout', () => {
  beforeEach(() => { vi.useFakeTimers() })
  afterEach(() => { vi.useRealTimers() })

  it('ends on time when nothing is going on', () => {
    const end = vi.fn()
    patientTimeout(end, 1000)
    vi.advanceTimersByTime(999); expect(end).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1); expect(end).toHaveBeenCalledOnce()
  })

  it('waits as long as the work goes on, and ends once it has stopped', () => {
    const end = vi.fn()
    let working = true
    patientTimeout(end, 1000, () => working)
    vi.advanceTimersByTime(5000); expect(end).not.toHaveBeenCalled()
    working = false
    vi.advanceTimersByTime(1000); expect(end).toHaveBeenCalledOnce()
    vi.advanceTimersByTime(5000); expect(end).toHaveBeenCalledOnce()
  })

  it('stops for good when it is cancelled, also after starting again', () => {
    const end = vi.fn()
    let working = true
    const cancel = patientTimeout(end, 1000, () => working)
    vi.advanceTimersByTime(1500); cancel(); working = false
    vi.advanceTimersByTime(5000); expect(end).not.toHaveBeenCalled()
  })
})
