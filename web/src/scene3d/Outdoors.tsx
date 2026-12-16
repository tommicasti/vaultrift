import { memo, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { BoxGeometry, BufferAttribute, DataTexture, NearestFilter, RedFormat, BufferGeometry, Color, type InstancedMesh, Object3D } from 'three'
import type { LiveFeature, LiveSite } from '../realtime/types'
import { PartInstances } from './Decor'
import { PaintedFlora, PaintedKitInstances } from './Painted'
import { GrassField, type GrassLook, type GrassSpot } from './Grass'
import { floraGeometry, wallStone, type FloraKind } from './flora'
import { outlineMaterial } from './paintedMaterials'
import { groundMaterial, groundTint, layerOf, stoneTexture } from './groundTextures'
import { Features } from './Features'
import { FlameWall } from './FlameWall'
import { brokenColumn, cactus, hash, iceSpike, lily, magmaRock, reeds, rubble, sandstone, snowdrift, toadstool, type DecorType, type Part, type Spot } from './decorParts'
import { useKit, type KitPiece } from './kit'
import { cell, modelUrls } from './models'
import { FloatingCrystal, Glow, Piece } from './Scene3D'

const waterColors: Record<string, string> = { f: '#4a96c0', s: '#3e8478', n: '#a8d0f0', c: '#5a86a8', d: '#3ab0c8', v: '#3a2020' }

const cliffColors: Record<string, string> = { f: '#a49c8c', s: '#8c8a76', n: '#dedcec', c: '#aaa69c', d: '#dcc08e', v: '#56403e' }

interface Look {
  kit: string
  scale: number
  tint?: string
}

const treeLooks: Record<string, Look[]> = {
  f: [
    { kit: 'tree', scale: 1.05 },
    { kit: 'tree', scale: 0.9 },
    { kit: 'bush', scale: 1.1 },
  ],
  s: [
    { kit: 'dead-tree', scale: 1.3, tint: '#5a4a32' },
    { kit: 'dead-tree-tall', scale: 0.85, tint: '#4a3e2a' },
  ],
  n: [
    { kit: 'pine', scale: 1.0 },
    { kit: 'pine', scale: 0.85 },
  ],
  c: [{ kit: 'dead-tree', scale: 1.2, tint: '#4a4038' }],
  d: [{ kit: 'dead-tree', scale: 1.2, tint: '#7a5a3e' }],
  v: [{ kit: 'dead-tree', scale: 1.2, tint: '#2c2220' }],
}

const rockLooks: Record<string, Look[]> = {
  f: [
    { kit: 'rock-mossy', scale: 1.6 },
    { kit: 'boulder', scale: 1.1 },
  ],
  s: [
    { kit: 'boulder', scale: 1.1, tint: '#6a705a' },
    { kit: 'rock-mossy', scale: 1.5 },
  ],
  n: [{ kit: 'boulder', scale: 1.2, tint: '#e6eef6' }],
  c: [
    { kit: 'boulder', scale: 1.2 },
    { kit: 'stones', scale: 1.4 },
    { kit: 'pillar', scale: 1.0, tint: '#a8a49a' },
  ],
  d: [
    { kit: 'spire', scale: 0.9, tint: '#e8c088' },
    { kit: 'rock', scale: 1.6, tint: '#d8b070' },
  ],
  v: [
    { kit: 'crag', scale: 0.65, tint: '#3a2c2a' },
    { kit: 'spire', scale: 0.9, tint: '#4a3836' },
  ],
}

function looksFor(resource: string | undefined, biome: string, x: number, y: number): [string, Look[]] {
  const tree = resource === 't' || (resource === undefined && hash(x, y, 20) < 0.7)
  return tree ? ['t', treeLooks[biome] ?? treeLooks.f] : ['r', rockLooks[biome] ?? rockLooks.f]
}

const scatterLooks: Record<string, DecorType[]> = {
  f: [toadstool],
  s: [reeds, lily],
  n: [snowdrift, iceSpike],
  c: [rubble, brokenColumn],
  d: [sandstone, cactus],
  v: [magmaRock],
}

const grassLooks: Record<string, Look | undefined> = {
  f: { kit: 'grass-tuft', scale: 1.5 },
  s: { kit: 'grass-tuft', scale: 1.4, tint: '#6a7a3a' },
  c: { kit: 'grass-tuft', scale: 1.3, tint: '#7a8a5a' },
}

const floraVariants = 3

const floraProps: Record<string, { chance: number; kinds: FloraKind[] } | undefined> = {
  f: { chance: 0.09, kinds: ['bush', 'fern', 'fern', 'berryBush', 'toadstool', 'stump', 'flowers', 'flowers'] },
  s: { chance: 0.09, kinds: ['fern', 'reeds', 'reeds', 'toadstool', 'stump', 'berryBush'] },
  n: { chance: 0.11, kinds: ['drift', 'drift', 'iceCrystal', 'frostBush', 'snowBoulder'] },
  c: { chance: 0.05, kinds: ['bush', 'boulder', 'flowers', 'stump'] },
  d: { chance: 0.05, kinds: ['cactus', 'boulder', 'deadShrub'] },
  v: { chance: 0.1, kinds: ['obsidianSpike', 'ventRock', 'deadShrub', 'deadShrub', 'basalt'] },
}

const meadowLooks: Record<string, { density: number; look: GrassLook } | undefined> = {
  f: { density: 9, look: { base: '#4a8a3e', tip: '#cce870', height: 0.6 } },
  s: { density: 8, look: { base: '#4a6a44', tip: '#b8c070', height: 0.75 } },
  c: { density: 4, look: { base: '#5a6a4e', tip: '#b8bc8a', height: 0.5 } },
  d: { density: 1, look: { base: '#b08a4a', tip: '#f0dc9a', height: 0.45 } },
  n: { density: 2, look: { base: '#8a92b8', tip: '#f4f6ff', height: 0.35 } },
  v: { density: 2, look: { base: '#2a1a1e', tip: '#ff8a3a', height: 0.4 } },
}

const floraTrees: Record<string, FloraKind[] | undefined> = {
  f: ['oak', 'oak', 'birch', 'pine'],
  s: ['willow', 'deadTree', 'oak'],
  n: ['snowPine', 'snowPine', 'deadTree'],
  c: ['deadTree', 'oak'],
  d: ['palm', 'cactus'],
  v: ['charred'],
}

const floraRocks: Record<string, FloraKind[] | undefined> = {
  f: ['mossBoulder', 'boulder'],
  s: ['mossBoulder'],
  n: ['snowBoulder', 'iceCrystal'],
  c: ['boulder', 'mossBoulder'],
  d: ['spire', 'spire', 'boulder'],
  v: ['basalt', 'obsidianSpike'],
}

const scatterChance = 0.05
const grassChance = 0.14
const wallHeight = 2.4

interface OutdoorsProps {
  map: string[]
  biomes: string[]
  sites: LiveSite[]
  night: boolean
  resources?: string[] | null
  features?: LiveFeature[] | null
  originX?: number
  originY?: number
}

interface MeadowSpot extends GrassSpot {
  tx: number
  ty: number
}

const grassChunk = 12
const grassReach = 110

interface Tile {
  x: number
  y: number
  wx: number
  wy: number
  biome: string
}

const dummy = new Object3D()

export const Outdoors = memo(function Outdoors({ map, biomes, sites, night, resources, features, originX = 0, originY = 0 }: OutdoorsProps) {
  const kit = useKit(modelUrls.props)
  const dungeon = useKit(modelUrls.dungeon)

  const layout = useMemo(() => {
    const ground: Tile[] = []
    const water: Tile[] = []
    const lava: Tile[] = []
    const veil: Tile[] = []
    const walls: Tile[] = []
    const obstacles = new Map<string, Spot[]>()
    const scatter = new Map<DecorType, Spot[]>()
    const grass = new Map<string, Spot[]>()
    const flora = new Map<string, Spot[]>()
    const meadow = new Map<string, MeadowSpot[]>()
    const siteTiles = new Set(sites.map(site => `${site.x},${site.y}`))
    const propTiles = new Set((features ?? []).flatMap(feature => feature.props.map(prop => `${prop.x},${prop.y}`)))

    const push = <K,>(bucket: Map<K, Spot[]>, key: K, spot: Spot) => {
      const list = bucket.get(key)
      if (list) list.push(spot)
      else bucket.set(key, [spot])
    }

    map.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const symbol = row[x]
        const biome = biomes[y]?.[x] ?? 'f'
        const wx = x + originX
        const wy = y + originY
        const tile = { x, y, wx, wy, biome }
        const jitter = (salt: number) => (hash(wx, wy, salt) - 0.5) * cell * 0.35

        if (symbol === '#') {
          if (propTiles.has(`${x},${y}`)) ground.push(tile)
          else walls.push(tile)
          continue
        }
        if (symbol === '~') {
          water.push(tile)
          continue
        }
        if (symbol === 'L') {
          lava.push(tile)
          continue
        }

        ground.push(tile)

        if (symbol === 'F') {
          veil.push(tile)
          continue
        }

        if (symbol === 'B' || symbol === 'D') continue

        if (symbol === 'o') {
          const tree = resources?.[y]?.[x] === 't' || (resources?.[y]?.[x] === undefined && hash(wx, wy, 20) < 0.7)
          const kinds = (tree ? floraTrees : floraRocks)[biome]
          if (kinds) {
            const kind = kinds[Math.floor(hash(wx, wy, 21) * kinds.length)]
            push(flora, `${kind}:${Math.floor(hash(wx, wy, 26) * floraVariants)}`, {
              x: x * cell,
              z: y * cell,
              rotation: hash(wx, wy, 24) * Math.PI * 2,
              scale: (tree ? 2.0 : 1.15) * (0.85 + hash(wx, wy, 25) * 0.35),
            })
            continue
          }
          const [node, looks] = looksFor(resources?.[y]?.[x], biome, wx, wy)
          const index = Math.floor(hash(wx, wy, 21) * looks.length)
          const look = looks[index]
          push(obstacles, `${node}:${biome}:${index}`, {
            x: x * cell + jitter(22),
            z: y * cell + jitter(23),
            rotation: hash(wx, wy, 24) * Math.PI * 2,
            scale: look.scale * (0.85 + hash(wx, wy, 25) * 0.35),
          })
          continue
        }

        if (siteTiles.has(`${x},${y}`)) continue

        const sward = meadowLooks[biome]
        const shore = [map[y - 1]?.[x], map[y + 1]?.[x], row[x - 1], row[x + 1]].some(near => near === '~' || near === 'L')
        const paved = biome === 'c' && Math.sin(wx * 0.23) * Math.cos(wy * 0.19) + Math.sin((wx + wy) * 0.11) > 0.1
        if (sward && symbol === '.' && !shore && !paved) {
          const list = meadow.get(biome) ?? []
          meadow.set(biome, list)
          for (let tuft = 0; tuft < sward.density; tuft++)
            if (hash(wx * 7 + tuft, wy, 81) < 0.92)
              list.push({
                x: (x + hash(wx, wy * 5 + tuft, 82) - 0.5) * cell,
                z: (y + hash(wx * 5 + tuft, wy, 83) - 0.5) * cell,
                scale: 0.75 + hash(wx + tuft, wy, 84) * 0.6,
                turn: hash(wx, wy + tuft, 85) * Math.PI * 2,
                tx: x,
                ty: y,
              })
        }

        const props = floraProps[biome]
        if (props && hash(wx, wy, 91) < props.chance && symbol === '.') {
          const kind = props.kinds[Math.floor(hash(wx, wy, 92) * props.kinds.length)]
          push(flora, `${kind}:${Math.floor(hash(wx, wy, 93) * floraVariants)}`, {
            x: x * cell + jitter(94),
            z: y * cell + jitter(95),
            rotation: hash(wx, wy, 96) * Math.PI * 2,
            scale: 0.7 + hash(wx, wy, 97) * 0.6,
          })
          continue
        }

        const roll = hash(wx, wy, 31)
        if (roll < scatterChance) {
          const looks = scatterLooks[biome] ?? []
          if (looks.length > 0)
            push(scatter, looks[Math.floor(hash(wx, wy, 32) * looks.length)], {
              x: x * cell + jitter(33),
              z: y * cell + jitter(34),
              rotation: hash(wx, wy, 35) * Math.PI * 2,
              scale: 1.3 + hash(wx, wy, 36) * 0.7,
            })
        } else if (roll < scatterChance + grassChance && grassLooks[biome] && !meadowLooks[biome]) {
          push(grass, biome, {
            x: x * cell + jitter(37),
            z: y * cell + jitter(38),
            rotation: hash(wx, wy, 39) * Math.PI * 2,
            scale: (grassLooks[biome]?.scale ?? 1) * (0.8 + hash(wx, wy, 40) * 0.5),
          })
        }
      }
    })

    const lowered = new Set([...water, ...lava].map(tile => `${tile.x},${tile.y}`))
    const liquid = [...water, ...lava]
    const floor = [...ground, ...walls]
    return { ground, water, lava, veil, walls, obstacles, scatter, grass, lowered, liquid, floor, flora, meadow }
  }, [map, biomes, sites, resources, features, originX, originY])

  const meadowChunks = useMemo(() => {
    const chunks = new Map<string, { biome: string; spots: MeadowSpot[] }>()
    for (const [biome, spots] of layout.meadow)
      for (const spot of spots) {
        const key = `${biome}:${Math.floor(spot.tx / grassChunk)},${Math.floor(spot.ty / grassChunk)}`
        const chunk = chunks.get(key)
        if (chunk) chunk.spots.push(spot)
        else chunks.set(key, { biome, spots: [spot] })
      }
    return [...chunks]
  }, [layout.meadow])

  return (
    <>
      <PaintedGround tiles={layout.floor} liquid={layout.liquid} lowered={layout.lowered} originX={originX} originY={originY} />
      {meadowChunks.map(([key, { biome, spots }]) => {
        const sward = meadowLooks[biome]
        return sward ? <GrassField key={key} look={sward.look} spots={spots} night={night} reach={grassReach} /> : null
      })}
      <TileInstances tiles={layout.water} height={-0.16} colorOf={waterColorOf} roughness={0.15} spread={2.2} />
      <TileInstances tiles={layout.lava} height={-0.16} colorOf={lavaColorOf} emissive="#ff4a10" spread={2.2} />
      <Walls tiles={layout.walls.filter(tile => tile.biome !== 'c')} />
      <CastleWalls tiles={layout.walls.filter(tile => tile.biome === 'c')} />
      <Veil tiles={layout.veil} />
      {[...layout.obstacles].map(([key, spots]) => {
        const [node, biome, index] = key.split(':')
        const look = ((node === 't' ? treeLooks : rockLooks)[biome] ?? (node === 't' ? treeLooks : rockLooks).f)[Number(index)]
        const piece = kit[look.kit]
        return piece ? <PaintedKitInstances key={key} piece={piece} tint={look.tint && night ? darker(look.tint) : look.tint} spots={spots} outline={node === 't' ? 0.05 : 0.04} /> : null
      })}
      {[...layout.grass].map(([biome, spots]) => {
        const look = grassLooks[biome]
        const piece = look ? kit[look.kit] : undefined
        return piece && look ? <PaintedKitInstances key={`grass-${biome}`} piece={piece} tint={look.tint} spots={spots} outline={0.02} /> : null
      })}
      {[...layout.scatter].map(([type, spots], typeIndex) =>
        Array.isArray(type) ? (type as Part[]).map((part, partIndex) => <PartInstances key={`scatter-${typeIndex}-${partIndex}`} part={part} spots={spots} painted />) : null,
      )}
      {[...layout.flora].map(([key, spots]) => {
        const [kind, variant] = key.split(':')
        return <PaintedFlora key={`flora-${key}`} geometry={floraGeometry(kind as FloraKind, Number(variant))} spots={spots} night={night} />
      })}
      {features && features.length > 0 && <Features features={features} night={night} originX={originX} originY={originY} />}
      {sites.map(site => (
        <Site key={`${site.kind}-${site.x}-${site.y}`} site={site} kit={kit} dungeon={dungeon} />
      ))}
    </>
  )
})

