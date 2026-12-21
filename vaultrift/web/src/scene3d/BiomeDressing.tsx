import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { CanvasTexture, Color, InstancedMesh, Object3D, SRGBColorSpace } from 'three'
import { groundStyle, pixelsPerTile, seeded } from './groundPaint'
import { biomeProps, propGeometry, propLooks, propShape, scatterProps, type PropPlacement, type PropRule } from './groundProps'
import { detectLowPower } from './viewMode'
import { cell } from './models'

const unpainted = new Set(['#', 'L', '~'])
const wallCutaway = 0.28

function isWall(map: string[], x: number, y: number): boolean {
  const symbol = map[y]?.[x]
  return symbol === undefined || symbol === '#'
}

interface GroundCoverProps {
  map: string[]
  biome: string | undefined
  top: number
  hole?: { x: number; y: number }
}

export function GroundCover({ map, biome, top, hole }: GroundCoverProps) {
  const style = groundStyle(biome)
  const holeX = hole?.x
  const holeY = hole?.y

  const painted = useMemo(() => {
    if (!style || typeof document === 'undefined') return null
    const rows = map.length
    const columns = Math.max(0, ...map.map(row => row.length))
    if (rows === 0 || columns === 0) return null

    const size = pixelsPerTile(columns, rows)
    const makeCanvas = () => {
      const canvas = document.createElement('canvas')
      canvas.width = columns * size
      canvas.height = rows * size
      return canvas
    }
    const colorCanvas = makeCanvas()
    const glowCanvas = makeCanvas()
    const color = colorCanvas.getContext('2d')
    const glow = glowCanvas.getContext('2d')
    if (!color || !glow) return null
    glow.fillStyle = '#000000'
    glow.fillRect(0, 0, glowCanvas.width, glowCanvas.height)

    const paintable = (x: number, y: number) => {
      const symbol = map[y]?.[x]
      return symbol !== undefined && !unpainted.has(symbol) && !(x === holeX && y === holeY)
    }

    map.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (!paintable(x, y)) continue
        style.painter({
          color,
          glow,
          x,
          y,
          size,
          random: seeded(x, y),
          wallSides: { up: isWall(map, x, y - 1), down: isWall(map, x, y + 1), left: isWall(map, x - 1, y), right: isWall(map, x + 1, y) },
          open: paintable,
        })
      }
    })

    for (let y = 0; y < rows; y++)
      for (let x = 0; x < columns; x++) {
        if (paintable(x, y)) continue
        color.clearRect(x * size, y * size, size, size)
        glow.fillStyle = '#000000'
        glow.fillRect(x * size, y * size, size, size)
      }

    const colorMap = new CanvasTexture(colorCanvas)
    colorMap.colorSpace = SRGBColorSpace
    colorMap.anisotropy = 4
    const glowMap = style.glows ? new CanvasTexture(glowCanvas) : null
    if (glowMap) glowMap.colorSpace = SRGBColorSpace
    return { colorMap, glowMap, columns, rows, opacity: style.opacity }
  }, [map, style, holeX, holeY])

  useEffect(
    () => () => {
      painted?.colorMap.dispose()
      painted?.glowMap?.dispose()
    },
    [painted],
  )

  if (!painted) return null

  const width = painted.columns * cell
  const depth = painted.rows * cell

  return (
    <mesh key={`${biome}-${painted.glowMap ? 'glow' : 'plain'}`} position={[width / 2 - cell / 2, top + 0.02, depth / 2 - cell / 2]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow renderOrder={1}>
      <planeGeometry args={[width, depth]} />
      <meshStandardMaterial
        map={painted.colorMap}
        transparent
        opacity={painted.opacity}
        depthWrite={false}
        roughness={0.95}
        polygonOffset
        polygonOffsetFactor={-2}
        emissive={painted.glowMap ? '#ffffff' : '#000000'}
        emissiveMap={painted.glowMap}
        emissiveIntensity={painted.glowMap ? 1.4 : 0}
      />
    </mesh>
  )
}

interface WallStyle {
  cap?: { color: string; height: number; overhang: number }
  hanging?: { kind: 'icicle' | 'vine'; color: string; chance: number; glow?: boolean }
  sprouts?: { color: string; chance: number }
}

