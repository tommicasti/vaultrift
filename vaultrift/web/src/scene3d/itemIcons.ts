import { useSyncExternalStore } from 'react'
import { AmbientLight, Box3, DirectionalLight, Group, type Object3D, OrthographicCamera, Scene, SRGBColorSpace, Vector3, WebGLRenderer } from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import type { ItemInfo } from '../api/types'
import { buildBow } from './creatures'
import { buildItemModel } from './itemModels'
import { modelUrls, offHandModel, rarityColors, weaponModel } from './models'
import { buildResource } from './resourceModels'

const size = 128
const icons = new Map<string, string | null>()
const queue: ItemInfo[] = []
const listeners = new Set<() => void>()
let version = 0
let renderer: WebGLRenderer | null | undefined
let weapons: Record<string, Object3D> | null = null
let weaponsLoading = false
let scheduled = false

function keyOf(item: ItemInfo): string {
  return `${item.id}|${item.rarity}|${item.category}`
}

function notify() {
  version++
  for (const listener of listeners) listener()
}

function rendererOf(): WebGLRenderer | null {
  if (renderer !== undefined) return renderer
  try {
    const canvas = document.createElement('canvas')
    canvas.width = size
    canvas.height = size
    if (typeof navigator !== 'undefined' && navigator.userAgent.includes('jsdom')) throw new Error('no webgl')
    renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true })
    renderer.setSize(size, size, false)
    renderer.outputColorSpace = SRGBColorSpace
    renderer.setClearColor(0x000000, 0)
  } catch {
    renderer = null
  }
  return renderer
}

function loadWeapons() {
  if (weapons || weaponsLoading) return
  weaponsLoading = true
  new GLTFLoader()
    .setMeshoptDecoder(MeshoptDecoder)
    .loadAsync(modelUrls.weapons)
    .then(gltf => {
      weapons = Object.fromEntries(gltf.scene.children.map(child => [child.name, child]))
      for (const [key, value] of icons) if (value === null) icons.delete(key)
      notify()
    })
    .catch(() => {
      weapons = {}
    })
}

function showcase(model: Object3D): Object3D {
  model.position.set(0, 0, 0)
  model.rotation.set(0, 0, 0)
  model.updateMatrixWorld(true)
  const size = new Box3().setFromObject(model).getSize(new Vector3())
  if (size.x <= size.y && size.x <= size.z) model.rotation.y = Math.PI / 2
  else if (size.y <= size.x && size.y <= size.z) model.rotation.x = Math.PI / 2

  const flat = new Group()
  flat.add(model)
  flat.updateMatrixWorld(true)
  const face = new Box3().setFromObject(flat).getSize(new Vector3())
  const longest = Math.max(face.x, face.y)
  const shortest = Math.max(0.001, Math.min(face.x, face.y))

  const tilted = new Group()
  tilted.add(flat)
  if (longest / shortest > 1.8) flat.rotation.z = face.y >= face.x ? -Math.PI / 4 : Math.PI / 4
  tilted.rotation.y = 0.35
  return tilted
}

function modelOf(item: ItemInfo): Object3D | null {
  const color = rarityColors[item.rarity] ?? '#ffffff'
  const weapon = weaponModel(item) ?? offHandModel(item)

  if (weapon) {
    if (!weapons) {
      loadWeapons()
      return null
    }
    const source = weapons[weapon]
    if (source) return showcase(source.clone(true))
  }

  if (item.category === 'Bow') {
    const bow = buildBow()
    bow.rotation.set(0, Math.PI / 2, Math.PI / 4)
    return bow
  }

  const resource = buildResource(item.id)
  const model = resource ?? buildItemModel(item, color)
  model.rotation.set(0.3, -0.35, 0)
  return model
}

function draw(item: ItemInfo): string | null {
  const gl = rendererOf()
  if (!gl) return null

  const model = modelOf(item)
  if (!model) return null

  const holder = new Group()
  holder.add(model)
  holder.updateMatrixWorld(true)

  const box = new Box3().setFromObject(holder)
  if (box.isEmpty()) return null
  const center = box.getCenter(new Vector3())
  const extent = box.getSize(new Vector3())
  model.position.sub(center)

  const half = Math.max(extent.x, extent.y, extent.z) * 0.62
  const camera = new OrthographicCamera(-half, half, half, -half, -100, 100)
  camera.position.set(0, half * 0.35, 10)
  camera.lookAt(0, 0, 0)

  const scene = new Scene()
  scene.add(new AmbientLight('#ffffff', 1.4))
  const key = new DirectionalLight('#fff2d8', 2.6)
  key.position.set(3, 5, 6)
  const rim = new DirectionalLight('#9ac8ff', 1.2)
  rim.position.set(-4, 2, -3)
  scene.add(key, rim, holder)

  gl.render(scene, camera)
  return gl.domElement.toDataURL('image/png')
}

function pump() {
  scheduled = false
  const started = performance.now()

  while (queue.length > 0 && performance.now() - started < 12) {
    const item = queue.shift()!
    const key = keyOf(item)
    if (icons.has(key)) continue
    const url = draw(item)
    if (url === null && (weaponModel(item) ?? offHandModel(item)) && !weapons) continue
    icons.set(key, url)
  }

  notify()
  if (queue.length > 0) schedule()
}

function schedule() {
  if (scheduled) return
  scheduled = true
  requestAnimationFrame(pump)
}

function request(item: ItemInfo) {
  if (rendererOf() === null) return
  if (queue.some(queued => keyOf(queued) === keyOf(item))) return
  queue.push(item)
  schedule()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useItemIcon(item: ItemInfo): string | null {
  useSyncExternalStore(subscribe, () => version)
  const key = keyOf(item)
  const known = icons.get(key)
  if (known !== undefined) return known
  if (typeof document !== 'undefined' && typeof requestAnimationFrame !== 'undefined') request(item)
  return null
}
