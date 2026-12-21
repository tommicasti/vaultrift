import { describe, expect, it } from 'vitest'
import { atmosphereFor, blinkAt, nextWetness } from './atmosphereRules'

const kinds = (input: Parameters<typeof atmosphereFor>[0]) => atmosphereFor(input).map(layer => layer.kind)

describe('atmosphere', () => {
  it('lights fireflies on clear forest and swamp nights only', () => {
    expect(kinds({ biome: 'forest', night: true, weather: 'Clear', indoor: false })).toEqual(['fireflies'])
    expect(kinds({ biome: 'swamp', night: true, weather: null, indoor: false })).toEqual(['fireflies'])
    expect(kinds({ biome: 'forest', night: true, weather: 'Rain', indoor: false })).toEqual([])
    expect(kinds({ biome: 'snow', night: true, weather: 'Clear', indoor: false })).toEqual([])
  })

  it('shows dust in the light by clear day and nothing indoors', () => {
    expect(kinds({ biome: 'desert', night: false, weather: 'Clear', indoor: false })).toEqual(['dust'])
    expect(kinds({ biome: 'desert', night: false, weather: 'Sandstorm', indoor: false })).toEqual([])
    expect(kinds({ biome: 'forest', night: false, weather: 'Clear', indoor: true })).toEqual([])
  })

  it('makes the volcano shimmer unless rain or snow cools it', () => {
    expect(kinds({ biome: 'volcano', night: true, weather: 'Ashfall', indoor: false })).toEqual(['heat'])
    expect(kinds({ biome: 'volcano', night: false, weather: 'Rain', indoor: false })).toEqual([])
  })

  it('blinks between dark and full', () => {
    const samples = Array.from({ length: 200 }, (_, index) => blinkAt(index * 0.05, 0.3, 1.6))
    expect(Math.min(...samples)).toBe(0)
    expect(Math.max(...samples)).toBeGreaterThan(0.95)
    expect(blinkAt(3, 0.2, 0)).toBe(1)
  })

  it('soaks the ground in about 20 s of rain and dries it slower', () => {
    let wet = 0
    for (let second = 0; second < 20; second++) wet = nextWetness(wet, 'Rain', 1)
    expect(wet).toBeCloseTo(1)
    expect(nextWetness(1, 'Rain', 5)).toBe(1)

    for (let second = 0; second < 20; second++) wet = nextWetness(wet, 'Clear', 1)
    expect(wet).toBeGreaterThan(0.7)
    for (let second = 0; second < 60; second++) wet = nextWetness(wet, 'Clear', 1)
    expect(wet).toBe(0)
  })
})
