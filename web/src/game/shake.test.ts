import { afterEach, describe, expect, it } from 'vitest'
import { defaultSettings, updateSettings } from './settings'
import { kick, sampleShake } from './shake'

let clock = 10_000

function settle() {
  for (let step = 0; step < 100; step++) sampleShake((clock += 100))
}

function peakAfter(amount: number): number {
  settle()
  kick(amount)
  let peak = 0
  for (let step = 0; step < 12; step++) peak = Math.max(peak, Math.abs(sampleShake((clock += 16)).x))
  return peak
}

describe('camera shake', () => {
  afterEach(() => updateSettings(defaultSettings))

  it('does nothing when the player turns it off', () => {
    updateSettings({ shake: 0 })
    expect(peakAfter(1)).toBe(0)
  })

  it('grows with the chosen strength', () => {
    updateSettings({ shake: 1 })
    const full = peakAfter(0.5)
    updateSettings({ shake: 0.4 })
    const soft = peakAfter(0.5)
    expect(soft).toBeGreaterThan(0)
    expect(full).toBeGreaterThan(soft * 2)
  })
})
