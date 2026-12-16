import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Suspense, useCallback, useMemo, useRef } from 'react'
import { AdditiveBlending, DoubleSide, Group, MeshBasicMaterial, Object3D, PCFShadowMap, PointLight, Vector3 } from 'three'
import type { EquippedItem } from '../api/types'
import { Actor } from './Actor'
import { Decor } from './Decor'
import { DungeonMap } from './DungeonMap'
import { Weather } from './Weather'
import { heroGear } from './heroLook'
import { useKit } from './kit'
import { biomeLook, cell, heroUrl, modelUrls } from './models'
import { detectLowPower } from './viewMode'

export interface HomeBackdropProps {
  biome: string
  classId: string
  gear: readonly Pick<EquippedItem, 'slot' | 'item'>[]
  look?: string | null
  closeUp?: boolean
}

const room = ['#########', '#.......#', '#.......#', '#.......#', '#.......#', '#.......#', '#########']
const fire = { x: 4, y: 3 }
const seat = { x: 2.6, y: 3.15 }
const tent = { x: 1.8, y: 1.75 }
const clear = new Set(['3,2', '4,2', '5,2', '2,3', '3,3', '4,3', '5,3', '6,3', '2,4', '3,4', '4,4', '5,4', '3,5', '4,5', '1,1', '2,1', '3,1', '1,2', '2,2'])
const homeDensity = 1.8
const camp = new Set(['4,3', '3,3', '2,3', '1,1', '2,1', '1,2', '2,2'])
const everywhere = () => true
const lowPower = detectLowPower()
const focus = new Vector3(fire.x * cell - 2.6, 1.3, fire.y * cell + 0.2)

export default function HomeBackdrop(props: HomeBackdropProps) {
  return (
    <Canvas
      className="home-backdrop"
      shadows={lowPower ? false : { type: PCFShadowMap }}
      dpr={lowPower ? [1, 1.5] : [1, 2]}
      camera={{ fov: 46, near: 0.3, far: 120, position: [fire.x * cell + 4, 6, fire.y * cell + 12] }}
    >
      <Suspense fallback={null}>
        <Hideout {...props} />
      </Suspense>
    </Canvas>
  )
}

function Hideout({ biome, classId, gear, look: heroLook, closeUp = false }: HomeBackdropProps) {
  const kit = useKit(modelUrls.dungeon)
  const look = biomeLook(biome)
  const worn = useMemo(() => heroGear(gear), [gear])

  return (
    <>
      <color attach="background" args={[look.fog]} />
      <fog attach="fog" args={[look.fog, 18, 46]} />
      <hemisphereLight args={[look.ambient, '#000000', 0.45]} />
      <SlowCamera closeUp={closeUp} />
      <DungeonMap map={room} focusY={room.length + 2} biome={biome} kit={kit} blocked={camp} propDensity={homeDensity} />
      <Weather biome={biome} x={fire.x} y={fire.y} lit={everywhere} />
      <Tent x={tent.x * cell} z={tent.y * cell} biome={biome} />
      <Decor map={room} biome={biome} blocked={clear} />
      <Campfire x={fire.x * cell} z={fire.y * cell} />
      <Log x={seat.x * cell - Math.sin(facingFire) * 0.15} z={seat.y * cell - Math.cos(facingFire) * 0.15} angle={facingFire} />
      <SeatedHero classId={classId} mainHand={worn.mainHandModel} offHand={worn.offHandModel} outfit={worn.outfit} look={heroLook} />
    </>
  )
}

const face = new Vector3(seat.x * cell, 1.55, seat.y * cell)
const wide = { position: new Vector3(), target: new Vector3() }
const near = { position: new Vector3(), target: new Vector3() }
const shot = { position: new Vector3(), target: new Vector3() }

function SlowCamera({ closeUp }: { closeUp: boolean }) {
  const { camera, size } = useThree()
  const blend = useRef(closeUp ? 1 : 0)

  useFrame(({ clock }, delta) => {
    const t = clock.elapsedTime
    const portrait = Math.min(2.3, Math.max(1, 1.2 / (size.width / Math.max(1, size.height))))
    const angle = 0.32 + Math.sin(t * 0.07) * 0.1
    const distance = 10.5 * portrait
    wide.position.set(focus.x + Math.sin(angle) * distance, 5.2 + Math.sin(t * 0.11) * 0.25, focus.z + Math.cos(angle) * distance)
    wide.target.set(focus.x - (portrait - 1) * 1.2, focus.y - (portrait - 1) * 0.8, focus.z)

    const facing = facingFire + Math.sin(t * 0.25) * 0.35
    const shift = size.width > 760 ? 1.1 : 0
    const reach = 5.4 * Math.min(1.6, portrait)
    near.position.set(face.x + Math.sin(facing) * reach + Math.cos(facing) * shift, face.y + 0.9, face.z + Math.cos(facing) * reach - Math.sin(facing) * shift)
    near.target.set(face.x + Math.cos(facing) * shift, face.y - (size.width > 760 ? 0.1 : 1.1), face.z - Math.sin(facing) * shift)

    blend.current += ((closeUp ? 1 : 0) - blend.current) * Math.min(1, delta * 3)
    shot.position.lerpVectors(wide.position, near.position, blend.current)
    shot.target.lerpVectors(wide.target, near.target, blend.current)
    camera.position.copy(shot.position)
    camera.lookAt(shot.target)
  })

  return null
}