const wallStyles: Record<string, WallStyle> = {
  snow: {
    cap: { color: '#f8fbff', height: 0.42, overhang: 1.35 },
    hanging: { kind: 'icicle', color: '#cfeaff', chance: 0.7, glow: true },
  },
  forest: {
    cap: { color: '#4a7a32', height: 0.22, overhang: 1.2 },
    hanging: { kind: 'vine', color: '#3f6a2a', chance: 0.45 },
  },
  swamp: {
    cap: { color: '#3e5a28', height: 0.2, overhang: 1.2 },
    hanging: { kind: 'vine', color: '#2f4a22', chance: 0.55 },
  },
  ruins: {
    cap: { color: '#3a6a5a', height: 0.18, overhang: 1.15 },
    hanging: { kind: 'vine', color: '#2f5a48', chance: 0.4 },
  },
  desert: { cap: { color: '#e2c48a', height: 0.2, overhang: 1.2 } },
  fungal: {
    cap: { color: '#5a3a6a', height: 0.2, overhang: 1.2 },
    sprouts: { color: '#b06aff', chance: 0.4 },
  },
  sky: { cap: { color: '#ffffff', height: 0.3, overhang: 1.3 } },
}

interface Face {
  x: number
  z: number
  horizontal: boolean
  scale: number
  facing: boolean
  seed: number
}

interface WallDressingProps {
  map: string[]
  biome: string | undefined
  wallTop: number
  wallDepth: number
  focusY: number
  cutaway: boolean
}

export function WallDressing({ map, biome, wallTop, wallDepth, focusY, cutaway }: WallDressingProps) {
  const style = wallStyles[biome ?? '']

  const faces = useMemo(() => {
    const found: Face[] = []
    if (!style) return found
    const edge = cutaway ? (focusY + 0.6) * cell : Infinity
    map.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (row[x] === '#') continue
        for (const [dx, dy] of [
          [0, -1],
          [0, 1],
          [-1, 0],
          [1, 0],
        ]) {
          if (!isWall(map, x + dx, y + dy)) continue
          const z = (y + dy / 2) * cell
          const lowered = cutaway && (dy === 1 || z > edge)
          found.push({ x: (x + dx / 2) * cell, z, horizontal: dx === 0, scale: lowered ? wallCutaway : 1, facing: dy === -1 && !lowered, seed: seeded(x * 4 + dx + 2, y * 4 + dy + 2, 5)() })
        }
      }
    })
    return found
  }, [map, style, focusY, cutaway])

  if (!style) return null

  return (
    <>
      {style.cap && <Caps faces={faces} top={wallTop} depth={wallDepth} cap={style.cap} />}
      {style.hanging && <Hanging faces={faces.filter(face => face.facing && face.seed < style.hanging!.chance)} top={wallTop} depth={wallDepth} hanging={style.hanging} />}
      {style.sprouts && <Sprouts faces={faces.filter(face => face.seed < style.sprouts!.chance)} top={wallTop} color={style.sprouts.color} />}
    </>
  )
}

const dummy = new Object3D()

