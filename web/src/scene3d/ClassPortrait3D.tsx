import { Canvas, useFrame } from '@react-three/fiber'
import { Suspense, useRef } from 'react'
import { Group } from 'three'
import { Actor, type Outfit } from './Actor'
import { heroUrl } from './models'

interface ClassPortrait3DProps {
  classId: string
  look?: string | null
  active?: boolean
}

const classWeapons: Record<string, { mainHand?: string; offHand?: string }> = {
  knight: { mainHand: 'sword-b', offHand: 'shield-a' },
  berserker: { mainHand: 'axe-a' },
  ranger: { mainHand: 'bow' },
  rogue: { mainHand: 'dagger', offHand: 'dagger' },
  mage: { mainHand: 'staff' },
}

const dressed: Outfit = { head: false, cloak: '', body: true, feet: true }

export default function ClassPortrait3D({ classId, look, active = false }: ClassPortrait3DProps) {
  return (
    <Canvas className="class-portrait-3d" dpr={[1, 1.5]} camera={{ fov: 30, position: [0, 1.9, 6.4] }}>
      <hemisphereLight args={['#fff4e0', '#3a3040', 1.7]} />
      <directionalLight position={[3, 6, 5]} intensity={1.5} />
      <directionalLight position={[-4, 3, -3]} intensity={0.6} color="#9ac8ff" />
      <Suspense fallback={null}>
        <Turntable classId={classId} look={look} active={active} />
      </Suspense>
    </Canvas>
  )
}

function Turntable({ classId, look, active }: ClassPortrait3DProps) {
  const spin = useRef<Group>(null)
  const weapons = classWeapons[classId] ?? {}

  useFrame(({ camera }, delta) => {
    if (spin.current) spin.current.rotation.y += delta * (active ? 1.2 : 0.35)
    camera.lookAt(0, 1.05, 0)
  })

  return (
    <group ref={spin} rotation={[0, -0.5, 0]}>
      <Actor
        url={heroUrl(classId)}
        x={0}
        y={0}
        rotation={0}
        idle={weapons.mainHand ? 'Idle' : 'Unarmed_Idle'}
        mainHand={weapons.mainHand}
        offHand={weapons.offHand}
        outfit={dressed}
        look={look}
      />
    </group>
  )
}
