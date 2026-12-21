import { describe, expect, it } from 'vitest'
import { nextStage, zoneStages } from './zoneReady'

describe('zone stages', () => {
  it('climbs one stage per step and stops at the last', () => {
    const stages = [0]
    while (stages.at(-1)! < zoneStages) stages.push(nextStage(stages.at(-1)!, zoneStages))
    expect(stages).toEqual([0, 1, 2, 3, 4, 5])
    expect(nextStage(zoneStages, zoneStages)).toBe(zoneStages)
  })
})
