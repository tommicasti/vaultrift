import type { Color } from 'three'

export interface GroundTile {
  x: number
  y: number
  wx: number
  wy: number
  biome: string
}

export interface GroundRules {
  subdivisions: number
  cell: number
  tintOf: (tile: GroundTile) => Color
  layerOf: Record<string, number>
}

export interface GroundArrays {
  positions: Float32Array
  colors: Float32Array
  uvs: Float32Array
  layers: Float32Array
  pave: Float32Array
  index: Uint32Array
}

const neighbours = [
  [-1, -1],
  [0, -1],
  [-1, 0],
  [0, 0],
] as const

export function buildGroundArrays(tiles: readonly GroundTile[], liquid: readonly GroundTile[], lowered: ReadonlySet<string>, originX: number, originY: number, rules: GroundRules): GroundArrays {
  const { subdivisions, cell, tintOf, layerOf } = rules
  let columns = 0
  let rows = 0
  for (const tile of tiles) {
    columns = Math.max(columns, tile.x + 1)
    rows = Math.max(rows, tile.y + 1)
  }
  for (const tile of liquid) {
    columns = Math.max(columns, tile.x + 1)
    rows = Math.max(rows, tile.y + 1)
  }

  const grid: (GroundTile | undefined)[] = new Array(columns * rows)
  const order: number[] = []
  for (const list of [tiles, liquid])
    for (const tile of list) {
      const at = tile.y * columns + tile.x
      if (grid[at] === undefined) order.push(at)
      grid[at] = tile
    }

  const wetCell = new Uint8Array(columns * rows)
  const tintR = new Float64Array(columns * rows)
  const tintG = new Float64Array(columns * rows)
  const tintB = new Float64Array(columns * rows)
  for (const at of order) {
    const tile = grid[at] as GroundTile
    if (lowered.has(`${tile.x},${tile.y}`)) wetCell[at] = 1
    const tint = tintOf(tile)
    tintR[at] = tint.r
    tintG[at] = tint.g
    tintB[at] = tint.b
  }

  const corners = (columns + 1) * (rows + 1)
  const cornerWet = new Float32Array(corners)
  const cornerColor = new Float64Array(corners * 3)
  const cornerLayers = new Float64Array(corners * 5)
  const layers = [0, 0, 0, 0, 0]
  for (let cy = 0; cy <= rows; cy++)
    for (let cx = 0; cx <= columns; cx++) {
      let wet = 0
      let count = 0
      let r = 0
      let g = 0
      let b = 0
      layers.fill(0)
      for (const [dx, dy] of neighbours) {
        const x = cx + dx
        const y = cy + dy
        if (x < 0 || y < 0 || x >= columns || y >= rows) continue
        const at = y * columns + x
        const tile = grid[at]
        if (!tile) continue
        count++
        if (wetCell[at]) wet++
        r += tintR[at]
        g += tintG[at]
        b += tintB[at]
        if (tile.biome === 'c') {
          const patch = Math.sin(tile.wx * 0.23) * Math.cos(tile.wy * 0.19) + Math.sin((tile.wx + tile.wy) * 0.11)
          const paved = Math.min(1, Math.max(0, patch * 0.9 + 0.35))
          layers[4] += paved
          layers[0] += 1 - paved
        } else layers[layerOf[tile.biome] ?? 0] += 1
      }
      const index = cy * (columns + 1) + cx
      const share = 1 / Math.max(1, count)
      const divisor = Math.max(1, count)
      cornerWet[index] = count > 0 ? wet / count : 0
      cornerColor[index * 3] = r * share
      cornerColor[index * 3 + 1] = g * share
      cornerColor[index * 3 + 2] = b * share
      for (let l = 0; l < 5; l++) cornerLayers[index * 5 + l] = layers[l] / divisor
    }

  const smooth = new Float32Array(corners)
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
  const colors = new Float32Array(width * height * 3)
  const uvs = new Float32Array(width * height * 2)
  const blend = new Float32Array(width * height * 4)
  const pave = new Float32Array(width * height)
  const mixed = [0, 0, 0, 0, 0]
  const weights = [0, 0, 0, 0]
  const near = [0, 0, 0, 0]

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
      const wet = (smooth[i00] * (1 - tx) + smooth[i10] * tx) * (1 - ty) + (smooth[i01] * (1 - tx) + smooth[i11] * tx) * ty
      const depth = Math.min(1, Math.max(0, (wet - 0.12) / 0.55))
      const index = gy * width + gx
      positions[index * 3] = (fx - 0.5) * cell
      positions[index * 3 + 1] = -0.6 * depth * depth * (3 - 2 * depth)
      positions[index * 3 + 2] = (fy - 0.5) * cell
      weights[0] = (1 - tx) * (1 - ty)
      weights[1] = tx * (1 - ty)
      weights[2] = (1 - tx) * ty
      weights[3] = tx * ty
      near[0] = i00
      near[1] = i10
      near[2] = i01
      near[3] = i11
      let r = 0
      let g = 0
      let b = 0
      mixed.fill(0)
      for (let k = 0; k < 4; k++) {
        const corner = near[k]
        r += cornerColor[corner * 3] * weights[k]
        g += cornerColor[corner * 3 + 1] * weights[k]
        b += cornerColor[corner * 3 + 2] * weights[k]
      }
      for (let k = 0; k < 4; k++) for (let l = 0; l < 5; l++) mixed[l] += cornerLayers[near[k] * 5 + l] * weights[k]
      const sandy = Math.min(1, Math.max(0, 1 - Math.abs(wet - 0.3) / 0.22) * 1.2)
      const beach = mixed[1] + mixed[3] > 0.5 ? 0 : sandy
      for (let l = 0; l < 5; l++) mixed[l] = mixed[l] * (1 - beach) + (l === 2 ? beach : 0)
      blend[index * 4] = mixed[0]
      blend[index * 4 + 1] = mixed[1]
      blend[index * 4 + 2] = mixed[2]
      blend[index * 4 + 3] = mixed[3]
      pave[index] = mixed[4]
      r += (1 - r) * beach
      g += (1 - g) * beach
      b += (1 - b) * beach
      if (depth > 0.5) {
        const dim = 1 - (depth - 0.5) * 0.6
        r *= dim
        g *= dim
        b *= dim
      }
      colors[index * 3] = r
      colors[index * 3 + 1] = g
      colors[index * 3 + 2] = b
      uvs[index * 2] = (fx + originX) / 5
      uvs[index * 2 + 1] = (fy + originY) / 5
    }

  const index = new Uint32Array(order.length * subdivisions * subdivisions * 6)
  let written = 0
  for (const at of order) {
    const tileX = at % columns
    const tileY = Math.floor(at / columns)
    for (let sy = 0; sy < subdivisions; sy++)
      for (let sx = 0; sx < subdivisions; sx++) {
        const a = (tileY * subdivisions + sy) * width + tileX * subdivisions + sx
        const b = a + 1
        const c = a + width
        const d = c + 1
        index[written++] = a
        index[written++] = c
        index[written++] = b
        index[written++] = b
        index[written++] = c
        index[written++] = d
      }
  }

  return { positions, colors, uvs, layers: blend, pave, index }
}