let wallRampTexture: DataTexture | null = null

function wallRamp(): DataTexture {
  if (wallRampTexture) return wallRampTexture
  wallRampTexture = new DataTexture(new Uint8Array([90, 160, 220, 255]), 4, 1, RedFormat)
  wallRampTexture.minFilter = NearestFilter
  wallRampTexture.magFilter = NearestFilter
  wallRampTexture.needsUpdate = true
  return wallRampTexture
}

const shoreColors: Record<string, string> = { f: '#d8c896', s: '#8a7a5a', n: '#e4e8f4', c: '#b8ac90', d: '#f2dca8', v: '#2a1a1a' }
const subdivisions = 2

function PaintedGround({ tiles, liquid, lowered, originX, originY }: { tiles: Tile[]; liquid: Tile[]; lowered: Set<string>; originX: number; originY: number }) {
  const geometry = useMemo(() => {
    const cells = new Map<string, Tile>()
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
    const cornerShore: Color[] = []
    for (let cy = 0; cy <= rows; cy++)
      for (let cx = 0; cx <= columns; cx++) {
        let wet = 0
        let count = 0
        const color = new Color(0, 0, 0)
        const shore = new Color(0, 0, 0)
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
          color.add(groundTintOf(tile))
          if (tile.biome === 'c') {
            const patch = Math.sin(tile.wx * 0.23) * Math.cos(tile.wy * 0.19) + Math.sin((tile.wx + tile.wy) * 0.11)
            const paved = Math.min(1, Math.max(0, patch * 0.9 + 0.35))
            layers[4] += paved
            layers[0] += 1 - paved
          } else layers[layerOf[tile.biome] ?? 0] += 1
          shore.add(shoreColorOf(tile.biome))
        }
        const index = cy * (columns + 1) + cx
        cornerWet[index] = count > 0 ? wet / count : 0
        cornerColor[index] = color.multiplyScalar(1 / Math.max(1, count))
        cornerLayers[index] = layers.map(layer => layer / Math.max(1, count))
        cornerShore[index] = shore.multiplyScalar(1 / Math.max(1, count))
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
    const shoreTint = new Color()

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
        shoreTint.setRGB(0, 0, 0)
        const weights = [(1 - tx) * (1 - ty), tx * (1 - ty), (1 - tx) * ty, tx * ty]
        ;[i00, i10, i01, i11].forEach((corner, k) => {
          sample.r += cornerColor[corner].r * weights[k]
          sample.g += cornerColor[corner].g * weights[k]
          sample.b += cornerColor[corner].b * weights[k]
          shoreTint.r += cornerShore[corner].r * weights[k]
          shoreTint.g += cornerShore[corner].g * weights[k]
          shoreTint.b += cornerShore[corner].b * weights[k]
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

    const built = new BufferGeometry()
    built.setAttribute('position', new BufferAttribute(positions, 3))
    built.setAttribute('color', new BufferAttribute(shades, 3))
    built.setAttribute('uv', new BufferAttribute(uvs, 2))
    built.setAttribute('layers', new BufferAttribute(blend, 4))
    built.setAttribute('pave', new BufferAttribute(pave, 1))
    built.setIndex(indices)
    built.computeVertexNormals()
    built.computeBoundingSphere()
    return built
  }, [tiles, liquid, lowered, originX, originY])

  useEffect(() => () => geometry.dispose(), [geometry])

  if (tiles.length === 0 && liquid.length === 0) return null

  return (
    <mesh geometry={geometry} material={groundMaterial()} receiveShadow />
  )
}

const white = new Color('#ffffff')
const shoreCache = new Map<string, Color>()

function shoreColorOf(biome: string): Color {
  const known = shoreCache.get(biome)
  if (known) return known
  const made = new Color(shoreColors[biome] ?? shoreColors.f)
  shoreCache.set(biome, made)
  return made
}

function groundTintOf(tile: Tile): Color {
  return new Color(groundTint[tile.biome] ?? '#ffffff').multiplyScalar(0.92 + hash(tile.wx, tile.wy, 11) * 0.12)
}

function waterColorOf(tile: Tile): Color {
  return new Color(waterColors[tile.biome] ?? waterColors.f)
}

function lavaColorOf(): Color {
  return new Color('#ff5a1a')
}

function darker(tint: string): string {
  return `#${new Color(tint).multiplyScalar(0.8).getHexString()}`
}

interface TileInstancesProps {
  tiles: Tile[]
  height: number
  colorOf: (tile: Tile) => Color
  roughness?: number
  emissive?: string
  spread?: number
}

function TileInstances({ tiles, height, colorOf, roughness = 0.95, emissive, spread = 1 }: TileInstancesProps) {
  const ref = useRef<InstancedMesh>(null)

  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    tiles.forEach((tile, index) => {
      dummy.position.set(tile.x * cell, height, tile.y * cell)
      dummy.rotation.set(-Math.PI / 2, 0, 0)
      dummy.scale.set(spread, spread, 1)
      dummy.updateMatrix()
      mesh.setMatrixAt(index, dummy.matrix)
      mesh.setColorAt(index, colorOf(tile))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [tiles, height, colorOf, spread])

  if (tiles.length === 0) return null

  return (
    <instancedMesh key={tiles.length} ref={ref} args={[undefined, undefined, tiles.length]} receiveShadow>
      <planeGeometry args={[cell, cell]} />
      <meshStandardMaterial roughness={roughness} emissive={emissive ?? '#000000'} emissiveIntensity={emissive ? 0.9 : 0} />
    </instancedMesh>
  )
}

function Walls({ tiles }: { tiles: Tile[] }) {
  const ref = useRef<InstancedMesh>(null)

  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    tiles.forEach((tile, index) => {
      const tall = wallHeight * (0.75 + hash(tile.wx, tile.wy, 51) * 0.5)
      dummy.position.set(tile.x * cell, tall / 2, tile.y * cell)
      dummy.rotation.set(0, (hash(tile.wx, tile.wy, 52) - 0.5) * 0.2, 0)
      dummy.scale.set(cell * 1.12, tall * 0.85, cell * 1.12)
      dummy.updateMatrix()
      mesh.setMatrixAt(index, dummy.matrix)
      mesh.setColorAt(index, new Color(cliffColors[tile.biome] ?? cliffColors.f).multiplyScalar(0.85 + hash(tile.wx, tile.wy, 53) * 0.3))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [tiles])

  if (tiles.length === 0) return null

  return (
    <instancedMesh key={tiles.length} ref={ref} args={[wallStone(), undefined, tiles.length]} castShadow receiveShadow>
      <meshToonMaterial map={stoneTexture()} gradientMap={wallRamp()} color="#ffffff" emissive="#3a3444" />
    </instancedMesh>
  )
}

const castleBlock = new BoxGeometry(1, 1, 1)
const merlon = new BoxGeometry(1, 1, 1)

function CastleWalls({ tiles }: { tiles: Tile[] }) {
  const body = useRef<InstancedMesh>(null)
  const top = useRef<InstancedMesh>(null)
  const line = useRef<InstancedMesh>(null)

  useLayoutEffect(() => {
    const blocks = body.current
    const crown = top.current
    const ink = line.current
    if (!blocks || !crown || !ink) return
    tiles.forEach((tile, index) => {
      const tall = 3.2 + (hash(tile.wx, tile.wy, 54) < 0.3 ? -1.2 * hash(tile.wx, tile.wy, 55) : 0)
      dummy.position.set(tile.x * cell, tall / 2, tile.y * cell)
      dummy.rotation.set(0, 0, 0)
      dummy.scale.set(cell, tall, cell)
      dummy.updateMatrix()
      blocks.setMatrixAt(index, dummy.matrix)
      ink.setMatrixAt(index, dummy.matrix)
      blocks.setColorAt(index, new Color('#d8d0c4').multiplyScalar(0.85 + hash(tile.wx, tile.wy, 56) * 0.25))
      const broken = tall < 3
      dummy.position.set(tile.x * cell + (hash(tile.wx, tile.wy, 57) - 0.5) * 0.6, tall + 0.35, tile.y * cell + (hash(tile.wx, tile.wy, 58) - 0.5) * 0.6)
      dummy.scale.set(broken ? 0.001 : cell * 0.42, 0.7, broken ? 0.001 : cell * 0.42)
      dummy.updateMatrix()
      crown.setMatrixAt(index, dummy.matrix)
    })
    for (const mesh of [blocks, crown, ink]) {
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    }
    if (blocks.instanceColor) blocks.instanceColor.needsUpdate = true
  }, [tiles])

  if (tiles.length === 0) return null

  return (
    <>
      <instancedMesh key={`castle-${tiles.length}`} ref={body} args={[castleBlock, undefined, tiles.length]} castShadow receiveShadow>
        <meshToonMaterial map={stoneTexture()} gradientMap={wallRamp()} emissive="#4a4844" />
      </instancedMesh>
      <instancedMesh key={`crown-${tiles.length}`} ref={top} args={[merlon, undefined, tiles.length]} castShadow>
        <meshToonMaterial map={stoneTexture()} gradientMap={wallRamp()} color="#e8e0d4" emissive="#4a4844" />
      </instancedMesh>
      <instancedMesh key={`ink-${tiles.length}`} ref={line} args={[castleBlock, outlineMaterial(0.06), tiles.length]} />
    </>
  )
}

function Veil({ tiles }: { tiles: Tile[] }) {
  const spots = useMemo(
    () =>
      tiles.flatMap(tile =>
        [0, 1].map(lick => ({
          x: (tile.x + (hash(tile.wx, tile.wy, 63 + lick) - 0.5) * 0.8) * cell,
          z: (tile.y + (hash(tile.wx, tile.wy, 65 + lick) - 0.5) * 0.8) * cell,
          height: 1.8 + hash(tile.wx, tile.wy, 62 + lick) * 2.2,
          turn: hash(tile.wx, tile.wy, 61 + lick) * Math.PI,
        })),
      ),
    [tiles],
  )
  return <FlameWall spots={spots} />
}

const bedParts: Part[] = [
  { shape: 'box', color: '#6a4a2e', at: [0, 0.22, 0], size: [1.1, 0.3, 1.9] },
  { shape: 'box', color: '#a8322e', at: [0, 0.42, 0.2], size: [1.0, 0.12, 1.3] },
  { shape: 'box', color: '#efe6d0', at: [0, 0.44, -0.62], size: [0.8, 0.14, 0.38] },
  { shape: 'box', color: '#5a3a22', at: [0, 0.6, -0.95], size: [1.1, 0.8, 0.12] },
]

const campfireParts: Part[] = [
  { shape: 'cylinder', color: '#5a3a22', at: [0, 0.1, 0], size: [0.12, 0.9, 0.12] },
  { shape: 'octa', color: '#ff8a2a', at: [0, 0.35, 0], size: [0.28, 0.4, 0.28], glow: true },
  { shape: 'sphere', color: '#6a6660', at: [0, 0.05, 0], size: [0.65, 0.1, 0.65] },
]

const stoneParts: Part[] = [
  { shape: 'octa', color: '#6a6a7a', at: [0, 0.8, 0], size: [0.45, 1.1, 0.4] },
  { shape: 'sphere', color: '#4a4a52', at: [0, 0.08, 0], size: [0.8, 0.16, 0.8] },
]

const dungeonParts: Part[] = [
  { shape: 'box', color: '#3a3836', at: [-0.7, 0.9, 0], size: [0.35, 1.8, 0.5] },
  { shape: 'box', color: '#3a3836', at: [0.7, 0.9, 0], size: [0.35, 1.8, 0.5] },
  { shape: 'box', color: '#4a4744', at: [0, 1.9, 0], size: [1.8, 0.35, 0.55] },
  { shape: 'box', color: '#050505', at: [0, 0.85, 0.05], size: [1.05, 1.7, 0.2] },
]

const shrineParts: Part[] = [
  { shape: 'box', color: '#b8b4a8', at: [0, 0.15, 0], size: [1.3, 0.3, 1.3] },
  { shape: 'box', color: '#cac6ba', at: [0, 0.75, 0], size: [0.55, 0.9, 0.55] },
  { shape: 'cylinder', color: '#9a968a', at: [0, 1.25, 0], size: [0.45, 0.12, 0.45] },
  { shape: 'sphere', color: '#7ae8ff', at: [0, 1.5, 0], size: [0.22, 0.22, 0.22], glow: true },
]

const siteLooks: Partial<Record<LiveSite['kind'], { parts?: Part[]; crystal?: string; glow?: string; kit?: string; scale?: number }>> = {
  Shrine: { parts: shrineParts, glow: '#7ae8ff' },
  Bed: { parts: bedParts, glow: '#ffd27a' },
  Campfire: { parts: campfireParts, glow: '#ff9a3a' },
  Spawn: { parts: campfireParts, glow: '#ff9a3a' },
  Deposit: { kit: 'chest', scale: 1.4, glow: '#ffd27a' },
  PowerStone: { parts: stoneParts, crystal: '#b58aff' },
  Altar: { kit: 'shrine', scale: 1.3, crystal: '#ff5a6a' },
  Dungeon: { parts: dungeonParts, glow: '#8a5aff' },
  Rift: { parts: stoneParts, crystal: '#ff3a9a' },
}

function Site({ site, kit, dungeon }: { site: LiveSite; kit: Record<string, KitPiece>; dungeon: Record<string, KitPiece> }) {
  const look = siteLooks[site.kind]
  const spot = useMemo<Spot[]>(() => [{ x: site.x * cell, z: site.y * cell, rotation: 0, scale: 1.3 }], [site.x, site.y])
  if (!look) return null

  return (
    <group>
      {look.parts?.map((part, index) => <PartInstances key={index} part={part} spots={spot} painted />)}
      {look.kit && <Piece piece={kit[look.kit] ?? dungeon[look.kit]} x={site.x} y={site.y} scale={look.scale ?? 1} />}
      {look.crystal && <FloatingCrystal x={site.x} y={site.y} color={look.crystal} height={3.2} />}
      {look.glow && <Glow x={site.x} y={site.y} color={look.glow} height={0.3} />}
    </group>
  )
}
