import { describe, expect, it } from 'vitest'
import { armLength, armShortest, easeArm, easeLead, leadCells, wallsOf } from './cameraArm'

const cell = 4
const map = ['.....', '.....', '..#..', '.....', '.....']

describe('camera arm', () => {
  it('keeps its full length over open ground', () => {
    const open = wallsOf(['.....', '.....', '.....'])
    expect(armLength({ x: 8, y: 0, z: 0 }, { x: 8, y: 6, z: 14 }, open, cell)).toBeCloseTo(Math.hypot(6, 14))
  })

  it('pulls in in front of a wall behind the hero', () => {
    const length = armLength({ x: 8, y: 0, z: 4 }, { x: 8, y: 4, z: 22 }, wallsOf(map), cell)
    expect(length).toBeLessThan(Math.hypot(4, 18) - 1)
    expect(length).toBeGreaterThanOrEqual(armShortest)
  })

  it('passes over a wall it is already high above', () => {
    expect(armLength({ x: 8, y: 6, z: 4 }, { x: 8, y: 12, z: 18 }, wallsOf(map), cell)).toBeCloseTo(Math.hypot(6, 14))
  })

  it('snaps in at once but eases back out', () => {
    expect(easeArm(10, 4, 0.016)).toBe(4)
    const out = easeArm(4, 10, 0.1)
    expect(out).toBeGreaterThan(4)
    expect(out).toBeLessThan(6)
  })

  it('leads a little ahead of a running hero and settles back when they stop', () => {
    let lead = { x: 0, y: 0 }
    for (let frame = 0; frame < 120; frame++) lead = easeLead(lead, true, Math.PI / 2, 1 / 60)
    expect(lead.x).toBeCloseTo(leadCells, 1)
    expect(Math.abs(lead.y)).toBeLessThan(0.01)
    for (let frame = 0; frame < 120; frame++) lead = easeLead(lead, false, undefined, 1 / 60)
    expect(Math.hypot(lead.x, lead.y)).toBeLessThan(0.05)
  })
})
