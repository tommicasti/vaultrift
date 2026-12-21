import { useEffect, useRef, useState } from 'react'
import { ItemIcon } from '../components/ItemIcon'
import { biomeNames } from '../game/biomes'
import type { InventoryEntryState } from '../api/types'
import { outdoorBiomeAt } from '../scene3d/outdoorBiomes'
import { type Atlas, biomeColors, tileColor } from './atlas'
import type { HeroPower, LiveAltar, LiveGoal, LiveQuest, LiveEntrance, LiveHero, LiveOverworld, LiveOverworldHero, LivePower, LivePowerState, OverworldSiteKind } from './types'
import { weatherLook } from '../scene3d/weatherLook'

const minimapScale = 2


const siteColors: Partial<Record<OverworldSiteKind, string>> = {
  Bed: '#ffd27a',
  Merchant: '#ffe08a',
  Deposit: '#e8b84a',
  Spawn: '#ff9a3a',
  Campfire: '#ff9a3a',
  PowerStone: '#b58aff',
  Altar: '#ff5a6a',
  Dungeon: '#8a5aff',
  Rift: '#ff3a9a',
  Shrine: '#7ae8ff',
}

const featureColors: Record<string, string> = {
  Ruins: '#c8c0b0',
  StoneCircle: '#7af0c8',
  Camp: '#d8a05a',
  Graveyard: '#b8b8c8',
  Grove: '#ff8ab8',
}

const landmarkMarks: Partial<Record<OverworldSiteKind, string>> = {
  Spawn: '★',
  Merchant: '⌂',
  Altar: '✦',
  Dungeon: '▼',
  Rift: '✹',
}

interface StatusProps {
  overworld: LiveOverworld
  hero: LiveOverworldHero | null | undefined
  me: LiveHero | undefined
}

export function OverworldStatus({ overworld, hero, me }: StatusProps) {
  const biome = me ? outdoorBiomeAt(overworld.biomes, me.x, me.y) : 'forest'
  const night = hero?.isNight ?? false
  const sky = weatherLook(hero?.weather)

  if (overworld.dungeon)
    return (
      <div className="overworld-status night">
        <span>
          {overworld.dungeon.name} · floor {overworld.dungeon.floor}/{overworld.dungeon.floors} · level {overworld.level}
        </span>
      </div>
    )

  return (
    <div className={`overworld-status${night ? ' night' : ''}`}>
      <span className="overworld-time" title={night ? 'Night: monsters are stronger and you see less' : 'Day'}>
        {night ? '☾ Night' : '☀ Day'}
      </span>
      {sky.icon && (
        <span className="overworld-weather" title={sky.label}>
          {sky.icon}
        </span>
      )}
      <span>
        {biomeNames[biome] ?? biome} · level {overworld.level}
      </span>
      {hero && night && <span className="overworld-light">{hero.light > 0 ? `Lantern ${hero.light}` : 'No lantern'}</span>}
      {hero && <HungerMeter hunger={hero.hunger ?? 100} fedSeconds={hero.fedSeconds ?? 0} />}
      {hero?.chilled && <span className="overworld-cold">Cold: find a fire</span>}
    </div>
  )
}

function HungerMeter({ hunger, fedSeconds }: { hunger: number; fedSeconds: number }) {
  const state = fedSeconds > 0 ? 'fed' : hunger <= 0 ? 'starving' : hunger <= 40 ? 'hungry' : 'ok'
  const label = fedSeconds > 0 ? `Well fed ${Math.ceil(fedSeconds / 60)}m` : hunger <= 0 ? 'Starving' : hunger <= 40 ? 'Hungry' : 'Food'
  const title =
    state === 'starving'
      ? 'Starving: you lose health. Eat something now.'
      : state === 'hungry'
        ? 'Hungry: no natural healing and you are slower. Eat berries, meat or a roast.'
        : 'Your food. Roast meat at a fire to be well fed.'

  return (
    <span className={`overworld-hunger ${state}`} title={title}>
      <span className="overworld-hunger-icon">🍖</span>
      <span className="overworld-hunger-bar">
        <span style={{ width: `${fedSeconds > 0 ? 100 : Math.max(4, hunger)}%` }} />
      </span>
      <span>{label}</span>
    </span>
  )
}

