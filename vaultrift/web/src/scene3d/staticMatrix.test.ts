import { describe, expect, it } from 'vitest'
import { Group, Mesh } from 'three'
import { chunkDistance, chunkSpots, chunkUnits, freeze } from './staticMatrix'

describe('chunkSpots', () => {
  it('puts every spot in exactly one chunk, grouped by area', () => {
    const spots = Array.from({ length: 400 }, (_, index) => ({ x: (index * 37) % 240, z: (index * 53) % 240 }))
    const chunks = chunkSpots(spots)
    expect(chunks.reduce((sum, chunk) => sum + chunk.spots.length, 0)).toBe(spots.length)
    expect(chunks).toHaveLength(Math.ceil(240 / chunkUnits) ** 2)
    for (const chunk of chunks)
      for (const spot of chunk.spots) {
        expect(Math.abs(spot.x - chunk.x)).toBeLessThanOrEqual(chunkUnits / 2)
        expect(Math.abs(spot.z - chunk.z)).toBeLessThanOrEqual(chunkUnits / 2)
      }
  })

  it('gives spots far apart their own chunks so the fog can hide them separately', () => {
    const zone = 60 * 4
    const corners = [{ x: 0, z: 0 }, { x: zone - 1, z: 0 }, { x: 0, z: zone - 1 }, { x: zone - 1, z: zone - 1 }]
    expect(chunkSpots(corners)).toHaveLength(4)
    expect(chunkSpots([{ x: 1, z: 1 }, { x: 2, z: 3 }])).toHaveLength(1)
  })

  it('measures distance from the edge of the chunk, in world space', () => {
    const [chunk] = chunkSpots([{ x: 10, z: 10 }])
    expect(chunkDistance(chunk, 0, 0, chunk.x, chunk.z)).toBeLessThan(0)
    expect(chunkDistance(chunk, 1000, 0, chunk.x, chunk.z)).toBeGreaterThan(900)
  })
})

describe('freeze', () => {
  it('stops automatic matrix updates but keeps the world position right', () => {
    const parent = new Group()
    parent.position.set(100, 0, 50)
    parent.updateMatrixWorld()
    const mesh = new Mesh()
    mesh.position.set(2, 0, 3)
    parent.add(mesh)

    freeze(mesh)

    expect(mesh.matrixAutoUpdate).toBe(false)
    expect(mesh.matrixWorld.elements[12]).toBe(102)
    expect(mesh.matrixWorld.elements[14]).toBe(53)

    parent.position.set(0, 0, 0)
    parent.updateMatrix()
    parent.updateMatrixWorld(true)
    expect(mesh.matrixWorld.elements[12]).toBe(2)
  })
})
