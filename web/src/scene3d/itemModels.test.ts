import { describe, expect, it } from 'vitest'
import { Box3, type Mesh, type MeshStandardMaterial, type Object3D, Vector3 } from 'three'
import type { ItemInfo } from '../api/types'
import { bootLooks, buildItemModel, cloakLooks, lanternLooks, potionLooks, ringLooks } from './itemModels'

const item = (id: string, category: ItemInfo['category'], extra: Partial<ItemInfo> = {}) => ({ id, category, rarity: 'Rare', ...extra }) as ItemInfo

function colours(model: Object3D): Set<string> {
  const found = new Set<string>()
  model.traverse(child => {
    const material = (child as Mesh).material as MeshStandardMaterial | undefined
    if (material?.color) found.add(material.color.getHexString())
  })
  return found
}

function signature(model: Object3D): string {
  const size = new Box3().setFromObject(model).getSize(new Vector3())
  return `${[...colours(model)].sort().join(',')}|${size.toArray().map(value => value.toFixed(2)).join(',')}|${model.children.length}`
}

describe('item models', () => {
  it('makes every potion look different, with health red and mana blue', () => {
    const potions = Object.keys(potionLooks).map(id => signature(buildItemModel(item(id, 'Potion'), '#ffffff')))
    expect(new Set(potions).size).toBe(potions.length)
    expect(colours(buildItemModel(item('potion-healing', 'Potion'), '#ffffff'))).toContain('e0303a')
    expect(colours(buildItemModel(item('potion-mana', 'Potion'), '#ffffff'))).toContain('2f6fe8')
  })

  it.each([
    ['Body', ['body-common', 'body-rare', 'body-epic', 'body-aegis-of-the-rift', 'body-bramblehide', 'body-lifewell-plate']],
    ['Head', ['head-common', 'head-rare', 'head-epic', 'head-crown-of-echoes', 'head-mask-of-the-hollow', 'head-seers-visor']],
    ['Feet', Object.keys(bootLooks)],
    ['Cloak', Object.keys(cloakLooks)],
    ['Necklace', ['neck-common', 'neck-rare', 'neck-duelist', 'neck-epic', 'neck-quickening-torc', 'neck-hummingheart', 'neck-bloodrush-chain']],
    ['Lantern', Object.keys(lanternLooks)],
    ['Ring', Object.keys(ringLooks)],
    ['Offering', ['offering-cyclops-eye', 'offering-eel-scale', 'offering-gargoyle-shard', 'offering-salamander-gland', 'offering-spider-silk']],
    ['Relic', ['relic-black-seal', 'relic-crystal-shard', 'relic-drowned-pearl', 'relic-griffin-eye', 'relic-spore-heart']],
    ['Trophy', ['trophy-black-knight', 'trophy-dune-scorpion', 'trophy-frost-yeti', 'trophy-spider-queen', 'trophy-troll']],
  ] as const)('gives every %s its own look', (category, ids) => {
    const looks = ids.map(id => signature(buildItemModel(item(id, category), '#ffffff')))
    expect(new Set(looks).size).toBe(ids.length)
  })

  it('colours scrolls and runes by their element, not by rarity', () => {
    const fire = colours(buildItemModel(item('scroll-fireball', 'Scroll', { spell: { element: 'Fire' } as ItemInfo['spell'] }), '#ffffff'))
    const ice = colours(buildItemModel(item('scroll-frost-nova', 'Scroll', { spell: { element: 'Ice' } as ItemInfo['spell'] }), '#ffffff'))
    expect(fire).toContain('ff5a2a')
    expect(ice).toContain('6ad8ff')
    expect(colours(buildItemModel(item('rune-fire', 'Rune', { element: 'Fire' }), '#ffffff'))).toContain('ff5a2a')
  })

  it('marks class mods with the colour of their class', () => {
    const knight = colours(buildItemModel(item('mod-knight-sentinel', 'ClassMod', { classId: 'knight' }), '#ffffff'))
    const mage = colours(buildItemModel(item('mod-mage-archmage', 'ClassMod', { classId: 'mage' }), '#ffffff'))
    expect(knight).toContain('3a7ad8')
    expect(mage).toContain('c84ae8')
  })

  it('still draws something for a category it does not know', () => {
    const model = buildItemModel(item('mystery', 'Tool'), '#123456')
    expect(colours(model)).toContain('123456')
  })
})
