import {
  BoxGeometry,
  type BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  IcosahedronGeometry,
  Mesh,
  MeshStandardMaterial,
  type Object3D,
  OctahedronGeometry,
  SphereGeometry,
  TorusGeometry,
} from 'three'
import type { Element, ItemInfo } from '../api/types'

export type ItemLike = Pick<ItemInfo, 'id' | 'category' | 'rarity' | 'element' | 'spell' | 'classId'>

interface Finish {
  metal?: boolean
  glow?: number
  opacity?: number
}

const materials = new Map<string, MeshStandardMaterial>()

function paint(color: string, finish: Finish = {}): MeshStandardMaterial {
  const key = `${color}:${finish.metal ? 1 : 0}:${finish.glow ?? 0}:${finish.opacity ?? 1}`
  let found = materials.get(key)
  if (!found) {
    found = new MeshStandardMaterial({
      color,
      roughness: finish.metal ? 0.35 : 0.75,
      metalness: finish.metal ? 0.55 : 0,
      emissive: finish.glow ? color : '#000000',
      emissiveIntensity: finish.glow ?? 0,
      transparent: finish.opacity !== undefined && finish.opacity < 1,
      opacity: finish.opacity ?? 1,
      depthWrite: finish.opacity === undefined || finish.opacity >= 1,
      side: finish.opacity !== undefined && finish.opacity < 1 ? DoubleSide : undefined,
      flatShading: true,
    })
    materials.set(key, found)
  }
  return found
}

function part(geometry: BufferGeometry, color: string, x = 0, y = 0, z = 0, finish: Finish = {}): Mesh {
  const mesh = new Mesh(geometry, paint(color, finish))
  mesh.position.set(x, y, z)
  mesh.castShadow = true
  return mesh
}

function turned<T extends Object3D>(object: T, x: number, y: number, z: number): T {
  object.rotation.set(x, y, z)
  return object
}

function sized<T extends Object3D>(object: T, x: number, y = x, z = x): T {
  object.scale.set(x, y, z)
  return object
}

const gold = '#f2c23a'
const silver = '#d4dae2'
const copper = '#c8743a'
const steel = '#b8c0cc'
const iron = '#6e727c'
const leather = '#8a5a32'
const darkLeather = '#5a3a20'

export const elementColors: Record<Element, string> = {
  Fire: '#ff5a2a',
  Ice: '#6ad8ff',
  Lightning: '#ffd84a',
  Wind: '#7ae08a',
}

export const classColors: Record<string, string> = {
  knight: '#3a7ad8',
  berserker: '#d8402a',
  ranger: '#3aa84a',
  rogue: '#8a5ac8',
  mage: '#c84ae8',
}

export interface PotionLook {
  liquid: string
  shape: 'round' | 'flask' | 'square' | 'tall'
  emblem: 'heart' | 'star' | 'arrow' | 'shield'
}

export const potionLooks: Record<string, PotionLook> = {
  'potion-healing': { liquid: '#e0303a', shape: 'round', emblem: 'heart' },
  'potion-greater-healing': { liquid: '#e0303a', shape: 'flask', emblem: 'heart' },
  'potion-mana': { liquid: '#2f6fe8', shape: 'round', emblem: 'star' },
  'potion-greater-mana': { liquid: '#2f6fe8', shape: 'flask', emblem: 'star' },
  'potion-strength': { liquid: '#f07a1a', shape: 'square', emblem: 'arrow' },
  'potion-protection': { liquid: '#2fb88a', shape: 'tall', emblem: 'shield' },
}

function emblem(kind: PotionLook['emblem'], y: number, z: number): Group {
  const sign = new Group()
  const ink = '#fff4e8'
  if (kind === 'heart') {
    sign.add(part(new SphereGeometry(0.055, 8, 6), ink, -0.04, 0.02, 0), part(new SphereGeometry(0.055, 8, 6), ink, 0.04, 0.02, 0))
    sign.add(turned(part(new ConeGeometry(0.075, 0.11, 4), ink, 0, -0.045, 0), Math.PI, Math.PI / 4, 0))
  } else if (kind === 'star') sign.add(sized(part(new OctahedronGeometry(0.08, 0), ink), 1, 1.3, 0.4))
  else if (kind === 'arrow') {
    sign.add(part(new BoxGeometry(0.035, 0.1, 0.02), ink, 0, -0.03, 0), part(new ConeGeometry(0.07, 0.08, 4), ink, 0, 0.05, 0))
  } else sign.add(turned(part(new CylinderGeometry(0.07, 0.04, 0.02, 6), ink), Math.PI / 2, 0, 0))
  sign.position.set(0, y, z)
  return sign
}

