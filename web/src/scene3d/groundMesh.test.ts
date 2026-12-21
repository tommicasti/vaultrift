import { describe, expect, it } from 'vitest'
import { Color } from 'three'
import { buildGroundArrays, type GroundTile } from './groundMesh'

const tints: Record<string, string> = { f: '#5a8a3a', s: '#6a7a4a', d: '#d8c08a', c: '#8a8a8a', n: '#f0f4f8' }
const layerOf: Record<string, number> = { f: 0, s: 1, d: 2, n: 3 }
const hash = (x: number, y: number) => (Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1)
const tintOf = (tile: GroundTile) => new Color(tints[tile.biome] ?? '#ffffff').multiplyScalar(0.92 + hash(tile.wx, tile.wy) * 0.12)
const white = new Color('#ffffff')

function reference(tiles: GroundTile[], liquid: GroundTile[], lowered: Set<string>, originX: number, originY: number, subdivisions: number, cell: number) {
  const cells = new Map<string, GroundTile>()
  for (const tile of [...tiles, ...liquid]) cells.set(`${tile.x},${tile.y}`, tile)
  let columns = 0
  let rows = 0
  for (const tile of cells.values()) {
    columns = Math.max(columns, tile.x + 1)
    rows = Math.max(rows, tile.y + 1)
  }
  const cornerWet = new Float32Array((columns + 1) * (rows + 1))
  const cornerColor: Color[] = []
  const cornerLayers: number[][] = []
  for (let cy = 0; cy <= rows; cy++)
    for (let cx = 0; cx <= columns; cx++) {
      let wet = 0
      let count = 0
      const color = new Color(0, 0, 0)
      const layers = [0, 0, 0, 0, 0]
      for (const [dx, dy] of [
        [-1, -1],
        [0, -1],
        [-1, 0],
        [0, 0],
      ]) {
        const tile = cells.get(`${cx + dx},${cy + dy}`)
        if (!tile) continue
        count++
        if (lowered.has(`${tile.x},${tile.y}`)) wet++
        color.add(tintOf(tile))
        if (tile.biome === 'c') {
          const patch = Math.sin(tile.wx * 0.23) * Math.cos(tile.wy * 0.19) + Math.sin((tile.wx + tile.wy) * 0.11)
          const paved = Math.min(1, Math.max(0, patch * 0.9 + 0.35))
          layers[4] += paved
          layers[0] += 1 - paved
        } else layers[layerOf[tile.biome] ?? 0] += 1
      }
      const index = cy * (columns + 1) + cx
      cornerWet[index] = count > 0 ? wet / count : 0
      cornerColor[index] = color.multiplyScalar(1 / Math.max(1, count))
      cornerLayers[index] = layers.map(layer => layer / Math.max(1, count))
    }
  const smooth = new Float32Array(cornerWet.length)
  for (let cy = 0; cy <= rows; cy++)
    for (let cx = 0; cx <= columns; cx++) {
      let sum = 0
      let count = 0
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const x = cx + dx
          const y = cy + dy
          if (x < 0 || y < 0 || x > columns || y > rows) continue
          const weight = dx === 0 && dy === 0 ? 4 : dx === 0 || dy === 0 ? 2 : 1
          sum += cornerWet[y * (columns + 1) + x] * weight
          count += weight
        }
      smooth[cy * (columns + 1) + cx] = sum / count
    }
  const width = columns * subdivisions + 1
  const height = rows * subdivisions + 1
  const positions = new Float32Array(width * height * 3)
  const shades = new Float32Array(width * height * 3)
  const uvs = new Float32Array(width * height * 2)
  const blend = new Float32Array(width * height * 4)
  const pave = new Float32Array(width * height)
  const sample = new Color()
  for (let gy = 0; gy < height; gy++)
    for (let gx = 0; gx < width; gx++) {
      const fx = gx / subdivisions
      const fy = gy / subdivisions
      const x0 = Math.min(columns - 1, Math.floor(fx))
      const y0 = Math.min(rows - 1, Math.floor(fy))
      const tx = fx - x0
      const ty = fy - y0
      const i00 = y0 * (columns + 1) + x0
      const i10 = i00 + 1
      const i01 = i00 + columns + 1
      const i11 = i01 + 1
      const lerp = (a: number, b: number, c: number, d: number) => (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty
      const wet = lerp(smooth[i00], smooth[i10], smooth[i01], smooth[i11])
      const depth = Math.min(1, Math.max(0, (wet - 0.12) / 0.55))
      const index = gy * width + gx
      positions.set([(fx - 0.5) * cell, -0.6 * depth * depth * (3 - 2 * depth), (fy - 0.5) * cell], index * 3)
      sample.setRGB(0, 0, 0)
      const weights = [(1 - tx) * (1 - ty), tx * (1 - ty), (1 - tx) * ty, tx * ty]
      ;[i00, i10, i01, i11].forEach((corner, k) => {
        sample.r += cornerColor[corner].r * weights[k]
        sample.g += cornerColor[corner].g * weights[k]
        sample.b += cornerColor[corner].b * weights[k]
      })
      const mixed = [0, 0, 0, 0, 0]
      ;[i00, i10, i01, i11].forEach((corner, k) => cornerLayers[corner].forEach((layer, l) => (mixed[l] += layer * weights[k])))
      const sandy = Math.min(1, Math.max(0, 1 - Math.abs(wet - 0.3) / 0.22) * 1.2)
      const beach = mixed[1] + mixed[3] > 0.5 ? 0 : sandy
      mixed.forEach((layer, l) => (mixed[l] = layer * (1 - beach) + (l === 2 ? beach : 0)))
      blend.set(mixed.slice(0, 4), index * 4)
      pave[index] = mixed[4]
      sample.lerp(white, beach)
      if (depth > 0.5) sample.multiplyScalar(1 - (depth - 0.5) * 0.6)
      shades.set([sample.r, sample.g, sample.b], index * 3)
      uvs.set([(fx + originX) / 5, (fy + originY) / 5], index * 2)
    }
  const indices: number[] = []
  for (const tile of cells.values())
    for (let sy = 0; sy < subdivisions; sy++)
      for (let sx = 0; sx < subdivisions; sx++) {
        const gx = tile.x * subdivisions + sx
        const gy = tile.y * subdivisions + sy
        const a = gy * width + gx
        const b = a + 1
        const c = a + width
        const d = c + 1
        indices.push(a, c, b, b, c, d)
      }
  return { positions, colors: shades, uvs, layers: blend, pave, index: indices }
}

