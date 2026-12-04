import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { AdditiveBlending, Color, DoubleSide, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshStandardMaterial, Object3D, PlaneGeometry, Quaternion, ShaderMaterial, Shape, ShapeGeometry, Vector3, type Group, type Material, type PointLight } from 'three'
import { GroundCover, GroundProps, WallDressing } from './BiomeDressing'
import { depthOf, topOf } from './groundPaint'
import type { KitPiece } from './kit'
import { biomeLook, cell } from './models'
import { detectLowPower } from './viewMode'

interface DungeonMapProps {
  map: string[]
  blocked?: ReadonlySet<string>
  hole?: { x: number; y: number }
  focusY: number
  cutaway?: boolean
  biome: string | undefined
  kit: Record<string, KitPiece>
  propDensity?: number
}

interface Placement {
  x: number
  z: number
  rotation?: number
  scaleY?: number
  scale?: number
  lift?: number
}

const wallCutaway = 0.28
const baseTorchChance = 0.12

const furniturePieces: [string, number][] = [
  ['crates', 0.8],
  ['barrels-small', 1],
  ['keg', 0.55],
  ['table', 0.85],
  ['trunk', 1.3],
  ['box', 0.9],
  ['candles', 1.2],
  ['weapon-rack', 1],
  ['stool', 1],
]

const furnitureSides = [
  { dx: 0, dy: -1, rotation: 0 },
  { dx: -1, dy: 0, rotation: Math.PI / 2 },
  { dx: 1, dy: 0, rotation: -Math.PI / 2 },
]
const offsets = [
  { dx: 0, dy: -1 },
  { dx: 0, dy: 1 },
  { dx: -1, dy: 0 },
  { dx: 1, dy: 0 },
]

function hash(x: number, y: number): number {
  let value = (x * 374761393 + y * 668265263) ^ 0x5bf03635
  value = Math.imul(value ^ (value >>> 13), 1274126177)
  return ((value ^ (value >>> 16)) >>> 0) / 4294967295
}

function isWall(map: string[], x: number, y: number): boolean {
  const symbol = map[y]?.[x]
  return symbol === undefined || symbol === '#'
}

