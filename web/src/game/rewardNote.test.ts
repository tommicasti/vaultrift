import { describe, expect, it } from 'vitest'
import { rewardNote } from './rewardNote'

describe('rewardNote', () => {
  it('tells a new dragon weapon apart from a reforged one', () => {
    expect(rewardNote('New', 'Zanne del Drago', false)).toBe('The Custode leaves you Zanne del Drago.')
    expect(rewardNote('Reforged', 'Zanne del Drago II', false)).toContain('it is now Zanne del Drago II')
    expect(rewardNote('Reforged', 'Arco del Drago II', true)).toContain('in your deposit')
  })

  it('explains why a legendary comes instead of the dragon weapon', () => {
    expect(rewardNote('Mastered', 'Quickening Torc', false)).toContain('already at its peak')
  })

  it('reads old events without a kind as a new weapon', () => {
    expect(rewardNote(undefined, 'Lama del Drago', true)).toContain('waits in the deposit')
  })
})
