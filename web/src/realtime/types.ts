import type { Difficulty, Element, EquippedItem, GameEvent, InventoryEntryState, ItemInfo, MerchantState, PlayerState, Rarity, TotemState, TrophyInfo, WaystoneState } from '../api/types'

export interface LiveWelcome {
  heroId: number
  classId: string
  heroName: string
  biome?: string
  map: string[]
  equipment: EquippedItem[]
  ticksPerSecond: number
  monsterWindupSeconds: number
  monsterStrikeReach: number
  hero: LiveHeroState
  items: LiveItem[]
  roomCode: string
  isHost: boolean
  maxHeroes: number
  party: LivePartyMember[]
  chests: LiveChest[]
  stairs?: LiveStairs | null
  worldId: string
  isShared: boolean
  heroSpeed: number
  heroRadius: number
  resumeToken: string
  sprintFactor: number
  currentSpeed: number
  fixtureRadius: number
  protocol?: number
  overworld?: LiveOverworld | null
}

export type OverworldSiteKind = 'Spawn' | 'Campfire' | 'Bed' | 'Merchant' | 'Deposit' | 'PowerStone' | 'Altar' | 'Dungeon' | 'Rift' | 'Shrine'

export type FeatureKind = 'Pond' | 'Ruins' | 'StoneCircle' | 'Camp' | 'Graveyard' | 'Grove'

export interface LiveFeature {
  kind: FeatureKind
  name: string
  x: number
  y: number
  radius: number
  biome: string
  props: { x: number; y: number }[]
}

export interface LiveSite {
  kind: OverworldSiteKind
  x: number
  y: number
}

export interface LiveZone {
  x: number
  y: number
  biome: string
  level: number
  landmarks: OverworldSiteKind[]
}

export interface LiveOverworld {
  seed: string
  zoneX: number
  zoneY: number
  zonesPerSide: number
  zoneSize: number
  level: number
  biomes: string[]
  sites: LiveSite[]
  zones: LiveZone[]
  volcanoSealed: boolean
  neighbours?: LiveNeighbour[] | null
  dungeon?: LiveDungeon | null
  resources?: string[] | null
  pieces?: LivePiece[] | null
  buildRadius?: number
  buildReach?: number
  features?: LiveFeature[] | null
}

export type PieceKind = 'Floor' | 'Wall' | 'Door' | 'Roof' | 'Bed' | 'Chest' | 'Fire' | 'Bench' | 'Locker' | 'Rack' | 'Planter'

export interface LivePiece {
  kind: PieceKind
  x: number
  y: number
  rotation: number
  growth?: number | null
}

export interface LivePlanter {
  state: 'Empty' | 'Growing' | 'Ripe'
  ripeIn: number
  berries: number
}

export interface LiveCost {
  itemId: string
  name: string
  need: number
  have: number
}

export interface LiveRecipe {
  id: string
  item: ItemInfo
  quantity: number
  costs: LiveCost[]
  unlocked: boolean
  requires?: string | null
  canCraft: boolean
  station: 'Bench' | 'Fire' | 'Rack'
}

export interface LiveUpgrade {
  entryId: number
  item: ItemInfo
  costs: LiveCost[]
  canUpgrade: boolean
}

export interface LiveBench {
  recipes: LiveRecipe[]
  upgrades: LiveUpgrade[]
}

export interface LiveStorage {
  x: number
  y: number
  items: LiveDepositSlot[]
  capacity: number
}

export interface LiveBuildOption {
  kind: PieceKind
  name: string
  costs: LiveCost[]
  canAfford: boolean
}

export interface LiveDungeon {
  name: string
  biome: string
  floor: number
  floors: number
}

export interface LiveAltar {
  biome: string
  bossName: string
  awakened: boolean
  relicName: string
  hasRelic: boolean
  offeringName: string
  offerings: number
  have: number
  bossAwake: boolean
}

