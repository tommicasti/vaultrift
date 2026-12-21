import {
  BufferAttribute,
  CapsuleGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DodecahedronGeometry,
  IcosahedronGeometry,
  SphereGeometry,
  type BufferGeometry,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { seeded } from './groundPaint'
import { cell } from './models'

export type PropKind =
  | 'grass'
  | 'flower'
  | 'mound'
  | 'drift'
  | 'iceShard'
  | 'dune'
  | 'pebble'
  | 'reed'
  | 'mushroom'
  | 'ash'
  | 'ember'
  | 'bone'
  | 'moss'
  | 'crystal'
  | 'cloud'
  | 'rubble'

export interface PropRule {
  kind: PropKind
  perTile: number
  scale: [number, number]
  tints: string[]
  nearWall?: boolean
  flat?: boolean
}

export interface PropLook {
  roughness: number
  glow?: string
  glowIntensity?: number
  opacity?: number
}

export interface PropPlacement {
  x: number
  z: number
  rotation: number
  scale: number
  stretch: number
  tint: string
}

const unwalkable = new Set(['#', 'L', '~'])

export const propLooks: Record<PropKind, PropLook> = {
  grass: { roughness: 0.9 },
  flower: { roughness: 0.8 },
  mound: { roughness: 0.65 },
  drift: { roughness: 0.65 },
  iceShard: { roughness: 0.15, glow: '#9fd8ff', glowIntensity: 0.25, opacity: 0.92 },
  dune: { roughness: 1 },
  pebble: { roughness: 0.9 },
  reed: { roughness: 0.9 },
  mushroom: { roughness: 0.6, glow: '#b06aff', glowIntensity: 0.55 },
  ash: { roughness: 1 },
  ember: { roughness: 0.6, glow: '#ff6a1a', glowIntensity: 1.6 },
  bone: { roughness: 0.7 },
  moss: { roughness: 1 },
  crystal: { roughness: 0.2, glow: '#7ae8ff', glowIntensity: 0.9, opacity: 0.95 },
  cloud: { roughness: 1, opacity: 0.85 },
  rubble: { roughness: 0.95 },
}

export const biomeProps: Record<string, PropRule[]> = {
  snow: [
    { kind: 'drift', perTile: 1.6, scale: [1.1, 1.8], tints: ['#ffffff', '#f2f7ff'], nearWall: true },
    { kind: 'mound', perTile: 1.4, scale: [0.45, 0.95], tints: ['#ffffff', '#eef5ff', '#e4eefc'] },
    { kind: 'iceShard', perTile: 0.12, scale: [0.6, 1.1], tints: ['#cfeaff', '#b8dcff'] },
  ],
  forest: [
    { kind: 'grass', perTile: 7, scale: [0.9, 1.6], tints: ['#5f9a38', '#4f8a30', '#7ab048', '#6a9a3a'] },
    { kind: 'grass', perTile: 3, scale: [1.3, 2], tints: ['#4f8a30', '#3f7a2a'], nearWall: true },
    { kind: 'flower', perTile: 0.35, scale: [0.7, 1.1], tints: ['#ffffff'] },
    { kind: 'moss', perTile: 0.4, scale: [0.4, 0.8], tints: ['#3f6b2a', '#557f30'], flat: true },
  ],
  desert: [
    { kind: 'dune', perTile: 0.55, scale: [1.6, 2.6], tints: ['#ecd09a', '#e4c48a', '#f2dcaa'] },
    { kind: 'drift', perTile: 1, scale: [1, 1.6], tints: ['#ecd09a', '#e2c48a'], nearWall: true },
    { kind: 'pebble', perTile: 0.8, scale: [0.8, 1.6], tints: ['#a8865a', '#8a6a48'] },
  ],
  volcano: [
    { kind: 'ash', perTile: 0.9, scale: [0.5, 1.1], tints: ['#2e2826', '#3a3230', '#24201e'] },
    { kind: 'ember', perTile: 0.5, scale: [0.8, 1.5], tints: ['#ff8a3a', '#ffb040'] },
    { kind: 'rubble', perTile: 0.6, scale: [0.8, 1.5], tints: ['#1e1a1a', '#2a2222'] },
  ],
  swamp: [
    { kind: 'reed', perTile: 1.4, scale: [0.9, 1.6], tints: ['#6a7a3a', '#5a6a2a'], nearWall: true },
    { kind: 'reed', perTile: 0.5, scale: [0.8, 1.3], tints: ['#6a7a3a', '#7a8a4a'] },
    { kind: 'moss', perTile: 0.45, scale: [0.4, 0.8], tints: ['#33481f', '#3a5222'], flat: true },
    { kind: 'grass', perTile: 2.5, scale: [0.5, 0.9], tints: ['#5a6a2a', '#6a7a3a'] },
  ],
  fungal: [
    { kind: 'mushroom', perTile: 0.9, scale: [0.6, 1.4], tints: ['#ffffff', '#ffd6f4', '#d6f0ff'] },
    { kind: 'mushroom', perTile: 0.8, scale: [1.2, 2], tints: ['#ffffff', '#e8d0ff'], nearWall: true },
    { kind: 'moss', perTile: 0.7, scale: [0.4, 0.9], tints: ['#5a3a6a', '#6a3a7a'], flat: true },
  ],
  crypt: [
    { kind: 'bone', perTile: 0.35, scale: [0.7, 1.2], tints: ['#ece4d0', '#d8ceb4'] },
    { kind: 'rubble', perTile: 0.6, scale: [0.6, 1.2], tints: ['#5a5450', '#4a4440'], nearWall: true },
  ],
  castle: [{ kind: 'rubble', perTile: 0.15, scale: [0.5, 0.9], tints: ['#6a6460'] }],
  ruins: [
    { kind: 'moss', perTile: 1, scale: [0.5, 1.1], tints: ['#2f5a48', '#3a6a5a', '#2a5040'], flat: true },
    { kind: 'rubble', perTile: 0.6, scale: [0.7, 1.4], tints: ['#6a7a74', '#5a6a64'], nearWall: true },
    { kind: 'grass', perTile: 0.8, scale: [0.5, 0.9], tints: ['#3a6a5a', '#4a7a5a'] },
  ],
  mines: [
    { kind: 'pebble', perTile: 2, scale: [0.8, 1.8], tints: ['#6a6058', '#5a5048', '#7a7068'] },
    { kind: 'crystal', perTile: 0.35, scale: [0.7, 1.4], tints: ['#bff4ff', '#9ae0ff'], nearWall: true },
    { kind: 'rubble', perTile: 0.5, scale: [0.8, 1.4], tints: ['#4a4440', '#3a3430'], nearWall: true },
  ],
  sky: [
    { kind: 'cloud', perTile: 0.9, scale: [0.9, 1.6], tints: ['#ffffff', '#f4f8ff'], nearWall: true },
    { kind: 'cloud', perTile: 0.15, scale: [0.6, 1], tints: ['#ffffff'] },
  ],
  rift: [
    { kind: 'crystal', perTile: 0.3, scale: [0.8, 1.5], tints: ['#d0a0ff', '#b07aff'], nearWall: true },
    { kind: 'rubble', perTile: 0.4, scale: [0.6, 1.1], tints: ['#2a1a3a'] },
  ],
}

function painted(geometry: BufferGeometry, hex: string): BufferGeometry {
  const color = new Color(hex)
  const count = geometry.getAttribute('position').count
  const colors = new Float32Array(count * 3)
  for (let index = 0; index < count; index++) colors.set([color.r, color.g, color.b], index * 3)
  geometry.setAttribute('color', new BufferAttribute(colors, 3))
  return geometry
}

function merged(parts: BufferGeometry[]): BufferGeometry {
  const geometry = mergeGeometries(parts.map(part => (part.index ? part.toNonIndexed() : part)))
  parts.forEach(part => part.dispose())
  geometry.computeVertexNormals()
  return geometry
}

function blades(count: number, height: number, width: number, hex: string, tipHex: string): BufferGeometry {
  const random = seeded(count, Math.round(height * 100), 3)
  const parts: BufferGeometry[] = []
  for (let index = 0; index < count; index++) {
    const tall = height * (0.6 + random() * 0.5)
    const blade = new ConeGeometry(width, tall, 3, 1)
    blade.translate(0, tall / 2, 0)
    blade.rotateZ((random() - 0.5) * 0.7)
    blade.rotateY((index / count) * Math.PI * 2 + random())
    blade.translate((random() - 0.5) * 0.25, 0, (random() - 0.5) * 0.25)
    parts.push(painted(blade, index % 2 === 0 ? hex : tipHex))
  }
  return merged(parts)
}

export function propGeometry(kind: PropKind): BufferGeometry {
  switch (kind) {
    case 'grass':
      return blades(7, 0.75, 0.07, '#ffffff', '#e4f0d0')
    case 'flower': {
      const stem = painted(new CylinderGeometry(0.025, 0.03, 0.6, 4).translate(0, 0.3, 0), '#4f8a30')
      const head = painted(new IcosahedronGeometry(0.11, 0).translate(0, 0.62, 0), '#f2d24a')
      const petals = painted(new CylinderGeometry(0.2, 0.2, 0.03, 6).translate(0, 0.6, 0), '#ffffff')
      return merged([stem, petals, head])
    }
    case 'mound':
    case 'drift':
    case 'moss':
    case 'ash':
      return painted(new IcosahedronGeometry(1, 2), '#ffffff')
    case 'dune':
      return painted(new SphereGeometry(1, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#ffffff')
    case 'iceShard':
    case 'crystal': {
      const parts = [0, 1, 2].map(index => {
        const shard = new ConeGeometry(0.12 + index * 0.03, 0.9 - index * 0.2, 5)
        shard.translate(0, (0.9 - index * 0.2) / 2, 0)
        shard.rotateZ((index - 1) * 0.35)
        shard.translate((index - 1) * 0.12, 0, (index % 2) * 0.08)
        return painted(shard, '#ffffff')
      })
      return merged(parts)
    }
    case 'pebble':
    case 'rubble':
    case 'ember':
      return painted(new DodecahedronGeometry(0.16, 0), '#ffffff')
    case 'reed': {
      const reed = blades(5, 1.6, 0.035, '#ffffff', '#e8eccc')
      const tips = [0, 1].map(index => painted(new CapsuleGeometry(0.05, 0.22, 2, 6).translate((index - 0.5) * 0.12, 1.35 - index * 0.2, 0), '#6a4a2a'))
      return merged([reed, ...tips])
    }
    case 'mushroom': {
      const stem = painted(new CylinderGeometry(0.06, 0.08, 0.35, 6).translate(0, 0.175, 0), '#f0e8dc')
      const cap = painted(new SphereGeometry(0.2, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.33, 0), '#c070ff')
      return merged([stem, cap])
    }
    case 'bone':
      return painted(new CapsuleGeometry(0.05, 0.45, 2, 6).rotateZ(Math.PI / 2).translate(0, 0.05, 0), '#ffffff')
    case 'cloud': {
      const parts = [
        [0, 0.25, 0, 0.45],
        [0.38, 0.2, 0.1, 0.32],
        [-0.35, 0.18, -0.05, 0.3],
        [0.1, 0.4, -0.15, 0.3],
      ].map(([x, y, z, radius]) => painted(new IcosahedronGeometry(radius, 1).translate(x, y, z), '#ffffff'))
      return merged(parts)
    }
  }
}

export function propShape(kind: PropKind, scale: number, stretch: number): [number, number, number] {
  switch (kind) {
    case 'mound':
      return [scale, scale * 0.45, scale * stretch]
    case 'drift':
      return [scale * 1.5, scale * 0.45, scale * 0.7]
    case 'moss':
      return [scale, scale * 0.12, scale * stretch]
    case 'ash':
      return [scale * 0.7, scale * 0.22, scale * 0.7 * stretch]
    case 'dune':
      return [scale * 1.6, scale * 0.28, scale * 0.6]
    default:
      return [scale, scale, scale]
  }
}

function walkable(map: string[], x: number, y: number): boolean {
  const symbol = map[y]?.[x]
  return symbol !== undefined && !unwalkable.has(symbol)
}

export function scatterProps(
  map: string[],
  rule: PropRule,
  salt: number,
  density: number,
  hole?: { x: number; y: number },
  blocked?: ReadonlySet<string>,
): PropPlacement[] {
  const placements: PropPlacement[] = []
  map.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (!walkable(map, x, y) || (hole && hole.x === x && hole.y === y) || blocked?.has(`${x},${y}`)) continue
      const walls = [
        [0, -1],
        [0, 1],
        [-1, 0],
        [1, 0],
      ].filter(([dx, dy]) => map[y + dy]?.[x + dx] === undefined || map[y + dy]?.[x + dx] === '#')
      if (rule.nearWall && walls.length === 0) continue
      const random = seeded(x, y, salt)
      const expected = rule.perTile * density
      let count = Math.floor(expected)
      if (random() < expected - count) count++
      for (let index = 0; index < count; index++) {
        let offsetX = (random() - 0.5) * 0.9
        let offsetY = (random() - 0.5) * 0.9
        let rotation = random() * Math.PI * 2
        if (rule.nearWall) {
          const [dx, dy] = walls[Math.floor(random() * walls.length)]
          offsetX = dx !== 0 ? dx * 0.4 : offsetX
          offsetY = dy !== 0 ? dy * 0.4 : offsetY
          rotation = dx !== 0 ? Math.PI / 2 : 0
        }
        const [low, high] = rule.scale
        placements.push({
          x: (x + offsetX) * cell,
          z: (y + offsetY) * cell,
          rotation,
          scale: low + random() * (high - low),
          stretch: 0.7 + random() * 0.6,
          tint: rule.tints[Math.floor(random() * rule.tints.length)],
        })
      }
    }
  })
  return placements
}
