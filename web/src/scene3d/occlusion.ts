import { type Material, Vector3 } from 'three'

export const occlusion = {
  hero: { value: new Vector3(0, -1000, 0) },
  eye: { value: new Vector3(0, -1000, 0) },
}

const patched = new WeakSet<Material>()

export function seeThrough<T extends Material>(material: T): T {
  if (patched.has(material)) return material
  patched.add(material)
  const previous = material.onBeforeCompile
  material.onBeforeCompile = (shader, renderer) => {
    previous.call(material, shader, renderer)
    shader.uniforms.occluderHero = occlusion.hero
    shader.uniforms.occluderEye = occlusion.eye
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vOccluder;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
vec4 occluderWorld = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
occluderWorld = instanceMatrix * occluderWorld;
#endif
vOccluder = (modelMatrix * occluderWorld).xyz;`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 occluderHero;\nuniform vec3 occluderEye;\nvarying vec3 vOccluder;')
      .replace(
        'void main() {',
        `void main() {
  vec3 ray = occluderEye - occluderHero;
  float along = clamp(dot(vOccluder - occluderHero, ray) / max(dot(ray, ray), 0.0001), 0.0, 1.0);
  float gap = length(vOccluder - (occluderHero + ray * along));
  float cut = (1.0 - smoothstep(3.2, 4.8, gap)) * step(0.04, along) * step(occluderHero.y + 1.4, vOccluder.y);
  cut = max(cut, 1.0 - smoothstep(4.0, 6.5, distance(vOccluder, occluderEye)));
  vec2 cellPx = mod(floor(gl_FragCoord.xy / 2.0), 4.0);
  float bayer = (mod(cellPx.x + cellPx.y * 2.0, 4.0) * 4.0 + mod(cellPx.x * 3.0 + cellPx.y, 4.0)) / 16.0;
  if (cut > bayer * 0.9 + 0.05) discard;`,
      )
  }
  const key = material.customProgramCacheKey.bind(material)
  material.customProgramCacheKey = () => `${key()}-see-through`
  return material
}
