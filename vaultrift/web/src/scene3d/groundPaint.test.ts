import { describe, expect, it } from 'vitest'
import { groundStyle, pixelsPerTile, rgba, seeded } from './groundPaint'
import { biomeIds } from './models'

describe('groundPaint', () => {
  it('gives every biome its own ground', () => {
    for (const biome of biomeIds) expect(groundStyle(biome), biome).toBeDefined()
    expect(groundStyle('nowhere')).toBeUndefined()
  })

  it('paints the same tile the same way every time', () => {
    const first = seeded(4, 9)
    const second = seeded(4, 9)
    const other = seeded(5, 9)
    const run = (random: () => number) => [random(), random(), random()]

    expect(run(first)).toEqual(run(second))
    expect(run(seeded(4, 9))).not.toEqual(run(other))
  })

  it('keeps the ground texture within the size a phone can hold', () => {
    expect(pixelsPerTile(20, 20)).toBe(40)
    expect(pixelsPerTile(120, 40) * 120).toBeLessThanOrEqual(2048)
    expect(pixelsPerTile(1000, 1000)).toBe(8)
  })

  it('writes colours with a clamped alpha', () => {
    expect(rgba('#ff8000', 0.5)).toBe('rgba(255,128,0,0.5)')
    expect(rgba('#000000', 2)).toBe('rgba(0,0,0,1)')
  })
})