function Caps({ faces, top, depth, cap }: { faces: Face[]; top: number; depth: number; cap: NonNullable<WallStyle['cap']> }) {
  const ref = useRef<InstancedMesh>(null)

  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    faces.forEach((face, index) => {
      dummy.position.set(face.x, top * face.scale + cap.height / 2 - 0.04, face.z)
      dummy.rotation.set(0, face.horizontal ? 0 : Math.PI / 2, 0)
      dummy.scale.set(cell + 0.2, cap.height, depth * cap.overhang)
      dummy.updateMatrix()
      mesh.setMatrixAt(index, dummy.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [faces, top, depth, cap])

  if (faces.length === 0) return null

  return (
    <instancedMesh key={faces.length} ref={ref} args={[undefined, undefined, faces.length]} castShadow receiveShadow>
      <boxGeometry args={[1, 1, 1]} />
      <meshStandardMaterial color={cap.color} roughness={0.9} flatShading />
    </instancedMesh>
  )
}

const strandsPerFace = 3

function Hanging({ faces, top, depth, hanging }: { faces: Face[]; top: number; depth: number; hanging: NonNullable<WallStyle['hanging']> }) {
  const ref = useRef<InstancedMesh>(null)
  const count = faces.length * strandsPerFace

  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    faces.forEach((face, faceIndex) => {
      const random = seeded(Math.round(face.x * 10), Math.round(face.z * 10), 11)
      for (let strand = 0; strand < strandsPerFace; strand++) {
        const length = hanging.kind === 'icicle' ? 0.5 + random() * 0.9 : 1.2 + random() * 1.8
        const width = hanging.kind === 'icicle' ? 0.12 + random() * 0.08 : 0.08
        dummy.position.set(face.x + (random() - 0.5) * cell * 0.85, top - length / 2, face.z + depth / 2 + 0.06)
        dummy.rotation.set(hanging.kind === 'icicle' ? Math.PI : 0, random() * Math.PI, 0)
        dummy.scale.set(width, length, width)
        dummy.updateMatrix()
        mesh.setMatrixAt(faceIndex * strandsPerFace + strand, dummy.matrix)
      }
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [faces, top, depth, hanging])

  if (count === 0) return null

  return (
    <instancedMesh key={`${hanging.kind}-${count}`} ref={ref} args={[undefined, undefined, count]} castShadow>
      {hanging.kind === 'icicle' ? <coneGeometry args={[1, 1, 5]} /> : <boxGeometry args={[1, 1, 0.4]} />}
      <meshStandardMaterial
        color={hanging.color}
        roughness={hanging.kind === 'icicle' ? 0.2 : 0.9}
        metalness={hanging.kind === 'icicle' ? 0.1 : 0}
        emissive={hanging.glow ? hanging.color : '#000000'}
        emissiveIntensity={hanging.glow ? 0.35 : 0}
        transparent={hanging.kind === 'icicle'}
        opacity={hanging.kind === 'icicle' ? 0.9 : 1}
        flatShading
      />
    </instancedMesh>
  )
}

function Sprouts({ faces, top, color }: { faces: Face[]; top: number; color: string }) {
  const ref = useRef<InstancedMesh>(null)

  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    faces.forEach((face, index) => {
      const random = seeded(Math.round(face.x * 10), Math.round(face.z * 10), 17)
      const size = 0.25 + random() * 0.25
      dummy.position.set(face.x + (random() - 0.5) * cell * 0.7, top * face.scale + 0.3, face.z)
      dummy.rotation.set(0, 0, 0)
      dummy.scale.set(size, size * 0.55, size)
      dummy.updateMatrix()
      mesh.setMatrixAt(index, dummy.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [faces, top])

  if (faces.length === 0) return null

  return (
    <instancedMesh key={faces.length} ref={ref} args={[undefined, undefined, faces.length]}>
      <icosahedronGeometry args={[1, 1]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.9} flatShading />
    </instancedMesh>
  )
}

const propDensity = detectLowPower() ? 0.55 : 1

interface GroundPropsProps {
  map: string[]
  biome: string | undefined
  top: number
  hole?: { x: number; y: number }
  blocked?: ReadonlySet<string>
  density?: number
}

export function GroundProps({ map, biome, top, hole, blocked, density = 1 }: GroundPropsProps) {
  const rules = biomeProps[biome ?? '']
  const holeX = hole?.x
  const holeY = hole?.y

  const groups = useMemo(() => {
    if (!rules) return []
    const spot = holeX !== undefined && holeY !== undefined ? { x: holeX, y: holeY } : undefined
    return rules.map((rule, index) => ({ rule, placements: scatterProps(map, rule, 31 + index * 13, propDensity * density, spot, blocked) }))
  }, [map, rules, holeX, holeY, blocked, density])

  return (
    <>
      {groups.map(({ rule, placements }, index) => (
        <PropGroup key={`${biome}-${index}`} rule={rule} placements={placements} top={top} />
      ))}
    </>
  )
}

function PropGroup({ rule, placements, top }: { rule: PropRule; placements: PropPlacement[]; top: number }) {
  const ref = useRef<InstancedMesh>(null)
  const geometry = useMemo(() => propGeometry(rule.kind), [rule.kind])
  const look = propLooks[rule.kind]

  useEffect(() => () => geometry.dispose(), [geometry])

  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    const color = new Color()
    placements.forEach((placement, index) => {
      const [width, height, depth] = propShape(rule.kind, placement.scale, placement.stretch)
      dummy.position.set(placement.x, top + (rule.flat ? 0.01 : 0), placement.z)
      dummy.rotation.set(0, placement.rotation, 0)
      dummy.scale.set(width, height, depth)
      dummy.updateMatrix()
      mesh.setMatrixAt(index, dummy.matrix)
      mesh.setColorAt(index, color.set(placement.tint))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [placements, top, rule])

  if (placements.length === 0) return null

  return (
    <instancedMesh key={placements.length} ref={ref} args={[geometry, undefined, placements.length]} receiveShadow castShadow={!rule.flat && rule.kind !== 'grass'}>
      <meshStandardMaterial
        vertexColors
        roughness={look.roughness}
        flatShading={rule.kind !== 'mound' && rule.kind !== 'drift' && rule.kind !== 'dune' && rule.kind !== 'cloud'}
        emissive={look.glow ?? '#000000'}
        emissiveIntensity={look.glowIntensity ?? 0}
        transparent={look.opacity !== undefined}
        opacity={look.opacity ?? 1}
      />
    </instancedMesh>
  )
}