function potion(id: string): Group {
  const look = potionLooks[id] ?? potionLooks['potion-healing']
  const bottle = new Group()
  const glass = '#e8f4ff'
  let top = 0.62
  let front = 0.3
  let middle = 0.3
  if (look.shape === 'round') {
    bottle.add(part(new IcosahedronGeometry(0.28, 1), look.liquid, 0, 0.3, 0, { glow: 0.35 }))
    bottle.add(part(new IcosahedronGeometry(0.32, 1), glass, 0, 0.3, 0, { opacity: 0.16 }))
  } else if (look.shape === 'flask') {
    bottle.add(part(new CylinderGeometry(0.13, 0.36, 0.46, 8), look.liquid, 0, 0.27, 0, { glow: 0.35 }))
    bottle.add(part(new CylinderGeometry(0.15, 0.4, 0.52, 8), glass, 0, 0.29, 0, { opacity: 0.16 }))
    bottle.add(part(new TorusGeometry(0.13, 0.03, 5, 12), gold, 0, 0.6, 0, { metal: true }))
    top = 0.68
    front = 0.33
    middle = 0.22
  } else if (look.shape === 'square') {
    bottle.add(part(new BoxGeometry(0.42, 0.46, 0.3), look.liquid, 0, 0.27, 0, { glow: 0.2 }))
    bottle.add(part(new BoxGeometry(0.47, 0.52, 0.35), glass, 0, 0.29, 0, { opacity: 0.16 }))
    top = 0.64
    front = 0.19
  } else {
    bottle.add(part(new CylinderGeometry(0.2, 0.22, 0.56, 8), look.liquid, 0, 0.32, 0, { glow: 0.2 }))
    bottle.add(part(new CylinderGeometry(0.24, 0.26, 0.62, 8), glass, 0, 0.34, 0, { opacity: 0.16 }))
    top = 0.72
    front = 0.25
    middle = 0.34
  }
  bottle.add(part(new CylinderGeometry(0.08, 0.1, 0.16, 6), glass, 0, top, 0, { opacity: 0.5 }))
  bottle.add(part(new CylinderGeometry(0.09, 0.08, 0.1, 6), '#8a5a2a', 0, top + 0.11, 0))
  bottle.add(emblem(look.emblem, middle, front))
  return bottle
}

function torso(color: string, finish: Finish = {}): Mesh {
  return sized(part(new CylinderGeometry(0.34, 0.27, 0.62, 8), color, 0, 0.36, 0, finish), 1, 1, 0.62)
}

function pauldrons(color: string, size: number, finish: Finish = {}): Group {
  const pair = new Group()
  for (const side of [-1, 1]) pair.add(sized(part(new SphereGeometry(size, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), color, 0.36 * side, 0.6, 0, finish), 1, 0.8, 1))
  return pair
}

function belt(color: string, buckle: string): Group {
  const band = new Group()
  band.add(sized(part(new CylinderGeometry(0.285, 0.285, 0.07, 8), color, 0, 0.12, 0), 1, 1, 0.64))
  band.add(part(new BoxGeometry(0.09, 0.08, 0.03), buckle, 0, 0.12, 0.19, { metal: true }))
  return band
}

function body(id: string): Group {
  const armour = new Group()
  switch (id) {
    case 'body-common':
      armour.add(torso(leather), belt(darkLeather, copper))
      for (let lace = 0; lace < 3; lace++) armour.add(turned(part(new BoxGeometry(0.16, 0.025, 0.02), '#e8d8b0', 0, 0.48 - lace * 0.1, 0.205), 0, 0, lace % 2 ? 0.5 : -0.5))
      armour.add(sized(part(new TorusGeometry(0.16, 0.035, 4, 10), darkLeather, 0, 0.66, 0), 1, 0.62, 1))
      break
    case 'body-rare':
      armour.add(torso('#8a929c', { metal: true }), belt(darkLeather, steel))
      for (let row = 0; row < 4; row++) armour.add(sized(part(new TorusGeometry(0.3 - row * 0.012, 0.018, 4, 16), '#5a626c', 0, 0.22 + row * 0.12, 0, { metal: true }), 1, 0.62, 1), turned(new Group(), 0, 0, 0))
      for (const side of [-1, 1]) armour.add(turned(part(new CylinderGeometry(0.1, 0.12, 0.2, 7), '#8a929c', 0.37 * side, 0.52, 0, { metal: true }), 0, 0, side * 0.5))
      break
    case 'body-epic':
      armour.add(torso(steel, { metal: true }), pauldrons(steel, 0.16, { metal: true }), belt(darkLeather, gold))
      armour.add(sized(part(new BoxGeometry(0.06, 0.42, 0.06), gold, 0, 0.4, 0.2, { metal: true }), 1, 1, 1))
      armour.add(sized(part(new TorusGeometry(0.18, 0.025, 4, 12), gold, 0, 0.66, 0, { metal: true }), 1, 0.62, 1))
      break
    case 'body-aegis-of-the-rift':
      armour.add(torso('#4a2a6a', { metal: true }), pauldrons('#3a2050', 0.17, { metal: true }), belt('#2a1a3a', '#c89aff'))
      armour.add(sized(part(new OctahedronGeometry(0.09, 0), '#c46aff', 0, 0.42, 0.2, { glow: 1.2 }), 1, 1.3, 0.6))
      break
    case 'body-bramblehide':
      armour.add(torso('#5a6a2a'), belt('#3a2a1a', '#8a6a3a'))
      for (let thorn = 0; thorn < 7; thorn++) {
        const angle = (thorn / 7) * Math.PI * 2
        armour.add(turned(part(new ConeGeometry(0.035, 0.14, 4), '#d8c890', Math.sin(angle) * 0.3, 0.3 + (thorn % 3) * 0.12, Math.cos(angle) * 0.19), Math.cos(angle) * 1.2, 0, -Math.sin(angle) * 1.2))
      }
      break
    case 'body-lifewell-plate':
      armour.add(torso('#efe6cc', { metal: true }), pauldrons(gold, 0.15, { metal: true }), belt('#8a6a3a', gold))
      armour.add(part(new IcosahedronGeometry(0.075, 0), '#ff3a4a', 0, 0.44, 0.2, { glow: 1 }))
      break
    default:
      armour.add(torso(iron, { metal: true }), belt(darkLeather, steel))
  }
  return armour
}

