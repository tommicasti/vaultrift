import { describe, expect, it } from 'vitest'
import { questFor } from './quests'
import type { LiveQuest } from './types'

const quest = (id: string, giver: LiveQuest['giver'], state: LiveQuest['state'], giverNear = true): LiveQuest => ({
  id,
  giver,
  title: id,
  objective: 'Defeat 3 Harpy',
  count: 0,
  needed: 3,
  coins: 10,
  experience: 10,
  state,
  giverNear,
})

describe('questFor', () => {
  it('picks the task of the giver in front of you, finished ones first', () => {
    const quests = [quest('offer', 'Merchant', 'Available'), quest('done', 'Merchant', 'Ready'), quest('vow', 'Altar', 'Active')]

    expect(questFor(quests, 'Merchant')?.id).toBe('done')
    expect(questFor(quests, 'Altar')?.id).toBe('vow')
  })

  it('ignores givers that are not here', () => {
    expect(questFor([quest('far', 'Altar', 'Ready', false)], 'Altar')).toBeUndefined()
    expect(questFor(null, 'Merchant')).toBeUndefined()
  })
})