export type HeroPower = 'Swift' | 'MossSkin' | 'WinterHeart' | 'Banner' | 'DesertEye'

export interface LivePower {
  power: HeroPower
  name: string
  description: string
  trophyName: string
  unlocked: boolean
  hasTrophy: boolean
  chosen: boolean
}

export interface LiveEntrance {
  name: string
  open: boolean
  requires?: string | null
}

export interface LivePowerState {
  power: HeroPower
  name: string
  description: string
  activeSeconds: number
  readySeconds: number
}

export interface LiveOverworldResult {
  ok: boolean
  message: string
  hero?: LiveHeroState | null
}

export interface LiveNeighbour {
  x: number
  y: number
  map: string[]
  biomes: string[]
  resources?: string[] | null
  pieces?: LivePiece[] | null
  features?: LiveFeature[] | null
  sites?: LiveSite[] | null
}

export interface LiveDepositSlot {
  index: number
  item: ItemInfo
  quantity: number
}

export interface LiveOverworldHero {
  clock: number
  daySeconds: number
  cycleSeconds: number
  isNight: boolean
  vision: number
  light: number
  spiritSight: boolean
  atBed: boolean
  atDeposit: boolean
  hasBed: boolean
  sleepsHere: boolean
  depositCapacity: number
  deposit?: LiveDepositSlot[] | null
  altar?: LiveAltar | null
  stone?: LivePower[] | null
  entrance?: LiveEntrance | null
  power?: LivePowerState | null
  bench?: LiveBench | null
  fire?: LiveRecipe[] | null
  chest?: LiveStorage | null
  build?: LiveBuildOption[] | null
  fedSeconds?: number
  hunger?: number
  chilled?: boolean
  locker?: LiveStorage | null
  shrine?: { readyIn: number } | null
  goals?: LiveGoal[] | null
  goalChapter?: string | null
  pantry?: { itemId: string; spoilsIn: number }[] | null
  weather?: string | null
  fireOut?: string | null
  rack?: LiveRecipe[] | null
  planter?: LivePlanter | null
  quests?: LiveQuest[] | null
}

export interface LiveQuest {
  id: string
  giver: 'Merchant' | 'Altar'
  title: string
  objective: string
  count: number
  needed: number
  coins: number
  experience: number
  state?: 'Available' | 'Active' | 'Ready' | null
  giverNear: boolean
}

export interface LiveGoal {
  id: string
  title: string
  hint: string
  done: boolean
}

export interface LiveRestResult {
  rested: boolean
  slept: boolean
  message: string
  hero?: LiveHeroState | null
}

export interface LiveDepositResult {
  error?: string | null
  hero?: LiveHeroState | null
}

export interface LiveChest {
  id: number
  x: number
  y: number
}

export interface LiveStairs {
  x: number
  y: number
  isOpen: boolean
}

export interface LivePartyMember {
  heroId: number
  name: string
  classId: string
  isHost: boolean
  equipment: EquippedItem[]
}

export interface LiveHeroState {
  player: PlayerState
  inventory: InventoryEntryState[]
  inventoryCapacity: number
  floor: number
  floorCount: number
  difficulty: Difficulty
  deaths: number
  deepestFloor: number
  isConquered: boolean
  merchant?: MerchantState | null
  waystone?: WaystoneState | null
  totem?: TotemState | null
  graves: LiveGrave[]
  overworld?: LiveOverworldHero | null
}

export interface LiveGrave {
  id: number
  x: number
  y: number
  count: number
  ownerName: string
  isMine: boolean
}

export interface LiveItem {
  id: number
  x: number
  y: number
  item: ItemInfo
}

export interface LiveActionResponse {
  events: GameEvent[]
  hero: LiveHeroState
}

