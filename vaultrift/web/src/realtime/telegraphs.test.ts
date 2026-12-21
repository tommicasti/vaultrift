import { describe, expect, it } from 'vitest'
import { bossInFocus, chargeBox, heroCaught, progressOf, stillShowing, telegraphOf, volleyAngles, volleyBolts } from './telegraphs'
import type { LiveEvent, LiveMonster } from './types'

const event = (ability: string, extra: Partial<LiveEvent> = {}): LiveEvent => ({
  type: 'BossMoveTelegraphed',
  monsterId: 7,
  ability,
  critical: false,
  missed: false,
  x: 10,
  y: 4,
  toX: 14,
  toY: 4,
  radius: 2.4,
  seconds: 1,
  ...extra,
})

const boss = (id: number, x: number, health = 50): LiveMonster => ({
  id,
  kind: 'troll',
  name: 'Troll',
  rarity: 'Epic',
  level: 5,
  isBoss: true,
  x,
  y: 0,
  facing: 0,
  radius: 0.55,
  health,
  maxHealth: 100,
  awake: true,
  moving: false,
  burning: false,
  frozen: false,
})

describe('telegraphs', () => {
  it('reads a boss move from its event and ignores anything else', () => {
    const slam = telegraphOf(event('Slam'), 1, 1000)
    expect(slam).toMatchObject({ move: 'Slam', toX: 14, radius: 2.4, start: 1000, seconds: 1 })
    expect(telegraphOf(event('Dance'), 1, 0)).toBeNull()
    expect(telegraphOf({ ...event('Slam'), type: 'MonsterWindup' }, 1, 0)).toBeNull()
    expect(telegraphOf(event('Slam', { toX: undefined }), 1, 0)).toBeNull()
  })

  it('fills up over the warning time and then fades away', () => {
    const slam = telegraphOf(event('Slam'), 1, 1000)!
    expect(progressOf(slam, 1000)).toBe(0)
    expect(progressOf(slam, 1500)).toBeCloseTo(0.5)
    expect(progressOf(slam, 9000)).toBe(1)
    expect(stillShowing(slam, 2300)).toBe(true)
    expect(stillShowing(slam, 2500)).toBe(false)
  })

  it('lays the charge along the line and the volley as a fan', () => {
    const charge = telegraphOf(event('Charge', { radius: 0.9 }), 1, 0)!
    expect(chargeBox(charge)).toMatchObject({ x: 12, y: 4, length: 4 })
    expect(chargeBox(charge).angle).toBeCloseTo(Math.PI / 2)

    const angles = volleyAngles(telegraphOf(event('Volley'), 1, 0)!)
    expect(angles).toHaveLength(volleyBolts)
    expect(angles[2]).toBeCloseTo(Math.PI / 2)
  })

  it('tells whether the hero stands where the blow will land', () => {
    const slam = telegraphOf(event('Slam'), 1, 0)!
    expect(heroCaught(slam, { x: 13, y: 5 })).toBe(true)
    expect(heroCaught(slam, { x: 18, y: 4 })).toBe(false)
    const charge = telegraphOf(event('Charge', { radius: 0.9 }), 1, 0)!
    expect(heroCaught(charge, { x: 12, y: 4.8 })).toBe(true)
    expect(heroCaught(charge, { x: 12, y: 6 })).toBe(false)
  })

  it('shows the bar of the closest living boss the hero has met', () => {
    const near = boss(1, 5)
    const far = boss(2, 30)
    expect(bossInFocus([far, near], new Set([1, 2]), { x: 0, y: 0 })?.id).toBe(1)
    expect(bossInFocus([near], new Set(), { x: 0, y: 0 })).toBeUndefined()
    expect(bossInFocus([boss(3, 2, 0)], new Set([3]), { x: 0, y: 0 })).toBeUndefined()
    expect(bossInFocus([far], new Set([2]), { x: 0, y: 0 })).toBeUndefined()
  })
})