export function DungeonMap({ map, focusY, cutaway = true, biome, kit, hole, blocked, propDensity = 1 }: DungeonMapProps) {
  const look = biomeLook(biome)
  const torchChance = look.torches ?? baseTorchChance
  const sideTorches = look.torches !== undefined
  const holeX = hole?.x
  const holeY = hole?.y
  const heights = useMemo(
    () => ({ floor: topOf(kit.floor?.geometry, 0), wall: topOf(kit.wall?.geometry, 3), wallDepth: depthOf(kit.wall?.geometry, 0.6) }),
    [kit],
  )

  const layout = useMemo(() => {
    const floors: Placement[] = []
    const rocks: Placement[] = []
    const lava: Placement[] = []
    const water: Placement[] = []
    const spores: Placement[] = []
    const crystals: Placement[] = []
    const currents: Placement[] = []
    const barrels: Placement[] = []
    const rubble: Placement[] = []
    const walls: Placement[] = []
    const cracked: Placement[] = []
    const torches: Placement[] = []
    const shelves: Placement[] = []
    const windows: Placement[] = []
    const arches: Placement[] = []
    const banners: Placement[] = []
    const furniture: Record<string, Placement[]> = Object.fromEntries(furniturePieces.map(([name]) => [name, []]))
    const corners = new Map<string, Placement>()

    map.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const symbol = row[x]
        if (symbol === '#') continue

        const spot = { x: x * cell, z: y * cell }
        const roll = hash(x, y)

        const isHole = holeX === x && holeY === y

        if (symbol === 'L') lava.push(spot)
        else if (symbol === '~') water.push(spot)
        else if (!isHole && symbol === '.' && roll < 0.12) rocks.push(spot)
        else if (!isHole) floors.push(spot)

        if (symbol === 'S') spores.push({ ...spot, rotation: roll * Math.PI * 2 })
        if (symbol === 'C') crystals.push({ ...spot, rotation: roll * Math.PI * 2, scale: 0.8 + roll * 0.4 })
        if (symbol === 'o') (roll < 0.5 ? barrels : rubble).push({ ...spot, rotation: Math.floor(roll * 4) * (Math.PI / 2), scale: roll < 0.5 ? 1.25 : 1.05 })
        if (symbol === '.' && !isHole && !blocked?.has(`${x},${y}`) && hash(x * 7, y * 3) < 0.13) {
          const side = furnitureSides.find(({ dx, dy }) => isWall(map, x + dx, y + dy) && !isWall(map, x + dy, y + dx) && !isWall(map, x - dy, y - dx))
          if (side) {
            const [name, scale] = furniturePieces[Math.floor(hash(x * 11, y * 17) * furniturePieces.length)]
            furniture[name].push({ x: (x + side.dx * 0.4) * cell, z: (y + side.dy * 0.4) * cell, rotation: side.rotation, scale })
          }
        }
        if ('^v<>'.includes(symbol)) currents.push({ ...spot, rotation: { '^': Math.PI, v: 0, '<': -Math.PI / 2, '>': Math.PI / 2 }[symbol] })

        for (const { dx, dy } of offsets) {
          if (!isWall(map, x + dx, y + dy)) continue

          const towardCamera = cutaway && dy === 1
          const placement: Placement = {
            x: (x + dx / 2) * cell,
            z: (y + dy / 2) * cell,
            rotation: dx === 0 ? 0 : Math.PI / 2,
            scaleY: towardCamera ? wallCutaway : 1,
          }
          const variant = hash(x * 3 + dx, y * 7 + dy)
          const hasTorch = dy === -1 && hash(x, y * 13) < torchChance
          const sideTorch = sideTorches && dx !== 0 && hash(x * 5 + dx, y * 3) < torchChance * 0.5
          if (dy === -1 && !hasTorch && variant < 0.1) shelves.push(placement)
          else if (dy === -1 && !hasTorch && variant < 0.17) windows.push(placement)
          else if (dy === -1 && !hasTorch && variant < 0.22) arches.push(placement)
          else (variant < 0.37 ? cracked : walls).push(placement)

          if (hasTorch) torches.push({ x: x * cell, z: (y - 0.5) * cell + 0.5, rotation: 0, lift: 2.4 })
          else if (sideTorch) torches.push({ x: (x + dx / 2) * cell - dx * 0.5, z: y * cell, rotation: dx === -1 ? Math.PI / 2 : -Math.PI / 2, lift: 2.4 })
          else if (dy === -1 && variant >= 0.22 && hash(x * 5, y * 11) < 0.12) banners.push({ ...placement })

          const ends =
            dx === 0
              ? [[x - 0.5, y + dy / 2], [x + 0.5, y + dy / 2]]
              : [[x + dx / 2, y - 0.5], [x + dx / 2, y + 0.5]]
          for (const [cx, cz] of ends) {
            const key = `${cx},${cz}`
            const lowered = towardCamera || (corners.get(key)?.scaleY ?? 1) < 1
            corners.set(key, { x: cx * cell, z: cz * cell, scaleY: lowered ? wallCutaway : 1, scale: 0.55 })
          }
        }
      }
    })

    return { floors, rocks, lava, water, spores, crystals, currents, barrels, rubble, walls, cracked, torches, shelves, windows, arches, banners, furniture, pillars: [...corners.values()] }
  }, [map, holeX, holeY, blocked, cutaway, torchChance, sideTorches])

  const cut = useMemo(() => {
    const edge = cutaway ? (focusY + 0.6) * cell : Infinity
    const lower = (placements: Placement[]) =>
      placements.map(placement => (placement.z > edge ? { ...placement, scaleY: wallCutaway } : placement))
    const above = (placements: Placement[]) => placements.filter(placement => placement.z <= edge)
    return {
      walls: [...lower(layout.walls), ...lower(layout.shelves.filter(placement => placement.z > edge)), ...lower(layout.windows.filter(placement => placement.z > edge)), ...lower(layout.arches.filter(placement => placement.z > edge))],
      cracked: lower(layout.cracked),
      pillars: lower(layout.pillars),
      torches: above(layout.torches),
      shelves: above(layout.shelves),
      windows: above(layout.windows),
      arches: above(layout.arches),
      banners: above(layout.banners),
    }
  }, [layout, focusY, cutaway])

  const tinted = useMemo(() => {
    const tint = (piece: KitPiece | undefined, color: string): Material | undefined => {
      if (!piece) return undefined
      const material = (piece.material as MeshStandardMaterial).clone()
      material.color = new Color(color)
      return material
    }

    return {
      floor: tint(kit.floor, look.floor),
      rocks: tint(kit['floor-rocks'], look.floor),
      wall: tint(kit.wall, look.wall),
      cracked: tint(kit['wall-cracked'], look.wall),
      pillar: tint(kit.pillar, look.wall),
      shelves: tint(kit['wall-shelves'], look.wall),
      window: tint(kit['wall-window'], look.wall),
      arched: tint(kit['wall-arched'], look.wall),
    }
  }, [kit, look])

  return (
    <group>
      <Instances piece={kit.floor} material={tinted.floor} placements={layout.floors} receiveShadow />
      <Instances piece={kit['floor-rocks']} material={tinted.rocks} placements={layout.rocks} receiveShadow />
      <GroundCover map={map} biome={biome} top={heights.floor} hole={hole} />
      <GroundProps map={map} biome={biome} top={heights.floor} hole={hole} blocked={blocked} density={propDensity} />
      <WallDressing map={map} biome={biome} wallTop={heights.wall} wallDepth={heights.wallDepth} focusY={focusY} cutaway={cutaway} />
      <Instances piece={kit.wall} material={tinted.wall} placements={cut.walls} castShadow receiveShadow />
      <Instances piece={kit['wall-cracked']} material={tinted.cracked} placements={cut.cracked} castShadow receiveShadow />
      <Instances piece={kit.pillar} material={tinted.pillar} placements={cut.pillars} castShadow />
      <Instances piece={kit.barrel} placements={layout.barrels} castShadow receiveShadow />
      <Instances piece={kit.rubble} placements={layout.rubble} castShadow receiveShadow />
      <Instances piece={kit['wall-shelves']} material={tinted.shelves} placements={cut.shelves} castShadow receiveShadow />
      <Instances piece={kit['wall-window']} material={tinted.window} placements={cut.windows} castShadow receiveShadow />
      <Instances piece={kit['wall-arched']} material={tinted.arched} placements={cut.arches} castShadow receiveShadow />
      <Instances piece={kit['banner-wall']} placements={cut.banners} />
      {furniturePieces.map(([name]) => (
        <Instances key={name} piece={kit[name]} placements={layout.furniture[name]} castShadow receiveShadow />
      ))}
      <Instances piece={kit.torch} placements={cut.torches} />
      <Flames placements={cut.torches} />
      {look.dim !== undefined && <TorchLights placements={cut.torches} />}
      <Liquid placements={layout.lava} kind="lava" depth={0.35} />
      <Embers placements={layout.lava} />
      <Liquid placements={layout.water} kind="water" depth={0.25} />
      <Crystals placements={layout.crystals} />
      <Spores placements={layout.spores} />
      <Currents placements={layout.currents} />
    </group>
  )
}

