import { Color, type MeshStandardMaterial, type MeshToonMaterial } from 'three'

export interface Impact {
  id: number
  at: number
  strength: number
  dirX: number
  dirY: number
  critical?: boolean
  fatal?: boolean
}

export interface Glowing {
  material: MeshStandardMaterial | MeshToonMaterial
  emissive: Color
  intensity: number
}

export interface ImpactShape {
  flash: number
  recoil: number
  frozen: boolean
}

export const hitReach = 0.035
export const impactSquash = 0.06

const flashMs = 150
const stopMs = 70
const criticalStopMs = 120
const recoilInMs = 45
const recoilOutMs = 120
export const dissolveDelayMs = 250
export const dissolveMs = 450
const dissolveGlow = 1.6
const dissolveColor = new Color('#fff2d8')
const flashGlow = 2.2
const flashColor = new Color('#ffffff')

export function impactShape(elapsed: number, strength: number, critical = false, fatal = false): ImpactShape {
  if (elapsed < 0) return { flash: 0, recoil: 0, frozen: false }
  const flash = Math.max(0, 1 - elapsed / flashMs) * strength
  if (fatal) return { flash, recoil: 0, frozen: elapsed < stopMs }
  const recoil = elapsed < recoilInMs ? (elapsed / recoilInMs) * strength : Math.max(0, 1 - (elapsed - recoilInMs) / recoilOutMs) ** 2 * strength
  return { flash, recoil, frozen: elapsed < (critical ? criticalStopMs : stopMs) }
}

export function applyFlash(glowing: Glowing[], flash: number) {
  for (const glow of glowing) {
    glow.material.emissive.copy(glow.emissive).lerp(flashColor, Math.min(1, flash))
    glow.material.emissiveIntensity = glow.intensity + flash * flashGlow
  }
}

export function dissolveProgress(elapsed: number): number {
  return Math.min(1, Math.max(0, (elapsed - dissolveDelayMs) / dissolveMs))
}

export function applyDissolve(glowing: Glowing[], progress: number) {
  for (const glow of glowing) {
    glow.material.transparent = true
    glow.material.depthWrite = progress < 0.5
    glow.material.opacity = 1 - progress
    glow.material.emissive.copy(glow.emissive).lerp(dissolveColor, Math.min(1, progress * 2))
    glow.material.emissiveIntensity = glow.intensity + Math.sin(progress * Math.PI) * dissolveGlow
  }
}
