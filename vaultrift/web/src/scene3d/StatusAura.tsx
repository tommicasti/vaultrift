import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { AdditiveBlending, type Group, type Mesh, type MeshBasicMaterial } from 'three'

export type AuraKind = 'fire' | 'poison'

export interface Aura {
  kind: AuraKind
  until: number
}

const flames = 9
const bubbles = 7
const flameRadius = 1.15
const fireColors = ['#ff5a1a', '#ff8a2a', '#ffc040']

export function StatusAura({ aura }: { aura: Aura | undefined }) {
  const group = useRef<Group>(null)

  useFrame(({ clock }) => {
    const root = group.current
    if (!root) return
    const active = aura !== undefined && performance.now() < aura.until
    root.visible = active
    if (!active) return
    const time = clock.elapsedTime

    root.children.forEach((child, index) => {
      const mesh = child as Mesh
      const material = mesh.material as MeshBasicMaterial
      if (aura.kind === 'fire') {
        const angle = (index / flames) * Math.PI * 2 + time * 1.6
        const flicker = 0.75 + Math.sin(time * 13 + index * 2.1) * 0.25 + Math.sin(time * 29 + index) * 0.1
        mesh.position.set(Math.cos(angle) * flameRadius, 0.35 + flicker * 0.55, Math.sin(angle) * flameRadius)
        mesh.scale.set(0.55 * flicker, 1.3 * flicker, 0.55 * flicker)
        material.opacity = 0.55 + flicker * 0.3
      } else {
        const cycle = (time * 0.7 + index / bubbles) % 1
        const angle = index * 2.4
        mesh.position.set(Math.cos(angle) * 0.9, 0.4 + cycle * 3.2, Math.sin(angle) * 0.9)
        const size = 0.18 + Math.sin(cycle * Math.PI) * 0.14
        mesh.scale.setScalar(size / 0.2)
        material.opacity = Math.sin(cycle * Math.PI) * 0.8
      }
    })
  })

  if (!aura) return null

  return (
    <group ref={group} visible={false}>
      {aura.kind === 'fire'
        ? Array.from({ length: flames }, (_, index) => (
            <mesh key={`fire-${index}`}>
              <coneGeometry args={[0.45, 1.4, 6, 1, true]} />
              <meshBasicMaterial color={fireColors[index % fireColors.length]} transparent opacity={0.8} blending={AdditiveBlending} depthWrite={false} />
            </mesh>
          ))
        : Array.from({ length: bubbles }, (_, index) => (
            <mesh key={`poison-${index}`}>
              <sphereGeometry args={[0.2, 8, 6]} />
              <meshBasicMaterial color={index % 2 === 0 ? '#7cff5a' : '#4fd86a'} transparent opacity={0.7} blending={AdditiveBlending} depthWrite={false} />
            </mesh>
          ))}
    </group>
  )
}