function dome(color: string, finish: Finish = {}, radius = 0.32): Mesh {
  return part(new SphereGeometry(radius, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), color, 0, 0.12, 0, finish)
}

function head(id: string): Group {
  const helm = new Group()
  switch (id) {
    case 'head-common':
      helm.add(dome(leather), part(new CylinderGeometry(0.36, 0.38, 0.05, 12), darkLeather, 0, 0.12, 0))
      helm.add(part(new BoxGeometry(0.04, 0.3, 0.04), darkLeather, 0, 0.3, 0.23))
      break
    case 'head-rare':
      helm.add(dome(iron, { metal: true }), part(new TorusGeometry(0.32, 0.035, 5, 16), '#4a4e56', 0, 0.12, 0, { metal: true }))
      helm.children.at(-1)?.rotation.set(Math.PI / 2, 0, 0)
      helm.add(part(new BoxGeometry(0.06, 0.22, 0.05), '#4a4e56', 0, 0.06, 0.32, { metal: true }))
      break
    case 'head-epic':
      helm.add(part(new CylinderGeometry(0.3, 0.3, 0.3, 12), steel, 0, 0, 0, { metal: true }), dome(steel, { metal: true }, 0.3))
      helm.children.at(-1)?.position.set(0, 0.15, 0)
      helm.add(part(new BoxGeometry(0.4, 0.05, 0.08), '#14141a', 0, 0.04, 0.27))
      helm.add(part(new BoxGeometry(0.05, 0.22, 0.4), '#3a7ad8', 0, 0.44, 0))
      break
    case 'head-crown-of-echoes':
      helm.add(part(new CylinderGeometry(0.3, 0.3, 0.14, 12, 1, true), gold, 0, 0.1, 0, { metal: true }))
      for (let point = 0; point < 6; point++) {
        const angle = (point / 6) * Math.PI * 2
        helm.add(part(new ConeGeometry(0.06, 0.2, 4), gold, Math.sin(angle) * 0.3, 0.26, Math.cos(angle) * 0.3, { metal: true }))
        helm.add(part(new IcosahedronGeometry(0.035, 0), point % 2 ? '#6ad8ff' : '#c46aff', Math.sin(angle) * 0.31, 0.1, Math.cos(angle) * 0.31, { glow: 0.8 }))
      }
      break
    case 'head-mask-of-the-hollow':
      helm.add(sized(part(new SphereGeometry(0.3, 14, 10, -Math.PI / 2, Math.PI), '#ece6dc', 0, 0.34, 0), 0.85, 1.2, 0.45))
      for (const side of [-1, 1]) {
        helm.add(sized(part(new SphereGeometry(0.065, 8, 6), '#0a0a10', 0.1 * side, 0.4, 0.12), 1.1, 0.75, 0.4))
        helm.add(turned(part(new BoxGeometry(0.02, 0.16, 0.01), '#2a2430', 0.1 * side, 0.27, 0.12), 0, 0, side * 0.2))
      }
      helm.add(sized(part(new SphereGeometry(0.05, 8, 6), '#0a0a10', 0, 0.2, 0.12), 1.5, 0.5, 0.4))
      break
    case 'head-seers-visor':
      helm.add(dome('#3a3a58', { metal: true }), part(new CylinderGeometry(0.33, 0.33, 0.09, 14, 1, true), '#6ad8ff', 0, 0.2, 0, { glow: 1.3 }))
      helm.add(part(new OctahedronGeometry(0.06, 0), '#6ad8ff', 0, 0.48, 0, { glow: 1 }))
      break
    default:
      helm.add(dome(iron, { metal: true }))
  }
  return helm
}

interface BootLook {
  color: string
  trim?: string
  extra?: 'flame' | 'wing' | 'glow'
}

export const bootLooks: Record<string, BootLook> = {
  'feet-common': { color: '#7a5a3a' },
  'feet-rare': { color: '#4a6a3a', trim: '#2a3a20' },
  'feet-epic': { color: '#2e2838', trim: '#8a5ac8' },
  'feet-riftwalkers': { color: '#3a2050', trim: '#c46aff', extra: 'glow' },
  'feet-ashstriders': { color: '#2a2626', trim: '#ff7a2a', extra: 'flame' },
  'feet-galeheels': { color: '#e8f0f4', trim: '#7ae08a', extra: 'wing' },
}

