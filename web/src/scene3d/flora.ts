import { BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, IcosahedronGeometry, Vector3 } from 'three'
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { hash } from './decorParts'

export type FloraKind =
  | 'oak'
  | 'birch'
  | 'pine'
  | 'snowPine'
  | 'willow'
  | 'deadTree'
  | 'charred'
  | 'palm'
  | 'cactus'
  | 'boulder'
  | 'mossBoulder'
  | 'snowBoulder'
  | 'spire'
  | 'basalt'
  | 'bush'
  | 'drift'
  | 'iceCrystal'
  | 'frostBush'
  | 'obsidianSpike'
  | 'ventRock'
  | 'deadShrub'
  | 'fern'
  | 'berryBush'
  | 'toadstool'
  | 'stump'
  | 'flowers'
  | 'reeds'

interface Shade {
  low: string
  high: string
}

const leaf: Shade = { low: '#2e5a48', high: '#a8c050' }
const darkLeaf: Shade = { low: '#2e5450', high: '#7aac50' }
const swampLeaf: Shade = { low: '#32402e', high: '#949a4a' }
const bark: Shade = { low: '#4a2e2a', high: '#a8723e' }
const greyBark: Shade = { low: '#4a4250', high: '#9a8a8a' }
const birchBark: Shade = { low: '#9a94a8', high: '#f4efe4' }
const charredBark: Shade = { low: '#1e1418', high: '#4a3030' }
const stone: Shade = { low: '#6a6080', high: '#d8cfc0' }
const moss: Shade = { low: '#4a6a3a', high: '#b8c45a' }
const snow: Shade = { low: '#b8b4dc', high: '#ffffff' }
const sand: Shade = { low: '#a8604a', high: '#f0c48a' }
const obsidian: Shade = { low: '#1a1220', high: '#5a3a40' }
const cactusGreen: Shade = { low: '#3e6a44', high: '#a8c060' }
const ice: Shade = { low: '#6a8ad8', high: '#e8f8ff' }
const ember: Shade = { low: '#c83a10', high: '#ffd060' }
const berry: Shade = { low: '#6a0a2a', high: '#e83a5a' }
const capRed: Shade = { low: '#8a1a1a', high: '#f0503a' }
const cream: Shade = { low: '#c8b89a', high: '#fff4dc' }
const reedGreen: Shade = { low: '#3a5a2a', high: '#a8b85a' }
const petals: Shade[] = [
  { low: '#c83a6a', high: '#ff9ab8' },
  { low: '#c89a1a', high: '#ffe46a' },
  { low: '#6a5ac8', high: '#b8aaff' },
  { low: '#c8c8d8', high: '#ffffff' },
]

function paint(geometry: BufferGeometry, shade: Shade, from: number, to: number, salt: number, capShade?: Shade, capAbove = 0.55): BufferGeometry {
  const plain = geometry.index ? geometry.toNonIndexed() : geometry
  const position = plain.getAttribute('position')
  const normal = plain.getAttribute('normal')
  const colors = new Float32Array(position.count * 3)
  const low = new Color(shade.low)
  const high = new Color(shade.high)
  const color = new Color()
  for (let index = 0; index < position.count; index++) {
    const y = position.getY(index)
    const up = normal ? normal.getY(index) : 0
    const along = Math.min(1, Math.max(0, (y - from) / Math.max(0.01, to - from)))
    const speck = (Math.sin(position.getX(index) * 2.3 + salt) * Math.sin(position.getZ(index) * 2.1 + y * 1.7) + 1) * 0.08
    const light = Math.min(1, Math.max(0, along * 0.6 + (up + 1) * 0.25 + speck - 0.1))
    color.copy(low).lerp(high, light)
    if (capShade && up > capAbove) color.copy(new Color(capShade.low)).lerp(new Color(capShade.high), Math.min(1, 0.5 + speck * 2 + along * 0.4))
    colors.set([color.r, color.g, color.b], index * 3)
  }
  plain.setAttribute('color', new BufferAttribute(colors, 3))
  return plain
}