interface SeatedHeroProps {
  classId: string
  mainHand?: string
  offHand?: string
  outfit: ReturnType<typeof heroGear>['outfit']
  look?: string | null
}

const sitDrop = 0.08
const thighLift = -1.5
const kneeBend = 1.45
const facingFire = Math.atan2(fire.x - seat.x, fire.y - seat.y)
const restPose = new WeakMap<Object3D, number>()

function bend(bone: Object3D | undefined, by: number) {
  if (!bone) return
  if (!restPose.has(bone)) restPose.set(bone, bone.rotation.x)
  bone.rotation.x = (restPose.get(bone) ?? 0) + by
}

function SeatedHero({ classId, mainHand, offHand, outfit, look }: SeatedHeroProps) {
  const posed = useCallback((body: Object3D) => {
    body.position.y = -sitDrop
    for (const side of ['l', 'r']) {
      bend(body.getObjectByName(`upperleg${side}`), thighLift)
      bend(body.getObjectByName(`lowerleg${side}`), kneeBend)
    }
  }, [])

  return (
    <Actor
      url={heroUrl(classId)}
      x={seat.x}
      y={seat.y}
      rotation={facingFire}
      idle="Idle"
      mainHand={mainHand}
      offHand={offHand}
      outfit={outfit}
      look={look}
      posed={posed}
    />
  )
}

function Log({ x, z, angle }: { x: number; z: number; angle: number }) {
  return (
    <mesh position={[x, 0.32, z]} rotation={[0, angle, Math.PI / 2]} castShadow receiveShadow>
      <cylinderGeometry args={[0.34, 0.38, 2.6, 10]} />
      <meshStandardMaterial color="#5a3d26" roughness={0.95} />
    </mesh>
  )
}

const stones = Array.from({ length: 10 }, (_, index) => {
  const angle = (index / 10) * Math.PI * 2
  return { x: Math.cos(angle) * 1.15, z: Math.sin(angle) * 1.15, size: 0.22 + ((index * 7) % 5) * 0.03 }
})

const logs = Array.from({ length: 5 }, (_, index) => (index / 5) * Math.PI * 2)

const embers = Array.from({ length: 22 }, (_, index) => ({
  phase: (index * 0.137) % 1,
  angle: index * 2.4,
  radius: 0.15 + ((index * 13) % 7) * 0.06,
  speed: 0.35 + ((index * 5) % 4) * 0.1,
}))

function Campfire({ x, z }: { x: number; z: number }) {
  const light = useRef<PointLight>(null)
  const flames = useRef<Group>(null)
  const sparks = useRef<Group>(null)
  const flameMaterials = useMemo(
    () =>
      ['#ff5a14', '#ff9a2a', '#ffe08a'].map(
        color => new MeshBasicMaterial({ color, transparent: true, opacity: 0.85, blending: AdditiveBlending, depthWrite: false }),
      ),
    [],
  )

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const flicker = 0.82 + Math.sin(t * 9.1) * 0.08 + Math.sin(t * 23.7) * 0.06 + Math.sin(t * 3.3) * 0.05
    if (light.current) light.current.intensity = 160 * flicker
    flames.current?.children.forEach((child, index) => {
      const sway = Math.sin(t * (5 + index * 1.7) + index) * 0.12
      child.scale.set(1 + sway * 0.4, flicker * (1 + Math.sin(t * (11 + index * 3)) * 0.12), 1 - sway * 0.3)
      child.rotation.y = t * (0.8 + index * 0.4)
    })
    sparks.current?.children.forEach((child, index) => {
      const ember = embers[index]
      const progress = (t * ember.speed + ember.phase) % 1
      child.position.set(Math.cos(ember.angle + progress * 2) * ember.radius, 0.5 + progress * 4.2, Math.sin(ember.angle + progress * 2) * ember.radius)
      child.scale.setScalar(1 - progress)
    })
  })

  return (
    <group position={[x, 0, z]}>
      {stones.map((stone, index) => (
        <mesh key={index} position={[stone.x, stone.size * 0.6, stone.z]} castShadow receiveShadow>
          <dodecahedronGeometry args={[stone.size, 0]} />
          <meshStandardMaterial color="#6a6560" roughness={1} />
        </mesh>
      ))}
      {logs.map((angle, index) => (
        <mesh key={index} position={[Math.cos(angle) * 0.35, 0.25, Math.sin(angle) * 0.35]} rotation={[0, -angle, Math.PI / 2 - 0.35]} castShadow>
          <cylinderGeometry args={[0.13, 0.16, 1.3, 7]} />
          <meshStandardMaterial color="#4a3020" roughness={1} emissive="#ff4a10" emissiveIntensity={0.18} />
        </mesh>
      ))}
      <group ref={flames} position={[0, 0.35, 0]}>
        {flameMaterials.map((material, index) => (
          <mesh key={index} material={material} position={[0, (0.9 - index * 0.2) * 0.5, 0]}>
            <coneGeometry args={[0.55 - index * 0.14, 1.9 - index * 0.45, 7, 1, true]} />
          </mesh>
        ))}
      </group>
      <group ref={sparks}>
        {embers.map((_, index) => (
          <Ember key={index} />
        ))}
      </group>
      <pointLight ref={light} position={[0, 1.6, 0]} color="#ff9a48" distance={42} decay={1.6} castShadow={!lowPower} shadow-mapSize={[512, 512]} />
    </group>
  )
}

