import { MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, type Texture, TextureLoader } from 'three'
import ashUrl from '../assets/textures/ash.webp'
import grassUrl from '../assets/textures/grass.webp'
import sandUrl from '../assets/textures/sand.webp'
import snowUrl from '../assets/textures/snow.webp'
import pavingUrl from '../assets/textures/paving.webp'
import stoneUrl from '../assets/textures/stone.webp'

export const layerOf: Record<string, number> = { f: 0, s: 0, c: 0, n: 1, d: 2, v: 3 }

export const groundTint: Record<string, string> = {
  f: '#ffffff',
  s: '#a8b494',
  c: '#d0ccc0',
  n: '#ffffff',
  d: '#ffffff',
  v: '#ffffff',
}

const loader = new TextureLoader()
const textures = new Map<string, Texture>()

export function paintedTexture(url: string): Texture {
  const known = textures.get(url)
  if (known) return known
  const texture = loader.load(url)
  texture.wrapS = RepeatWrapping
  texture.wrapT = RepeatWrapping
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  textures.set(url, texture)
  return texture
}

export const stoneTexture = () => paintedTexture(stoneUrl)

let ground: MeshStandardMaterial | null = null

export const groundWetness = { value: 0 }

export function groundMaterial(): MeshStandardMaterial {
  if (ground) return ground
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 1 })
  const layers = [grassUrl, snowUrl, sandUrl, ashUrl, pavingUrl].map(paintedTexture)
  material.onBeforeCompile = shader => {
    shader.uniforms.layerGrass = { value: layers[0] }
    shader.uniforms.layerSnow = { value: layers[1] }
    shader.uniforms.layerSand = { value: layers[2] }
    shader.uniforms.layerAsh = { value: layers[3] }
    shader.uniforms.layerPave = { value: layers[4] }
    shader.uniforms.groundWet = groundWetness
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 layers;\nattribute float pave;\nvarying vec4 vLayers;\nvarying float vPave;\nvarying vec2 vGroundUv;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLayers = layers;\nvPave = pave;\nvGroundUv = (modelMatrix * vec4(position, 1.0)).xz / 9.0;')
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nuniform float groundWet;\nuniform sampler2D layerGrass;\nuniform sampler2D layerSnow;\nuniform sampler2D layerSand;\nuniform sampler2D layerAsh;\nuniform sampler2D layerPave;\nvarying vec4 vLayers;\nvarying float vPave;\nvarying vec2 vGroundUv;',
      )
      .replace(
        '#include <map_fragment>',
        `vec2 tiled = vGroundUv + vec2(sin(vGroundUv.y * 0.7), cos(vGroundUv.x * 0.6)) * 0.08;
vec4 painted = texture2D(layerGrass, tiled) * vLayers.x + texture2D(layerSnow, tiled) * vLayers.y + texture2D(layerSand, tiled) * vLayers.z + texture2D(layerAsh, tiled) * vLayers.w;
vec4 broad = texture2D(layerGrass, tiled * 0.23) * vLayers.x + texture2D(layerSnow, tiled * 0.23) * vLayers.y + texture2D(layerSand, tiled * 0.23) * vLayers.z + texture2D(layerAsh, tiled * 0.23) * vLayers.w;
painted += texture2D(layerPave, tiled * 1.4) * vPave;
broad += texture2D(layerPave, tiled * 1.4) * vPave;
diffuseColor.rgb *= mix(painted.rgb, broad.rgb, 0.25) / max(dot(vLayers, vec4(1.0)) + vPave, 0.001);
float soaked = groundWet * (1.0 - vLayers.y / max(dot(vLayers, vec4(1.0)) + vPave, 0.001));
float puddle = smoothstep(0.55, 0.8, sin(vGroundUv.x * 1.7 + sin(vGroundUv.y * 0.9) * 2.0) * 0.5 + 0.5);
diffuseColor.rgb *= mix(1.0, 0.6 - puddle * 0.12, soaked);`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, mix(0.55, 0.18, puddle), soaked);')
  }
  material.customProgramCacheKey = () => 'painted-ground'
  ground = material
  return material
}
