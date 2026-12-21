import { describe, expect, it } from 'vitest'
import { addFrame, formatCount, openWindow, summarize } from './frameStatsMath'

describe('frame stats', () => {
  it('average a window of frames and keep the slowest one', () => {
    let window = openWindow(0)
    for (const at of [16, 32, 48, 98, 114, 500]) window = addFrame(window, at, 100, 50_000)
    const stats = summarize(window, { geometries: 12, textures: 4 })
    expect(stats).toEqual({ fps: 12, ms: 83.3, worstMs: 386, calls: 100, triangles: 50_000, geometries: 12, textures: 4 })
  })

  it('wait for half a second before reporting', () => {
    let window = openWindow(0)
    window = addFrame(window, 16, 10, 10)
    expect(summarize(window, { geometries: 0, textures: 0 })).toBeNull()
    expect(summarize(openWindow(0), { geometries: 0, textures: 0 })).toBeNull()
  })

  it('write big counts short', () => {
    expect(formatCount(812)).toBe('812')
    expect(formatCount(28_800)).toBe('28.8 k')
    expect(formatCount(734_000)).toBe('734.0 k')
    expect(formatCount(5_335_990)).toBe('5.34 M')
  })
})