function feet(id: string): Group {
  const look = bootLooks[id] ?? bootLooks['feet-common']
  const pair = new Group()
  for (const side of [-1, 1]) {
    const boot = new Group()
    boot.add(part(new CylinderGeometry(0.1, 0.11, 0.32, 8), look.color, 0, 0.26, -0.02))
    boot.add(sized(part(new IcosahedronGeometry(0.13, 1), look.color, 0, 0.09, 0.07), 0.85, 0.6, 1.5))
    boot.add(sized(part(new BoxGeometry(0.22, 0.04, 0.4), '#2a1e14', 0, 0.02, 0.05), 1, 1, 1))
    if (look.trim) boot.add(part(new CylinderGeometry(0.115, 0.115, 0.05, 8), look.trim, 0, 0.4, -0.02, { glow: look.extra === 'glow' ? 0.9 : 0 }))
    if (look.extra === 'flame') boot.add(part(new ConeGeometry(0.06, 0.18, 5), '#ff8a2a', 0, 0.15, -0.16, { glow: 1.1 }))
    if (look.extra === 'wing') boot.add(turned(sized(part(new ConeGeometry(0.06, 0.24, 3), '#ffffff', 0.12 * side, 0.32, -0.05), 1, 1, 0.3), 0, 0, -side * 1.1))
    boot.position.x = 0.15 * side
    pair.add(boot)
  }
  return pair
}

interface CloakLook {
  color: string
  lining: string
  hood: boolean
  trim?: string
}

export const cloakLooks: Record<string, CloakLook> = {
  'cloak-common': { color: '#8a6a42', lining: '#5a4428', hood: false },
  'cloak-rare': { color: '#3a6a4a', lining: '#24442e', hood: true },
  'cloak-epic': { color: '#3a2a4a', lining: '#1e1428', hood: true, trim: '#8a5ac8' },
  'cloak-cinderweave': { color: '#c8481a', lining: '#5a1a0a', hood: false, trim: '#ffb84a' },
  'cloak-rimeveil': { color: '#9ad8f0', lining: '#4a8aa8', hood: true, trim: '#ffffff' },
  'cloak-stormshroud': { color: '#2a3a6a', lining: '#141c38', hood: true, trim: '#ffd84a' },
}

function cloak(id: string): Group {
  const look = cloakLooks[id] ?? cloakLooks['cloak-common']
  const mantle = new Group()
  mantle.add(sized(part(new CylinderGeometry(0.18, 0.46, 0.72, 12, 1, true, Math.PI * 0.2, Math.PI * 1.6), look.color, 0, 0.36, 0), 1, 1, 0.7))
  mantle.add(sized(part(new CylinderGeometry(0.175, 0.45, 0.7, 12, 1, true, Math.PI * 0.2, Math.PI * 1.6), look.lining, 0, 0.36, 0), 1, 1, 0.7))
  if (look.hood) mantle.add(turned(sized(part(new SphereGeometry(0.17, 10, 8, 0, Math.PI * 2, 0, Math.PI / 2), look.color, 0, 0.72, -0.05), 1, 1.1, 1), -0.5, 0, 0))
  mantle.add(part(new IcosahedronGeometry(0.045, 0), look.trim ?? gold, 0, 0.66, 0.15, { metal: true, glow: look.trim ? 0.6 : 0 }))
  if (look.trim) {
    const hem = sized(part(new TorusGeometry(0.45, 0.022, 4, 20, Math.PI * 1.6), look.trim, 0, 0.02, 0, { glow: 0.6 }), 1, 0.7, 1)
    hem.rotation.set(Math.PI / 2, 0, Math.PI * 0.7)
    mantle.add(hem)
  }
  return mantle
}

function chain(color: string, radius = 0.27): Mesh {
  return turned(part(new TorusGeometry(radius, 0.022, 5, 22), color, 0, 0.5, 0, { metal: true }), 0.25, 0, 0)
}

