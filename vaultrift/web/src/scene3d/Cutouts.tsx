import { useFrame, useLoader } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { Color, DoubleSide, type InstancedMesh, Object3D, PlaneGeometry, TextureLoader, UniformsLib, UniformsUtils, Vector4 } from 'three'

export interface CutoutFrame {
  u0: number
  v0: number
  u1: number
  v1: number
  aspect: number
}

export interface CutoutSpot {
  x: number
  z: number
  height: number
  flip: boolean
}

const vertex = `
uniform vec4 frame;
uniform float aspect;
uniform float time;
uniform float sway;
varying vec2 vUv;
#include <common>
#include <fog_pars_vertex>
void main() {
  mat4 placed = modelMatrix * instanceMatrix;
  vec3 center = placed[3].xyz;
  float height = length(placed[1].xyz);
  float side = sign(placed[0][0]);
  vec3 right = normalize(vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]));
  vec2 p = position.xy;
  float bend = sway * p.y * p.y * height * sin(time * 1.7 + center.x * 0.37 + center.z * 0.23);
  vec3 world = center + right * (p.x * height * aspect + bend) + vec3(0.0, p.y * height, 0.0);
  vUv = vec2(mix(frame.x, frame.z, side > 0.0 ? p.x + 0.5 : 0.5 - p.x), mix(frame.y, frame.w, p.y));
  vec4 mvPosition = viewMatrix * vec4(world, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`

const fragment = `
uniform sampler2D map;
uniform vec3 tint;
varying vec2 vUv;
#include <common>
#include <fog_pars_fragment>
void main() {
  vec4 color = texture2D(map, vUv);
  if (color.a < 0.45) discard;
  gl_FragColor = vec4(pow(color.rgb, vec3(2.2)) * tint, 1.0);
  #include <fog_fragment>
  #include <colorspace_fragment>
}
`

const dummy = new Object3D()
const card = new PlaneGeometry(1, 1).translate(0, 0.5, 0)

interface CutoutInstancesProps {
  url: string
  frame: CutoutFrame
  spots: CutoutSpot[]
  sway?: number
  night: boolean
}

export function CutoutInstances({ url, frame, spots, sway = 0, night }: CutoutInstancesProps) {
  const texture = useLoader(TextureLoader, url)
  const mesh = useRef<InstancedMesh>(null)
  const shadows = useRef<InstancedMesh>(null)

  const uniforms = useMemo(
    () =>
      UniformsUtils.merge([
        UniformsLib.fog,
        {
          map: { value: null },
          frame: { value: new Vector4() },
          aspect: { value: 1 },
          time: { value: 0 },
          sway: { value: 0 },
          tint: { value: new Color(1, 1, 1) },
        },
      ]),
    [],
  )

  useLayoutEffect(() => {
    const placed = mesh.current
    const shade = shadows.current
    if (!placed || !shade) return
    spots.forEach((spot, index) => {
      dummy.position.set(spot.x, 0, spot.z)
      dummy.rotation.set(0, 0, 0)
      dummy.scale.set(spot.flip ? -1 : 1, spot.height, 1)
      dummy.updateMatrix()
      placed.setMatrixAt(index, dummy.matrix)
      const radius = Math.min(spot.height * frame.aspect * 0.42, 2.6)
      dummy.position.set(spot.x, 0.02, spot.z)
      dummy.rotation.set(-Math.PI / 2, 0, 0)
      dummy.scale.set(radius, radius * 0.6, 1)
      dummy.updateMatrix()
      shade.setMatrixAt(index, dummy.matrix)
    })
    placed.instanceMatrix.needsUpdate = true
    shade.instanceMatrix.needsUpdate = true
    placed.computeBoundingSphere()
    shade.computeBoundingSphere()
  }, [spots, frame])

  useFrame(({ clock }) => {
    const placed = mesh.current
    if (!placed) return
    const material = placed.material as unknown as { uniforms: typeof uniforms }
    material.uniforms.map.value = texture
    material.uniforms.frame.value.set(frame.u0, frame.v0, frame.u1, frame.v1)
    material.uniforms.aspect.value = frame.aspect
    material.uniforms.time.value = clock.elapsedTime
    material.uniforms.sway.value = sway
    material.uniforms.tint.value.set(night ? '#5a66a8' : '#ffffff')
  })

  if (spots.length === 0) return null

  return (
    <>
      <instancedMesh key={`cut-${spots.length}`} ref={mesh} args={[card, undefined, spots.length]} frustumCulled={false}>
        <shaderMaterial vertexShader={vertex} fragmentShader={fragment} uniforms={uniforms} fog side={DoubleSide} />
      </instancedMesh>
      <instancedMesh key={`shade-${spots.length}`} ref={shadows} args={[undefined, undefined, spots.length]} renderOrder={1}>
        <circleGeometry args={[1, 20]} />
        <meshBasicMaterial color="#3a2c5a" transparent opacity={0.28} depthWrite={false} />
      </instancedMesh>
    </>
  )
}
