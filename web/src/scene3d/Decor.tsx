import { useLayoutEffect, useMemo, useRef } from 'react'
import { Color, InstancedMesh, type Material, MeshStandardMaterial, Object3D } from 'three'
import { useKit, type KitPiece } from './kit'
import { cell, modelUrls } from './models'

type PartShape = 'cone' | 'cylinder' | 'sphere' | 'box' | 'octa'

interface Part {
  shape: PartShape
  color: string
  at: [number, number, number]
  size: [number, number, number]
  glow?: boolean
}

interface KitProp {
  kit: string
  scale: number
  depth: number
  faceWall?: boolean
  tint?: string
}

type DecorType = Part[] | KitProp

const propScale = 1.3

function prop(kit: string, scale: number, depth: number, faceWall = false, tint?: string): KitProp {
  return { kit, scale: scale * propScale, depth, faceWall, tint }
}

const toadstool: DecorType = [
  { shape: 'cylinder', color: '#efe6d0', at: [0, 0.2, 0], size: [0.09, 0.4, 0.09] },
  { shape: 'sphere', color: '#d8402a', at: [0, 0.42, 0], size: [0.3, 0.16, 0.3] },
]
const cactus: DecorType = [
  { shape: 'cylinder', color: '#4a8a4a', at: [0, 0.7, 0], size: [0.22, 1.4, 0.22] },
  { shape: 'cylinder', color: '#4a8a4a', at: [0.26, 0.75, 0], size: [0.12, 0.5, 0.12] },
  { shape: 'cylinder', color: '#4a8a4a', at: [-0.24, 0.95, 0], size: [0.11, 0.45, 0.11] },
]
const sandstone: DecorType = [{ shape: 'sphere', color: '#d8b47a', at: [0, 0.12, 0], size: [0.5, 0.25, 0.4] }]
const snowdrift: DecorType = [{ shape: 'sphere', color: '#f4f8ff', at: [0, 0.05, 0], size: [0.7, 0.3, 0.5] }]
const iceSpike: DecorType = [
  { shape: 'cone', color: '#a8dcff', at: [0, 0.45, 0], size: [0.18, 0.9, 0.18], glow: true },
  { shape: 'cone', color: '#c8ecff', at: [0.2, 0.3, 0.1], size: [0.12, 0.6, 0.12] },
]
const reeds: DecorType = [
  { shape: 'cone', color: '#3a5a2a', at: [0, 0.5, 0], size: [0.06, 1, 0.06] },
  { shape: 'cone', color: '#4a6a2a', at: [0.14, 0.4, 0.06], size: [0.05, 0.8, 0.05] },
  { shape: 'cylinder', color: '#6a4a2a', at: [0, 0.95, 0], size: [0.06, 0.18, 0.06] },
]
const lily: DecorType = [{ shape: 'sphere', color: '#4a7a3a', at: [0, 0.04, 0], size: [0.5, 0.08, 0.5] }]
const magmaRock: DecorType = [
  { shape: 'octa', color: '#3a2a28', at: [0, 0.25, 0], size: [0.4, 0.3, 0.35] },
  { shape: 'octa', color: '#ff6a1a', at: [0.15, 0.4, 0.1], size: [0.1, 0.1, 0.1], glow: true },
]
const brokenColumn: DecorType = [
  { shape: 'cylinder', color: '#a8b0b0', at: [0, 0.35, 0], size: [0.3, 0.7, 0.3] },
  { shape: 'sphere', color: '#5a8a4a', at: [0.1, 0.72, 0], size: [0.3, 0.12, 0.3] },
]
const crystalCluster: DecorType = [
  { shape: 'octa', color: '#7ae8ff', at: [0, 0.45, 0], size: [0.18, 0.5, 0.18], glow: true },
  { shape: 'octa', color: '#9af0ff', at: [0.2, 0.3, 0.05], size: [0.12, 0.32, 0.12], glow: true },
]
const glowShroom: DecorType = [
  { shape: 'cylinder', color: '#e8e0f0', at: [0, 0.45, 0], size: [0.14, 0.9, 0.14] },
  { shape: 'sphere', color: '#b06aff', at: [0, 0.92, 0], size: [0.55, 0.25, 0.55], glow: true },
]
const cloud: DecorType = [
  { shape: 'sphere', color: '#ffffff', at: [0, 0.3, 0], size: [0.4, 0.3, 0.35] },
  { shape: 'sphere', color: '#f4f8ff', at: [0.32, 0.24, 0.05], size: [0.3, 0.24, 0.28] },
  { shape: 'sphere', color: '#f4f8ff', at: [-0.3, 0.22, -0.04], size: [0.28, 0.22, 0.26] },
]
const riftShard: DecorType = [
  { shape: 'octa', color: '#b06aff', at: [0, 0.7, 0], size: [0.2, 0.6, 0.2], glow: true },
  { shape: 'octa', color: '#7a3aff', at: [0.25, 0.3, 0.1], size: [0.1, 0.25, 0.1], glow: true },
]

