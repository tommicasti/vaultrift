import type { LiveQuest } from './types'

const rank = { Ready: 0, Active: 1, Available: 2 } as const

export function questFor(quests: LiveQuest[] | null | undefined, giver: LiveQuest['giver']): LiveQuest | undefined {
  return (quests ?? [])
    .filter(quest => quest.giver === giver && quest.giverNear && quest.state)
    .sort((a, b) => rank[a.state!] - rank[b.state!])[0]
}
