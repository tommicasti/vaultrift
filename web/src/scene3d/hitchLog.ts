export interface Hitch {
  at: number
  ms: number
  typicalMs: number
  programs: number
  geometries: number
  textures: number
  calls: number
  triangles: number
  longTaskMs: number
  notes: string[]
}

export interface Machine {
  gpu: string
  agent: string
  pixelRatio: number
  width: number
  height: number
  view: string
}

export const hitchFloorMs = 50
export const hitchFactor = 2.2
export const maxHitches = 40
export const noteWindowMs = 1500

const hitches: Hitch[] = []
const notes: { at: number; label: string }[] = []
const longTasks: { start: number; duration: number }[] = []
let frames = 0
let startedAt = 0

export function isHitch(ms: number, typicalMs: number): boolean {
  return ms >= hitchFloorMs && ms >= typicalMs * hitchFactor
}

export const typicalFrames = 90

export class FrameTimes {
  private readonly times: number[] = []

  add(ms: number): void {
    this.times.push(ms)
    if (this.times.length > typicalFrames) this.times.shift()
  }

  typical(): number {
    if (this.times.length === 0) return 0
    const sorted = [...this.times].sort((a, b) => a - b)
    return sorted[Math.floor(sorted.length / 2)]
  }
}

export function noteMoment(label: string, at = performance.now()): void {
  notes.push({ at, label })
  if (notes.length > 60) notes.splice(0, notes.length - 60)
}

export function noteLongTask(start: number, duration: number): void {
  longTasks.push({ start, duration })
  if (longTasks.length > 60) longTasks.splice(0, longTasks.length - 60)
}

export function countFrame(now: number): void {
  if (frames === 0) startedAt = now
  frames++
}

export function recordHitch(hitch: Omit<Hitch, 'notes' | 'longTaskMs'>): Hitch {
  const from = hitch.at - hitch.ms
  const near = notes.filter(note => note.at >= from - noteWindowMs && note.at <= hitch.at).map(note => note.label)
  const longTaskMs = longTasks.filter(task => task.start + task.duration >= from && task.start <= hitch.at).reduce((sum, task) => sum + task.duration, 0)
  const entry = { ...hitch, notes: [...new Set(near)], longTaskMs: Math.round(longTaskMs) }
  hitches.push(entry)
  if (hitches.length > maxHitches) hitches.splice(0, hitches.length - maxHitches)
  return entry
}

export function hitchSummary(): { count: number; worstMs: number } {
  return { count: hitches.length, worstMs: hitches.reduce((worst, hitch) => Math.max(worst, hitch.ms), 0) }
}

export function clearHitches(): void {
  hitches.length = 0
  notes.length = 0
  longTasks.length = 0
  frames = 0
}

export function hitchReport(machine: Machine, now = performance.now()): string {
  const seconds = frames > 0 ? Math.max(1, (now - startedAt) / 1000) : 0
  const lines = [
    `Vaultrift hitch report`,
    `gpu: ${machine.gpu}`,
    `browser: ${machine.agent}`,
    `screen: ${machine.width}x${machine.height} @${machine.pixelRatio}x, view ${machine.view}`,
    `frames: ${frames} in ${seconds.toFixed(0)} s (${seconds > 0 ? (frames / seconds).toFixed(0) : 0} fps average)`,
    `hitches: ${hitches.length}`,
    `time   ms  usual  long-task  +shaders  +geometries  +textures  calls  triangles  notes`,
    ...hitches.map(hitch =>
      [
        `${(hitch.at / 1000).toFixed(1)}s`.padStart(7),
        `${Math.round(hitch.ms)}`.padStart(4),
        `${Math.round(hitch.typicalMs)}`.padStart(6),
        `${hitch.longTaskMs}`.padStart(10),
        `${hitch.programs}`.padStart(9),
        `${hitch.geometries}`.padStart(12),
        `${hitch.textures}`.padStart(10),
        `${hitch.calls}`.padStart(6),
        `${hitch.triangles}`.padStart(10),
        ` ${hitch.notes.join(', ')}`,
      ].join(' '),
    ),
  ]
  return lines.join('\n')
}
