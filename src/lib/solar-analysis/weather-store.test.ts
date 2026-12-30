import { describe, it, expect } from 'vitest'
import { observedKey, loadHourly, saveHourly } from './weather-store'
import { HOURS_PER_YEAR, type HourlyWeather } from './weather'

describe('weather store', () => {
  it('keys a place by the request\'s own rounding', () => {
    expect(observedKey(43.8712, -79.4401)).toBe('power:43.87,-79.44')
    expect(observedKey(41.385, 2.1734)).toBe(`power:${(41.385).toFixed(2)},2.17`)
  })

  it('degrades to "nothing stored" without IndexedDB', async () => {
    // The test DOM has no IndexedDB, like a locked-down private window.
    expect(typeof indexedDB).toBe('undefined')
    const a = () => new Float32Array(HOURS_PER_YEAR)
    const w: HourlyWeather = {
      kind: 'observed', label: 'NASA POWER 2025', lat: 1, lon: 2, elevationM: 0, years: { from: 2025, to: 2025 }, layers: 1,
      ghi: a(), dni: a(), dhi: a(), temp: a(), sun: a(),
    }
    await expect(saveHourly(observedKey(1, 2), w)).resolves.toBeUndefined()
    await expect(loadHourly(observedKey(1, 2))).resolves.toBeNull()
  })
})
