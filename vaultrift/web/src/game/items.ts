import type {
  ClassAbility,
  SpellInfo,
  SpellShape,
  EffectKind,
  Element,
  EquipmentSlot,
  ItemCategory,
  ItemEffectInfo,
  ItemInfo,
  StatModifierInfo,
  StatType,
} from '../api/types'
import { sheets, type SpriteRef } from './sprites'

const categorySprites: Record<ItemCategory, SpriteRef> = {
  Sword: { sheet: sheets.dungeon, index: 104 },
  Axe: { sheet: sheets.dungeon, index: 119 },
  Bow: { sheet: sheets.town, index: 118 },
  Dagger: { sheet: sheets.dungeon, index: 103 },
  Spear: { sheet: sheets.items, index: 41 },
  Shield: { sheet: sheets.items, index: 42 },
  Head: { sheet: sheets.items, index: 0 },
  Body: { sheet: sheets.items, index: 1 },
  Feet: { sheet: sheets.items, index: 2 },
  Ring: { sheet: sheets.items, index: 3 },
  Cloak: { sheet: sheets.items, index: 30 },
  Necklace: { sheet: sheets.items, index: 119 },
  Lantern: { sheet: sheets.items, index: 120 },
  Offering: { sheet: sheets.items, index: 123 },
  Relic: { sheet: sheets.items, index: 128 },
  Trophy: { sheet: sheets.items, index: 133 },
  Resource: { sheet: sheets.items, index: 139 },
  Tool: { sheet: sheets.items, index: 150 },
  Food: { sheet: sheets.items, index: 149 },
  ClassMod: { sheet: sheets.items, index: 43 },
  Potion: { sheet: sheets.dungeon, index: 115 },
  Staff: { sheet: sheets.items, index: 66 },
  Scroll: { sheet: sheets.items, index: 73 },
  Rune: { sheet: sheets.items, index: 79 },
}

const elementRuneSprites: Record<Element, number> = {
  Fire: 79,
  Ice: 80,
  Lightning: 81,
  Wind: 82,
}

const elementStaffSprites: Record<Element, number> = {
  Fire: 66,
  Ice: 67,
  Lightning: 68,
  Wind: 69,
}

const elementScrollSprites: Record<Element, number> = {
  Fire: 73,
  Ice: 74,
  Lightning: 75,
  Wind: 76,
}

const potionSprites: Record<string, SpriteRef> = {
  'potion-healing': { sheet: sheets.dungeon, index: 127 },
  'potion-greater-healing': { sheet: sheets.dungeon, index: 115 },
  'potion-strength': { sheet: sheets.dungeon, index: 114 },
  'potion-protection': { sheet: sheets.dungeon, index: 116 },
  'potion-mana': { sheet: sheets.items, index: 47 },
  'potion-greater-mana': { sheet: sheets.items, index: 65 },
}

const classModSprites: Record<string, number> = {
  knight: 43,
  berserker: 44,
  ranger: 45,
  rogue: 46,
  mage: 77,
}

