import type { Object3D } from 'three'

const byKey = new Map<string, Object3D>()
const byBuilder = new WeakMap<() => Object3D, Object3D>()

export function builtOnce(build: () => Object3D): Object3D {
  let found = byBuilder.get(build)
  if (!found) {
    found = build()
    byBuilder.set(build, found)
  }
  return found
}

export function sharedModel(key: string, build: () => Object3D): Object3D {
  let found = byKey.get(key)
  if (!found) {
    found = build()
    byKey.set(key, found)
  }
  return found.clone(true)
}

export function disposeGeometries(root: Object3D): void {
  root.traverse(object => {
    const geometry = (object as Object3D & { geometry?: { dispose: () => void } }).geometry
    geometry?.dispose()
  })
}