interface InstancesProps {
  piece: KitPiece | undefined
  material?: Material
  placements: Placement[]
  castShadow?: boolean
  receiveShadow?: boolean
}

const dummy = new Object3D()

function applyPlacements(mesh: InstancedMesh, placements: Placement[], baseY = 0) {
  placements.forEach((placement, index) => {
    const scale = placement.scale ?? 1
    dummy.position.set(placement.x, baseY + (placement.lift ?? 0), placement.z)
    dummy.rotation.set(0, placement.rotation ?? 0, 0)
    dummy.scale.set(scale, scale * (placement.scaleY ?? 1), scale)
    dummy.updateMatrix()
    mesh.setMatrixAt(index, dummy.matrix)
  })
  mesh.instanceMatrix.needsUpdate = true
  mesh.computeBoundingSphere()
}

function Instances({ piece, material, placements, castShadow, receiveShadow }: InstancesProps) {
  const ref = useRef<InstancedMesh>(null)

  useLayoutEffect(() => {
    if (ref.current) applyPlacements(ref.current, placements)
  }, [placements])

  if (!piece || placements.length === 0) return null

  return (
    <instancedMesh
      key={`${placements.length}-${(material ?? piece.material).uuid}`}
      ref={ref}
      args={[piece.geometry, material ?? piece.material, placements.length]}
      castShadow={castShadow}
      receiveShadow={receiveShadow}
    />
  )
}

