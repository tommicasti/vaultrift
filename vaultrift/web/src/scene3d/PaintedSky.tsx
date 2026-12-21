import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { BackSide, Color, Group, Mesh, ShaderMaterial, Vector3 } from 'three'
import { skyColors } from './skyColors'

const tint = new Color()
const sunDirection = new Vector3(-0.14, 0.16, -1).normalize()

const vertex = `
varying vec3 vDirection;
void main() {
  vDirection = normalize(position);
  vec4 world = modelMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`

const fragment = `
uniform vec3 zenith;
uniform vec3 horizon;
uniform vec3 sunColor;
uniform vec3 cloud;
uniform vec3 shade;
uniform vec3 sun;
uniform float time;
uniform float night;
varying vec3 vDirection;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

float fbm(vec2 p) {
  return noise(p) * 0.55 + noise(p * 2.1) * 0.3 + noise(p * 4.3) * 0.15;
}

void main() {
  vec3 direction = normalize(vDirection);
  float height = direction.y;
  vec3 color = mix(horizon, zenith, smoothstep(-0.02, 0.55, height));

  float toSun = acos(clamp(dot(direction, sun), -1.0, 1.0));
  vec3 side = normalize(cross(sun, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(side, sun);
  float angle = atan(dot(direction, up), dot(direction, side));
  float rays = smoothstep(0.35, 0.95, sin(angle * 11.0 + time * 0.04) * 0.5 + 0.5 + noise(vec2(angle * 3.0, time * 0.05)) * 0.3);
  float reach = exp(-toSun * 1.6) * smoothstep(-0.05, 0.1, height);
  color = mix(color, sunColor, rays * reach * 0.55 * (1.0 - night));
  color += sunColor * exp(-toSun * 14.0) * mix(0.9, 0.5, night);

  vec2 drift = direction.xz / (height + 0.28) * 1.4 + vec2(time * 0.006, 0.0);
  float puff = smoothstep(0.52, 0.78, fbm(drift));
  float belly = smoothstep(0.5, 0.9, fbm(drift + vec2(0.0, 0.35)));
  vec3 clouds = mix(cloud, shade, belly * 0.7);
  color = mix(color, clouds, puff * smoothstep(0.0, 0.12, height) * 0.92);

  float stars = step(0.997, hash(floor(direction.xz / (height + 0.05) * 140.0))) * smoothstep(0.1, 0.5, height);
  color += vec3(stars) * night * (1.0 - puff);

  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
`

interface PaintedSkyProps {
  night: boolean
  mood: keyof typeof skyColors
}

export function PaintedSky({ night, mood }: PaintedSkyProps) {
  const dome = useRef<Mesh>(null)
  const birds = useRef<Group>(null)
  const palette = skyColors[mood]

  useFrame(({ camera, clock }, delta) => {
    const mesh = dome.current
    if (mesh) {
      const uniforms = (mesh.material as ShaderMaterial).uniforms
      uniforms.time.value = clock.elapsedTime
      uniforms.night.value = night ? 1 : 0
      const blend = Math.min(1, delta * 0.9)
      uniforms.zenith.value.lerp(tint.set(palette.zenith), blend)
      uniforms.horizon.value.lerp(tint.set(palette.horizon), blend)
      uniforms.sunColor.value.lerp(tint.set(palette.sun), blend)
      uniforms.cloud.value.lerp(tint.set(palette.cloud), blend)
      uniforms.shade.value.lerp(tint.set(palette.shade), blend)
      mesh.position.copy(camera.position)
    }
    const flock = birds.current
    if (!flock) return
    flock.position.set(camera.position.x, 0, camera.position.z)
    flock.children.forEach((bird, index) => {
      const t = clock.elapsedTime * (0.08 + index * 0.012) + index * 1.7
      bird.position.set(sunDirection.x * 120 + Math.cos(t) * (18 + index * 4), 34 + Math.sin(t * 1.3 + index) * 3 + index * 1.5, sunDirection.z * 120 + Math.sin(t) * (10 + index * 3))
      bird.rotation.y = -t
      const flap = Math.sin(clock.elapsedTime * 6 + index * 2)
      bird.children[0].rotation.z = -0.35 - flap * 0.35
      bird.children[1].rotation.z = 0.35 + flap * 0.35
    })
  })

  return (
    <>
      <mesh ref={dome} renderOrder={-10} frustumCulled={false}>
        <sphereGeometry args={[240, 32, 16]} />
        <shaderMaterial
          vertexShader={vertex}
          fragmentShader={fragment}
          side={BackSide}
          depthWrite={false}
          fog={false}
          toneMapped={false}
          uniforms={{
            zenith: { value: new Color() },
            horizon: { value: new Color() },
            sunColor: { value: new Color() },
            cloud: { value: new Color() },
            shade: { value: new Color() },
            sun: { value: sunDirection },
            time: { value: 0 },
            night: { value: 0 },
          }}
        />
      </mesh>
      {!night && (
        <group ref={birds}>
          {Array.from({ length: 6 }, (_, index) => (
            <group key={index} scale={1.4}>
              <group>
                <mesh position={[-0.45, 0, 0]}>
                  <boxGeometry args={[0.9, 0.06, 0.22]} />
                  <meshBasicMaterial color="#3a2a3a" fog={false} />
                </mesh>
              </group>
              <group>
                <mesh position={[0.45, 0, 0]}>
                  <boxGeometry args={[0.9, 0.06, 0.22]} />
                  <meshBasicMaterial color="#3a2a3a" fog={false} />
                </mesh>
              </group>
            </group>
          ))}
        </group>
      )}
    </>
  )
}
