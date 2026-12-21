import { useMemo } from 'react'
import type { LiveFeature } from '../realtime/types'
import { PartInstances } from './Decor'
import { brokenColumn, hash, iceSpike, lily, magmaRock, reeds, rubble, skull, snowdrift, type Part, type Spot } from './decorParts'
import { cell } from './models'
import { Glow } from './Scene3D'

const menhir: Part[] = [
  { shape: 'box', color: '#7a7c80', at: [0, 1.1, 0], size: [0.6, 2.2, 0.45] },
  { shape: 'octa', color: '#8a8c90', at: [0, 2.25, 0], size: [0.32, 0.25, 0.25] },
  { shape: 'sphere', color: '#4a6a3a', at: [0.18, 0.25, 0.15], size: [0.3, 0.18, 0.25] },
]

const runeStone: Part[] = [
  { shape: 'cylinder', color: '#5a5c62', at: [0, 0.06, 0], size: [0.9, 0.12, 0.9] },
  { shape: 'octa', color: '#7af0c8', at: [0, 0.16, 0], size: [0.35, 0.05, 0.35], glow: true },
]

const tent: Part[] = [
  { shape: 'cone', color: '#b89a6a', at: [0, 0.8, 0], size: [0.95, 1.6, 0.95] },
  { shape: 'cylinder', color: '#5a3a22', at: [0, 1.7, 0], size: [0.04, 0.35, 0.04] },
  { shape: 'box', color: '#3a2a1a', at: [0, 0.4, 0.62], size: [0.4, 0.75, 0.04] },
]

const deadFire: Part[] = [
  { shape: 'sphere', color: '#3a3634', at: [0, 0.04, 0], size: [0.55, 0.08, 0.55] },
  { shape: 'box', color: '#2a1e16', at: [0, 0.12, 0], size: [0.9, 0.14, 0.16] },
  { shape: 'box', color: '#2a1e16', at: [0, 0.16, 0], size: [0.16, 0.14, 0.9] },
]

const logSeat: Part[] = [{ shape: 'box', color: '#6a4a2e', at: [0, 0.2, 0], size: [1.3, 0.34, 0.36] }]

const tombstone: Part[] = [
  { shape: 'box', color: '#8a8a86', at: [0, 0.5, 0], size: [0.62, 1.0, 0.18] },
  { shape: 'cylinder', color: '#8a8a86', at: [0, 1.0, 0], size: [0.31, 0.18, 0.31] },
  { shape: 'box', color: '#5a6a4a', at: [0, 0.05, 0.35], size: [0.7, 0.1, 0.7] },
]

const fencePost: Part[] = [
  { shape: 'box', color: '#3a3430', at: [0, 0.45, 0], size: [0.12, 0.9, 0.12] },
  { shape: 'box', color: '#3a3430', at: [0, 0.65, 0], size: [cell * 0.9, 0.06, 0.06] },
]

const palm: Part[] = [
  { shape: 'cylinder', color: '#8a6a42', at: [0.1, 1.3, 0], size: [0.14, 2.6, 0.14] },
  { shape: 'sphere', color: '#3a8a3a', at: [0.2, 2.65, 0], size: [1.4, 0.28, 1.4] },
  { shape: 'sphere', color: '#4a9a3a', at: [0.2, 2.85, 0], size: [0.8, 0.25, 0.8] },
  { shape: 'sphere', color: '#6a4a2a', at: [0.2, 2.5, 0.1], size: [0.14, 0.14, 0.14] },
]

const giantMushroom: Part[] = [
  { shape: 'cylinder', color: '#efe6d0', at: [0, 0.8, 0], size: [0.22, 1.6, 0.22] },
  { shape: 'sphere', color: '#c8402a', at: [0, 1.7, 0], size: [0.95, 0.42, 0.95] },
  { shape: 'sphere', color: '#ffffff', at: [0.35, 1.95, 0.2], size: [0.1, 0.06, 0.1] },
]

const flowerColors = ['#ff6a8a', '#ffd24a', '#8a7aff', '#ffffff', '#ff8a3a']

const flowers: Part[][] = flowerColors.map(color => [
  { shape: 'cylinder', color: '#4a7a3a', at: [0, 0.14, 0], size: [0.025, 0.28, 0.025] },
  { shape: 'sphere', color, at: [0, 0.3, 0], size: [0.11, 0.07, 0.11] },
])

const firefly: Part[] = [{ shape: 'sphere', color: '#e8ff7a', at: [0, 0.6, 0], size: [0.04, 0.04, 0.04], glow: true }]

interface Group {
  key: string
  parts: Part[]
  spots: Spot[]
}

interface FeaturesProps {
  features: LiveFeature[]
  night: boolean
  originX?: number
  originY?: number
}

export function Features({ features, night, originX = 0, originY = 0 }: FeaturesProps) {
  const groups = useMemo(() => decorOf(features, night, originX, originY), [features, night, originX, originY])
  const runes = useMemo(() => features.filter(feature => feature.kind === 'StoneCircle'), [features])

  return (
    <>
      {groups.map(group => group.parts.map((part, index) => <PartInstances key={`${group.key}-${index}`} part={part} spots={group.spots} painted={group.key !== 'firefly'} />))}
      {runes.map(feature => (
        <Glow key={`rune-${feature.x}-${feature.y}`} x={feature.x} y={feature.y} color="#7af0c8" height={0.4} />
      ))}
    </>
  )
}