export interface LiveHero {
  id: number
  name: string
  classId: string
  x: number
  y: number
  facing: number
  health: number
  maxHealth: number
  mana: number
  maxMana: number
  moving: boolean
  dead: boolean
  attack: AttackStyle
  reach: number
  arcDegrees: number
  invisible: boolean
  bulwark: boolean
  fury: boolean
  away: boolean
  look?: string | null
  level?: number
}

export type AttackStyle = 'Strike' | 'Stab' | 'Sweep' | 'Thrust' | 'Shoot' | 'Cast'

export interface LiveProjectile {
  id: number
  ownerId: number
  kind: 'Arrow' | 'Spell' | 'Bolt'
  x: number
  y: number
  facing: number
  element?: Element | null
}

export interface LiveMonster {
  id: number
  kind: string
  name: string
  rarity: Rarity
  level: number
  isBoss: boolean
  x: number
  y: number
  facing: number
  radius: number
  health: number
  maxHealth: number
  awake: boolean
  moving: boolean
  burning: boolean
  frozen: boolean
  enraged?: boolean
}

export type LiveEventType =
  | 'HeroSwung'
  | 'MonsterHit'
  | 'MonsterSlain'
  | 'MonsterWoke'
  | 'MonsterWindup'
  | 'BossMoveTelegraphed'
  | 'BossMoveLanded'
  | 'BossEnraged'
  | 'HeroHit'
  | 'HeroFell'
  | 'HeroRespawned'
  | 'HeroRewarded'
  | 'LootDropped'
  | 'LootPickedUp'
  | 'BackpackFull'
  | 'BoostFaded'
  | 'AbilityActivated'
  | 'AbilityFaded'
  | 'MonsterIgnited'
  | 'MonsterScorched'
  | 'MonsterFrozen'
  | 'MonsterPushed'
  | 'SpellUnleashed'
  | 'ShotFired'
  | 'ChestLooted'
  | 'MimicSprang'
  | 'StairsUnsealed'
  | 'HeroAtStairs'
  | 'MerchantGreeted'
  | 'WaystoneTouched'
  | 'GraveDug'
  | 'GraveRecovered'
  | 'GraveLost'
  | 'TotemPrimed'
  | 'TotemTooExpensive'
  | 'TotemAwakened'
  | 'BossPhaseChanged'
  | 'TilesChanged'
  | 'HeroPulled'
  | 'HeroBlownAway'
  | 'HeroShardHit'
  | 'HeroScorched'
  | 'MonsterSummoned'
  | 'MonsterWithered'
  | 'BossSlain'
  | 'FloorCleared'
  | 'VaultConquered'
  | 'RewardGranted'
  | 'CrystalBroken'
  | 'ObstacleBroken'
  | 'MonsterShardHit'
  | 'MonsterBurnedByLava'
  | 'MonsterPricked'
  | 'MonsterEnvenomed'
  | 'HeroPoisoned'
  | 'HeroPoisonDamaged'
  | 'HeroLifeDrained'
  | 'HeroManaSiphoned'
  | 'ExoticTriggered'

export interface LiveEvent {
  type: LiveEventType
  heroId?: number
  monsterId?: number
  amount?: number
  critical: boolean
  missed: boolean
  experience?: number
  levels?: number
  itemId?: number
  itemName?: string
  ability?: string
  spellId?: string
  element?: Element | null
  x?: number
  y?: number
  radius?: number
  chestId?: number
  tiles?: [number, number][]
  tile?: string
  phase?: number
  reason?: string
  toX?: number
  toY?: number
  seconds?: number
}

export interface LiveSnapshot {
  tick: number
  time: number
  heroes: LiveHero[]
  monsters: LiveMonster[]
  events: LiveEvent[]
  projectiles: LiveProjectile[]
  hero?: LiveHeroState | null
  items?: LiveItem[] | null
  party?: LivePartyMember[] | null
  newFloor?: LiveWelcome | null
  trophies?: TrophyInfo[] | null
  full?: boolean
  gone?: number[] | null
  pieces?: LivePiece[] | null
}