interface LiquidProps {
  placements: Placement[]
  kind: 'lava' | 'water'
  depth: number
}

const liquidVertex = `
  attribute vec4 banks;
  varying vec3 vWorld;
  varying vec2 vLocal;
  varying vec4 vBanks;
  void main() {
    vec4 local = vec4(position, 1.0);
    vLocal = position.xz / ${cell.toFixed(1)};
    vBanks = banks;
    #ifdef USE_INSTANCING
      local = instanceMatrix * local;
    #endif
    vec4 world = modelMatrix * local;
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`

const liquidCommon = `
  uniform float time;
  varying vec3 vWorld;
  varying vec2 vLocal;
  varying vec4 vBanks;
  vec2 hash2(vec2 p) {
    p = vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)));
    return fract(sin(p) * 43758.5453);
  }
  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash2(i).x;
    float b = hash2(i + vec2(1.0, 0.0)).x;
    float c = hash2(i + vec2(0.0, 1.0)).x;
    float d = hash2(i + vec2(1.0, 1.0)).x;
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  float fbm(vec2 p) {
    return 0.5 * noise(p) + 0.3 * noise(p * 2.1 + 1.7) + 0.2 * noise(p * 4.3 + 3.1);
  }
  vec2 cells(vec2 p, float t) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    float near = 8.0;
    float next = 8.0;
    for (int y = -1; y <= 1; y++) {
      for (int x = -1; x <= 1; x++) {
        vec2 g = vec2(float(x), float(y));
        vec2 o = 0.5 + 0.42 * sin(t + 6.2831 * hash2(i + g));
        float d = length(g + o - f);
        if (d < near) { next = near; near = d; }
        else if (d < next) next = d;
      }
    }
    return vec2(near, next);
  }
  float bank() {
    float edge = 1.0;
    if (vBanks.x > 0.5) edge = min(edge, vLocal.y + 0.5);
    if (vBanks.y > 0.5) edge = min(edge, 0.5 - vLocal.y);
    if (vBanks.z > 0.5) edge = min(edge, vLocal.x + 0.5);
    if (vBanks.w > 0.5) edge = min(edge, 0.5 - vLocal.x);
    return edge;
  }
`

const lavaFragment = `
  ${liquidCommon}
  void main() {
    float t = time;
    vec2 p = vWorld.xz * 0.32 + vec2(t * 0.05, t * 0.035);
    vec2 crust = cells(p, t * 0.35);
    float seam = 1.0 - smoothstep(0.015, 0.14, crust.y - crust.x);
    float swell = fbm(vWorld.xz * 0.18 + vec2(t * 0.12, -t * 0.07));
    float molten = smoothstep(0.52, 0.78, swell);
    float pulse = 0.78 + 0.22 * sin(t * 2.4 + swell * 9.0);
    float heat = clamp(max(seam, molten) * pulse, 0.0, 1.0);
    vec3 cold = mix(vec3(0.09, 0.025, 0.02), vec3(0.28, 0.06, 0.02), crust.x);
    vec3 glow = mix(vec3(0.95, 0.22, 0.02), vec3(1.0, 0.86, 0.34), heat * heat);
    vec3 color = mix(cold, glow, heat);
    float bubble = smoothstep(0.93, 1.0, noise(vWorld.xz * 1.4 + floor(t * 1.5) * 3.7)) * (0.5 + 0.5 * sin(t * 9.0));
    color += vec3(1.0, 0.75, 0.3) * bubble * 0.8;
    float edge = bank();
    color = mix(vec3(0.06, 0.04, 0.035), color, smoothstep(0.02, 0.1, edge));
    color = mix(color, vec3(1.0, 0.45, 0.08), (1.0 - smoothstep(0.1, 0.2, edge)) * smoothstep(0.02, 0.1, edge) * 0.6);
    gl_FragColor = vec4(color, 1.0);
  }
`

