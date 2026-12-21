import { afterEach, describe, expect, it } from 'vitest'
import { clearHitches, countFrame, FrameTimes, hitchReport, hitchSummary, isHitch, noteLongTask, noteMoment, recordHitch } from './hitchLog'

const machine = { gpu: 'Test GPU', agent: 'Test', pixelRatio: 1, width: 800, height: 600, view: '3d' }
const base = { typicalMs: 16, programs: 0, geometries: 0, textures: 0, calls: 300, triangles: 500_000 }

afterEach(() => clearHitches())

describe('hitch log', () => {
  it('calls a frame a hitch only when it is both long and much longer than usual', () => {
    expect(isHitch(80, 16)).toBe(true)
    expect(isHitch(40, 16)).toBe(false)
    expect(isHitch(90, 60)).toBe(false)
  })

  it('takes the usual frame time from the recent median, so single hitches do not move it but a lasting slowdown does', () => {
    const times = new FrameTimes()
    for (let frame = 0; frame < 120; frame++) times.add(16)
    times.add(300)
    expect(times.typical()).toBe(16)

    for (let frame = 0; frame < 60; frame++) times.add(33)
    expect(times.typical()).toBe(33)
    expect(new FrameTimes().typical()).toBe(0)
  })

  it('ties a hitch to what happened just before it', () => {
    noteMoment('zone change', 1000)
    noteMoment('too old', 100)
    noteLongTask(1950, 70)
    const hitch = recordHitch({ ...base, at: 2000, ms: 90, programs: 2 })

    expect(hitch.notes).toEqual(['zone change'])
    expect(hitch.longTaskMs).toBe(70)
    expect(hitchSummary()).toEqual({ count: 1, worstMs: 90 })
  })

  it('writes a report a person can paste in a message', () => {
    for (let frame = 0; frame < 120; frame++) countFrame(frame * 16)
    noteMoment('zone change', 3000)
    recordHitch({ ...base, at: 3100, ms: 140, geometries: 30 })
    const report = hitchReport(machine, 120 * 16)

    expect(report).toContain('gpu: Test GPU')
    expect(report).toContain('hitches: 1')
    expect(report).toContain('zone change')
    expect(report.split('\n').at(-1)).toMatch(/3\.1s\s+140\s+16/)
  })
})
