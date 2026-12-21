import { useFrame } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { DepthTexture, HalfFloatType, Mesh, OrthographicCamera, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, Vector2, WebGLRenderTarget } from 'three'
import { clearPaintedTarget, setPaintedTarget } from './paintedTarget'

const vertex = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`

const fragment = `
uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform vec2 resolution;
uniform float near;
uniform float far;
uniform float night;
uniform vec3 inkColor;
uniform vec3 shadowTint;
uniform vec3 lightTint;
varying vec2 vUv;

float inverseDepth(vec2 uv) {
  float z = texture2D(tDepth, uv).x * 2.0 - 1.0;
  float distance = (2.0 * near * far) / (far + near - z * (far - near));
  return 1.0 / distance;
}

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
  vec2 px = 1.0 / resolution;
  vec3 color = texture2D(tColor, vUv).rgb;

  float w = inverseDepth(vUv);
  float wl = inverseDepth(vUv - vec2(px.x, 0.0));
  float wr = inverseDepth(vUv + vec2(px.x, 0.0));
  float wd = inverseDepth(vUv - vec2(0.0, px.y));
  float wu = inverseDepth(vUv + vec2(0.0, px.y));
  float laplace = (abs(wl + wr - 2.0 * w) + abs(wu + wd - 2.0 * w)) / max(w, 1e-5);
  float distance = 1.0 / max(w, 1e-5);
  float farthest = 1.0 / max(min(min(min(wl, wr), min(wu, wd)), w), 1e-5);
  float ink = smoothstep(0.012, 0.04, laplace) * (1.0 - smoothstep(mix(60.0, 14.0, night), mix(130.0, 40.0, night), distance)) * (1.0 - smoothstep(90.0, 150.0, farthest));

  float lum = dot(color, vec3(0.299, 0.587, 0.114));
  color = max(mix(vec3(lum), color, 1.12), 0.0);
  vec3 graded = color * mix(shadowTint, lightTint, smoothstep(0.04, 0.55, lum));
  float band = floor(lum * 5.0 + 0.5) / 5.0;
  graded *= mix(1.0, (band + 0.06) / (lum + 0.06), 0.2);

  vec2 screen = vUv * resolution;
  float grain = hash(floor(screen / 1.5)) - 0.5;
  float blot = noise(screen / 170.0) + noise(screen / 47.0) * 0.5 - 0.75;
  graded *= 1.0 + grain * 0.045 + blot * 0.09;

  graded = mix(graded, inkColor, ink * 0.8);

  float vignette = smoothstep(0.98, 0.32, length(vUv - 0.5));
  graded *= mix(mix(0.8, 0.6, night), 1.0, vignette);

  gl_FragColor = vec4(graded, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

interface PaintedLookProps {
  night: boolean
  cold?: boolean
  indoor?: boolean
}

interface Pass {
  target: WebGLRenderTarget
  material: ShaderMaterial
  scene: Scene
  camera: OrthographicCamera
}

function createPass(): Pass {
  const target = new WebGLRenderTarget(1, 1, { samples: 0, type: HalfFloatType })
  target.depthTexture = new DepthTexture(1, 1)
  const material = new ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    depthTest: false,
    depthWrite: false,
    toneMapped: true,
    uniforms: {
      tColor: { value: target.texture },
      tDepth: { value: target.depthTexture },
      resolution: { value: new Vector2(1, 1) },
      near: { value: 0.5 },
      far: { value: 260 },
      night: { value: 0 },
      inkColor: { value: [0.11, 0.07, 0.1] },
      shadowTint: { value: [0.62, 0.52, 0.86] },
      lightTint: { value: [1.05, 1.0, 0.9] },
    },
  })
  const quad = new Mesh(new PlaneGeometry(2, 2), material)
  quad.frustumCulled = false
  const scene = new Scene()
  scene.add(quad)
  return { target, material, scene, camera: new OrthographicCamera(-1, 1, 1, -1, 0, 1) }
}

export function PaintedLook({ night, cold = false, indoor = false }: PaintedLookProps) {
  const pass = useRef<Pass | null>(null)

  useEffect(() => {
    const created = createPass()
    pass.current = created
    setPaintedTarget(created.target)
    return () => {
      clearPaintedTarget(created.target)
      pass.current = null
      created.target.dispose()
      created.material.dispose()
    }
  }, [])

  useFrame(({ gl, scene, camera, size, viewport }, delta) => {
    const current = pass.current
    if (!current) return
    const width = Math.round(size.width * viewport.dpr)
    const height = Math.round(size.height * viewport.dpr)
    const uniforms = current.material.uniforms
    if (current.target.width !== width || current.target.height !== height) {
      current.target.setSize(width, height)
      uniforms.resolution.value.set(width, height)
    }
    if (camera instanceof PerspectiveCamera) {
      uniforms.near.value = camera.near
      uniforms.far.value = camera.far
    }
    uniforms.night.value = night ? 1 : 0
    const blend = Math.min(1, delta * 0.9)
    const shadowGoal = indoor ? [0.78, 0.7, 0.95] : night ? [0.5, 0.48, 0.9] : [0.62, 0.52, 0.86]
    const lightGoal = indoor ? [1.06, 1.0, 0.94] : night ? [0.9, 0.95, 1.1] : cold ? [0.98, 1.0, 1.06] : [1.05, 1.0, 0.9]
    uniforms.shadowTint.value = uniforms.shadowTint.value.map((value: number, index: number) => value + (shadowGoal[index] - value) * blend)
    uniforms.lightTint.value = uniforms.lightTint.value.map((value: number, index: number) => value + (lightGoal[index] - value) * blend)
    gl.setRenderTarget(current.target)
    gl.render(scene, camera)
    gl.setRenderTarget(null)
    gl.render(current.scene, current.camera)
  }, 1)

  return null
}