const waterFragment = `
  ${liquidCommon}
  void main() {
    float t = time;
    float edge = bank();
    vec2 drift = vec2(t * 0.09, t * 0.06);
    vec2 bend = vec2(fbm(vWorld.xz * 0.12 + drift), fbm(vWorld.xz * 0.12 - drift + 5.0)) * 2.4;
    vec2 q = vWorld.xz + bend;
    float swell = sin(q.x * 0.9 + q.y * 0.6 - t * 1.6) * 0.5 + 0.5;
    float chop = sin(q.x * 1.9 - q.y * 1.3 - t * 2.3) * 0.5 + 0.5;
    vec2 ripple = cells(vWorld.xz * 0.3 + bend * 0.5 + drift, t * 0.7);
    float caustic = 1.0 - smoothstep(0.0, 0.3, ripple.y - ripple.x);
    float deep = smoothstep(0.05, 0.5, edge);
    vec3 shallow = vec3(0.16, 0.58, 0.7);
    vec3 abyss = vec3(0.03, 0.18, 0.38);
    vec3 color = mix(shallow, abyss, deep);
    color = mix(color, color * 1.35, swell * 0.5 + chop * 0.25);
    color += vec3(0.45, 0.8, 0.95) * caustic * 0.22;
    float shine = pow(max(0.0, sin(q.x * 1.1 + q.y * 1.1 - t * 2.0)), 18.0) * smoothstep(0.4, 0.9, chop);
    color += vec3(0.9, 0.97, 1.0) * shine * 0.6;
    float lap = 0.07 + 0.04 * sin(t * 2.4 + (vWorld.x + vWorld.z) * 1.3);
    float foam = (1.0 - smoothstep(lap * 0.35, lap, edge)) * (0.75 + 0.25 * noise(vWorld.xz * 3.0 + t));
    color = mix(color, vec3(0.88, 0.97, 1.0), foam * 0.85);
    gl_FragColor = vec4(color, 0.86 + foam * 0.14);
  }
`

function Liquid({ placements, kind, depth }: LiquidProps) {
  const ref = useRef<InstancedMesh>(null)
  const material = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: { time: { value: 0 } },
        vertexShader: liquidVertex,
        fragmentShader: kind === 'lava' ? lavaFragment : waterFragment,
        transparent: kind === 'water',
      }),
    [kind],
  )
  const surface = useMemo(() => new PlaneGeometry(cell, cell).rotateX(-Math.PI / 2), [])
  const banks = useMemo(() => {
    const filled = new Set(placements.map(spot => `${spot.x},${spot.z}`))
    const open = (x: number, z: number) => (filled.has(`${x},${z}`) ? 0 : 1)
    return new InstancedBufferAttribute(
      new Float32Array(placements.flatMap(spot => [open(spot.x, spot.z - cell), open(spot.x, spot.z + cell), open(spot.x - cell, spot.z), open(spot.x + cell, spot.z)])),
      4,
    )
  }, [placements])

  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    surface.setAttribute('banks', banks)
    applyPlacements(mesh, placements, 0.1 - depth)
  }, [placements, depth, banks, surface])

  useFrame(({ clock }) => {
    const mesh = ref.current
    if (mesh) (mesh.material as ShaderMaterial).uniforms.time.value = clock.elapsedTime
  })

  if (placements.length === 0) return null

  return (
    <instancedMesh key={`${placements.length}-${material.uuid}`} ref={ref} args={[surface, material, placements.length]} />
  )
}

const emberCount = 3

