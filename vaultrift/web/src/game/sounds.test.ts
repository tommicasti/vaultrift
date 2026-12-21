import { describe, expect, it } from 'vitest'
import type { GameEvent } from '../api/types'
import { soundsForTurn } from './sounds'

function event(type: string, fields: Partial<GameEvent> = {}): GameEvent {
  return { type, ...fields } as GameEvent
}

describe('soundsForTurn', () => {
  it('tells a critical hit, a miss and a block apart', () => {
    expect(soundsForTurn([event('PlayerAttackedEnemy', { isCritical: true })])).toEqual(['crit'])
    expect(soundsForTurn([event('PlayerAttackedEnemy', { isDodged: true })])).toEqual(['miss'])
    expect(soundsForTurn([event('EnemyAttackedPlayer', { isBlocked: true })])).toEqual(['block'])
  })

  it('plays each sound once per turn', () => {
    expect(soundsForTurn([event('PlayerAttackedEnemy'), event('PlayerAttackedEnemy'), event('EnemyDefeated')])).toEqual(['hit', 'kill'])
  })

  it('stays quiet for a plain step', () => {
    expect(soundsForTurn([event('PlayerMoved')])).toEqual([])
  })
})