const cobweb: DecorType = [{ shape: 'octa', color: '#e8e8f0', at: [0, 1.6, 0], size: [0.5, 0.5, 0.04] }]
const skull: DecorType = [
  { shape: 'sphere', color: '#ece4d0', at: [0, 0.16, 0], size: [0.2, 0.18, 0.22] },
  { shape: 'box', color: '#ece4d0', at: [0, 0.06, 0.1], size: [0.16, 0.08, 0.1] },
]
const armorStand: DecorType = [
  { shape: 'cylinder', color: '#5a4a3a', at: [0, 0.5, 0], size: [0.05, 1, 0.05] },
  { shape: 'sphere', color: '#a8acb4', at: [0, 1.05, 0], size: [0.3, 0.32, 0.22] },
  { shape: 'sphere', color: '#a8acb4', at: [0, 1.42, 0], size: [0.14, 0.14, 0.14] },
]
const obsidian: DecorType = [
  { shape: 'cone', color: '#1a1420', at: [0, 0.45, 0], size: [0.2, 0.9, 0.2] },
  { shape: 'cone', color: '#2a1a28', at: [0.2, 0.3, 0.1], size: [0.14, 0.6, 0.14] },
]
const rubble: DecorType = [
  { shape: 'octa', color: '#8a9090', at: [0, 0.12, 0], size: [0.25, 0.18, 0.22] },
  { shape: 'octa', color: '#7a8080', at: [0.28, 0.08, 0.12], size: [0.16, 0.12, 0.15] },
]
const tinyShrooms: DecorType = [
  { shape: 'sphere', color: '#7ae0ff', at: [0, 0.18, 0], size: [0.16, 0.08, 0.16], glow: true },
  { shape: 'sphere', color: '#ff8ae0', at: [0.2, 0.12, 0.1], size: [0.12, 0.06, 0.12], glow: true },
  { shape: 'cylinder', color: '#efe6d0', at: [0, 0.08, 0], size: [0.03, 0.16, 0.03] },
]
const skyCrystal: DecorType = [{ shape: 'octa', color: '#bfe8ff', at: [0, 1.4, 0], size: [0.18, 0.32, 0.18], glow: true }]
const voidOrb: DecorType = [{ shape: 'sphere', color: '#2a0a4a', at: [0, 1.2, 0], size: [0.28, 0.28, 0.28] }]

