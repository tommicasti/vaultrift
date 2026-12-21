import { describe, expect, it } from 'vitest'
import { ambienceFor, duckFloor, duckLevel, nextCallSeconds, sprintStride, strideFor, surfaceFor, vary, walkOn, walkStride } from './soundscape'

describe('footsteps', () => {
  it('follow the ground under the hero', () => {
    expect(surfaceFor('.', 'forest', false)).toBe('grass')
    expect(surfaceFor('.', 'swamp', false)).toBe('mud')
    expect(surfaceFor('.', 'snow', false)).toBe('snow')
    expect(surfaceFor('.', 'desert', false)).toBe('sand')
    expect(surfaceFor('.', 'volcano', false)).toBe('ash')
    expect(surfaceFor('.', 'castle', false)).toBe('stone')
    expect(surfaceFor('~', 'desert', false)).toBe('water')
    expect(surfaceFor('.', 'forest', true)).toBe('stone')
    expect(surfaceFor(undefined, 'unknown', false)).toBe('grass')
  })

  it('fall once per stride of real walking', () => {
    let walked = 0
    let steps = 0
    for (let frame = 0; frame < 100; frame++) {
      const next = walkOn(walked, 0.1, walkStride)
      walked = next.walked
      if (next.step) steps++
    }
    expect(steps).toBe(Math.floor(10 / walkStride))
  })

  it('ignore the jump of a zone crossing or a teleport', () => {
    expect(walkOn(1, 60, walkStride)).toEqual({ walked: 0, step: false })
    expect(walkOn(1, Number.NaN, walkStride)).toEqual({ walked: 0, step: false })
  })

  it('do not machine-gun after a long frame', () => {
    expect(walkOn(0, 1.9, 0.5)).toEqual({ walked: 0.5, step: true })
  })

  it('come further apart when running', () => {
    expect(strideFor(false)).toBe(walkStride)
    expect(strideFor(true)).toBe(sprintStride)
    expect(sprintStride).toBeGreaterThan(walkStride)
  })
})

describe('ambience', () => {
  it('changes with biome, time of day and being underground', () => {
    const keys = new Set(['forest', 'swamp', 'snow', 'desert', 'volcano', 'castle'].flatMap(biome => [ambienceFor(biome, false, false).key, ambienceFor(biome, true, false).key]))
    expect(keys.size).toBe(12)
    expect(ambienceFor('forest', false, true).key).toBe('indoor')
    expect(ambienceFor('volcano', true, true).key).toBe('indoor')
  })

  it('has birds by day and crickets by night in the forest', () => {
    expect(ambienceFor('forest', false, false).calls.map(call => call.kind)).toEqual(['bird'])
    expect(ambienceFor('forest', true, false).calls.map(call => call.kind)).toContain('cricket')
  })

  it('keeps every level quiet enough to sit under the effects', () => {
    for (const biome of ['forest', 'swamp', 'snow', 'desert', 'volcano', 'castle'])
      for (const night of [false, true]) {
        const recipe = ambienceFor(biome, night, false)
        expect(recipe.wind.level).toBeLessThanOrEqual(0.2)
        for (const call of recipe.calls) {
          expect(call.level).toBeLessThanOrEqual(0.25)
          expect(call.minSeconds).toBeLessThan(call.maxSeconds)
        }
      }
  })

  it('changes with the weather but stays calm indoors', () => {
    const rain = ambienceFor('forest', false, false, 'Rain')
    expect(rain.key).toBe('forest-day-rain')
    expect(rain.rain?.level).toBeGreaterThan(0)
    expect(rain.calls.map(call => call.kind)).not.toContain('bird')
    expect(ambienceFor('desert', false, false, 'Sandstorm').wind.level).toBeGreaterThan(ambienceFor('desert', false, false).wind.level)
    expect(ambienceFor('forest', false, true, 'Rain').key).toBe('indoor')
    expect(ambienceFor('forest', false, false, 'Clear')).toEqual(ambienceFor('forest', false, false))
    for (const weather of ['Rain', 'Snow', 'Sandstorm', 'Ashfall']) expect(ambienceFor('volcano', true, false, weather).wind.level).toBeLessThanOrEqual(0.2)
  })

  it('dips under a fight and comes back', () => {
    expect(duckLevel(0)).toBe(1)
    expect(duckLevel(60)).toBeCloseTo(1 - (1 - duckFloor) / 2)
    expect(duckLevel(300)).toBe(duckFloor)
    expect(duckLevel(1620)).toBeCloseTo(duckFloor + (1 - duckFloor) / 2)
    expect(duckLevel(5000)).toBe(1)
    expect(duckLevel(Infinity)).toBe(1)
    expect(duckLevel(-10)).toBe(1)
  })

  it('spaces random calls within their window', () => {
    const call = { minSeconds: 2, maxSeconds: 6 }
    expect(nextCallSeconds(call, () => 0)).toBe(2)
    expect(nextCallSeconds(call, () => 1)).toBe(6)
  })
})

describe('variation', () => {
  it('nudges pitch and loudness a little so repeats do not sound like a machine gun', () => {
    expect(vary(() => 0)).toEqual({ pitch: 0.94, gain: 0.88 })
    const high = vary(() => 1)
    expect(high.pitch).toBeCloseTo(1.06)
    expect(high.gain).toBeCloseTo(1.12)
  })
})
