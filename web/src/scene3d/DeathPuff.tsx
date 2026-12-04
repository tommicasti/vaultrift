import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { AdditiveBlending, type Group, type Mesh, type MeshBasicMaterial } from 'three'

const motes = 14
const puffMs = 600
const colors = ['#fff2d8', '#ffd890', '#e8e0ff']

export function DeathPuff({ at }: { at: number }) {
  const group = useRef<Group>(null)
  const paths = useMemo(
    () =>
      Array.from({ length: motes }, (_, index) => {
        const angle = (index / motes) * Math.PI * 2 + (index % 3) * 0.4
        return { x: Math.cos(angle), z: Math.sin(angle), rise: 0.8 + ((index * 7) % 5) * 0.35, spread: 1.2 + ((index * 3) % 4) * 0.35 }
      }),
    [],
  )

  useFrame(() => {
    const root = group.current
    if (!root) return
    const progress = (performance.now() - at) / puffMs
    root.visible = progress >= 0 && progress <= 1
    if (!root.visible) return
    const ease = 1 - (1 - progress) ** 2
    root.children.forEach((child, index) => {
      const path = paths[index]
      const mesh = child as Mesh
      mesh.position.set(path.x * path.spread * ease, 1.2 + path.rise * ease * 1.6, path.z * path.spread * ease)
      mesh.scale.setScalar(0.35 + ease * 0.5)
      ;(mesh.material as MeshBasicMaterial).opacity = (1 - progress) * 0.85
    })
  })

  return (
    <group ref={group} visible={false}>
      {paths.map((_, index) => (
        <mesh key={index}>
          <icosahedronGeometry args={[0.3, 0]} />
          <meshBasicMaterial color={colors[index % colors.length]} transparent opacity={0.85} blending={AdditiveBlending} depthWrite={false} />
        </mesh>
      ))}
    </group>
  )
}
