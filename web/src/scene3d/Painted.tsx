import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { type BufferGeometry, Fog, InstancedMesh, type Material, type Matrix4, type MeshBasicMaterial, MeshToonMaterial, Object3D, Vector3 } from 'three'
import type { KitPiece } from './kit'
import { outlineMaterial, paintedMaterial, toonRamp } from './paintedMaterials'
import { seeThrough } from './occlusion'
import type { Spot } from './decorParts'

const anchor = new Object3D()

interface PaintedKitProps {
  piece: KitPiece
  tint?: string
  spots: Spot[]
  outline?: number
}

export function PaintedKitInstances({ piece, tint, spots, outline = 0.045 }: PaintedKitProps) {
  const material = useMemo(() => paintedMaterial(piece.material, tint), [piece.material, tint])
  const chunks = useChunks(spots)
  return (
    <>
      {chunks.map(chunk => (
        <ChunkInstances key={chunk.key} geometry={piece.geometry} material={material} line={outlineMaterial(outline)} chunk={chunk} />
      ))}
    </>
  )
}

const chunkUnits = 64
const outlineReach = 110
const shadowReach = 120
const centre = new Vector3()

interface Chunk {
  key: string
  spots: Spot[]
  x: number
  z: number
  radius: number
}

function useChunks(spots: Spot[]): Chunk[] {
  return useMemo(() => {
    const groups = new Map<string, Spot[]>()
    for (const spot of spots) {
      const key = `${Math.floor(spot.x / chunkUnits)},${Math.floor(spot.z / chunkUnits)}`
      const group = groups.get(key)
      if (group) group.push(spot)
      else groups.set(key, [spot])
    }
    return [...groups].map(([key, group]) => {
      const [cx, cz] = key.split(',').map(Number)
      return { key, spots: group, x: (cx + 0.5) * chunkUnits, z: (cz + 0.5) * chunkUnits, radius: chunkUnits * 0.75 }
    })
  }, [spots])
}

interface ChunkInstancesProps {
  geometry: BufferGeometry
  material: Material
  line: Material | null
  chunk: Chunk
  offset?: Matrix4
}

interface PaintedChunksProps {
  geometry: BufferGeometry
  material: Material
  line: Material | null
  spots: Spot[]
  offset?: Matrix4
}

export function PaintedChunks({ geometry, material, line, spots, offset }: PaintedChunksProps) {
  const chunks = useChunks(spots)
  return (
    <>
      {chunks.map(chunk => (
        <ChunkInstances key={chunk.key} geometry={geometry} material={material} line={line} chunk={chunk} offset={offset} />
      ))}
    </>
  )
}

function ChunkInstances({ geometry, material, line, chunk, offset }: ChunkInstancesProps) {
  const body = useRef<InstancedMesh>(null)
  const ink = useRef<InstancedMesh>(null)
  const { spots } = chunk

  useLayoutEffect(() => {
    for (const mesh of [body.current, ink.current]) {
      if (!mesh) continue
      spots.forEach((spot, index) => {
        anchor.position.set(spot.x, 0, spot.z)
        anchor.rotation.set(0, spot.rotation, 0)
        anchor.scale.setScalar(spot.scale)
        anchor.updateMatrix()
        if (offset) anchor.matrix.multiply(offset)
        mesh.setMatrixAt(index, anchor.matrix)
      })
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    }
  }, [spots, offset])

  useFrame(({ camera, scene }) => {
    const mesh = body.current
    if (!mesh) return
    mesh.getWorldPosition(centre)
    const distance = Math.hypot(camera.position.x - centre.x - chunk.x, camera.position.z - centre.z - chunk.z) - chunk.radius
    const far = scene.fog instanceof Fog ? scene.fog.far : Infinity
    mesh.visible = distance < far
    mesh.castShadow = distance < shadowReach
    if (ink.current) ink.current.visible = mesh.visible && distance < outlineReach
  })

  return (
    <>
      <instancedMesh key={`body-${spots.length}`} ref={body} args={[geometry, material, spots.length]} castShadow receiveShadow />
      {line && <instancedMesh key={`line-${spots.length}`} ref={ink} args={[geometry, line, spots.length]} />}
    </>
  )
}

interface PaintedFloraProps {
  geometry: BufferGeometry
  spots: Spot[]
  outline?: number
  night: boolean
}

const floraMaterials = {
  day: seeThrough(new MeshToonMaterial({ vertexColors: true, gradientMap: toonRamp() })),
  night: seeThrough(new MeshToonMaterial({ vertexColors: true, color: '#7a84c0', gradientMap: toonRamp() })),
}
const floraOutlines = new Map<number, MeshBasicMaterial>()

function floraOutline(width: number): MeshBasicMaterial {
  const known = floraOutlines.get(width)
  if (known) return known
  const source = outlineMaterial(width)
  const material = source.clone()
  material.onBeforeCompile = source.onBeforeCompile
  material.customProgramCacheKey = source.customProgramCacheKey
  seeThrough(material)
  floraOutlines.set(width, material)
  return material
}

export function PaintedFlora({ geometry, spots, outline = 0.13, night }: PaintedFloraProps) {
  const chunks = useChunks(spots)
  const material = night ? floraMaterials.night : floraMaterials.day
  const line = outline > 0 ? floraOutline(outline) : null
  return (
    <>
      {chunks.map(chunk => (
        <ChunkInstances key={chunk.key} geometry={geometry} material={material} line={line} chunk={chunk} />
      ))}
    </>
  )
}