function lumpy(radius: number, detail: number, wobble: number, salt: number, squash = 1): BufferGeometry {
  const raw = new IcosahedronGeometry(radius, detail + 1)
  raw.deleteAttribute('normal')
  raw.deleteAttribute('uv')
  const ball = mergeVertices(raw)
  const position = ball.getAttribute('position')
  const point = new Vector3()
  for (let index = 0; index < position.count; index++) {
    point.fromBufferAttribute(position, index)
    const direction = point.clone().normalize()
    const phase = hash(salt, 3, 91) * 6.28
    const bump = 1 + (Math.sin(direction.x * 3.1 + phase) * Math.sin(direction.y * 2.7 + phase * 0.7) * Math.sin(direction.z * 2.9 + phase * 1.3)) * wobble * 0.9
    point.multiplyScalar(bump)
    point.y *= squash
    position.setXYZ(index, point.x, point.y, point.z)
  }
  ball.computeVertexNormals()
  return ball
}

function trunk(height: number, bottom: number, top: number, bend: number, salt: number): BufferGeometry {
  const cylinder = new CylinderGeometry(top, bottom, height, 12, 6)
  const position = cylinder.getAttribute('position')
  for (let index = 0; index < position.count; index++) {
    const y = position.getY(index) + height / 2
    const t = y / height
    position.setX(index, position.getX(index) + Math.sin(t * Math.PI * 0.9 + salt) * bend * t)
    position.setY(index, y)
  }
  cylinder.computeVertexNormals()
  return cylinder
}

function merge(parts: BufferGeometry[]): BufferGeometry {
  const merged = mergeGeometries(
    parts.map(part => {
      const plain = part.index ? part.toNonIndexed() : part
      if (plain.getAttribute('uv')) plain.deleteAttribute('uv')
      return plain
    }),
  )
  merged.computeBoundingSphere()
  return merged
}

function canopy(clumps: number, spread: number, height: number, size: number, shade: Shade, salt: number): BufferGeometry[] {
  const parts: BufferGeometry[] = []
  for (let clump = 0; clump < clumps; clump++) {
    const angle = (clump / clumps) * Math.PI * 2 + hash(clump, salt, 1) * 0.8
    const reach = clump === 0 ? 0 : spread * (0.6 + hash(clump, salt, 2) * 0.4)
    const lift = height + (clump === 0 ? size * 0.5 : (hash(clump, salt, 3) - 0.3) * size * 0.8)
    const ball = lumpy(size * (0.75 + hash(clump, salt, 4) * 0.35), 0, 0.28, salt + clump, 0.85)
    ball.translate(Math.cos(angle) * reach, lift, Math.sin(angle) * reach)
    parts.push(paint(ball, shade, height - size, height + size * 1.6, salt + clump))
  }
  return parts
}

const tall = 1.6