function zone(size: number) {
  const biomes = ['f', 's', 'd', 'c', 'n']
  const tiles: GroundTile[] = []
  const liquid: GroundTile[] = []
  const lowered = new Set<string>()
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const wx = x + 120
      const wy = y + 60
      const biome = biomes[Math.floor(hash(Math.floor(x / 7), Math.floor(y / 9)) * biomes.length)]
      const pond = (x - size / 2) ** 2 + (y - size / 3) ** 2 < 30
      if (pond) {
        liquid.push({ x, y, wx, wy, biome })
        lowered.add(`${x},${y}`)
      } else if (hash(x, y) > 0.04) tiles.push({ x, y, wx, wy, biome })
    }
  liquid.push({ ...tiles[5] })
  return { tiles, liquid, lowered }
}

describe('buildGroundArrays', () => {
  it('builds exactly the same ground as the original code, number for number', () => {
    const { tiles, liquid, lowered } = zone(24)
    const fast = buildGroundArrays(tiles, liquid, lowered, 120, 60, { subdivisions: 2, cell: 4, tintOf, layerOf })
    const slow = reference(tiles, liquid, lowered, 120, 60, 2, 4)

    expect(fast.positions).toEqual(slow.positions)
    expect(fast.colors).toEqual(slow.colors)
    expect(fast.uvs).toEqual(slow.uvs)
    expect(fast.layers).toEqual(slow.layers)
    expect(fast.pave).toEqual(slow.pave)
    expect(Array.from(fast.index)).toEqual(slow.index)
  })

  it('is several times faster on a full 60 by 60 zone', () => {
    const { tiles, liquid, lowered } = zone(60)
    const rules = { subdivisions: 2, cell: 4, tintOf, layerOf }
    const time = (run: () => void) => {
      run()
      const start = performance.now()
      for (let round = 0; round < 3; round++) run()
      return (performance.now() - start) / 3
    }
    const fast = time(() => buildGroundArrays(tiles, liquid, lowered, 0, 0, rules))
    const slow = time(() => reference(tiles, liquid, lowered, 0, 0, 2, 4))
    expect(fast * 2).toBeLessThan(slow)
  })
})