const biomeDecor: Record<string, DecorType[]> = {
  crypt: [
    cobweb, prop('candles', 1.1, 0.4), prop('skull-candle', 0.9, 0.9), prop('coffin', 0.8, 2.4, true),
    prop('gravestone', 0.9, 0.4, true), prop('ribcage', 1, 0.8), prop('bone', 1.2, 0.3), prop('shrine', 0.9, 1, true),
  ],
  forest: [toadstool, prop('bush', 0.8, 1.8, true), prop('bush-low', 1, 1.6), prop('rock-mossy', 1.3, 0.7), prop('grass-tuft', 1.3, 0.8), prop('tree', 0.75, 3.3)],
  desert: [
    cactus, sandstone, skull, prop('spire', 0.7, 2.6, false, '#e8c088'), prop('dead-tree', 1, 1, false, '#7a5a3e'),
    prop('ribcage', 1, 0.8), prop('stone', 1, 0.9, false, '#f0d098'),
  ],
  snow: [
    snowdrift, iceSpike, prop('pine', 0.7, 2), prop('dead-tree-tall', 0.6, 0.7, false, '#e4ecf6'),
    prop('stone', 1.1, 0.9, false, '#eef4ff'), prop('spire', 0.6, 2.6, false, '#dfe8f4'),
  ],
  castle: [
    armorStand, prop('armchair', 1, 1.6, true), prop('cabinet', 1, 1, true), prop('shelf', 1.1, 0.55, true),
    prop('lamp', 0.9, 0.9), prop('chair', 1.1, 0.9, true), prop('frame', 1.4, 0.5, true),
  ],
  swamp: [reeds, lily, toadstool, prop('bush-low', 0.9, 1.6), prop('rock-mossy', 1.2, 0.7), prop('grass-tuft', 1.3, 0.8)],
  volcano: [
    magmaRock, obsidian, prop('spire', 0.7, 2.6, false, '#4a3836'), prop('dead-tree', 1, 1, false, '#2c2220'),
    prop('crag', 0.5, 3.3, false, '#3a2c2a'), prop('ribcage', 1, 0.8, false, '#a89888'),
  ],
  ruins: [brokenColumn, rubble, prop('boulder', 1, 1.2), prop('rock-mossy', 1.2, 0.7), prop('grass-tuft', 1.2, 0.8)],
  mines: [
    crystalCluster, prop('gold', 1.3, 1.1), prop('iron', 1.8, 0.8), prop('copper-bars', 1.3, 1.1),
    prop('pallet', 1, 1.8, true), prop('logs', 1, 1.6, true), prop('stones', 1.1, 1.5),
  ],
  fungal: [
    glowShroom, toadstool, tinyShrooms, prop('log', 1.3, 1.4), prop('rock-mossy', 1.2, 0.7, false, '#c8b0e8'),
    prop('bush-low', 0.9, 1.6, false, '#b898e0'),
  ],
  sky: [
    cloud, skyCrystal, prop('pillar', 0.6, 1, false, '#f0f4ff'), prop('stone', 1, 0.9, false, '#f4f8ff'),
    prop('crag', 0.4, 3.3, false, '#e8eef8'),
  ],
  rift: [riftShard, voidOrb],
}

interface DecorProps {
  map: string[]
  biome: string | undefined
  blocked: ReadonlySet<string>
}

interface Spot {
  x: number
  z: number
  rotation: number
  scale: number
}

const sides = [
  [0, -1],
  [0, 1],
  [-1, 0],
  [1, 0],
]

function hash(x: number, y: number, salt: number): number {
  let value = (x * 73856093) ^ (y * 19349663) ^ (salt * 83492791)
  value = Math.imul(value ^ (value >>> 13), 1274126177)
  return ((value ^ (value >>> 16)) >>> 0) / 4294967295
}

