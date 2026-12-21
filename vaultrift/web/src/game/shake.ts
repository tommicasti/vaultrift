import { settings } from './settings'

const decayPerSecond = 2.6
const maxOffset = 0.42
const maxRoll = 0.035

let trauma = 0
let lastAt = 0

function calm(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

export function kick(amount: number) {
  const scale = settings().shake
  if (calm() || scale <= 0) return
  trauma = Math.min(1, trauma + Math.max(0, amount) * scale)
}

export function hurtKick(damage: number, maxHealth: number) {
  kick(0.25 + Math.min(0.55, damage / Math.max(1, maxHealth)) * 1.2)
}

export interface Shake {
  x: number
  y: number
  z: number
  roll: number
}

export function sampleShake(now: number): Shake {
  const seconds = lastAt === 0 ? 0 : Math.min(0.1, (now - lastAt) / 1000)
  lastAt = now
  trauma = Math.max(0, trauma - decayPerSecond * seconds)
  const power = trauma * trauma
  if (power <= 0) return { x: 0, y: 0, z: 0, roll: 0 }

  const t = now / 1000
  return {
    x: (Math.sin(t * 47.3) + Math.sin(t * 91.7) * 0.5) * maxOffset * power * 0.66,
    y: (Math.sin(t * 53.1 + 1.3) + Math.sin(t * 83.9) * 0.5) * maxOffset * power * 0.66,
    z: Math.sin(t * 61.7 + 2.1) * maxOffset * power * 0.5,
    roll: Math.sin(t * 39.3 + 0.7) * maxRoll * power,
  }
}
