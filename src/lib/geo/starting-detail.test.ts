import { describe, expect, it } from 'vitest'
import { AUTO_MIN_FPS, createAutoLevelJudge, startingDetail, TOO_SLOW_WINDOWS } from './starting-detail'

describe('the level the surroundings open with', () => {
  it('is detailed on a computer, also when the browser hides what it has', () => {
    expect(startingDetail({ constrained: false, memoryGb: 8, cores: 8 })).toBe('detailed')
    expect(startingDetail({ constrained: false })).toBe('detailed')
  })
  it('is simple on a phone, a small machine or a metered line', () => {
    expect(startingDetail({ constrained: true, memoryGb: 8, cores: 8 })).toBe('simple')
    expect(startingDetail({ constrained: false, memoryGb: 4 })).toBe('simple')
    expect(startingDetail({ constrained: false, cores: 4 })).toBe('simple')
    expect(startingDetail({ constrained: false, saveData: true })).toBe('simple')
  })
  it('is given up only when the view stays slow', () => {
    const slow = createAutoLevelJudge()
    for (let i = 1; i < TOO_SLOW_WINDOWS; i++) expect(slow(AUTO_MIN_FPS - 5)).toBe(false)
    expect(slow(60)).toBe(false)
    for (let i = 1; i < TOO_SLOW_WINDOWS; i++) expect(slow(AUTO_MIN_FPS - 5)).toBe(false)
    expect(slow(AUTO_MIN_FPS - 5)).toBe(true)
  })
})