function necklace(id: string): Group {
  const charm = new Group()
  switch (id) {
    case 'neck-common':
      charm.add(chain('#8a6a42'), turned(part(new ConeGeometry(0.06, 0.24, 6), '#efe8d8', 0, 0.12, 0.05), Math.PI, 0, 0))
      break
    case 'neck-rare':
      charm.add(chain(silver), sized(part(new OctahedronGeometry(0.1, 0), '#4a9aff', 0, 0.2, 0.05, { glow: 0.5 }), 1, 1.3, 0.7))
      break
    case 'neck-duelist':
      charm.add(chain(silver))
      for (const side of [-1, 1]) charm.add(turned(part(new BoxGeometry(0.025, 0.28, 0.02), steel, 0, 0.2, 0.05, { metal: true }), 0, 0, side * 0.6))
      break
    case 'neck-epic':
      charm.add(chain(gold), turned(part(new CylinderGeometry(0.1, 0.1, 0.04, 12), gold, 0, 0.2, 0.05, { metal: true }), Math.PI / 2, 0, 0))
      charm.add(part(new IcosahedronGeometry(0.045, 0), '#4fd86a', 0, 0.2, 0.08, { glow: 0.7 }))
      break
    case 'neck-quickening-torc':
      charm.add(turned(part(new TorusGeometry(0.27, 0.05, 6, 20, Math.PI * 1.6), gold, 0, 0.45, 0, { metal: true }), Math.PI / 2 + 0.25, 0, Math.PI * 0.7))
      for (const side of [-1, 1]) charm.add(part(new IcosahedronGeometry(0.06, 0), '#ffd84a', 0.12 * side, 0.3, 0.2, { glow: 0.8 }))
      break
    case 'neck-hummingheart':
      charm.add(chain(gold))
      charm.add(part(new SphereGeometry(0.06, 8, 6), '#ff4a6a', -0.045, 0.22, 0.05, { glow: 0.7 }), part(new SphereGeometry(0.06, 8, 6), '#ff4a6a', 0.045, 0.22, 0.05, { glow: 0.7 }))
      charm.add(turned(part(new ConeGeometry(0.085, 0.12, 4), '#ff4a6a', 0, 0.15, 0.05, { glow: 0.7 }), Math.PI, Math.PI / 4, 0))
      break
    case 'neck-bloodrush-chain':
      charm.add(chain('#3a2a2a'), sized(part(new IcosahedronGeometry(0.08, 1), '#c81a2a', 0, 0.18, 0.05, { glow: 0.6 }), 1, 1.4, 1))
      break
    default:
      charm.add(chain(gold), part(new IcosahedronGeometry(0.1, 0), '#4fd86a', 0, 0.2, 0.05))
  }
  return charm
}

interface LanternLook {
  frame: string
  flame: string
}

export const lanternLooks: Record<string, LanternLook> = {
  'lantern-iron': { frame: '#3a3a40', flame: '#ffb84a' },
  'lantern-bronze': { frame: '#a8682a', flame: '#ffd84a' },
  'lantern-spirit': { frame: '#d8e8f0', flame: '#8ae8ff' },
}

function lantern(id: string): Group {
  const look = lanternLooks[id] ?? lanternLooks['lantern-iron']
  const light = new Group()
  light.add(part(new CylinderGeometry(0.22, 0.24, 0.06, 6), look.frame, 0, 0.03, 0, { metal: true }))
  light.add(part(new ConeGeometry(0.24, 0.16, 6), look.frame, 0, 0.6, 0, { metal: true }))
  for (let post = 0; post < 6; post++) {
    const angle = (post / 6) * Math.PI * 2
    light.add(part(new BoxGeometry(0.03, 0.46, 0.03), look.frame, Math.sin(angle) * 0.2, 0.28, Math.cos(angle) * 0.2, { metal: true }))
  }
  light.add(part(new CylinderGeometry(0.19, 0.19, 0.46, 6), '#fff4d8', 0, 0.28, 0, { opacity: 0.3 }))
  light.add(sized(part(new IcosahedronGeometry(0.1, 1), look.flame, 0, 0.26, 0, { glow: 1.6 }), 1, 1.5, 1))
  light.add(turned(part(new TorusGeometry(0.1, 0.02, 4, 12), look.frame, 0, 0.74, 0, { metal: true }), 0, 0, 0))
  return light
}

interface RingLook {
  band: string
  gem?: string
  gems?: number
  spikes?: boolean
  serpent?: boolean
}

export const ringLooks: Record<string, RingLook> = {
  'ring-common': { band: copper },
  'ring-rare': { band: silver },
  'ring-epic': { band: gold, gem: '#4fd86a' },
  'ring-ember': { band: silver, gem: elementColors.Fire },
  'ring-frost': { band: silver, gem: elementColors.Ice },
  'ring-storm': { band: silver, gem: elementColors.Lightning },
  'ring-gale': { band: silver, gem: elementColors.Wind },
  'ring-thorns': { band: '#4a5a2a', gem: '#2a7a3a', spikes: true },
  'ring-hunter': { band: '#7a5a3a', gem: '#d89a3a' },
  'ring-flow': { band: silver, gem: '#3a7ae8' },
  'ring-vampire': { band: '#2a2228', gem: '#c81a2a' },
  'ring-fortune': { band: gold, gem: '#3ad86a', gems: 3 },
  'ring-sage': { band: gold, gem: '#a84ae8' },
  'ring-time': { band: silver, gem: '#f4f0e0', gems: 2 },
  'ring-band-of-second-dawn': { band: gold, gem: '#ff9a3a', gems: 3 },
  'ring-ouroboros': { band: '#3a8a4a', gem: '#ffd84a', serpent: true },
  'ring-gilded-grasp': { band: gold, gem: '#ff4a6a', gems: 5 },
}

