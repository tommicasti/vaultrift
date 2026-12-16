import { useLayoutEffect, useMemo, useRef } from 'react'
import { BoxGeometry, type BufferGeometry, ConeGeometry, CylinderGeometry, IcosahedronGeometry, InstancedMesh, MeshToonMaterial, Object3D, OctahedronGeometry } from 'three'
import { useKit, type KitPiece } from './kit'
import { PaintedChunks } from './Painted'
import { outlineMaterial, paintedMaterial, toonRamp } from './paintedMaterials'
import {
  type Part,
  type DecorType,
  prop,
  toadstool,
  cactus,
  sandstone,
  snowdrift,
  iceSpike,
  reeds,
  lily,
  magmaRock,
  brokenColumn,
  crystalCluster,
  glowShroom,
  cloud,
  riftShard,
  cobweb,
  skull,
  armorStand,
  obsidian,
  rubble,
  tinyShrooms,
  skyCrystal,
  voidOrb,
  type Spot,
  hash,
} from './decorParts'
import { cell, modelUrls } from './models'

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


const sides = [
  [0, -1],
  [0, 1],
  [-1, 0],
  [1, 0],
]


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

const shapes: Record<Part['shape'], BufferGeometry> = {
  cone: new ConeGeometry(1, 1, 8),
  cylinder: new CylinderGeometry(1, 1, 1, 10),
  sphere: new IcosahedronGeometry(1, 2),
  box: new BoxGeometry(1, 1, 1),
  octa: new OctahedronGeometry(1, 0),
}

const toonParts = new Map<string, MeshToonMaterial>()

function toonPart(part: Part): MeshToonMaterial {
  const key = `${part.color}:${part.glow ? 1 : 0}`
  const known = toonParts.get(key)
  if (known) return known
  const material = new MeshToonMaterial({ color: part.color, gradientMap: toonRamp(), emissive: part.glow ? part.color : '#000000', emissiveIntensity: part.glow ? 0.9 : 0 })
  toonParts.set(key, material)
  return material
}

export function PartInstances({ part, spots, painted = false }: { part: Part; spots: Spot[]; painted?: boolean }) {
  if (painted) return <PaintedPart part={part} spots={spots} />
  return <PlainPart part={part} spots={spots} />
}

function PaintedPart({ part, spots }: { part: Part; spots: Spot[] }) {
  const offset = useMemo(() => {
    dummy.position.set(...part.at)
    dummy.rotation.set(0, 0, 0)
    dummy.scale.set(...part.size)
    dummy.updateMatrix()
    return dummy.matrix.clone()
  }, [part])
  return <PaintedChunks geometry={shapes[part.shape]} material={toonPart(part)} line={part.glow ? null : outlineMaterial(0.06)} spots={spots} offset={offset} />
}

function PlainPart({ part, spots }: { part: Part; spots: Spot[] }) {
  const ref = useRef<InstancedMesh>(null)

  useLayoutEffect(() => {
    const mesh = ref.current
    if (mesh) {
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
    }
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

export function KitInstances({ piece, tint, spots }: { piece: KitPiece; tint?: string; spots: Spot[] }) {
  const ref = useRef<InstancedMesh>(null)
  const material = useMemo(() => paintedMaterial(piece.material, tint), [piece.material, tint])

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

