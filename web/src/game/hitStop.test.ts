import { beforeEach, describe, expect, it } from 'vitest'
import { hitStop, isHeld, releaseHitStop } from './hitStop'

describe('hit stop', () => {
  beforeEach(() => releaseHitStop())

  it('holds for the given time', () => {
    hitStop(60, 1000)
    expect(isHeld(1059)).toBe(true)
    expect(isHeld(1060)).toBe(false)
  })

  it('keeps the longest of overlapping hits instead of adding them up', () => {
    hitStop(100, 1000)
    hitStop(60, 1020)
    hitStop(60, 1030)
    expect(isHeld(1099)).toBe(true)
    expect(isHeld(1100)).toBe(false)
  })

  it('never freezes longer than a short beat', () => {
    hitStop(5000, 0)
    expect(isHeld(159)).toBe(true)
    expect(isHeld(160)).toBe(false)
  })
})