function ring(id: string): Group {
  const look = ringLooks[id] ?? ringLooks['ring-common']
  const jewel = new Group()
  jewel.add(part(new TorusGeometry(0.24, 0.06, 7, 20), look.band, 0, 0.32, 0, { metal: true }))
  if (look.serpent) {
    jewel.add(sized(part(new IcosahedronGeometry(0.085, 1), look.band, 0.06, 0.58, 0.02), 1.3, 0.9, 1))
    jewel.add(part(new SphereGeometry(0.02, 6, 4), look.gem ?? gold, 0.12, 0.6, 0.06, { glow: 1 }))
  } else if (look.gem) {
    const count = look.gems ?? 1
    for (let gem = 0; gem < count; gem++) {
      const angle = (gem - (count - 1) / 2) * 0.42
      jewel.add(turned(part(new OctahedronGeometry(count > 1 ? 0.06 : 0.09, 0), look.gem, Math.sin(angle) * 0.3, 0.32 + Math.cos(angle) * 0.3, 0, { glow: 0.6 }), 0, 0, angle))
    }
    if (count === 1) jewel.add(part(new CylinderGeometry(0.07, 0.05, 0.06, 6), look.band, 0, 0.56, 0, { metal: true }))
  }
  if (look.spikes)
    for (let spike = 0; spike < 6; spike++) {
      const angle = (spike / 6) * Math.PI * 2
      jewel.add(turned(part(new ConeGeometry(0.03, 0.1, 4), '#a8b87a', Math.sin(angle) * 0.31, 0.32 + Math.cos(angle) * 0.31, 0), 0, 0, -angle))
    }
  return jewel
}

function symbol(classId: string, color: string): Group {
  const sign = new Group()
  switch (classId) {
    case 'knight':
      sign.add(sized(part(new CylinderGeometry(0.14, 0.06, 0.05, 6), color), 1, 1, 1.4))
      break
    case 'berserker':
      sign.add(part(new BoxGeometry(0.04, 0.3, 0.04), '#5a3a20', 0, 0, 0))
      sign.add(turned(sized(part(new CylinderGeometry(0.12, 0.12, 0.04, 3, 1, false, 0, Math.PI), color, 0.02, 0.1, 0, { metal: true }), 1, 1, 1), Math.PI / 2, 0, Math.PI / 2))
      break
    case 'ranger':
      sign.add(turned(part(new BoxGeometry(0.03, 0.34, 0.03), '#8a6a3a'), 0, 0, Math.PI / 4))
      sign.add(turned(part(new ConeGeometry(0.06, 0.12, 4), color, 0.12, 0.12, 0, { metal: true }), 0, 0, -Math.PI / 4))
      break
    case 'rogue':
      sign.add(turned(part(new ConeGeometry(0.05, 0.3, 4), steel, 0, 0.05, 0, { metal: true }), 0, 0, 0.3))
      sign.add(turned(part(new BoxGeometry(0.14, 0.03, 0.04), color, 0.03, -0.1, 0), 0, 0, 0.3))
      break
    default:
      sign.add(sized(part(new OctahedronGeometry(0.13, 0), color, 0, 0, 0, { glow: 0.8 }), 1, 1.3, 0.6))
  }
  return sign
}

function classMod(item: ItemLike): Group {
  const color = classColors[item.classId ?? ''] ?? '#8a8a9a'
  const rim = item.rarity === 'Legendary' || item.rarity === 'Exotic' ? gold : item.rarity === 'Epic' ? '#e8c860' : silver
  const medal = new Group()
  medal.add(turned(part(new CylinderGeometry(0.32, 0.32, 0.07, 16), rim, 0, 0.36, 0, { metal: true }), Math.PI / 2, 0, 0))
  medal.add(turned(part(new CylinderGeometry(0.25, 0.25, 0.08, 16), color, 0, 0.36, 0.01), Math.PI / 2, 0, 0))
  const sign = symbol(item.classId ?? '', '#fff4e0')
  sign.position.set(0, 0.36, 0.07)
  medal.add(sign)
  if (item.rarity === 'Legendary' || item.rarity === 'Exotic')
    for (let point = 0; point < 8; point++) {
      const angle = (point / 8) * Math.PI * 2
      medal.add(turned(part(new ConeGeometry(0.04, 0.1, 4), rim, Math.sin(angle) * 0.36, 0.36 + Math.cos(angle) * 0.36, 0, { metal: true }), 0, 0, -angle))
    }
  return medal
}

function scroll(item: ItemLike): Group {
  const tone = elementColors[(item.spell?.element ?? item.element) as Element] ?? '#c84a3a'
  const rods = item.rarity === 'Epic' || item.rarity === 'Legendary' ? gold : '#c8a868'
  const sheet = new Group()
  sheet.add(turned(part(new BoxGeometry(0.62, 0.04, 0.5), '#f2e2b8', 0, 0.32, 0), -0.5, 0, 0))
  for (const side of [-1, 1]) {
    sheet.add(turned(part(new CylinderGeometry(0.07, 0.07, 0.7, 8), '#e0cc98', 0, 0.32 + side * 0.12, side * 0.22), 0, 0, Math.PI / 2))
    for (const end of [-1, 1]) sheet.add(part(new SphereGeometry(0.05, 6, 4), rods, end * 0.37, 0.32 + side * 0.12, side * 0.22, { metal: true }))
  }
  sheet.add(turned(part(new CylinderGeometry(0.14, 0.14, 0.04, 12), tone, 0, 0.35, 0.05, { glow: 0.8 }), Math.PI / 2 - 0.5, 0, 0))
  sheet.add(turned(part(new BoxGeometry(0.08, 0.24, 0.01), tone, 0.06, 0.18, 0.15), -0.5, 0, 0.3))
  sheet.add(turned(part(new BoxGeometry(0.08, 0.24, 0.01), tone, -0.06, 0.18, 0.15), -0.5, 0, -0.3))
  return sheet
}