function build(kind: FloraKind, salt: number): BufferGeometry {
  switch (kind) {
    case 'oak':
      return merge([paint(trunk(2.3 * tall, 0.42, 0.26, 0.45, salt), bark, 0, 2.3 * tall, salt), ...canopy(7, 1.35, 2.7 * tall, 1.3, leaf, salt)])
    case 'willow':
      return merge([paint(trunk(2.5 * tall, 0.4, 0.24, 0.6, salt), bark, 0, 2.5 * tall, salt), ...canopy(6, 1.3, 2.6 * tall, 1.25, swampLeaf, salt)])
    case 'birch':
      return merge([paint(trunk(3.8 * tall, 0.26, 0.14, 0.2, salt), birchBark, 0, 3.8 * tall, salt), ...canopy(5, 0.8, 3.5 * tall, 0.9, leaf, salt)])
    case 'pine':
    case 'snowPine': {
      const layers = [paint(trunk(1.2 * tall * 1.6, 0.3, 0.22, 0, salt), bark, 0, 1.2 * tall * 1.6, salt)]
      for (let tier = 0; tier < 4; tier++) {
        const cone = new ConeGeometry(1.5 - tier * 0.32, 1.5, 9, 1)
        const position = cone.getAttribute('position')
        for (let index = 0; index < position.count; index++)
          if (position.getY(index) < 0) {
            const jag = 1 + (index % 2) * 0.16
            position.setX(index, position.getX(index) * jag)
            position.setZ(index, position.getZ(index) * jag)
          }
        cone.computeVertexNormals()
        cone.translate(0, 1.5 + (tall - 1) * 2 + tier * 0.95, 0)
        layers.push(paint(cone, darkLeaf, 0.8, 5.2, salt + tier, kind === 'snowPine' ? snow : undefined, 0.35))
      }
      return merge(layers)
    }
    case 'deadTree':
    case 'charred': {
      const shade = kind === 'charred' ? charredBark : greyBark
      const parts = [paint(trunk(2.6 * tall, 0.36, 0.14, 0.5, salt), shade, 0, 2.6 * tall, salt)]
      for (let limb = 0; limb < 5; limb++) {
        const angle = (limb / 5) * Math.PI * 2 + hash(limb, salt, 5)
        const stick = new CylinderGeometry(0.07, 0.17, 1.4 + hash(limb, salt, 6) * 0.6, 5)
        stick.translate(0, 0.75, 0)
        stick.rotateZ(0.7 + hash(limb, salt, 7) * 0.4)
        stick.rotateY(angle)
        stick.translate(0, 1.5 * tall + limb * 0.3, 0)
        parts.push(paint(stick, shade, 1.2, 3.6, salt + limb))
      }
      return merge(parts)
    }
    case 'palm': {
      const parts = [paint(trunk(3.4 * tall, 0.22, 0.15, 0.8, salt), sand, 0, 3.4 * tall, salt)]
      for (let frond = 0; frond < 6; frond++) {
        const leafShape = lumpy(0.5, 1, 0.1, salt + frond, 0.25)
        leafShape.scale(2.4, 1, 0.8)
        leafShape.translate(1.1, 0, 0)
        leafShape.rotateZ(-0.35)
        leafShape.rotateY((frond / 6) * Math.PI * 2)
        leafShape.translate(0.8, 3.4 * tall, 0)
        parts.push(paint(leafShape, leaf, 2.6, 3.8, salt + frond))
      }
      return merge(parts)
    }
    case 'cactus': {
      const parts = [paint(new CylinderGeometry(0.32, 0.36, 2.6, 8).translate(0, 1.3, 0), cactusGreen, 0, 2.6, salt)]
      for (const side of [-1, 1]) {
        const arm = new CylinderGeometry(0.2, 0.22, 0.9, 7).translate(side * 0.62, 1.2 + side * 0.25 + 0.5, 0)
        const elbow = new CylinderGeometry(0.2, 0.2, 0.5, 7).rotateZ(Math.PI / 2).translate(side * 0.42, 1.0 + side * 0.25, 0)
        parts.push(paint(arm, cactusGreen, 0, 2.6, salt), paint(elbow, cactusGreen, 0, 2.6, salt))
      }
      return merge(parts)
    }
    case 'boulder':
    case 'mossBoulder':
    case 'snowBoulder': {
      const rock = lumpy(1, 1, 0.45, salt, 0.7)
      rock.translate(0, 0.45, 0)
      const cap = kind === 'mossBoulder' ? moss : kind === 'snowBoulder' ? snow : undefined
      return merge([paint(rock, stone, -0.2, 1.2, salt, cap, 0.45)])
    }
    case 'spire': {
      const rock = lumpy(1, 1, 0.3, salt, 1)
      rock.scale(0.7, 2.2, 0.7)
      rock.translate(0, 1.6, 0)
      return merge([paint(rock, sand, 0, 3.4, salt)])
    }
    case 'basalt': {
      const rock = lumpy(1, 1, 0.35, salt, 0.85)
      rock.translate(0, 0.6, 0)
      return merge([paint(rock, obsidian, -0.2, 1.6, salt)])
    }
    case 'bush':
      return merge(canopy(4, 0.5, 0.35, 0.55, leaf, salt))
    case 'berryBush': {
      const parts = canopy(5, 0.55, 0.45, 0.6, darkLeaf, salt)
      for (let dot = 0; dot < 14; dot++) {
        const angle = hash(dot, salt, 20) * Math.PI * 2
        const lift = 0.3 + hash(dot, salt, 21) * 0.9
        const bead = lumpy(0.09, 0, 0.05, salt + dot, 1)
        bead.translate(Math.cos(angle) * (0.7 + hash(dot, salt, 22) * 0.25), lift, Math.sin(angle) * (0.7 + hash(dot, salt, 22) * 0.25))
        parts.push(paint(bead, berry, lift - 0.1, lift + 0.1, salt + dot))
      }
      return merge(parts)
    }
    case 'toadstool': {
      const parts: BufferGeometry[] = []
      for (let shroom = 0; shroom < 3; shroom++) {
        const tall = 0.35 + hash(shroom, salt, 23) * 0.45
        const offsetX = shroom === 0 ? 0 : Math.cos(shroom * 2.4) * 0.35
        const offsetZ = shroom === 0 ? 0 : Math.sin(shroom * 2.4) * 0.35
        parts.push(paint(new CylinderGeometry(0.06, 0.09, tall, 8).translate(offsetX, tall / 2, offsetZ), cream, 0, tall, salt))
        const cap = lumpy(0.22 + tall * 0.25, 0, 0.1, salt + shroom, 0.55)
        cap.translate(offsetX, tall, offsetZ)
        parts.push(paint(cap, capRed, tall - 0.1, tall + 0.2, salt + shroom))
      }
      return merge(parts)
    }
    case 'stump': {
      const log = trunk(0.5, 0.42, 0.36, 0, salt)
      const top = new CylinderGeometry(0.36, 0.36, 0.04, 12).translate(0, 0.5, 0)
      return merge([paint(log, bark, 0, 0.5, salt), paint(top, cream, 0.45, 0.55, salt), ...canopy(2, 0.3, 0.1, 0.18, moss, salt)])
    }
    case 'flowers': {
      const parts: BufferGeometry[] = []
      const shade = petals[salt % petals.length]
      for (let bloom = 0; bloom < 9; bloom++) {
        const angle = hash(bloom, salt, 24) * Math.PI * 2
        const reach = Math.sqrt(hash(bloom, salt, 25)) * 0.6
        const tall = 0.25 + hash(bloom, salt, 26) * 0.3
        const x = Math.cos(angle) * reach
        const z = Math.sin(angle) * reach
        parts.push(paint(new CylinderGeometry(0.015, 0.02, tall, 4).translate(x, tall / 2, z), reedGreen, 0, tall, salt))
        const head = lumpy(0.08, 0, 0.1, salt + bloom, 0.5)
        head.translate(x, tall, z)
        parts.push(paint(head, shade, tall - 0.05, tall + 0.05, salt + bloom))
      }
      return merge(parts)
    }
    case 'reeds': {
      const parts: BufferGeometry[] = []
      for (let stalk = 0; stalk < 9; stalk++) {
        const angle = hash(stalk, salt, 27) * Math.PI * 2
        const reach = hash(stalk, salt, 28) * 0.35
        const tall = 0.9 + hash(stalk, salt, 29) * 0.7
        const blade = new ConeGeometry(0.05, tall, 4).translate(0, tall / 2, 0)
        blade.rotateZ((hash(stalk, salt, 30) - 0.5) * 0.35)
        blade.translate(Math.cos(angle) * reach, 0, Math.sin(angle) * reach)
        parts.push(paint(blade, reedGreen, 0, tall, salt + stalk))
        if (stalk % 3 === 0) parts.push(paint(new CylinderGeometry(0.06, 0.06, 0.25, 6).translate(Math.cos(angle) * reach, tall * 0.85, Math.sin(angle) * reach), bark, 0, 2, salt))
      }
      return merge(parts)
    }
    case 'fern': {
      const parts: BufferGeometry[] = []
      for (let frond = 0; frond < 7; frond++) {
        const blade = lumpy(0.5, 0, 0.1, salt + frond, 0.12)
        blade.scale(1.6, 1, 0.45)
        blade.translate(0.7, 0, 0)
        blade.rotateZ(0.5 + hash(frond, salt, 8) * 0.3)
        blade.rotateY((frond / 7) * Math.PI * 2)
        parts.push(paint(blade, leaf, -0.2, 0.9, salt + frond))
      }
      return merge(parts)
    }
    case 'drift': {
      const mound = lumpy(1, 1, 0.3, salt, 0.35)
      mound.scale(1.4, 1, 1.1)
      return merge([paint(mound, snow, -0.3, 0.4, salt)])
    }
    case 'frostBush':
      return merge(canopy(4, 0.5, 0.35, 0.55, darkLeaf, salt).map(part => paint(part, darkLeaf, 0, 1, salt, snow, 0.3)))
    case 'iceCrystal':
    case 'obsidianSpike': {
      const parts: BufferGeometry[] = []
      const shade = kind === 'iceCrystal' ? ice : obsidian
      for (let shard = 0; shard < 5; shard++) {
        const tall = (kind === 'iceCrystal' ? 1.1 : 1.9) * (0.5 + hash(shard, salt, 9) * 0.7)
        const prism = new ConeGeometry(0.22 + hash(shard, salt, 10) * 0.12, tall, 5)
        prism.translate(0, tall / 2, 0)
        prism.rotateZ((hash(shard, salt, 11) - 0.5) * 0.7)
        prism.rotateY((shard / 5) * Math.PI * 2)
        prism.translate(shard === 0 ? 0 : Math.cos(shard * 1.7) * 0.35, 0, shard === 0 ? 0 : Math.sin(shard * 1.7) * 0.35)
        parts.push(paint(prism, shade, 0, tall, salt + shard))
      }
      return merge(parts)
    }
    case 'ventRock': {
      const cone = lumpy(1, 1, 0.3, salt, 0.7)
      cone.scale(1, 0.9, 1)
      cone.translate(0, 0.35, 0)
      const mouth = lumpy(0.35, 1, 0.2, salt + 1, 0.4)
      mouth.translate(0, 1.0, 0)
      return merge([paint(cone, obsidian, -0.3, 1.1, salt), paint(mouth, ember, 0.9, 1.2, salt)])
    }
    case 'deadShrub': {
      const parts: BufferGeometry[] = []
      for (let stick = 0; stick < 6; stick++) {
        const twig = new CylinderGeometry(0.02, 0.06, 0.9 + hash(stick, salt, 12) * 0.5, 4)
        twig.translate(0, 0.5, 0)
        twig.rotateZ(0.3 + hash(stick, salt, 13) * 0.5)
        twig.rotateY((stick / 6) * Math.PI * 2)
        parts.push(paint(twig, charredBark, 0, 1.2, salt + stick, ember, 0.9))
      }
      return merge(parts)
    }
  }
}

const cache = new Map<string, BufferGeometry>()

export function floraGeometry(kind: FloraKind, variant: number): BufferGeometry {
  const key = `${kind}:${variant}`
  const known = cache.get(key)
  if (known) return known
  const geometry = build(kind, 17 + variant * 101)
  cache.set(key, geometry)
  return geometry
}

let wallRock: BufferGeometry | null = null

export function wallStone(): BufferGeometry {
  if (wallRock) return wallRock
  const rock = lumpy(0.66, 1, 0.35, 4242, 1)
  const position = rock.getAttribute('position')
  const uvs = new Float32Array(position.count * 2)
  for (let index = 0; index < position.count; index++)
    uvs.set([Math.atan2(position.getZ(index), position.getX(index)) / Math.PI + 1, position.getY(index) * 0.9 + 0.5], index * 2)
  rock.setAttribute('uv', new BufferAttribute(uvs, 2))
  wallRock = rock
  return wallRock
}
