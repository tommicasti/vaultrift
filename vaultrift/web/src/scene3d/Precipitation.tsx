import { useFrame } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { BufferAttribute, BufferGeometry, type Group, LineBasicMaterial, LineSegments, Points, PointsMaterial } from 'three'
import { cell } from './models'
import { type Precipitation as PrecipitationLook, wrap } from './weatherLook'

const box = { x: 90, y: 42, z: 90 }

interface PrecipitationProps {
  look: PrecipitationLook
  follow: () => { x: number; y: number }
  density: number
}

interface Flakes {
  offsets: Float32Array
  positions: BufferAttribute
  object: Points | LineSegments
}

export function Precipitation({ look, follow, density }: PrecipitationProps) {
  const group = useRef<Group>(null)
  const flakes = useRef<Flakes | null>(null)

  useEffect(() => {
    const holder = group.current
    if (!holder) return
    const count = Math.max(1, Math.round(look.count * density))
    const offsets = new Float32Array(count * 3)
    for (let index = 0; index < count; index++) {
      offsets[index * 3] = (Math.random() - 0.5) * box.x
      offsets[index * 3 + 1] = Math.random() * box.y
      offsets[index * 3 + 2] = (Math.random() - 0.5) * box.z
    }
    const streaks = look.streak > 0
    const positions = new BufferAttribute(new Float32Array(count * (streaks ? 6 : 3)), 3)
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', positions)
    const object = streaks
      ? new LineSegments(geometry, new LineBasicMaterial({ color: look.color, transparent: true, opacity: look.opacity, depthWrite: false }))
      : new Points(geometry, new PointsMaterial({ color: look.color, size: look.size, transparent: true, opacity: look.opacity, depthWrite: false }))
    object.frustumCulled = false
    holder.add(object)
    flakes.current = { offsets, positions, object }
    return () => {
      holder.remove(object)
      geometry.dispose()
      const material = object.material
      if (!Array.isArray(material)) material.dispose()
      flakes.current = null
    }
  }, [look, density])

  useFrame((_, delta) => {
    const current = flakes.current
    const holder = group.current
    if (!current || !holder) return
    const step = Math.min(delta, 0.1)
    const spot = follow()
    holder.position.set(spot.x * cell, 0, spot.y * cell)
    const { offsets, positions } = current
    const values = positions.array as Float32Array
    const length = Math.hypot(look.drift, look.fall) || 1
    const tailX = (-look.drift / length) * look.streak
    const tailY = (look.fall / length) * look.streak
    const count = offsets.length / 3
    for (let index = 0; index < count; index++) {
      const at = index * 3
      offsets[at] = wrap(offsets[at] + look.drift * step, box.x)
      offsets[at + 1] = ((offsets[at + 1] - look.fall * step) % box.y + box.y) % box.y
      offsets[at + 2] = wrap(offsets[at + 2] + look.drift * 0.3 * step, box.z)
      if (look.streak > 0) {
        const line = index * 6
        values[line] = offsets[at]
        values[line + 1] = offsets[at + 1]
        values[line + 2] = offsets[at + 2]
        values[line + 3] = offsets[at] + tailX
        values[line + 4] = offsets[at + 1] + tailY
        values[line + 5] = offsets[at + 2]
      } else {
        values[at] = offsets[at]
        values[at + 1] = offsets[at + 1]
        values[at + 2] = offsets[at + 2]
      }
    }
    positions.needsUpdate = true
  })

  return <group ref={group} />
}
