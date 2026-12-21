import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import type { Group, Mesh, MeshBasicMaterial } from 'three'
import { cell } from '../scene3d/models'
import { chargeBox, progressOf, volleyAngles, volleyReach, type Telegraph } from './telegraphs'
import { shapes } from '../scene3d/sharedGeometry'

const danger = '#ff3b2a'
const lift = 0.14

function useFill(telegraph: Telegraph, apply: (progress: number) => void) {
  useFrame(() => apply(progressOf(telegraph, performance.now())))
}

function SlamMark({ telegraph }: { telegraph: Telegraph }) {
  const fill = useRef<Mesh>(null)
  const edge = useRef<Mesh>(null)
  const radius = telegraph.radius * cell

  useFill(telegraph, progress => {
    fill.current?.scale.setScalar(Math.max(0.02, progress))
    if (edge.current) (edge.current.material as MeshBasicMaterial).opacity = 0.55 + 0.4 * Math.sin(performance.now() / 70) ** 2
  })

  return (
    <group position={[telegraph.toX * cell, lift, telegraph.toY * cell]} rotation={[-Math.PI / 2, 0, 0]}>
      <mesh ref={edge}>
        <primitive object={shapes.ring(radius * 0.94, radius, 48)} attach="geometry" />
        <meshBasicMaterial color={danger} transparent opacity={0.8} depthWrite={false} />
      </mesh>
      <mesh>
        <primitive object={shapes.circle(radius, 48)} attach="geometry" />
        <meshBasicMaterial color={danger} transparent opacity={0.12} depthWrite={false} />
      </mesh>
      <mesh ref={fill}>
        <primitive object={shapes.circle(radius, 48)} attach="geometry" />
        <meshBasicMaterial color={danger} transparent opacity={0.32} depthWrite={false} />
      </mesh>
    </group>
  )
}

function ChargeMark({ telegraph }: { telegraph: Telegraph }) {
  const fill = useRef<Group>(null)
  const box = chargeBox(telegraph)
  const width = Math.max(0.6, telegraph.radius * 2) * cell
  const length = Math.max(0.5, box.length) * cell

  useFill(telegraph, progress => {
    if (!fill.current) return
    fill.current.scale.set(1, 1, Math.max(0.02, progress))
  })

  return (
    <group position={[box.x * cell, lift, box.y * cell]} rotation={[0, box.angle, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[width, length]} />
        <meshBasicMaterial color={danger} transparent opacity={0.14} depthWrite={false} />
      </mesh>
      <group position={[0, 0.01, -length / 2]}>
        <group ref={fill}>
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, length / 2]}>
            <planeGeometry args={[width, length]} />
            <meshBasicMaterial color={danger} transparent opacity={0.34} depthWrite={false} />
          </mesh>
        </group>
      </group>
    </group>
  )
}

function VolleyMark({ telegraph }: { telegraph: Telegraph }) {
  const lines = useRef<Group>(null)
  const reach = volleyReach * cell

  useFill(telegraph, progress => {
    lines.current?.children.forEach(child => {
      const material = (child as Mesh).material as MeshBasicMaterial
      material.opacity = 0.15 + 0.45 * progress
    })
  })

  return (
    <group ref={lines} position={[telegraph.fromX * cell, lift, telegraph.fromY * cell]}>
      {volleyAngles(telegraph).map(angle => (
        <mesh key={angle} rotation={[-Math.PI / 2, 0, angle]} position={[Math.sin(angle) * (reach / 2), 0, Math.cos(angle) * (reach / 2)]}>
          <planeGeometry args={[0.35, reach]} />
          <meshBasicMaterial color="#ff8a3a" transparent opacity={0.2} depthWrite={false} />
        </mesh>
      ))}
    </group>
  )
}

export function TelegraphMarks({ telegraphs }: { telegraphs: Telegraph[] }) {
  return (
    <>
      {telegraphs.map(telegraph =>
        telegraph.move === 'Slam' ? (
          <SlamMark key={telegraph.key} telegraph={telegraph} />
        ) : telegraph.move === 'Charge' ? (
          <ChargeMark key={telegraph.key} telegraph={telegraph} />
        ) : (
          <VolleyMark key={telegraph.key} telegraph={telegraph} />
        ),
      )}
    </>
  )
}
