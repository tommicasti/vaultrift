export type Surface = 'grass' | 'mud' | 'snow' | 'stone' | 'sand' | 'ash' | 'water' | 'wood'

export type CallKind = 'bird' | 'cricket' | 'frog' | 'drip' | 'crackle' | 'howl' | 'owl'

export interface Ambience {
  key: string
  wind: { low: number; high: number; level: number; sway: number }
  drone?: { frequency: number; level: number }
  rain?: { low: number; high: number; level: number }
  calls: { kind: CallKind; minSeconds: number; maxSeconds: number; level: number }[]
}

export interface Variation {
  pitch: number
  gain: number
}

const biomeSurfaces: Record<string, Surface> = {
  forest: 'grass',
  swamp: 'mud',
  snow: 'snow',
  castle: 'stone',
  desert: 'sand',
  volcano: 'ash',
}

export const walkStride = 1.15
export const sprintStride = 1.55

export function surfaceFor(symbol: string | undefined, biome: string, indoor: boolean): Surface {
  if (symbol === '~') return 'water'
  if (indoor) return 'stone'
  return biomeSurfaces[biome] ?? 'grass'
}

export function strideFor(sprinting: boolean): number {
  return sprinting ? sprintStride : walkStride
}

export const teleportTiles = 2
export const runningShare = 1.3

export function walkOn(walked: number, moved: number, stride: number): { walked: number; step: boolean } {
  if (!Number.isFinite(moved) || moved < 0 || moved > teleportTiles) return { walked: 0, step: false }
  const total = walked + moved
  if (total < stride) return { walked: total, step: false }
  return { walked: Math.min(stride, total - stride), step: true }
}

export function ambienceFor(biome: string, night: boolean, indoor: boolean, weather: string | null = null): Ambience {
  const base = calmAmbience(biome, night, indoor)
  if (indoor || !weather || weather === 'Clear') return base
  const key = `${base.key}-${weather.toLowerCase()}`
  switch (weather) {
    case 'Rain':
      return { ...base, key, rain: { low: 900, high: 7000, level: 0.14 }, wind: { ...base.wind, level: base.wind.level * 1.3 }, calls: base.calls.filter(call => call.kind === 'frog') }
    case 'Snow':
      return { ...base, key, wind: { ...base.wind, level: Math.min(0.2, base.wind.level + 0.04), sway: 0.7 } }
    case 'Sandstorm':
      return { ...base, key, wind: { low: 400, high: 3200, level: 0.2, sway: 0.8 }, rain: { low: 2500, high: 9000, level: 0.05 }, calls: [] }
    case 'Ashfall':
      return { ...base, key, calls: base.calls.map(call => (call.kind === 'crackle' ? { ...call, minSeconds: call.minSeconds / 2, maxSeconds: call.maxSeconds / 2 } : call)) }
    default:
      return base
  }
}

function calmAmbience(biome: string, night: boolean, indoor: boolean): Ambience {
  if (indoor)
    return {
      key: 'indoor',
      wind: { low: 120, high: 380, level: 0.05, sway: 0.15 },
      drone: { frequency: 55, level: 0.035 },
      calls: [{ kind: 'drip', minSeconds: 2.5, maxSeconds: 7, level: 0.22 }],
    }

  const time = night ? 'night' : 'day'
  switch (biome) {
    case 'swamp':
      return {
        key: `swamp-${time}`,
        wind: { low: 150, high: 520, level: 0.06, sway: 0.25 },
        calls: night
          ? [
              { kind: 'frog', minSeconds: 0.8, maxSeconds: 2.6, level: 0.2 },
              { kind: 'cricket', minSeconds: 1.5, maxSeconds: 4, level: 0.08 },
            ]
          : [
              { kind: 'frog', minSeconds: 2.5, maxSeconds: 6, level: 0.16 },
              { kind: 'drip', minSeconds: 3, maxSeconds: 8, level: 0.12 },
            ],
      }
    case 'snow':
      return {
        key: `snow-${time}`,
        wind: { low: 300, high: 1400, level: night ? 0.16 : 0.12, sway: 0.6 },
        calls: [{ kind: 'howl', minSeconds: 9, maxSeconds: 22, level: 0.14 }],
      }
    case 'desert':
      return {
        key: `desert-${time}`,
        wind: { low: 500, high: 2400, level: 0.1, sway: 0.5 },
        calls: night ? [{ kind: 'cricket', minSeconds: 1.2, maxSeconds: 3.5, level: 0.07 }] : [],
      }
    case 'volcano':
      return {
        key: `volcano-${time}`,
        wind: { low: 80, high: 300, level: 0.12, sway: 0.3 },
        drone: { frequency: 41, level: 0.05 },
        calls: [{ kind: 'crackle', minSeconds: 0.6, maxSeconds: 2.2, level: 0.16 }],
      }
    case 'castle':
      return {
        key: `castle-${time}`,
        wind: { low: 220, high: 900, level: 0.08, sway: 0.4 },
        calls: night ? [{ kind: 'owl', minSeconds: 8, maxSeconds: 18, level: 0.12 }] : [{ kind: 'bird', minSeconds: 5, maxSeconds: 12, level: 0.08 }],
      }
    default:
      return {
        key: `forest-${time}`,
        wind: { low: 250, high: 1100, level: 0.07, sway: 0.35 },
        calls: night
          ? [
              { kind: 'cricket', minSeconds: 0.7, maxSeconds: 2, level: 0.09 },
              { kind: 'owl', minSeconds: 10, maxSeconds: 24, level: 0.12 },
            ]
          : [{ kind: 'bird', minSeconds: 1.5, maxSeconds: 5, level: 0.14 }],
      }
  }
}

export const duckFloor = 0.35
export const duckAttackMs = 120
export const duckHoldMs = 600
export const duckReleaseMs = 1800

export function duckLevel(sinceMs: number): number {
  if (sinceMs < 0 || !Number.isFinite(sinceMs)) return 1
  if (sinceMs < duckAttackMs) return 1 - (1 - duckFloor) * (sinceMs / duckAttackMs)
  if (sinceMs < duckAttackMs + duckHoldMs) return duckFloor
  const release = (sinceMs - duckAttackMs - duckHoldMs) / duckReleaseMs
  return release >= 1 ? 1 : duckFloor + (1 - duckFloor) * release
}

export function vary(random: () => number = Math.random): Variation {
  return { pitch: 0.94 + random() * 0.12, gain: 0.88 + random() * 0.24 }
}

export function nextCallSeconds(call: { minSeconds: number; maxSeconds: number }, random: () => number = Math.random): number {
  return call.minSeconds + random() * (call.maxSeconds - call.minSeconds)
}
