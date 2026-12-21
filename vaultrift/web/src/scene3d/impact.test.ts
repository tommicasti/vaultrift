import { describe, expect, it } from 'vitest'
import { dissolveDelayMs, dissolveMs, dissolveProgress, hitReach, impactShape } from './impact'

describe('impactShape', () => {
  it('does nothing before the blow lands', () => {
    expect(impactShape(-10, 1)).toEqual({ flash: 0, recoil: 0, frozen: false })
  })

  it('flashes and freezes right after the blow, then settles', () => {
    const start = impactShape(10, 1)
    const later = impactShape(400, 1)

    expect(start.flash).toBeGreaterThan(0.9)
    expect(start.frozen).toBe(true)
    expect(later).toEqual({ flash: 0, recoil: 0, frozen: false })
  })

  it('holds a critical hit a little longer', () => {
    expect(impactShape(100, 1).frozen).toBe(false)
    expect(impactShape(100, 1, true).frozen).toBe(true)
  })

  it('pushes out quickly and eases back', () => {
    const peak = impactShape(45, 1).recoil
    expect(impactShape(20, 1).recoil).toBeLessThan(peak)
    expect(impactShape(120, 1).recoil).toBeLessThan(peak)
  })
})

describe('how far a blow moves a body', () => {
  const peakOf = (critical: boolean, fatal: boolean) => Math.max(...Array.from({ length: 60 }, (_, step) => impactShape(step * 10, critical ? 1.35 : 1, critical, fatal).recoil))

  it('only nudges on an ordinary hit, even a critical one, and settles back', () => {
    expect(peakOf(true, false) * hitReach).toBeLessThan(0.08)
    expect(impactShape(400, 1.35, true).recoil).toBe(0)
  })

  it('does not move a slain monster at all: it only flashes and dissolves', () => {
    for (const elapsed of [0, 50, 150, 300, 800]) expect(impactShape(elapsed, 1, false, true).recoil).toBe(0)
    expect(impactShape(20, 1, false, true).flash).toBeGreaterThan(0)
  })
})

describe('dissolving a slain monster', () => {
  it('waits for the blow, then fades out before the corpse is removed', () => {
    expect(dissolveProgress(100)).toBe(0)
    expect(dissolveProgress(dissolveDelayMs + dissolveMs / 2)).toBeCloseTo(0.5)
    expect(dissolveProgress(dissolveDelayMs + dissolveMs)).toBe(1)
    expect(dissolveDelayMs + dissolveMs).toBeLessThan(900)
  })
})