function Embers({ placements }: { placements: Placement[] }) {
  const ref = useRef<InstancedMesh>(null)
  const count = Math.min(placements.length * emberCount, 240)

  useFrame(({ clock }) => {
    const mesh = ref.current
    if (!mesh) return

    for (let index = 0; index < count; index++) {
      const spot = placements[index % placements.length]
      const seed = hash(index, placements.length)
      const life = (clock.elapsedTime * (0.35 + seed * 0.3) + seed * 7) % 1
      dummy.position.set(spot.x + (seed - 0.5) * cell * 0.8, life * 3.2, spot.z + (hash(seed * 999, index) - 0.5) * cell * 0.8)
      dummy.rotation.set(0, 0, 0)
      dummy.scale.setScalar(0.12 * (1 - life))
      dummy.updateMatrix()
      mesh.setMatrixAt(index, dummy.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  })

  if (count === 0) return null

  return (
    <instancedMesh key={count} ref={ref} args={[undefined, undefined, count]} frustumCulled={false}>
      <icosahedronGeometry args={[1, 0]} />
      <meshBasicMaterial color="#ffb040" />
    </instancedMesh>
  )
}

function Crystals({ placements }: { placements: Placement[] }) {
  const ref = useRef<InstancedMesh>(null)

  useLayoutEffect(() => {
    if (ref.current) applyPlacements(ref.current, placements.map(spot => ({ ...spot, lift: 1.3 })))
  }, [placements])

  if (placements.length === 0) return null

  return (
    <instancedMesh key={placements.length} ref={ref} args={[undefined, undefined, placements.length]} castShadow>
      <octahedronGeometry args={[1.3, 0]} />
      <meshStandardMaterial color="#8fe6ff" emissive="#3ab8ff" emissiveIntensity={0.8} roughness={0.1} metalness={0.2} />
    </instancedMesh>
  )
}

function Spores({ placements }: { placements: Placement[] }) {
  const ref = useRef<InstancedMesh>(null)

  useLayoutEffect(() => {
    if (ref.current) applyPlacements(ref.current, placements.map(spot => ({ ...spot, lift: 0.12 })))
  }, [placements])

  if (placements.length === 0) return null

  return (
    <instancedMesh key={placements.length} ref={ref} args={[undefined, undefined, placements.length]}>
      <cylinderGeometry args={[1.6, 1.6, 0.05, 14]} />
      <meshStandardMaterial color="#9ad84a" emissive="#5a9a1a" emissiveIntensity={0.6} transparent opacity={0.55} />
    </instancedMesh>
  )
}

const flowAxis = new Vector3(0, 1, 0)
const flowRotation = new Quaternion()
const flowMatrix = new Matrix4()

const chevronsPerTile = 2

const chevron = (() => {
  const shape = new Shape()
  shape.moveTo(-0.95, -0.55)
  shape.lineTo(0, 0.3)
  shape.lineTo(0.95, -0.55)
  shape.lineTo(0.95, -0.05)
  shape.lineTo(0, 0.8)
  shape.lineTo(-0.95, -0.05)
  shape.closePath()
  return new ShapeGeometry(shape)
})()

function Currents({ placements }: { placements: Placement[] }) {
  const arrows = useRef<InstancedMesh>(null)
  const lanes = useRef<InstancedMesh>(null)

  useLayoutEffect(() => {
    const mesh = lanes.current
    if (!mesh) return
    placements.forEach((placement, index) => {
      dummy.position.set(placement.x, 0.09, placement.z)
      dummy.rotation.set(-Math.PI / 2, 0, placement.rotation ?? 0)
      dummy.scale.set(1, 1, 1)
      dummy.updateMatrix()
      mesh.setMatrixAt(index, dummy.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
  }, [placements])

  useFrame(({ clock }) => {
    const mesh = arrows.current
    if (!mesh) return

    placements.forEach((placement, index) => {
      const angle = placement.rotation ?? 0
      for (let copy = 0; copy < chevronsPerTile; copy++) {
        const phase = (clock.elapsedTime * 0.9 + copy / chevronsPerTile + hash(placement.x, placement.z) * 0.2) % 1
        const travel = (phase - 0.5) * cell
        const size = Math.sin(phase * Math.PI) * 0.9
        flowRotation.setFromAxisAngle(flowAxis, angle)
        dummy.quaternion.copy(flowRotation)
        dummy.rotateX(Math.PI / 2)
        dummy.position.set(placement.x + Math.sin(angle) * travel, 0.12, placement.z + Math.cos(angle) * travel)
        dummy.scale.set(size, size, size)
        dummy.updateMatrix()
        flowMatrix.copy(dummy.matrix)
        mesh.setMatrixAt(index * chevronsPerTile + copy, flowMatrix)
      }
    })
    mesh.instanceMatrix.needsUpdate = true
  })

  if (placements.length === 0) return null

  return (
    <>
      <instancedMesh key={`lane${placements.length}`} ref={lanes} args={[undefined, undefined, placements.length]} frustumCulled={false}>
        <planeGeometry args={[cell * 0.92, cell * 0.92]} />
        <meshBasicMaterial color="#7fd8ff" transparent opacity={0.16} depthWrite={false} />
      </instancedMesh>
      <instancedMesh key={`flow${placements.length}`} ref={arrows} args={[chevron, undefined, placements.length * chevronsPerTile]} frustumCulled={false}>
        <meshBasicMaterial color="#e8faff" transparent opacity={0.85} side={DoubleSide} depthWrite={false} />
      </instancedMesh>
    </>
  )
}

const torchLightCount = detectLowPower() ? 3 : 6
const torchLightColor = '#ff9a40'
const torchLightIntensity = 60
const torchPickMs = 250

function TorchLights({ placements }: { placements: Placement[] }) {
  const group = useRef<Group>(null)
  const lastPick = useRef(-Infinity)
  const ground = useMemo(() => new Vector3(), [])
  const ahead = useMemo(() => new Vector3(), [])

  useFrame(({ camera, clock }) => {
    const lights = group.current?.children as PointLight[] | undefined
    if (!lights) return
    const now = clock.elapsedTime * 1000

    if (now - lastPick.current > torchPickMs) {
      lastPick.current = now
      camera.getWorldDirection(ahead)
      const reach = ahead.y < -0.05 ? -camera.position.y / ahead.y : 0
      ground.copy(camera.position).addScaledVector(ahead, reach)
      const nearest = [...placements].sort((a, b) => Math.hypot(a.x - ground.x, a.z - ground.z) - Math.hypot(b.x - ground.x, b.z - ground.z)).slice(0, lights.length)
      lights.forEach((light, index) => {
        const torch = nearest[index]
        light.userData.off = torch === undefined
        if (!torch) return
        const facing = torch.rotation ?? 0
        light.position.set(torch.x + Math.sin(facing) * 0.9, 3.2, torch.z + Math.cos(facing) * 0.9)
        light.userData.seed = torch.x * 0.37 + torch.z * 0.71
      })
    }

    lights.forEach(light => {
      const seed = (light.userData.seed as number | undefined) ?? 0
      light.intensity = light.userData.off !== false ? 0 : torchLightIntensity * (0.85 + Math.sin(clock.elapsedTime * 9 + seed) * 0.08 + Math.sin(clock.elapsedTime * 23 + seed * 3) * 0.05)
    })
  })

  return (
    <group ref={group}>
      {Array.from({ length: torchLightCount }, (_, index) => (
        <pointLight key={index} color={torchLightColor} intensity={0} distance={18} decay={1.5} />
      ))}
    </group>
  )
}

function Flames({ placements }: { placements: Placement[] }) {
  const ref = useRef<InstancedMesh>(null)
  const halo = useRef<InstancedMesh>(null)

  useFrame(({ clock }) => {
    const mesh = ref.current
    const glow = halo.current
    if (!mesh || !glow) return

    placements.forEach((placement, index) => {
      const flicker = 0.85 + Math.sin(clock.elapsedTime * 11 + placement.x) * 0.15
      const facing = placement.rotation ?? 0
      dummy.position.set(placement.x + Math.sin(facing) * 0.45, 3.1, placement.z + Math.cos(facing) * 0.45)
      dummy.rotation.set(0, 0, 0)
      dummy.scale.set(flicker, flicker * 1.3, flicker)
      dummy.updateMatrix()
      mesh.setMatrixAt(index, dummy.matrix)
      dummy.scale.setScalar(flicker * 4.5)
      dummy.updateMatrix()
      glow.setMatrixAt(index, dummy.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
    glow.instanceMatrix.needsUpdate = true
  })

  if (placements.length === 0) return null

  return (
    <>
      <instancedMesh key={placements.length} ref={ref} args={[undefined, undefined, placements.length]} frustumCulled={false}>
        <sphereGeometry args={[0.22, 8, 8]} />
        <meshBasicMaterial color="#ffb040" />
      </instancedMesh>
      <instancedMesh key={`halo-${placements.length}`} ref={halo} args={[undefined, undefined, placements.length]} frustumCulled={false}>
        <sphereGeometry args={[0.22, 10, 10]} />
        <meshBasicMaterial color="#ff9a30" transparent opacity={0.16} depthWrite={false} blending={AdditiveBlending} />
      </instancedMesh>
    </>
  )
}
