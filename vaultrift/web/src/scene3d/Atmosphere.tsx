import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Points, PointsMaterial } from 'three'
import { atmosphereFor, blinkAt, nextWetness, type AtmosphereInput, type AtmosphereLayer } from './atmosphereRules'
import { groundWetness } from './groundTextures'
import { cell } from './models'

interface Spot {
  x: number
  y: number
}

interface Props extends AtmosphereInput {
  follow: () => Spot
  density: number
}

const span = cell * 11

let soft: CanvasTexture | null = null

function softDot(): CanvasTexture {
  if (soft) return soft
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 32
  const context = canvas.getContext('2d')
  if (context) {
    const gradient = context.createRadialGradient(16, 16, 0, 16, 16, 16)
    gradient.addColorStop(0, 'rgba(255,255,255,1)')
    gradient.addColorStop(0.35, 'rgba(255,255,255,0.55)')
    gradient.addColorStop(1, 'rgba(255,255,255,0)')
    context.fillStyle = gradient
    context.fillRect(0, 0, 32, 32)
  }
  soft = new CanvasTexture(canvas)
  return soft
}

function noise(index: number, salt: number): number {
  let value = Math.imul(index ^ (salt * 0x9e3779b1), 0x85ebca6b)
  value = Math.imul(value ^ (value >>> 13), 0xc2b2ae35)
  return ((value ^ (value >>> 16)) >>> 0) / 4294967295
}

function wrap(value: number, size: number): number {
  return ((((value + size / 2) % size) + size) % size) - size / 2
}

function rgb(hex: string): [number, number, number] {
  const value = parseInt(hex.slice(1), 16)
  return [((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255]
}

function Layer({ layer, follow, density }: { layer: AtmosphereLayer; follow: () => Spot; density: number }) {
  const points = useRef<Points>(null)
  const count = Math.max(8, Math.round(layer.count * density))

  const { geometry, seeds, base } = useMemo(() => {
    const seeds = new Float32Array(count * 4)
    for (let index = 0; index < count; index++) {
      seeds[index * 4] = noise(index, 11) * span - span / 2
      seeds[index * 4 + 1] = noise(index, 12)
      seeds[index * 4 + 2] = noise(index, 13) * span - span / 2
      seeds[index * 4 + 3] = noise(index, 14)
    }
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3))
    geometry.setAttribute('color', new BufferAttribute(new Float32Array(count * 3), 3))
    return { geometry, seeds, base: rgb(layer.color) }
  }, [count, layer.color])

  const material = useMemo(
    () =>
      new PointsMaterial({
        size: layer.size,
        map: softDot(),
        vertexColors: true,
        transparent: true,
        opacity: layer.kind === 'heat' ? 0.13 : layer.kind === 'dust' ? 0.55 : 1,
        depthWrite: false,
        blending: AdditiveBlending,
      }),
    [layer],
  )

  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
    },
    [geometry, material],
  )

  useFrame(({ clock }) => {
    const cloud = points.current
    if (!cloud) return
    const time = clock.elapsedTime
    const spot = follow()
    const centerX = spot.x * cell
    const centerZ = spot.y * cell
    const position = cloud.geometry.getAttribute('position') as BufferAttribute
    const color = cloud.geometry.getAttribute('color') as BufferAttribute
    const tall = layer.high - layer.low
    for (let index = 0; index < count; index++) {
      const phase = seeds[index * 4 + 3]
      const swayX = Math.sin(time * 0.7 + phase * 9) * layer.wander + Math.sin(time * 1.9 + phase * 4) * layer.wander * 0.3
      const swayZ = Math.cos(time * 0.5 + phase * 7) * layer.wander
      const x = wrap(seeds[index * 4] + swayX - centerX, span) + centerX
      const z = wrap(seeds[index * 4 + 2] + swayZ - centerZ, span) + centerZ
      const lifted = layer.rise > 0 ? (seeds[index * 4 + 1] + (time * layer.rise) / Math.max(tall, 0.1)) % 1 : seeds[index * 4 + 1] + Math.sin(time * 0.9 + phase * 5) * 0.08
      const y = layer.low + tall * lifted
      const fade = layer.rise > 0 ? Math.sin(Math.PI * Math.min(1, Math.max(0, lifted))) : 1
      const glow = blinkAt(time, phase, layer.blink * (0.7 + phase * 0.6)) * fade
      position.setXYZ(index, x, y, z)
      color.setXYZ(index, base[0] * glow, base[1] * glow, base[2] * glow)
    }
    position.needsUpdate = true
    color.needsUpdate = true
  })

  return <points ref={points} geometry={geometry} material={material} frustumCulled={false} />
}

export function Atmosphere({ biome, night, weather, indoor, follow, density }: Props) {
  const found = atmosphereFor({ biome, night, weather, indoor })

  useFrame((_, delta) => {
    groundWetness.value = nextWetness(groundWetness.value, indoor ? null : weather, Math.min(delta, 0.5))
  })

  return (
    <>
      {found.map(layer => (
        <Layer key={layer.kind} layer={layer} follow={follow} density={density} />
      ))}
    </>
  )
}
