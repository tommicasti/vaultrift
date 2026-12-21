import type { LiveEvent, LiveMonster } from './types'

export type BossMoveKind = 'Slam' | 'Charge' | 'Volley'

export interface Telegraph {
  key: number
  monsterId: number
  move: BossMoveKind
  fromX: number
  fromY: number
  toX: number
  toY: number
  radius: number
  start: number
  seconds: number
}

const moves: readonly string[] = ['Slam', 'Charge', 'Volley']

export const volleyBolts = 5
export const volleySpread = 0.32
export const volleyReach = 10

export function telegraphOf(event: LiveEvent, key: number, start: number): Telegraph | null {
  if (event.type !== 'BossMoveTelegraphed' || event.monsterId === undefined || !event.ability || !moves.includes(event.ability)) return null
  if (event.x === undefined || event.y === undefined || event.toX === undefined || event.toY === undefined) return null
  return {
    key,
    monsterId: event.monsterId,
    move: event.ability as BossMoveKind,
    fromX: event.x,
    fromY: event.y,
    toX: event.toX,
    toY: event.toY,
    radius: event.radius ?? 0,
    start,
    seconds: event.seconds ?? 1,
  }
}

export function progressOf(telegraph: Telegraph, now: number): number {
  return Math.min(1, Math.max(0, (now - telegraph.start) / (telegraph.seconds * 1000)))
}

export function stillShowing(telegraph: Telegraph, now: number): boolean {
  return now < telegraph.start + telegraph.seconds * 1000 + 400
}

export function chargeBox(telegraph: Telegraph): { x: number; y: number; length: number; angle: number } {
  const dx = telegraph.toX - telegraph.fromX
  const dy = telegraph.toY - telegraph.fromY
  return { x: (telegraph.fromX + telegraph.toX) / 2, y: (telegraph.fromY + telegraph.toY) / 2, length: Math.hypot(dx, dy), angle: Math.atan2(dx, dy) }
}

export function volleyAngles(telegraph: Telegraph): number[] {
  const base = Math.atan2(telegraph.toX - telegraph.fromX, telegraph.toY - telegraph.fromY)
  const half = (volleyBolts - 1) / 2
  return Array.from({ length: volleyBolts }, (_, index) => base - (index - half) * volleySpread)
}

export function heroCaught(telegraph: Telegraph, hero: { x: number; y: number }): boolean {
  if (telegraph.move === 'Slam') return Math.hypot(hero.x - telegraph.toX, hero.y - telegraph.toY) <= telegraph.radius + 0.3
  if (telegraph.move === 'Charge') {
    const dx = telegraph.toX - telegraph.fromX
    const dy = telegraph.toY - telegraph.fromY
    const length = dx * dx + dy * dy
    const along = length === 0 ? 0 : Math.min(1, Math.max(0, ((hero.x - telegraph.fromX) * dx + (hero.y - telegraph.fromY) * dy) / length))
    return Math.hypot(hero.x - telegraph.fromX - dx * along, hero.y - telegraph.fromY - dy * along) <= telegraph.radius + 0.3
  }
  return false
}

export function bossInFocus(monsters: readonly LiveMonster[], met: ReadonlySet<number>, hero: { x: number; y: number } | undefined, reach = 16): LiveMonster | undefined {
  if (!hero) return undefined
  return monsters
    .filter(monster => monster.isBoss && monster.health > 0 && met.has(monster.id) && Math.hypot(monster.x - hero.x, monster.y - hero.y) <= reach)
    .sort((a, b) => Math.hypot(a.x - hero.x, a.y - hero.y) - Math.hypot(b.x - hero.x, b.y - hero.y))[0]
}