function rune(item: ItemLike): Group {
  const tone = elementColors[item.element as Element] ?? '#6ad8ff'
  const stone = new Group()
  stone.add(part(new BoxGeometry(0.44, 0.58, 0.12), '#4a4858', 0, 0.34, 0))
  stone.add(part(new BoxGeometry(0.36, 0.5, 0.13), '#5e5c70', 0, 0.34, 0))
  stone.add(sized(part(new OctahedronGeometry(0.13, 0), tone, 0, 0.36, 0.07, { glow: 1.2 }), 1, 1.4, 0.4))
  return stone
}

function offering(id: string): Group {
  const thing = new Group()
  switch (id) {
    case 'offering-cyclops-eye':
      thing.add(part(new IcosahedronGeometry(0.28, 2), '#f4f0e8', 0, 0.3, 0))
      thing.add(sized(part(new SphereGeometry(0.17, 12, 8), '#d8a02a', 0, 0.3, 0.2), 1, 1, 0.45))
      thing.add(sized(part(new SphereGeometry(0.08, 8, 6), '#141414', 0, 0.3, 0.27), 1, 1, 0.4))
      for (let vein = 0; vein < 3; vein++) thing.add(turned(part(new BoxGeometry(0.015, 0.14, 0.01), '#d84a4a', -0.18 + vein * 0.02, 0.36 - vein * 0.08, 0.2), 0, 0, 1 + vein * 0.4))
      break
    case 'offering-eel-scale':
      thing.add(turned(sized(part(new IcosahedronGeometry(0.3, 1), '#3aa89a', 0, 0.3, 0, { metal: true }), 1, 1.2, 0.25), 0, 0, 0.3))
      thing.add(turned(sized(part(new IcosahedronGeometry(0.2, 1), '#7ae0d0', 0, 0.32, 0.05, { metal: true }), 1, 1.2, 0.25), 0, 0, 0.3))
      break
    case 'offering-gargoyle-shard':
      thing.add(turned(sized(part(new OctahedronGeometry(0.3, 0), '#7a7880'), 0.7, 1.4, 0.5), 0.2, 0.4, 0.3))
      thing.children[0].position.y = 0.35
      thing.add(part(new OctahedronGeometry(0.05, 0), '#c84a3a', 0.05, 0.42, 0.12, { glow: 1 }))
      break
    case 'offering-salamander-gland':
      thing.add(sized(part(new IcosahedronGeometry(0.24, 1), '#ff6a1a', 0, 0.26, 0, { glow: 0.8 }), 1, 0.85, 1))
      thing.add(part(new ConeGeometry(0.06, 0.16, 5), '#ffd84a', 0, 0.5, 0, { glow: 1 }))
      break
    default:
      thing.add(part(new CylinderGeometry(0.2, 0.2, 0.32, 10), '#8a6a42', 0, 0.26, 0))
      for (let wrap = 0; wrap < 4; wrap++) thing.add(turned(part(new TorusGeometry(0.22, 0.03, 4, 16), '#f4f4f8', 0, 0.14 + wrap * 0.08, 0), Math.PI / 2, 0, 0))
  }
  return thing
}

function relic(id: string): Group {
  const thing = new Group()
  switch (id) {
    case 'relic-black-seal':
      thing.add(turned(part(new CylinderGeometry(0.3, 0.3, 0.08, 14), '#1a1418', 0, 0.32, 0, { metal: true }), Math.PI / 2, 0, 0))
      thing.add(turned(part(new CylinderGeometry(0.16, 0.16, 0.1, 5), '#c81a2a', 0, 0.32, 0.03, { glow: 0.5 }), Math.PI / 2, 0, 0))
      break
    case 'relic-crystal-shard':
      thing.add(sized(part(new OctahedronGeometry(0.22, 0), '#8ae8ff', 0, 0.38, 0, { glow: 0.8 }), 0.7, 1.7, 0.7))
      thing.add(turned(sized(part(new OctahedronGeometry(0.12, 0), '#c8f4ff', 0.15, 0.2, 0, { glow: 0.8 }), 0.7, 1.5, 0.7), 0, 0, -0.5))
      break
    case 'relic-drowned-pearl':
      thing.add(sized(part(new SphereGeometry(0.3, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), '#6a8aa8'), 1, 0.6, 1))
      thing.children[0].position.y = 0.2
      thing.add(part(new IcosahedronGeometry(0.15, 2), '#f4eef8', 0, 0.3, 0, { metal: true, glow: 0.2 }))
      break
    case 'relic-griffin-eye':
      thing.add(sized(part(new IcosahedronGeometry(0.22, 2), '#ffc83a', 0, 0.32, 0, { metal: true, glow: 0.4 }), 1, 1.3, 1))
      thing.add(sized(part(new SphereGeometry(0.05, 8, 6), '#141414', 0, 0.32, 0.21), 1, 3.2, 0.5))
      break
    default:
      thing.add(sized(part(new IcosahedronGeometry(0.24, 1), '#8a3a8a', 0, 0.3, 0, { glow: 0.4 }), 1, 1.1, 1))
      for (let cap = 0; cap < 3; cap++) {
        const angle = (cap / 3) * Math.PI * 2
        thing.add(part(new SphereGeometry(0.09, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2), '#7ad86a', Math.sin(angle) * 0.18, 0.42, Math.cos(angle) * 0.18, { glow: 0.5 }))
      }
  }
  return thing
}