const uniqueSprites: Record<string, number> = {
  'sword-vaultbreaker': 5,
  'sword-twinfang': 6,
  'sword-ember-oath': 7,
  'axe-riftsplitter': 8,
  'axe-grudgebearer': 9,
  'axe-stormmaw': 10,
  'bow-starshot': 11,
  'bow-nightglass': 12,
  'bow-galecaller': 13,
  'head-crown-of-echoes': 14,
  'head-mask-of-the-hollow': 15,
  'head-seers-visor': 16,
  'body-aegis-of-the-rift': 17,
  'body-bramblehide': 18,
  'body-lifewell-plate': 19,
  'feet-riftwalkers': 20,
  'feet-ashstriders': 21,
  'feet-galeheels': 22,
  'ring-band-of-second-dawn': 23,
  'ring-ouroboros': 24,
  'ring-gilded-grasp': 25,
  'cloak-cinderweave': 31,
  'cloak-rimeveil': 32,
  'cloak-stormshroud': 33,
  'dagger-whisperthorn': 38,
  'dagger-last-breath': 39,
  'dagger-gutterstar': 40,
  'ring-ember': 48,
  'ring-frost': 49,
  'ring-storm': 50,
  'ring-gale': 51,
  'ring-thorns': 52,
  'ring-hunter': 53,
  'ring-flow': 54,
  'ring-vampire': 55,
  'ring-fortune': 56,
  'ring-sage': 57,
  'ring-time': 58,
  'spear-skypiercer': 59,
  'spear-tidebreaker': 60,
  'spear-sunlance': 61,
  'shield-dawnwall': 62,
  'shield-mirrorwall': 63,
  'shield-stormguard': 64,
  'staff-riftheart': 70,
  'staff-everflame': 71,
  'staff-whirlwind': 72,
  'sword-duelist': 83,
  'sword-knightguard': 84,
  'sword-dawnbringer': 85,
  'sword-frostbite': 86,
  'dagger-viper': 87,
  'dagger-smokeblade': 88,
  'dagger-moonshiver': 89,
  'dagger-bloodletter': 90,
  'axe-ironbark': 91,
  'axe-ravager': 92,
  'axe-cinderhowl': 93,
  'axe-oakheart': 94,
  'bow-thornwood': 95,
  'bow-falconer': 96,
  'bow-sunpiercer': 97,
  'bow-hawkeye': 98,
  'spear-halberd': 99,
  'spear-wyrmfang': 100,
  'spear-stormcaller': 101,
  'spear-zephyr': 102,
  'staff-stormglass': 103,
  'staff-galebranch': 104,
  'staff-glacierheart': 105,
  'staff-sages-lantern': 106,
  'lantern-iron': 120,
  'lantern-bronze': 121,
  'lantern-spirit': 122,
  'offering-spider-silk': 123,
  'offering-eel-scale': 124,
  'offering-cyclops-eye': 125,
  'offering-gargoyle-shard': 126,
  'offering-salamander-gland': 127,
  'relic-spore-heart': 128,
  'relic-drowned-pearl': 129,
  'relic-crystal-shard': 130,
  'relic-black-seal': 131,
  'relic-griffin-eye': 132,
  'trophy-troll': 133,
  'trophy-spider-queen': 134,
  'trophy-frost-yeti': 135,
  'trophy-black-knight': 136,
  'trophy-dune-scorpion': 137,
  'res-wood': 138,
  'res-stone': 139,
  'res-flint': 140,
  'res-copper-ore': 141,
  'res-tin-ore': 142,
  'res-iron-ore': 143,
  'res-coal': 144,
  'res-bronze-bar': 145,
  'res-iron-bar': 146,
  'res-steel-bar': 147,
  'res-raw-meat': 148,
  'food-roast': 149,
  'food-berries': 148,
  'res-rotten-food': 148,
  'food-dried-meat': 148,
  'tool-pickaxe': 150,
  'sword-riftrender': 107,
  'sword-oathbound': 108,
  'axe-headsmans-moon': 109,
  'axe-worldsplitter': 110,
  'bow-rift-needle': 111,
  'bow-huntress-promise': 112,
  'dagger-widows-kiss': 113,
  'dagger-shadowstep': 114,
  'spear-last-wall': 115,
  'spear-starfall-lance': 116,
  'staff-prism-of-ages': 117,
  'staff-echo': 118,
}

export function itemSprite(item: ItemInfo): SpriteRef {
  if (item.id in uniqueSprites) return { sheet: sheets.items, index: uniqueSprites[item.id] }
  const attuned = /^ow-legendary-[a-z]+-(.+)$/.exec(item.id)?.[1]
  if (attuned && attuned in uniqueSprites) return { sheet: sheets.items, index: uniqueSprites[attuned] }
  if (item.id in potionSprites) return potionSprites[item.id]
  if (item.category === 'Staff' && item.spell) return { sheet: sheets.items, index: elementStaffSprites[item.spell.element] }
  if (item.category === 'Scroll' && item.spell) return { sheet: sheets.items, index: elementScrollSprites[item.spell.element] }
  if (item.category === 'Rune' && item.element) return { sheet: sheets.items, index: elementRuneSprites[item.element] }
  if (item.classId !== undefined && item.classId in classModSprites)
    return { sheet: sheets.items, index: classModSprites[item.classId] }
  return categorySprites[item.category]
}

export const slotLabels: Record<EquipmentSlot, string> = {
  MainHand: 'Main hand',
  OffHand: 'Off hand',
  Head: 'Head',
  Body: 'Body',
  Feet: 'Feet',
  Ring1: 'Ring',
  Ring2: 'Ring',
  Cloak: 'Cloak',
  ClassMod: 'Class mod',
  Neck: 'Necklace',
  Belt: 'Lantern',
}

const statLabels: Record<StatType, string> = {
  Attack: 'attack',
  Defense: 'defense',
  Evasion: 'evasion',
  Critical: 'critical',
  Block: 'block',
  Mana: 'mana',
  AttackSpeed: 'attack speed',
}

const percentStats: StatType[] = ['Evasion', 'Critical', 'Block', 'AttackSpeed']

