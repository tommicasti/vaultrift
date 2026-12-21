import type { Weather } from './weatherLook'

export type AtmosphereKind = 'fireflies' | 'dust' | 'heat'

export interface AtmosphereLayer {
  kind: AtmosphereKind
  count: number
  color: string
  size: number
  low: number
  high: number
  rise: number
  wander: number
  blink: number
}

export interface AtmosphereInput {
  biome: string
  night: boolean
  weather: Weather | string | null | undefined
  indoor: boolean
}

const fireflyBiomes = new Set(['forest', 'swamp'])
const dustBiomes = new Set(['forest', 'desert', 'castle', 'swamp'])

export const layers: Record<AtmosphereKind, AtmosphereLayer> = {
  fireflies: { kind: 'fireflies', count: 70, color: '#eaff7a', size: 0.32, low: 0.4, high: 2.4, rise: 0, wander: 1.1, blink: 1.6 },
  dust: { kind: 'dust', count: 140, color: '#fff0c4', size: 0.09, low: 0.4, high: 4.5, rise: 0.06, wander: 0.5, blink: 0 },
  heat: { kind: 'heat', count: 90, color: '#ff9a50', size: 1.1, low: 0, high: 3.2, rise: 1.3, wander: 0.35, blink: 0 },
}

export function atmosphereFor({ biome, night, weather, indoor }: AtmosphereInput): AtmosphereLayer[] {
  if (indoor) return []
  const clear = !weather || weather === 'Clear'
  const found: AtmosphereLayer[] = []
  if (night && clear && fireflyBiomes.has(biome)) found.push(layers.fireflies)
  if (!night && clear && dustBiomes.has(biome)) found.push(layers.dust)
  if (biome === 'volcano' && weather !== 'Rain' && weather !== 'Snow') found.push(layers.heat)
  return found
}

export function blinkAt(time: number, phase: number, speed: number): number {
  if (speed <= 0) return 1
  const wave = Math.sin(time * speed + phase * 6.283)
  return Math.max(0, wave) ** 3
}

export const wetRate = 1 / 20
export const dryRate = 1 / 75

export function nextWetness(current: number, weather: Weather | string | null | undefined, seconds: number): number {
  const target = weather === 'Rain' ? 1 : 0
  const rate = target > current ? wetRate : dryRate
  const step = rate * Math.max(0, seconds)
  return target > current ? Math.min(target, current + step) : Math.max(target, current - step)
}
