import { CircleGeometry, ConeGeometry, CylinderGeometry, IcosahedronGeometry, OctahedronGeometry, RingGeometry, SphereGeometry, TorusGeometry, type BufferGeometry } from 'three'

const cache = new Map<string, BufferGeometry>()

export function sharedGeometry(key: string, make: () => BufferGeometry): BufferGeometry {
  let found = cache.get(key)
  if (!found) {
    found = make()
    cache.set(key, found)
  }
  return found
}

const round = (value: number) => Math.round(value * 1000) / 1000

export const shapes = {
  octa: () => sharedGeometry('octa', () => new OctahedronGeometry(1, 0)),
  ico: () => sharedGeometry('ico', () => new IcosahedronGeometry(1, 1)),
  dome: () => sharedGeometry('dome', () => new SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2)),
  sphere: (radius: number, segments: number) => sharedGeometry(`sphere:${round(radius)}:${segments}`, () => new SphereGeometry(radius, segments, segments)),
  cone: (radius: number, height: number, segments: number) => sharedGeometry(`cone:${round(radius)}:${round(height)}:${segments}`, () => new ConeGeometry(radius, height, segments)),
  cylinder: (top: number, bottom: number, height: number, segments: number, open = false) =>
    sharedGeometry(`cylinder:${round(top)}:${round(bottom)}:${round(height)}:${segments}:${open}`, () => new CylinderGeometry(top, bottom, height, segments, 1, open)),
  torus: (tube: number, radial: number, tubular: number, arc = Math.PI * 2) =>
    sharedGeometry(`torus:${round(tube)}:${radial}:${tubular}:${round(arc)}`, () => new TorusGeometry(1, tube, radial, tubular, arc)),
  ring: (inner: number, outer: number, segments: number) => sharedGeometry(`ring:${round(inner)}:${round(outer)}:${segments}`, () => new RingGeometry(inner, outer, segments)),
  circle: (radius: number, segments: number) => sharedGeometry(`circle:${round(radius)}:${segments}`, () => new CircleGeometry(radius, segments)),
}
