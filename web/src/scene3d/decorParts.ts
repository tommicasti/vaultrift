export type PartShape = 'cone' | 'cylinder' | 'sphere' | 'box' | 'octa'

export interface Part {
  shape: PartShape
  color: string
  at: [number, number, number]
  size: [number, number, number]
  glow?: boolean
}

export interface KitProp {
  kit: string
  scale: number
  depth: number
  faceWall?: boolean
  tint?: string
}

export type DecorType = Part[] | KitProp

const propScale = 1.3

export function prop(kit: string, scale: number, depth: number, faceWall = false, tint?: string): KitProp {
  return { kit, scale: scale * propScale, depth, faceWall, tint }
}

export const toadstool: DecorType = [
  { shape: 'cylinder', color: '#efe6d0', at: [0, 0.2, 0], size: [0.09, 0.4, 0.09] },
  { shape: 'sphere', color: '#d8402a', at: [0, 0.42, 0], size: [0.3, 0.16, 0.3] },
]
export const cactus: DecorType = [
  { shape: 'cylinder', color: '#4a8a4a', at: [0, 0.7, 0], size: [0.22, 1.4, 0.22] },
  { shape: 'cylinder', color: '#4a8a4a', at: [0.26, 0.75, 0], size: [0.12, 0.5, 0.12] },
  { shape: 'cylinder', color: '#4a8a4a', at: [-0.24, 0.95, 0], size: [0.11, 0.45, 0.11] },
]
export const sandstone: DecorType = [{ shape: 'sphere', color: '#d8b47a', at: [0, 0.12, 0], size: [0.5, 0.25, 0.4] }]
export const snowdrift: DecorType = [{ shape: 'sphere', color: '#f4f8ff', at: [0, 0.05, 0], size: [0.7, 0.3, 0.5] }]
export const iceSpike: DecorType = [
  { shape: 'cone', color: '#a8dcff', at: [0, 0.45, 0], size: [0.18, 0.9, 0.18], glow: true },
  { shape: 'cone', color: '#c8ecff', at: [0.2, 0.3, 0.1], size: [0.12, 0.6, 0.12] },
]
export const reeds: DecorType = [
  { shape: 'cone', color: '#3a5a2a', at: [0, 0.5, 0], size: [0.06, 1, 0.06] },
  { shape: 'cone', color: '#4a6a2a', at: [0.14, 0.4, 0.06], size: [0.05, 0.8, 0.05] },
  { shape: 'cylinder', color: '#6a4a2a', at: [0, 0.95, 0], size: [0.06, 0.18, 0.06] },
]
export const lily: DecorType = [{ shape: 'sphere', color: '#4a7a3a', at: [0, 0.04, 0], size: [0.5, 0.08, 0.5] }]
export const magmaRock: DecorType = [
  { shape: 'octa', color: '#3a2a28', at: [0, 0.25, 0], size: [0.4, 0.3, 0.35] },
  { shape: 'octa', color: '#ff6a1a', at: [0.15, 0.4, 0.1], size: [0.1, 0.1, 0.1], glow: true },
]
export const brokenColumn: DecorType = [
  { shape: 'cylinder', color: '#a8b0b0', at: [0, 0.35, 0], size: [0.3, 0.7, 0.3] },
  { shape: 'sphere', color: '#5a8a4a', at: [0.1, 0.72, 0], size: [0.3, 0.12, 0.3] },
]
export const crystalCluster: DecorType = [
  { shape: 'octa', color: '#7ae8ff', at: [0, 0.45, 0], size: [0.18, 0.5, 0.18], glow: true },
  { shape: 'octa', color: '#9af0ff', at: [0.2, 0.3, 0.05], size: [0.12, 0.32, 0.12], glow: true },
]
export const glowShroom: DecorType = [
  { shape: 'cylinder', color: '#e8e0f0', at: [0, 0.45, 0], size: [0.14, 0.9, 0.14] },
  { shape: 'sphere', color: '#b06aff', at: [0, 0.92, 0], size: [0.55, 0.25, 0.55], glow: true },
]
export const cloud: DecorType = [
  { shape: 'sphere', color: '#ffffff', at: [0, 0.3, 0], size: [0.4, 0.3, 0.35] },
  { shape: 'sphere', color: '#f4f8ff', at: [0.32, 0.24, 0.05], size: [0.3, 0.24, 0.28] },
  { shape: 'sphere', color: '#f4f8ff', at: [-0.3, 0.22, -0.04], size: [0.28, 0.22, 0.26] },
]
export const riftShard: DecorType = [
  { shape: 'octa', color: '#b06aff', at: [0, 0.7, 0], size: [0.2, 0.6, 0.2], glow: true },
  { shape: 'octa', color: '#7a3aff', at: [0.25, 0.3, 0.1], size: [0.1, 0.25, 0.1], glow: true },
]

export const cobweb: DecorType = [{ shape: 'octa', color: '#e8e8f0', at: [0, 1.6, 0], size: [0.5, 0.5, 0.04] }]
export const skull: DecorType = [
  { shape: 'sphere', color: '#ece4d0', at: [0, 0.16, 0], size: [0.2, 0.18, 0.22] },
  { shape: 'box', color: '#ece4d0', at: [0, 0.06, 0.1], size: [0.16, 0.08, 0.1] },
]
export const armorStand: DecorType = [
  { shape: 'cylinder', color: '#5a4a3a', at: [0, 0.5, 0], size: [0.05, 1, 0.05] },
  { shape: 'sphere', color: '#a8acb4', at: [0, 1.05, 0], size: [0.3, 0.32, 0.22] },
  { shape: 'sphere', color: '#a8acb4', at: [0, 1.42, 0], size: [0.14, 0.14, 0.14] },
]
export const obsidian: DecorType = [
  { shape: 'cone', color: '#1a1420', at: [0, 0.45, 0], size: [0.2, 0.9, 0.2] },
  { shape: 'cone', color: '#2a1a28', at: [0.2, 0.3, 0.1], size: [0.14, 0.6, 0.14] },
]
export const rubble: DecorType = [
  { shape: 'octa', color: '#8a9090', at: [0, 0.12, 0], size: [0.25, 0.18, 0.22] },
  { shape: 'octa', color: '#7a8080', at: [0.28, 0.08, 0.12], size: [0.16, 0.12, 0.15] },
]
export const tinyShrooms: DecorType = [
  { shape: 'sphere', color: '#7ae0ff', at: [0, 0.18, 0], size: [0.16, 0.08, 0.16], glow: true },
  { shape: 'sphere', color: '#ff8ae0', at: [0.2, 0.12, 0.1], size: [0.12, 0.06, 0.12], glow: true },
  { shape: 'cylinder', color: '#efe6d0', at: [0, 0.08, 0], size: [0.03, 0.16, 0.03] },
]
export const skyCrystal: DecorType = [{ shape: 'octa', color: '#bfe8ff', at: [0, 1.4, 0], size: [0.18, 0.32, 0.18], glow: true }]
export const voidOrb: DecorType = [{ shape: 'sphere', color: '#2a0a4a', at: [0, 1.2, 0], size: [0.28, 0.28, 0.28] }]

export interface Spot {
  x: number
  z: number
  rotation: number
  scale: number
}

export function hash(x: number, y: number, salt: number): number {
  let value = (x * 73856093) ^ (y * 19349663) ^ (salt * 83492791)
  value = Math.imul(value ^ (value >>> 13), 1274126177)
  return ((value ^ (value >>> 16)) >>> 0) / 4294967295
}
