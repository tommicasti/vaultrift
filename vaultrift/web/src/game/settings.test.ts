import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defaultSettings, lookDelta, onSettings, sanitize, settings, sliderGain, updateSettings } from './settings'

describe('settings', () => {
  const stored = new Map<string, string>()

  beforeEach(() => {
    stored.clear()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => stored.get(key) ?? null,
      setItem: (key: string, value: string) => stored.set(key, value),
    })
    updateSettings(defaultSettings)
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('fall back to defaults for missing or broken values', () => {
    expect(sanitize(null)).toEqual(defaultSettings)
    expect(sanitize({ master: 'loud', sensitivity: 99, invertY: 'yes', shake: -2 })).toEqual({ ...defaultSettings, sensitivity: 2.5, shake: 0 })
  })

  it('are saved and told to listeners', () => {
    const seen: number[] = []
    const stop = onSettings(chosen => seen.push(chosen.shake))
    updateSettings({ shake: 0.5 })
    stop()
    updateSettings({ shake: 0.2 })
    expect(seen).toEqual([0.5])
    expect(settings().shake).toBe(0.2)
    expect(JSON.parse(stored.get('vaultrift.settings') ?? '{}').shake).toBe(0.2)
  })

  it('still reach listeners when the browser refuses to save', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {
        throw new Error('full')
      },
    })
    const seen: number[] = []
    const stop = onSettings(chosen => seen.push(chosen.master))
    updateSettings({ master: 0.3 })
    stop()
    expect(seen).toEqual([0.3])
  })

  it('map volume sliders on a decibel curve', () => {
    expect(sliderGain(0)).toBe(0)
    expect(sliderGain(1)).toBeCloseTo(1)
    expect(sliderGain(0.5)).toBeCloseTo(0.1)
    expect(sliderGain(0.75)).toBeCloseTo(0.316, 2)
  })

  it('scale and flip the mouse look', () => {
    expect(lookDelta(10, 4, { ...defaultSettings, sensitivity: 2 })).toEqual({ x: 20, y: 8 })
    expect(lookDelta(10, 4, { ...defaultSettings, invertY: true })).toEqual({ x: 10, y: -4 })
  })
})
