import type { Object3D } from 'three'

export interface Spot2 {
  x: number
  z: number
}

export interface SpotChunk<T extends Spot2> {
  key: string
  spots: T[]
  x: number
  z: number
  radius: number
}

export const chunkUnits = 64

export function freeze(object: Object3D): void {
  object.updateMatrix()
  object.matrixAutoUpdate = false
  object.updateMatrixWorld()
}

export function chunkSpots<T extends Spot2>(spots: readonly T[], size = chunkUnits): SpotChunk<T>[] {
  const groups = new Map<string, T[]>()
  for (const spot of spots) {
    const key = `${Math.floor(spot.x / size)},${Math.floor(spot.z / size)}`
    const group = groups.get(key)
    if (group) group.push(spot)
    else groups.set(key, [spot])
  }
  return [...groups].map(([key, group]) => {
    const [cx, cz] = key.split(',').map(Number)
    return { key, spots: group, x: (cx + 0.5) * size, z: (cz + 0.5) * size, radius: size * Math.SQRT1_2 }
  })
}

export function chunkDistance(chunk: { x: number; z: number; radius: number }, worldX: number, worldZ: number, cameraX: number, cameraZ: number): number {
  const dx = cameraX - worldX - chunk.x
  const dz = cameraZ - worldZ - chunk.z
  return Math.sqrt(dx * dx + dz * dz) - chunk.radius
}