export function OverworldGoals({ goals, chapter }: { goals: LiveGoal[]; chapter?: string | null }) {
  const [open, setOpen] = useState(false)
  const next = goals.find(goal => !goal.done)
  const done = goals.filter(goal => goal.done).length

  if (!next && !open) return null

  return (
    <div className="overworld-goals">
      <button type="button" className="overworld-goals-head" onClick={() => setOpen(!open)}>
        <span>
          {chapter ?? 'Survival'} {done}/{goals.length}
        </span>
        <span>{open ? '▾' : '▸'}</span>
      </button>
      {next && !open && (
        <div className="overworld-goal next">
          <strong>{next.title}</strong>
          <small>{next.hint}</small>
        </div>
      )}
      {open && (
        <ol>
          {goals.map(goal => (
            <li key={goal.id} className={goal.done ? 'done' : goal === next ? 'next' : ''}>
              <strong>
                {goal.done ? '✔' : '○'} {goal.title}
              </strong>
              {!goal.done && <small>{goal.hint}</small>}
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

export function OverworldQuests({ quests }: { quests: LiveQuest[] }) {
  const taken = quests.filter(quest => quest.state === 'Active' || quest.state === 'Ready')
  if (taken.length === 0) return null

  return (
    <ul className="overworld-quests" aria-label="Tasks">
      {taken.map(quest => (
        <li key={quest.id} className={quest.state === 'Ready' ? 'ready' : ''}>
          <strong>{quest.title}</strong>
          <small>
            {quest.state === 'Ready'
              ? quest.giver === 'Merchant'
                ? '✔ Return to a merchant'
                : '✔ Return to the altar'
              : `${quest.objective}: ${quest.count}/${quest.needed}`}
          </small>
        </li>
      ))}
    </ul>
  )
}

interface MinimapProps {
  overworld: LiveOverworld
  map: string[]
  explored: ReadonlySet<string>
  heroes: LiveHero[]
  heroId: number
}

export function OverworldMinimap({ overworld, map, explored, heroes, heroId }: MinimapProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const size = overworld.zoneSize * minimapScale

  useEffect(() => {
    const context = canvas.current?.getContext('2d')
    if (!context) return
    context.fillStyle = '#05070c'
    context.fillRect(0, 0, size, size)

    map.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        if (!explored.has(`${x},${y}`)) continue
        const symbol = row[x]
        context.fillStyle = tileColor(symbol, overworld.biomes[y]?.[x])
        context.fillRect(x * minimapScale, y * minimapScale, minimapScale, minimapScale)
      }
    })

    for (const feature of overworld.features ?? []) {
      const color = featureColors[feature.kind]
      if (!color || !explored.has(`${feature.x},${feature.y}`)) continue
      context.fillStyle = color
      context.beginPath()
      context.moveTo(feature.x * minimapScale + 1, feature.y * minimapScale - 3)
      context.lineTo(feature.x * minimapScale + 5, feature.y * minimapScale + 1)
      context.lineTo(feature.x * minimapScale + 1, feature.y * minimapScale + 5)
      context.lineTo(feature.x * minimapScale - 3, feature.y * minimapScale + 1)
      context.fill()
    }

    for (const site of overworld.sites) {
      if (!explored.has(`${site.x},${site.y}`)) continue
      context.fillStyle = siteColors[site.kind] ?? '#ffffff'
      context.fillRect(site.x * minimapScale - 2, site.y * minimapScale - 2, 5, 5)
    }

    for (const hero of heroes) {
      context.fillStyle = hero.id === heroId ? '#ffffff' : '#5ae0ff'
      context.beginPath()
      context.arc(hero.x * minimapScale + 1, hero.y * minimapScale + 1, hero.id === heroId ? 3 : 2.5, 0, Math.PI * 2)
      context.fill()
    }
  }, [overworld, map, explored, heroes, heroId, size])

  return <canvas ref={canvas} className="overworld-minimap" width={size} height={size} aria-label="Minimap" />
}

interface WorldMapProps {
  overworld: LiveOverworld
  atlas: Atlas
  hero: { x: number; y: number } | null
}

const worldMapPixels = 760
const smallestSpan = 2
const startSpan = 7
const pictures = new Map<string, HTMLImageElement>()

const legend: [string, string][] = [
  ['forest', 'Forest'],
  ['swamp', 'Swamp'],
  ['snow', 'Snow'],
  ['castle', 'Castle'],
  ['desert', 'Desert'],
  ['volcano', 'Volcano'],
]

function pictureOf(url: string, onLoad: () => void): HTMLImageElement | null {
  const known = pictures.get(url)
  if (known) return known.complete ? known : null
  const image = new Image()
  image.onload = onLoad
  image.src = url
  pictures.set(url, image)
  return null
}

export function OverworldWorldMap({ overworld, atlas, hero }: WorldMapProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const here = { x: overworld.zoneX + (hero ? (hero.x + 0.5) / overworld.zoneSize : 0.5), y: overworld.zoneY + (hero ? (hero.y + 0.5) / overworld.zoneSize : 0.5) }
  const [view, setView] = useState(() => ({ x: here.x, y: here.y, span: startSpan }))
  const [loaded, setLoaded] = useState(0)
  const drag = useRef<{ id: number; x: number; y: number } | null>(null)

  useEffect(() => {
    const element = canvas.current
    if (!element) return
    const handleWheel = (event: WheelEvent) => {
      event.preventDefault()
      setView(current => ({ ...current, span: Math.max(smallestSpan, Math.min(overworld.zonesPerSide, current.span * (event.deltaY > 0 ? 1.2 : 1 / 1.2))) }))
    }
    element.addEventListener('wheel', handleWheel, { passive: false })
    return () => element.removeEventListener('wheel', handleWheel)
  }, [overworld.zonesPerSide])

  useEffect(() => {
    const context = canvas.current?.getContext('2d')
    if (!context) return
    const size = worldMapPixels / view.span
    const left = view.x - view.span / 2
    const top = view.y - view.span / 2
    const at = (x: number, y: number) => [(x - left) * size, (y - top) * size] as const
    const redraw = () => setLoaded(count => count + 1)

    context.imageSmoothingEnabled = false
    context.fillStyle = '#0a0c12'
    context.fillRect(0, 0, worldMapPixels, worldMapPixels)

    for (const zone of overworld.zones) {
      const [x, y] = at(zone.x, zone.y)
      if (x > worldMapPixels || y > worldMapPixels || x + size < 0 || y + size < 0) continue
      context.globalAlpha = 0.28
      context.fillStyle = biomeColors[zone.biome] ?? '#4f7a35'
      context.fillRect(x, y, size, size)
      context.globalAlpha = 1
      const url = atlas[zone.y * overworld.zonesPerSide + zone.x]
      const picture = url ? pictureOf(url, redraw) : null
      if (picture) context.drawImage(picture, x, y, size, size)
    }

    if (size >= 18) {
      context.strokeStyle = 'rgb(255 255 255 / 7%)'
      context.lineWidth = 1
      for (let index = Math.floor(left); index <= Math.ceil(left + view.span); index++) {
        const [x] = at(index, 0)
        context.beginPath()
        context.moveTo(Math.round(x) + 0.5, 0)
        context.lineTo(Math.round(x) + 0.5, worldMapPixels)
        context.stroke()
      }
      for (let index = Math.floor(top); index <= Math.ceil(top + view.span); index++) {
        const [, y] = at(0, index)
        context.beginPath()
        context.moveTo(0, Math.round(y) + 0.5)
        context.lineTo(worldMapPixels, Math.round(y) + 0.5)
        context.stroke()
      }
    }

    context.textAlign = 'center'
    context.textBaseline = 'middle'
    for (const zone of overworld.zones) {
      const mark = zone.landmarks.map(landmark => landmarkMarks[landmark]).find(Boolean)
      if (!mark) continue
      const [x, y] = at(zone.x + 0.5, zone.y + 0.5)
      const radius = Math.max(8, Math.min(16, size * 0.16))
      context.fillStyle = 'rgb(10 12 18 / 75%)'
      context.beginPath()
      context.arc(x, y, radius, 0, Math.PI * 2)
      context.fill()
      context.fillStyle = '#fff4d8'
      context.font = `bold ${Math.round(radius * 1.2)}px sans-serif`
      context.fillText(mark, x, y + 1)
    }

    const [hx, hy] = at(here.x, here.y)
    context.fillStyle = '#ffffff'
    context.strokeStyle = '#1a1410'
    context.lineWidth = 2
    context.beginPath()
    context.arc(hx, hy, 6, 0, Math.PI * 2)
    context.fill()
    context.stroke()
  }, [overworld, atlas, view, here.x, here.y, loaded])

  return (
    <div className="overworld-world" onClick={event => event.stopPropagation()}>
      <canvas
        ref={canvas}
        width={worldMapPixels}
        height={worldMapPixels}
        onPointerDown={event => {
          drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY }
          event.currentTarget.setPointerCapture(event.pointerId)
        }}
        onPointerMove={event => {
          const start = drag.current
          if (!start || start.id !== event.pointerId) return
          const scale = view.span / event.currentTarget.clientWidth
          setView(current => ({ ...current, x: current.x - (event.clientX - start.x) * scale, y: current.y - (event.clientY - start.y) * scale }))
          drag.current = { id: start.id, x: event.clientX, y: event.clientY }
        }}
        onPointerUp={() => {
          drag.current = null
        }}
      />
      <div className="overworld-world-tools">
        <button type="button" onClick={() => setView(current => ({ ...current, span: Math.max(smallestSpan, current.span / 1.5) }))}>
          +
        </button>
        <button type="button" onClick={() => setView(current => ({ ...current, span: Math.min(overworld.zonesPerSide, current.span * 1.5) }))}>
          −
        </button>
        <button type="button" onClick={() => setView({ x: here.x, y: here.y, span: startSpan })}>
          Me
        </button>
      </div>
      <div className="overworld-world-legend">
        {legend.map(([biome, name]) => (
          <span key={biome}>
            <i style={{ background: biomeColors[biome] }} />
            {name}
          </span>
        ))}
        <span>★ start · ⌂ merchant · ✦ altar · ▼ dungeon · ✹ rift · wheel or +/− to zoom, drag to move</span>
      </div>
    </div>
  )
}

interface DepositProps {
  hero: LiveOverworldHero
  backpack: InventoryEntryState[]
  onStash: (entryId: number) => void
  onTake: (index: number) => void
  onClose: () => void
}

export function OverworldDeposit({ hero, backpack, onStash, onTake, onClose }: DepositProps) {
  const stored = hero.deposit ?? []

  return (
    <div className="shop overworld-deposit" role="dialog" aria-label="Deposit">
      <div className="home-create-head">
        <h2>
          Deposit · {stored.length}/{hero.depositCapacity}
        </h2>
        <button onClick={onClose}>Close</button>
      </div>
      <p className="label">Shared by all your heroes. Click an item to move it.</p>
      <div className="overworld-deposit-columns">
        <section>
          <h3 className="label">In the deposit</h3>
          <ul>
            {stored.map(slot => (
              <li key={slot.index}>
                <button type="button" onClick={() => onTake(slot.index)}>
                  <ItemIcon item={slot.item} />
                  <span>
                    {slot.item.name}
                    {slot.quantity > 1 ? ` ×${slot.quantity}` : ''}
                  </span>
                </button>
              </li>
            ))}
            {stored.length === 0 && <li className="label">Empty</li>}
          </ul>
        </section>
        <section>
          <h3 className="label">Backpack</h3>
          <ul>
            {backpack.map(entry => (
              <li key={entry.id}>
                <button type="button" disabled={stored.length >= hero.depositCapacity} onClick={() => onStash(entry.id)}>
                  <ItemIcon item={entry.item} />
                  <span>
                    {entry.item.name}
                    {entry.quantity > 1 ? ` ×${entry.quantity}` : ''}
                  </span>
                </button>
              </li>
            ))}
            {backpack.length === 0 && <li className="label">Empty</li>}
          </ul>
        </section>
      </div>
    </div>
  )
}

interface AltarProps {
  altar: LiveAltar
  onSummon: () => void
}

export function OverworldAltar({ altar, onSummon }: AltarProps) {
  const ready = (altar.awakened || altar.hasRelic) && altar.have >= altar.offerings && !altar.bossAwake

  return (
    <div className="overworld-card">
      <strong>Altar of the {altar.bossName}</strong>
      {!altar.awakened && <span className={altar.hasRelic ? 'ok' : 'missing'}>{altar.relicName} {altar.hasRelic ? '✓' : '✗'}</span>}
      <span className={altar.have >= altar.offerings ? 'ok' : 'missing'}>
        {altar.offeringName} {altar.have}/{altar.offerings}
      </span>
      <button type="button" className="primary" disabled={!ready} onClick={onSummon}>
        {altar.bossAwake ? 'The boss is here' : 'Summon (X)'}
      </button>
    </div>
  )
}

interface EntranceProps {
  entrance: LiveEntrance
  onEnter: () => void
}

export function OverworldEntrance({ entrance, onEnter }: EntranceProps) {
  return (
    <div className="overworld-card">
      <strong>{entrance.name}</strong>
      {!entrance.open && entrance.requires && <span className="missing">Sealed until the {entrance.requires} falls</span>}
      <button type="button" className="primary" disabled={!entrance.open} onClick={onEnter}>
        Enter (X)
      </button>
    </div>
  )
}

interface StoneProps {
  powers: LivePower[]
  onChoose: (power: HeroPower) => void
  onClose: () => void
}

export function OverworldStone({ powers, onChoose, onClose }: StoneProps) {
  return (
    <div className="shop overworld-stone" role="dialog" aria-label="Power stone">
      <div className="home-create-head">
        <h2>Power stone</h2>
        <button onClick={onClose}>Close</button>
      </div>
      <p className="label">Lay a boss trophy here to wake its power. One power at a time: press Z to call it, then it rests for a while.</p>
      <ul className="overworld-powers">
        {powers.map(power => (
          <li key={power.power} className={power.chosen ? 'chosen' : undefined}>
            <span>
              <strong>{power.name}</strong>
              <span className="label">{power.description}</span>
            </span>
            {power.chosen ? (
              <span className="label">Chosen</span>
            ) : power.unlocked ? (
              <button type="button" onClick={() => onChoose(power.power)}>
                Choose
              </button>
            ) : power.hasTrophy ? (
              <button type="button" className="primary" onClick={() => onChoose(power.power)}>
                Lay the {power.trophyName}
              </button>
            ) : (
              <span className="label">Needs the {power.trophyName}</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}

function clock(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  return `${minutes}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`
}

export function PowerChip({ power, onUse }: { power: LivePowerState; onUse: () => void }) {
  const active = power.activeSeconds > 0
  const ready = !active && power.readySeconds <= 0

  return (
    <button type="button" className={`overworld-power${active ? ' active' : ''}`} disabled={!ready} title={power.description} onClick={onUse}>
      {power.name} · {active ? clock(power.activeSeconds) : ready ? 'Z' : `back in ${clock(power.readySeconds)}`}
    </button>
  )
}
