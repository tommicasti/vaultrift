import { useFrame } from '@react-three/fiber'
import { useLayoutEffect, useMemo, useRef } from 'react'
import { BufferGeometry, DoubleSide, Float32BufferAttribute, InstancedBufferAttribute, type InstancedMesh, Object3D, type ShaderMaterial } from 'three'

export interface FlameSpot {
  x: number
  z: number
  height: number
  turn: number
}

const vertex = `
attribute float seed;
varying vec2 vUv;
varying float vSeed;
void main() {
  vUv = uv;
  vSeed = seed;
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.0);
}
`

const fragment = `
uniform float time;
varying vec2 vUv;
varying float vSeed;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

void main() {
  vec2 p = vUv;
  float t = time * 1.6 + vSeed * 13.0;
  float rise = noise(vec2(p.x * 4.0 + vSeed * 7.0, p.y * 3.0 - t)) * 0.6 + noise(vec2(p.x * 9.0, p.y * 6.0 - t * 1.7)) * 0.4;
  float width = (1.0 - p.y) * 0.5 + 0.06;
  float body = 1.0 - smoothstep(width * 0.55, width, abs(p.x - 0.5 + (rise - 0.5) * 0.25 * p.y));
  float flame = body * smoothstep(1.0, 0.25, p.y + rise * 0.45);
  if (flame < 0.08) discard;
  vec3 color = mix(vec3(0.55, 0.05, 0.03), vec3(0.95, 0.32, 0.05), smoothstep(0.1, 0.55, flame));
  color = mix(color, vec3(1.0, 0.72, 0.25), smoothstep(0.85, 1.0, flame));
  gl_FragColor = vec4(color, smoothstep(0.08, 0.35, flame) * 0.9);
}
`

function crossedQuads(): BufferGeometry {
  const positions: number[] = []
  const uvs: number[] = []
  for (const turn of [0, Math.PI / 2]) {
    const cx = Math.cos(turn) * 0.5
    const cz = Math.sin(turn) * 0.5
    const corners = [
      [-cx, 0, -cz, 0, 0],
      [cx, 0, cz, 1, 0],
      [cx, 1, cz, 1, 1],
      [-cx, 0, -cz, 0, 0],
      [cx, 1, cz, 1, 1],
      [-cx, 1, -cz, 0, 1],
    ]
    for (const [x, y, z, u, v] of corners) {
      positions.push(x, y, z)
      uvs.push(u, v)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  return geometry
}

const dummy = new Object3D()

export function FlameWall({ spots }: { spots: FlameSpot[] }) {
  const ref = useRef<InstancedMesh>(null)
  const geometry = useMemo(() => {
    const quads = crossedQuads()
    const seeds = new Float32Array(spots.length)
    spots.forEach((spot, index) => (seeds[index] = Math.abs(spot.x * 0.37 + spot.z * 0.71) % 1))
    quads.setAttribute('seed', new InstancedBufferAttribute(seeds, 1))
    return quads
  }, [spots])

  useLayoutEffect(() => {
    const mesh = ref.current
    if (!mesh) return
    spots.forEach((spot, index) => {
      dummy.position.set(spot.x, 0, spot.z)
      dummy.rotation.set(0, spot.turn, 0)
      dummy.scale.set(spot.height * 0.55, spot.height, spot.height * 0.55)
      dummy.updateMatrix()
      mesh.setMatrixAt(index, dummy.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.computeBoundingSphere()
  }, [spots])

  useFrame(({ clock }) => {
    const mesh = ref.current
    if (mesh) (mesh.material as ShaderMaterial).uniforms.time.value = clock.elapsedTime
  })

  if (spots.length === 0) return null

  return (
    <instancedMesh key={spots.length} ref={ref} args={[geometry, undefined, spots.length]} frustumCulled={false}>
      <shaderMaterial
        vertexShader={vertex}
        fragmentShader={fragment}
        uniforms={{ time: { value: 0 } }}
        transparent
        depthWrite={false}
        side={DoubleSide}
      />
    </instancedMesh>
  )
}
