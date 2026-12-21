import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { BufferAttribute, BufferGeometry, Color, DoubleSide, type InstancedMesh, Object3D, type ShaderMaterial, UniformsLib, UniformsUtils, Vector3 } from 'three'
import { groundWetness } from './groundTextures'
import { freeze } from './staticMatrix'

export interface GrassLook {
  base: string
  tip: string
  height: number
}

export interface GrassSpot {
  x: number
  z: number
  scale: number
  turn: number
}

const vertex = `
uniform float time;
uniform float height;
attribute float bend;
varying float vTip;
varying float vShade;
#include <common>
#include <fog_pars_vertex>
void main() {
  vec3 p = position;
  vec4 root = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  float gust = sin(time * 1.6 + root.x * 0.21 + root.z * 0.17) * 0.5 + sin(time * 2.7 + root.x * 0.53) * 0.25;
  float t = p.y;
  p.y *= height;
  vec4 world = modelMatrix * instanceMatrix * vec4(p, 1.0);
  world.x += (gust * 0.35 + bend * 0.15) * t * t * height;
  world.z += gust * 0.12 * t * t * height;
  vTip = t;
  vShade = fract(sin(dot(root.xz, vec2(12.9898, 78.233))) * 43758.5453);
  vec4 mvPosition = viewMatrix * world;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`

const fragment = `
uniform vec3 base;
uniform vec3 tip;
uniform vec3 tint;
varying float vTip;
varying float vShade;
#include <common>
#include <fog_pars_fragment>
void main() {
  vec3 color = mix(base, tip, smoothstep(0.0, 1.0, vTip)) * (0.85 + vShade * 0.3) * tint;
  gl_FragColor = vec4(color, 1.0);
  #include <fog_fragment>
  #include <colorspace_fragment>
}
`

function clump(): BufferGeometry {
  const positions: number[] = []
  const bends: number[] = []
  const blades = 6
  for (let blade = 0; blade < blades; blade++) {
    const angle = (blade / blades) * Math.PI + blade * 0.7
    const offsetX = Math.cos(blade * 2.3) * 0.32
    const offsetZ = Math.sin(blade * 1.7) * 0.32
    const width = 0.11
    const tall = 0.55 + ((blade * 37) % 10) / 25
    const lean = ((blade * 53) % 10) / 10 - 0.5
    const ax = Math.cos(angle) * width
    const az = Math.sin(angle) * width
    positions.push(offsetX - ax, 0, offsetZ - az, offsetX + ax, 0, offsetZ + az, offsetX + lean * 0.2, tall, offsetZ)
    bends.push(lean, lean, lean)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geometry.setAttribute('bend', new BufferAttribute(new Float32Array(bends), 1))
  geometry.computeBoundingSphere()
  return geometry
}

const blades = clump()
const dummy = new Object3D()
const centre = new Vector3()

interface GrassFieldProps {
  look: GrassLook
  spots: GrassSpot[]
  night: boolean
  reach?: number
}

export function GrassField({ look, spots, night, reach = Infinity }: GrassFieldProps) {
  const mesh = useRef<InstancedMesh>(null)

  const uniforms = useMemo(
    () =>
      UniformsUtils.merge([
        UniformsLib.fog,
        { time: { value: 0 }, height: { value: 1 }, base: { value: new Color() }, tip: { value: new Color() }, tint: { value: new Color(1, 1, 1) } },
      ]),
    [],
  )

  useLayoutEffect(() => {
    const placed = mesh.current
    if (!placed) return
    spots.forEach((spot, index) => {
      dummy.position.set(spot.x, 0, spot.z)
      dummy.rotation.set(0, spot.turn, 0)
      dummy.scale.set(spot.scale, spot.scale, spot.scale)
      dummy.updateMatrix()
      placed.setMatrixAt(index, dummy.matrix)
    })
    placed.count = spots.length
    placed.instanceMatrix.needsUpdate = true
    placed.computeBoundingSphere()
    freeze(placed)
  }, [spots])

  useFrame(({ clock, camera }) => {
    const placed = mesh.current
    if (!placed) return
    const sphere = placed.boundingSphere
    if (sphere && reach < Infinity) {
      centre.copy(sphere.center).applyMatrix4(placed.matrixWorld)
      placed.visible = Math.hypot(camera.position.x - centre.x, camera.position.z - centre.z) - sphere.radius < reach
      if (!placed.visible) return
    }
    const material = placed.material as ShaderMaterial
    material.uniforms.time.value = clock.elapsedTime
    material.uniforms.height.value = look.height
    material.uniforms.base.value.set(look.base)
    material.uniforms.tip.value.set(look.tip)
    material.uniforms.tint.value.set(night ? '#4a5490' : '#ffffff')
    material.uniforms.tint.value.multiplyScalar(1 - 0.3 * groundWetness.value)
  })

  if (spots.length === 0) return null
  const capacity = 2 ** Math.ceil(Math.log2(Math.max(1024, spots.length)))

  return (
    <instancedMesh key={capacity} ref={mesh} args={[blades, undefined, capacity]} count={spots.length} renderOrder={2}>
      <shaderMaterial vertexShader={vertex} fragmentShader={fragment} uniforms={uniforms} fog side={DoubleSide} depthWrite={false} />
    </instancedMesh>
  )
}
