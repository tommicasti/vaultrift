import { describe, expect, it } from 'vitest'
import { rewardNote } from './rewardNote'

describe('rewardNote', () => {
  it('tells a new dragon weapon apart from a reforged one', () => {
    expect(rewardNote('New', 'Dragon Fangs', false)).toBe('The Custode leaves you Dragon Fangs.')
    expect(rewardNote('Reforged', 'Dragon Fangs II', false)).toContain('it is now Dragon Fangs II')
    expect(rewardNote('Reforged', 'Dragon Bow II', true)).toContain('in your deposit')
  })

  it('explains why a legendary comes instead of the dragon weapon', () => {
    expect(rewardNote('Mastered', 'Quickening Torc', false)).toContain('already at its peak')
  })

  it('reads old events without a kind as a new weapon', () => {
    expect(rewardNote(undefined, 'Dragon Blade', true)).toContain('waits in the deposit')
  })
})