export function describeModifier(modifier: StatModifierInfo): string {
  const suffix = percentStats.includes(modifier.stat) ? '%' : ''
  return `+${modifier.amount}${suffix} ${statLabels[modifier.stat]}`
}

const effectDescriptions: Record<EffectKind, (amount: number) => string> = {
  FireBoost: amount => `+${amount}% fire chance, burns hotter`,
  IceBoost: amount => `+${amount}% freeze chance, freezes longer`,
  LightningBoost: amount => `+${amount}% lightning chance, jumps one more enemy`,
  WindBoost: amount => `+${amount}% wind chance, pushes two tiles`,
  LifeSteal: amount => `Heals ${amount}% of the damage you deal`,
  Thorns: amount => `Attackers take ${amount} damage`,
  DoubleShot: amount => `${amount}% chance to loose a second arrow`,
  Luck: amount => `+${amount}% chance of loot`,
  Wisdom: amount => `+${amount}% experience`,
  ManaFlow: amount => `+${amount} mana every 2 seconds`,
  Haste: amount => `Abilities recharge ${amount}% faster (40% at most)`,
  Regeneration: amount => `Regenerate ${amount} health every second`,
  BulwarkExtension: amount => `Bulwark lasts ${amount} more ${amount === 1 ? 'second' : 'seconds'}`,
  BlockReflect: () => 'Blocked blows hit the attacker',
  FuryLifeSteal: amount => `During Fury, heal ${amount}% of your damage`,
  FuryRegeneration: amount => `+${amount} regeneration during Fury`,
  FuryExtension: amount => `Every kill during Fury extends it by ${amount} ${amount === 1 ? 'second' : 'seconds'}`,
  FarShotCritical: amount => `+${amount}% critical from 4 or more tiles`,
  PowerShotMastery: () => 'Power Shot recharges 30% faster, element guaranteed',
  Stealth: amount => `Monsters wake up ${amount} ${amount === 1 ? 'tile' : 'tiles'} later`,
  Ambush: () => 'Strikes from invisibility deal triple damage',
  Phantom: amount => `Invisibility +${amount} seconds, kills keep you hidden`,
  ManaSiphon: amount => `Every kill gives back ${amount} mana`,
  SpellMastery: amount => `Spells cost 1 less mana, +${amount}% element chance`,
  Light: amount => `Lights ${amount} tiles around you at night`,
  SpiritSight: () => 'Shows monsters that hide in plain sight',
}

export function describeEffect(effect: ItemEffectInfo): string {
  return effectDescriptions[effect.kind](effect.amount)
}

export const elementNames: Record<Element, string> = {
  Fire: 'fire',
  Ice: 'ice',
  Lightning: 'lightning',
  Wind: 'wind',
}

const elementEffects: Record<Element, string> = {
  Fire: 'burn',
  Ice: 'freeze',
  Lightning: 'chain',
  Wind: 'knockback',
}

export function describeElement(item: ItemInfo): string | null {
  if (!item.element) return null
  if (item.category === 'Cloak') return `Resists ${elementNames[item.element]}`
  if (item.category === 'Rune') return `Gives your weapon ${elementNames[item.element]}`
  return `${capitalize(elementNames[item.element])} · ${item.effectChance}% ${elementEffects[item.element]}`
}

export const classNames: Record<string, string> = {
  knight: 'Knight',
  berserker: 'Berserker',
  ranger: 'Ranger',
  rogue: 'Rogue',
  mage: 'Mage',
}

const classAbilities: Record<string, ClassAbility> = {
  knight: 'Bulwark',
  berserker: 'Fury',
  ranger: 'PowerShot',
  rogue: 'Invisibility',
}

export interface ItemKind {
  name: string
  hint: string
}

const twinHint = 'Pair it with a shield or a second weapon'