function trophy(id: string): Group {
  const prize = new Group()
  prize.add(part(new CylinderGeometry(0.32, 0.36, 0.12, 8), '#6a4a2a', 0, 0.06, 0))
  prize.add(part(new CylinderGeometry(0.33, 0.33, 0.03, 8), gold, 0, 0.13, 0, { metal: true }))
  const top = new Group()
  switch (id) {
    case 'trophy-troll':
      top.add(turned(part(new CylinderGeometry(0.08, 0.14, 0.62, 7), '#7a5a3a', 0, 0.3, 0), 0, 0, 0.35))
      for (let knot = 0; knot < 3; knot++) top.add(part(new ConeGeometry(0.04, 0.08, 4), '#d8d0b8', -0.05 - knot * 0.05, 0.38 + knot * 0.1, 0.1))
      break
    case 'trophy-spider-queen':
      top.add(part(new IcosahedronGeometry(0.16, 1), '#2a1a2a', 0, 0.2, 0))
      for (let point = 0; point < 5; point++) {
        const angle = (point / 5) * Math.PI * 2
        top.add(part(new ConeGeometry(0.035, 0.12, 4), gold, Math.sin(angle) * 0.12, 0.38, Math.cos(angle) * 0.12, { metal: true }))
      }
      for (const side of [-1, 1]) top.add(turned(part(new CylinderGeometry(0.02, 0.03, 0.4, 5), '#3a2a3a', 0.18 * side, 0.3, 0), 0, 0, -side * 0.8))
      break
    case 'trophy-frost-yeti':
      for (const side of [-1, 1]) top.add(turned(part(new ConeGeometry(0.07, 0.5, 6), '#f4f0e8', 0.12 * side, 0.32, 0), 0, 0, -side * 0.35))
      top.add(sized(part(new IcosahedronGeometry(0.14, 1), '#dfe8f0', 0, 0.12, 0), 1.4, 0.6, 1))
      break
    case 'trophy-black-knight':
      top.add(part(new CylinderGeometry(0.17, 0.17, 0.22, 10), '#22222a', 0, 0.22, 0, { metal: true }))
      top.add(part(new SphereGeometry(0.17, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), '#22222a', 0, 0.33, 0, { metal: true }))
      top.add(part(new BoxGeometry(0.22, 0.03, 0.05), '#ff3a2a', 0, 0.24, 0.16, { glow: 1.2 }))
      top.add(part(new BoxGeometry(0.03, 0.18, 0.24), '#8a1a1a', 0, 0.55, 0))
      break
    default:
      for (let segment = 0; segment < 4; segment++) top.add(part(new IcosahedronGeometry(0.08 - segment * 0.01, 0), '#c89a4a', 0.05 * segment, 0.12 + segment * 0.12, -0.05 * segment))
      top.add(turned(part(new ConeGeometry(0.05, 0.16, 5), '#2a1a0a', 0.2, 0.62, -0.1), 0, 0, -0.8))
  }
  top.position.y = 0.14
  prize.add(top)
  return prize
}

function fallback(color: string): Group {
  const shape = new Group()
  shape.add(part(new OctahedronGeometry(0.42, 0), color, 0, 0.45, 0))
  return shape
}

export function buildItemModel(item: ItemLike, color: string): Object3D {
  switch (item.category) {
    case 'Potion':
      return potion(item.id)
    case 'Body':
      return body(item.id)
    case 'Head':
      return head(item.id)
    case 'Feet':
      return feet(item.id)
    case 'Cloak':
      return cloak(item.id)
    case 'Necklace':
      return necklace(item.id)
    case 'Lantern':
      return lantern(item.id)
    case 'Ring':
      return ring(item.id)
    case 'ClassMod':
      return classMod(item)
    case 'Scroll':
      return scroll(item)
    case 'Rune':
      return rune(item)
    case 'Offering':
      return offering(item.id)
    case 'Relic':
      return relic(item.id)
    case 'Trophy':
      return trophy(item.id)
    default:
      return fallback(color)
  }
}
