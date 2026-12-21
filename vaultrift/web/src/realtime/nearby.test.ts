import { describe, expect, it } from 'vitest'
import { FrameBuffer } from './interpolation'
import { isNearby, nearbyId, nearbyOrigin, remapNearby } from './nearby'

describe('nearby monster ids', () => {
  it('match the server encoding', () => {
    expect(nearbyId(-1, -1, 7)).toBe(-100_000_007)
    expect(nearbyId(1, 0, 12)).toBe(-600_000_012)
    expect(nearbyId(1, 1, 3)).toBe(-900_000_003)
  })

  it('round trip through the origin', () => {
    for (const dx of [-1, 0, 1])
      for (const dy of [-1, 0, 1]) {
        if (dx === 0 && dy === 0) continue
        for (const local of [4321, 1_152_000, 2_401_999]) {
          const id = nearbyId(dx, dy, local)
          expect(isNearby(id)).toBe(true)
          expect(nearbyOrigin(id)).toEqual({ dx, dy, id: local })
        }
      }
    expect(nearbyOrigin(55)).toEqual({ dx: 0, dy: 0, id: 55 })
  })

  it('follow the hero into the next zone', () => {
    expect(remapNearby(nearbyId(1, 0, 9), 1, 0)).toBe(9)
    expect(remapNearby(9, 1, 0)).toBe(nearbyId(-1, 0, 9))
    expect(remapNearby(nearbyId(1, 1, 9), 1, 0)).toBe(nearbyId(0, 1, 9))
    expect(remapNearby(nearbyId(-1, 0, 9), 1, 0)).toBeNull()
  })
})

describe('crossing with nearby monsters', () => {
  it('keeps the history of a monster under its new id', () => {
    const buffer = new FrameBuffer<{ id: number; x: number; y: number; moving: boolean }>()
    const north = nearbyId(0, -1, 1_152_003)
    buffer.push(1, [{ id: north, x: 20, y: -10, moving: false }, { id: 7, x: 30, y: 30, moving: false }], 1000)
    buffer.shift(0, 60, id => remapNearby(id, 0, -1))
    const items = buffer.latest()!.items
    expect(items.get(1_152_003)).toEqual({ id: 1_152_003, x: 20, y: 50, moving: false })
    expect(items.get(nearbyId(0, 1, 7))).toEqual({ id: nearbyId(0, 1, 7), x: 30, y: 90, moving: false })
    expect(items.has(north)).toBe(false)
  })
})