export function Decor({ map, biome, blocked }: DecorProps) {
  const types = biomeDecor[biome ?? ''] ?? biomeDecor.crypt
  const kit = useKit(modelUrls.props)

  const spots = useMemo(() => {
    const byType: Spot[][] = types.map(() => [])
    map.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (row[x] !== '.' || blocked.has(`${x},${y}`) || hash(x, y, 1) > 0.45) continue

        const wall = sides.find(([dx, dy]) => (map[y + dy]?.[x + dx] ?? '#') === '#')
        if (!wall) continue

        const typeIndex = Math.floor(hash(x, y, 2) * types.length)
        const type = types[typeIndex]
        if (Array.isArray(type)) {
          byType[typeIndex].push({
            x: (x + wall[0] * 0.33) * cell,
            z: (y + wall[1] * 0.33) * cell,
            rotation: hash(x, y, 3) * Math.PI * 2,
            scale: 1.4 + hash(x, y, 4) * 0.8,
          })
          continue
        }

        const reach = Math.max(0, cell / 2 - (type.depth * type.scale) / 2 - 0.15)
        byType[typeIndex].push({
          x: x * cell + wall[0] * reach,
          z: y * cell + wall[1] * reach,
          rotation: type.faceWall ? Math.atan2(-wall[0], -wall[1]) + (hash(x, y, 3) - 0.5) * 0.3 : hash(x, y, 3) * Math.PI * 2,
          scale: type.scale * (0.9 + hash(x, y, 4) * 0.25),
        })
      }
    })
    return byType
  }, [map, blocked, types])

  return (
    <>
      {types.map((type, typeIndex) =>
        Array.isArray(type) ? (
          type.map((part, partIndex) => <PartInstances key={`${typeIndex}-${partIndex}`} part={part} spots={spots[typeIndex]} />)
        ) : kit[type.kit] ? (
          <KitInstances key={`${typeIndex}-${type.kit}`} piece={kit[type.kit]} tint={type.tint} spots={spots[typeIndex]} />
        ) : null,
      )}
    </>
  )
}

const dummy = new Object3D()
const anchor = new Object3D()

function PartInstances({ part, spots }: { part: Part; spots: Spot[] }) {
  const ref = useRef<InstancedMesh>(null)

  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return

    spots.forEach((spot, index) => {
      anchor.position.set(spot.x, 0, spot.z)
      anchor.rotation.set(0, spot.rotation, 0)
      anchor.scale.setScalar(spot.scale)
      anchor.updateMatrix()
      dummy.position.set(...part.at)
      dummy.rotation.set(0, 0, 0)
      dummy.scale.set(...part.size)
      dummy.updateMatrix()
      mesh.setMatrixAt(index, anchor.matrix.clone().multiply(dummy.matrix))
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [spots, part])

  if (spots.length === 0) return null

  return (
    <instancedMesh key={spots.length} ref={ref} args={[undefined, undefined, spots.length]} castShadow receiveShadow>
      {part.shape === 'cone' && <coneGeometry args={[1, 1, 6]} />}
      {part.shape === 'cylinder' && <cylinderGeometry args={[1, 1, 1, 7]} />}
      {part.shape === 'sphere' && <icosahedronGeometry args={[1, 1]} />}
      {part.shape === 'box' && <boxGeometry args={[1, 1, 1]} />}
      {part.shape === 'octa' && <octahedronGeometry args={[1, 0]} />}
      <meshStandardMaterial
        color={part.color}
        flatShading
        roughness={0.8}
        emissive={part.glow ? part.color : '#000000'}
        emissiveIntensity={part.glow ? 0.9 : 0}
      />
    </instancedMesh>
  )
}

function KitInstances({ piece, tint, spots }: { piece: KitPiece; tint?: string; spots: Spot[] }) {
  const ref = useRef<InstancedMesh>(null)
  const material = useMemo(() => tinted(piece.material, tint), [piece.material, tint])

  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return

    spots.forEach((spot, index) => {
      anchor.position.set(spot.x, 0, spot.z)
      anchor.rotation.set(0, spot.rotation, 0)
      anchor.scale.setScalar(spot.scale)
      anchor.updateMatrix()
      mesh.setMatrixAt(index, anchor.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [spots])

  if (spots.length === 0) return null

  return <instancedMesh key={spots.length} ref={ref} args={[piece.geometry, material, spots.length]} castShadow receiveShadow />
}

function tinted(material: Material, tint: string | undefined): Material {
  if (!tint || !(material instanceof MeshStandardMaterial)) return material
  const copy = material.clone()
  copy.color = new Color(tint)
  return copy
}
