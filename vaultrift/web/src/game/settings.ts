export interface Settings {
  master: number
  effects: number
  ambience: number
  sensitivity: number
  invertY: boolean
  shake: number
  stats: boolean
}

export const defaultSettings: Settings = {
  master: 0.8,
  effects: 0.9,
  ambience: 0.6,
  sensitivity: 1,
  invertY: false,
  shake: 1,
  stats: false,
}

export const sensitivityRange = { min: 0.3, max: 2.5 } as const

const storageKey = 'vaultrift.settings'
const quietestDecibels = -40

type Listener = (settings: Settings) => void

const listeners = new Set<Listener>()
let current = load()

function clamp(value: unknown, min: number, max: number, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback
}

export function sanitize(raw: unknown): Settings {
  const source = typeof raw === 'object' && raw !== null ? (raw as Partial<Record<keyof Settings, unknown>>) : {}
  return {
    master: clamp(source.master, 0, 1, defaultSettings.master),
    effects: clamp(source.effects, 0, 1, defaultSettings.effects),
    ambience: clamp(source.ambience, 0, 1, defaultSettings.ambience),
    sensitivity: clamp(source.sensitivity, sensitivityRange.min, sensitivityRange.max, defaultSettings.sensitivity),
    invertY: typeof source.invertY === 'boolean' ? source.invertY : defaultSettings.invertY,
    shake: clamp(source.shake, 0, 1.5, defaultSettings.shake),
    stats: typeof source.stats === 'boolean' ? source.stats : defaultSettings.stats,
  }
}

function load(): Settings {
  try {
    const stored = localStorage.getItem(storageKey)
    return stored ? sanitize(JSON.parse(stored)) : { ...defaultSettings }
  } catch {
    return { ...defaultSettings }
  }
}

export function settings(): Settings {
  return current
}

export function updateSettings(change: Partial<Settings>): Settings {
  current = sanitize({ ...current, ...change })
  try {
    localStorage.setItem(storageKey, JSON.stringify(current))
  } catch {
    current = { ...current }
  }
  for (const listener of listeners) listener(current)
  return current
}

export function onSettings(listener: Listener): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function sliderGain(slider: number): number {
  if (slider <= 0) return 0
  return 10 ** (((1 - Math.min(1, slider)) * quietestDecibels) / 20)
}

export function lookDelta(movementX: number, movementY: number, chosen: Settings = current): { x: number; y: number } {
  return { x: movementX * chosen.sensitivity, y: movementY * chosen.sensitivity * (chosen.invertY ? -1 : 1) }
}
