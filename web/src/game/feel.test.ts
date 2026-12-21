import { describe, expect, it } from 'vitest'
import { feel, popupDrift, popupScale } from './feel'

describe('damage popups', () => {
  it('grow with the share of life a hit takes', () => {
    expect(popupScale(1, 100)).toBeCloseTo(0.92)
    expect(popupScale(25, 100)).toBeCloseTo(1.3)
    expect(popupScale(80, 100)).toBe(feel.popupMaxScale)
  })

  it('make criticals bigger but never huge', () => {
    expect(popupScale(25, 100, true)).toBeGreaterThan(popupScale(25, 100))
    expect(popupScale(500, 100, true)).toBeCloseTo(feel.popupMaxScale * feel.popupCriticalBoost)
  })

  it('stay sane with odd numbers', () => {
    expect(popupScale(10, 0)).toBe(feel.popupMinScale)
    expect(popupScale(-5, 50)).toBe(feel.popupMinScale)
  })

  it('drift sideways within a few pixels so stacked hits do not overlap', () => {
    expect(popupDrift(() => 0)).toBe(-feel.popupDriftPx)
    expect(popupDrift(() => 1)).toBe(feel.popupDriftPx)
    expect(popupDrift(() => 0.5)).toBe(0)
  })
})