function Ember() {
  return (
    <mesh>
      <sphereGeometry args={[0.045, 5, 5]} />
      <meshBasicMaterial color="#ffb050" />
    </mesh>
  )
}

const tentCloth: Record<string, string> = {
  snow: '#b8402e',
  forest: '#6a7a3a',
  desert: '#d8b878',
  volcano: '#5a4a44',
  swamp: '#5a6a44',
  fungal: '#6a4a7a',
  sky: '#e8e0d0',
  ruins: '#4a6a62',
}

const tentDepth = 3.4
const tentWidth = 3
const tentHeight = 2.5

function Tent({ x, z, biome }: { x: number; z: number; biome: string }) {
  const cloth = tentCloth[biome] ?? '#8a5a3a'
  const snowy = biome === 'snow'
  const slope = Math.hypot(tentWidth / 2, tentHeight)
  const tilt = Math.atan2(tentWidth / 2, tentHeight)

  return (
    <group position={[x, 0, z]} rotation={[0, 0.45, 0]}>
      {[-1, 1].map(side => (
        <mesh key={side} position={[(side * tentWidth) / 4, tentHeight / 2, 0]} rotation={[0, 0, side * tilt]} castShadow receiveShadow>
          <boxGeometry args={[0.06, slope, tentDepth]} />
          <meshStandardMaterial color={cloth} roughness={0.9} />
        </mesh>
      ))}
      {snowy &&
        [-1, 1].map(side => (
          <mesh key={`snow-${side}`} position={[(side * tentWidth) / 4 + side * 0.04, tentHeight / 2 + 0.35, 0]} rotation={[0, 0, side * tilt]}>
            <boxGeometry args={[0.1, slope * 0.55, tentDepth * 1.02]} />
            <meshStandardMaterial color="#f6faff" roughness={0.7} />
          </mesh>
        ))}
      {[-1, 1].map(end => (
        <mesh key={`gable-${end}`} position={[0, tentHeight / 3, (end * tentDepth) / 2]} scale={[tentWidth / Math.sqrt(3), tentHeight / 1.5, 1]} castShadow>
          <circleGeometry args={[1, 3, Math.PI / 2]} />
          <meshStandardMaterial color={cloth} roughness={0.9} side={DoubleSide} />
        </mesh>
      ))}
      <mesh position={[0, tentHeight * 0.22, tentDepth / 2 + 0.02]} scale={[tentWidth / Math.sqrt(3) * 0.45, (tentHeight / 1.5) * 0.45, 1]}>
        <circleGeometry args={[1, 3, Math.PI / 2]} />
        <meshBasicMaterial color="#120c08" />
      </mesh>
      {[-1, 1].map(end => (
        <mesh key={`pole-${end}`} position={[0, tentHeight / 2 + 0.1, (end * tentDepth) / 2]}>
          <cylinderGeometry args={[0.05, 0.05, tentHeight + 0.2, 6]} />
          <meshStandardMaterial color="#5a3d26" roughness={1} />
        </mesh>
      ))}
      <mesh position={[0, tentHeight + 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.05, 0.05, tentDepth + 0.3, 6]} />
        <meshStandardMaterial color="#5a3d26" roughness={1} />
      </mesh>
      <mesh position={[0.2, 0.12, tentDepth / 2 + 0.7]} rotation={[0, 0.3, 0]} receiveShadow>
        <boxGeometry args={[1.2, 0.18, 0.7]} />
        <meshStandardMaterial color="#7a5a3a" roughness={1} />
      </mesh>
    </group>
  )
}
