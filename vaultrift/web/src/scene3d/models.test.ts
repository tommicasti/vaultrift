import { describe, expect, it } from 'vitest'
import type { ItemInfo } from '../api/types'
import { monsterLook, offHandModel, weaponModel } from './models'

const bestiary = [
  'rat', 'bat', 'spider', 'slime', 'ghost', 'cyclops', 'mimic', 'salamander', 'fire-imp', 'crab', 'eel', 'gem-beetle',
  'shardling', 'myconid', 'puffball', 'sporeling', 'drakeling', 'harpy', 'gargoyle', 'rat-king', 'spider-queen', 'troll',
  'dune-scorpion', 'frost-yeti', 'black-knight', 'magma-golem', 'kraken', 'crystal-golem', 'mushroom-king', 'storm-griffin',
  'custode',
]

describe('monsterLook', () => {
  it.each(bestiary)('gives %s a real model instead of a placeholder skeleton', kind => {
    const look = monsterLook(kind)

    expect(look.url.includes('skeleton')).toBe(false)
    expect(look.url !== '' || look.build !== undefined).toBe(true)
    expect(look.height).toBeGreaterThan(0)
  })

  it.each(bestiary)('maps every animation %s needs', kind => {
    const clips = monsterLook(kind).clips

    for (const clip of ['Idle', 'Sleep', 'Walk', 'Attack', 'Hit', 'Death', 'Wake', 'Spawn'] as const) expect(clips[clip]).toBeTruthy()
  })

  it('builds the procedural creatures with legs to animate', () => {
    const spider = monsterLook('spider').build!()
    let legs = 0
    spider.traverse(child => {
      if (child.userData.leg !== undefined) legs++
    })

    expect(legs).toBe(8)
  })
})

function weapon(category: ItemInfo['category'], rarity: ItemInfo['rarity'], extra: Partial<ItemInfo> = {}): ItemInfo {
  return { category, rarity, ...extra } as ItemInfo
}

describe('weaponModel', () => {
  it('gives each rarity of sword its own blade', () => {
    const models = (['Common', 'Rare', 'Epic', 'Legendary'] as const).map(rarity => weaponModel(weapon('Sword', rarity)))

    expect(new Set(models).size).toBe(4)
  })

  it('treats exotic and platinum gear like legendary', () => {
    expect(weaponModel(weapon('Sword', 'Exotic'))).toBe(weaponModel(weapon('Sword', 'Legendary')))
    expect(weaponModel(weapon('Shield', 'Platinum'))).toBe(weaponModel(weapon('Shield', 'Legendary')))
  })

  it('uses the two-handed models for big weapons, but not for twin blades', () => {
    expect(weaponModel(weapon('Sword', 'Epic', { twoHanded: true }))).toBe('sword-e')
    expect(weaponModel(weapon('Axe', 'Common', { twoHanded: true, isTwin: true }))).toBe('axe-a')
  })

  it('gives the shields of the same rarity different models', () => {
    const pairs = [
      ['shield-buckler', 'shield-round'],
      ['shield-kite', 'shield-spiked'],
      ['shield-tower', 'shield-warden'],
      ['shield-dawnwall', 'shield-mirrorwall'],
    ]
    for (const [first, second] of pairs) expect(weaponModel(weapon('Shield', 'Common', { id: first }))).not.toBe(weaponModel(weapon('Shield', 'Common', { id: second })))
    expect(offHandModel(weapon('Shield', 'Rare', { id: 'shield-kite' }))).toBe('shield-b')
  })

  it('always gives one item the same model', () => {
    expect(weaponModel(weapon('Sword', 'Epic', { id: 'sword-duelist' }))).toBe(weaponModel(weapon('Sword', 'Epic', { id: 'sword-duelist' })))
  })

  it('gives wands and rods the wand model', () => {
    expect(weaponModel(weapon('Staff', 'Common', { id: 'staff-ash', name: 'Ash Wand', twoHanded: true }))).toBe('wand')
    expect(weaponModel(weapon('Staff', 'Rare', { id: 'staff-copper', name: 'Copper Rod', twoHanded: true }))).toBe('wand')
    expect(weaponModel(weapon('Staff', 'Common', { id: 'staff-oak', name: 'Oak Staff', twoHanded: true }))).toBe('staff')
  })

  it('arms the off hand with the same look as the main hand', () => {
    expect(offHandModel(weapon('Dagger', 'Legendary'))).toBe(weaponModel(weapon('Dagger', 'Legendary')))
    expect(offHandModel(weapon('Staff', 'Rare'))).toBeUndefined()
  })
})