const itemKinds: Record<Exclude<ItemCategory, 'ClassMod'>, ItemKind> = {
  Staff: { name: 'Two-handed staff', hint: 'Attack casts the selected spell · 6 tiles · no penalty up close' },
  Scroll: { name: 'Scroll', hint: 'Put it on F to cast it once, or learn it on a key (2–4) while holding a staff' },
  Sword: { name: 'One-handed sword', hint: twinHint },
  Dagger: { name: 'One-handed dagger', hint: twinHint },
  Axe: { name: 'Two-handed axe', hint: 'Sweeps the target and both tiles beside it' },
  Bow: { name: 'Two-handed bow', hint: 'Shoots up to 6 tiles · half damage up close' },
  Spear: { name: 'Two-handed spear', hint: 'Hits the enemy in front and the one behind it' },
  Shield: { name: 'Shield', hint: 'Goes in the off hand · a blocked blow deals no damage' },
  Head: { name: 'Helmet', hint: 'Goes in the head slot' },
  Body: { name: 'Armor', hint: 'Goes in the body slot' },
  Feet: { name: 'Boots', hint: 'Goes in the feet slot' },
  Ring: { name: 'Ring', hint: 'You can wear two rings at once' },
  Cloak: { name: 'Cloak', hint: 'Goes in the cloak slot' },
  Offering: { name: 'Offering', hint: 'Bring it to the altar of its land to call the boss' },
  Relic: { name: 'Relic', hint: 'Wakes the altar of its land the first time you call the boss' },
  Resource: { name: 'Material', hint: 'Used at the workbench and to build' },
  Tool: { name: 'Tool', hint: 'Works from your backpack' },
  Food: { name: 'Food', hint: 'Eat it against hunger' },
  Trophy: { name: 'Trophy', hint: 'Bring it to a power stone to learn a power' },
  Lantern: { name: 'Lantern', hint: 'Hangs from your belt · lights the open world at night' },
  Necklace: { name: 'Necklace', hint: 'Goes in the neck slot · faster swings in real time, a chance to strike twice in turns' },
  Potion: { name: 'Potion', hint: 'Used up when you drink it' },
  Rune: { name: 'Rune', hint: 'Used up when you apply it' },
}

export function describeKind(item: ItemInfo): ItemKind {
  if (item.isTwin) return { name: 'Twin axes', hint: 'Sweeps the target and both tiles beside it, then strikes the target again' }
  if (item.category !== 'ClassMod') return itemKinds[item.category]
  const ability = item.classId !== undefined ? classAbilities[item.classId] : undefined
  const target = ability ? abilityNames[ability] : 'the class ability'
  return {
    name: 'Class mod',
    hint: `One at a time in the class mod slot · strengthens ${target}`,
  }
}

export function describeItem(item: ItemInfo): string {
  if (item.healing) return `Restores ${item.healing} health`
  if (item.manaRestore) return `Restores ${item.manaRestore} mana`
  if (item.boost) return `${describeModifier(item.boost)} for ${item.boostTurns} seconds`
  return item.modifiers.map(describeModifier).join(' · ')
}

export const abilityNames: Record<ClassAbility, string> = {
  Bulwark: 'Bulwark',
  Fury: 'Fury',
  PowerShot: 'Power Shot',
  Invisibility: 'Invisibility',
  Overload: 'Overload',
}

export const abilityDescriptions: Record<ClassAbility, string> = {
  Bulwark: 'For 3 seconds every blow is halved, and stopped cold with a shield.',
  Fury: 'For 5 seconds your attack rises by half.',
  PowerShot: 'With a bow, a double damage arrow that pierces every enemy in a line. With any other weapon, a double damage blow.',
  Invisibility: 'For 5 seconds monsters cannot see you. Your first strike is always critical.',
  Overload: 'Your next spell costs no mana and its area grows by one tile. A bolt becomes an explosion.',
}

const shapeDescriptions: Record<SpellShape, (spell: SpellInfo) => string> = {
  Bolt: () => 'hits the first enemy in line',
  Burst: spell =>
    spell.element === 'Wind'
      ? `whirls on a ${spell.size * 2 + 1}×${spell.size * 2 + 1} area and pulls enemies in`
      : `explodes on a ${spell.size * 2 + 1}×${spell.size * 2 + 1} area`,
  Line: spell => `hits the whole row and pushes ${spell.size} tiles`,
  Chain: spell => `jumps between up to ${spell.size} enemies`,
  Nova: spell => `strikes every enemy within ${spell.size} ${spell.size === 1 ? 'tile' : 'tiles'} of you`,
  Storm: spell => `strikes every enemy within ${spell.size} tiles of you`,
}

export function describeSpell(spell: SpellInfo): string {
  const cost = spell.manaPercent > 0 ? `${spell.manaCost} mana, or ${spell.manaPercent}% of your max if more` : `${spell.manaCost} mana`
  return `${spell.name} · ${shapeDescriptions[spell.shape](spell)} · +${spell.power} power · ${cost}`
}

export const quickSlotKeys = ['Q', 'R', 'F']

export const scrollSlot = 2

export const learnedSpellKeys = [2, 3, 4]

export function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function describeLevelBonus(item: ItemInfo, level: number): string {
  if (item.category === 'Shield')
    return `Level ${level}: +${Math.floor(level / 3)} defense, +${Math.floor(level / 4)}% block (grows as you level up)`
  return `Level ${level}: +${Math.floor(level / 2)} attack, +${Math.floor(level / 5)}% critical (grows as you level up)`
}
