export interface FrameStats {
  fps: number
  ms: number
  worstMs: number
  calls: number
  triangles: number
  geometries: number
  textures: number
}

export interface FrameWindow {
  since: number
  last: number
  frames: number
  worstMs: number
  calls: number
  triangles: number
}

export const sampleMs = 500

export function openWindow(now: number): FrameWindow {
  return { since: now, last: now, frames: 0, worstMs: 0, calls: 0, triangles: 0 }
}

export function addFrame(window: FrameWindow, now: number, calls: number, triangles: number): FrameWindow {
  return {
    since: window.since,
    last: now,
    frames: window.frames + 1,
    worstMs: Math.max(window.worstMs, now - window.last),
    calls: window.calls + calls,
    triangles: window.triangles + triangles,
  }
}

export function summarize(window: FrameWindow, memory: { geometries: number; textures: number }): FrameStats | null {
  const elapsed = window.last - window.since
  if (window.frames === 0 || elapsed < sampleMs) return null
  return {
    fps: Math.round((window.frames * 1000) / elapsed),
    ms: Math.round((elapsed / window.frames) * 10) / 10,
    worstMs: Math.round(window.worstMs),
    calls: Math.round(window.calls / window.frames),
    triangles: Math.round(window.triangles / window.frames),
    geometries: memory.geometries,
    textures: memory.textures,
  }
}

export function formatCount(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)} M`
  if (value >= 1_000) return `${(value / 1_000).toFixed(1)} k`
  return `${value}`
}