function decorOf(local: LiveFeature[], night: boolean, originX: number, originY: number): Group[] {
  const features = local.map(feature => ({ ...feature, x: feature.x + originX, y: feature.y + originY, props: feature.props.map(prop => ({ x: prop.x + originX, y: prop.y + originY })) }))
  const buckets = new Map<string, Group>()

  const add = (key: string, parts: Part[], x: number, y: number, salt: number, scale = 1, rotation?: number) => {
    const spot: Spot = { x: x * cell, z: y * cell, rotation: rotation ?? hash(Math.round(x * 10), Math.round(y * 10), salt) * Math.PI * 2, scale }
    const bucket = buckets.get(key)
    if (bucket) bucket.spots.push(spot)
    else buckets.set(key, { key, parts, spots: [spot] })
  }

  for (const feature of features) {
    const { x, y, radius, biome } = feature
    const around = (count: number, distance: number, salt: number, place: (px: number, py: number, index: number) => void) => {
      for (let index = 0; index < count; index++) {
        const angle = (index / count) * Math.PI * 2 + hash(x, y, salt) * Math.PI
        const reach = distance + (hash(x + index, y, salt + 1) - 0.5) * 0.8
        place(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach, index)
      }
    }
    const inside = (count: number, salt: number, place: (px: number, py: number, index: number) => void) => {
      for (let index = 0; index < count; index++) {
        const angle = hash(x + index, y, salt) * Math.PI * 2
        const reach = Math.sqrt(hash(x, y + index, salt + 1)) * (radius - 0.6)
        place(x + Math.cos(angle) * reach, y + Math.sin(angle) * reach, index)
      }
    }

    switch (feature.kind) {
      case 'Pond':
        if (biome === 'd') around(5, radius + 1.1, 201, (px, py) => add('palm', palm, px, py, 202, 1 + hash(Math.round(px), Math.round(py), 203) * 0.3))
        else if (biome === 'n') {
          around(8, radius + 0.9, 204, (px, py) => add('drift', snowdrift as Part[], px, py, 205, 1.6))
          around(4, radius + 1.3, 206, (px, py) => add('spike', iceSpike as Part[], px, py, 207, 1.4))
        } else if (biome === 'v') around(7, radius + 0.9, 208, (px, py) => add('magma', magmaRock as Part[], px, py, 209, 1.8))
        else {
          around(10, radius + 0.7, 210, (px, py) => add('reeds', reeds as Part[], px, py, 211, 1.5))
          inside(4, 212, (px, py) => add('lily', lily as Part[], px, py, 213, 1.2))
          if (night) inside(10, 214, (px, py, index) => add('firefly', firefly, px, py, 215, 1 + (index % 3)))
        }
        break

      case 'Ruins':
        for (const [dx, dy] of [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1],
        ])
          if (hash(x + dx, y + dy, 220) > 0.25) add('column', brokenColumn as Part[], x + dx * (radius - 1), y + dy * (radius - 1), 221, 1.8 + hash(x + dx, y + dy, 222))
        inside(6, 223, (px, py) => add('rubble', rubble as Part[], px, py, 224, 2))
        break

      case 'StoneCircle':
        for (const prop of feature.props) add('menhir', menhir, prop.x, prop.y, 230, 1.8 + hash(prop.x, prop.y, 231) * 0.4)
        add('rune', runeStone, x, y, 232, 1.2)
        break

      case 'Camp':
        for (const prop of feature.props) add('tent', tent, prop.x, prop.y, 240, 2.3, Math.atan2(x - prop.x, y - prop.y))
        add('deadfire', deadFire, x, y, 241, 1.8)
        add('seat', logSeat, x - 1.3, y + 0.4, 242, 1, Math.PI / 2.4)
        add('seat', logSeat, x + 1.3, y + 0.4, 243, 1, -Math.PI / 2.4)
        break

      case 'Graveyard':
        for (const prop of feature.props) add('tomb', tombstone, prop.x, prop.y, 250, 2.6, (hash(prop.x, prop.y, 251) - 0.5) * 0.3)
        for (let step = -radius; step <= radius; step++)
          for (const [px, py, turn] of [
            [x + step, y - radius, 0],
            [x + step, y + radius, 0],
            [x - radius, y + step, Math.PI / 2],
            [x + radius, y + step, Math.PI / 2],
          ])
            if (hash(px, py, 252) > 0.3) add('fence', fencePost, px, py, 253, 1, turn)
        inside(3, 254, (px, py) => add('skull', skull as Part[], px, py, 255, 1.6))
        break

      case 'Grove':
        inside(40, 260, (px, py, index) => add(`flower-${index % flowers.length}`, flowers[index % flowers.length], px, py, 261, 0.9 + hash(index, x, 262) * 0.4))
        inside(3, 263, (px, py) => add('mushroom', giantMushroom, px, py, 264, 1.4 + hash(Math.round(px), Math.round(py), 265) * 0.6))
        if (night) inside(12, 266, (px, py, index) => add('firefly', firefly, px, py, 267, 1 + (index % 3)))
        break
    }
  }

  return [...buckets.values()].map(group => ({ ...group, spots: group.spots.map(spot => ({ ...spot, x: spot.x - originX * cell, z: spot.z - originY * cell })) }))
}
