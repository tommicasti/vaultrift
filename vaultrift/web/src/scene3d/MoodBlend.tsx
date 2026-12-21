import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { Color, Fog, type HemisphereLight } from 'three'

interface MoodBlendProps {
  fog: string
  near: number
  far: number
  sky: string
  ground: string
  intensity: number
}

const target = new Color()

export function MoodBlend({ fog, near, far, sky, ground, intensity }: MoodBlendProps) {
  const light = useRef<HemisphereLight>(null)
  const started = useRef(false)

  useFrame(({ scene }, delta) => {
    const blend = started.current ? Math.min(1, delta * 0.9) : 1
    started.current = true
    if (!(scene.fog instanceof Fog)) scene.fog = new Fog(fog, near, far)
    const mist = scene.fog as Fog
    mist.color.lerp(target.set(fog), blend)
    mist.near += (near - mist.near) * blend
    mist.far += (far - mist.far) * blend
    const hemisphere = light.current
    if (!hemisphere) return
    hemisphere.color.lerp(target.set(sky), blend)
    hemisphere.groundColor.lerp(target.set(ground), blend)
    hemisphere.intensity += (intensity - hemisphere.intensity) * blend
  })

  return <hemisphereLight ref={light} />
}
