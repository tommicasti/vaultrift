import { BackSide, Color, DataTexture, type Material, MeshBasicMaterial, MeshStandardMaterial, MeshToonMaterial, NearestFilter, RedFormat } from 'three'

const ink = '#2a1626'

let ramp: DataTexture | null = null

export function toonRamp(): DataTexture {
  if (ramp) return ramp
  ramp = new DataTexture(new Uint8Array([95, 165, 225, 255]), 4, 1, RedFormat)
  ramp.minFilter = NearestFilter
  ramp.magFilter = NearestFilter
  ramp.needsUpdate = true
  return ramp
}

const painted = new Map<string, MeshToonMaterial>()

export function paintedMaterial(source: Material, tint?: string): MeshToonMaterial {
  const key = `${source.uuid}:${tint ?? ''}`
  const known = painted.get(key)
  if (known) return known
  const standard = source instanceof MeshStandardMaterial ? source : null
  const material = new MeshToonMaterial({
    map: standard?.map ?? null,
    color: tint ? new Color(tint) : (standard?.color.clone() ?? new Color('#ffffff')),
    gradientMap: toonRamp(),
  })
  painted.set(key, material)
  return material
}

const outlines = new Map<number, MeshBasicMaterial>()

export function outlineMaterial(width: number): MeshBasicMaterial {
  const known = outlines.get(width)
  if (known) return known
  const material = new MeshBasicMaterial({ color: ink, side: BackSide })
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed += normalize(objectNormal) * ${width.toFixed(3)};`)
  }
  material.customProgramCacheKey = () => `outline-${width}`
  outlines.set(width, material)
  return material
}

