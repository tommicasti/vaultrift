import { useState } from 'react'
import { ItemIcon } from '../components/ItemIcon'
import type { InventoryEntryState } from '../api/types'
import type { LiveBench, LiveBuildOption, LiveCost, LiveDepositSlot, LiveRecipe, PieceKind } from './types'

function Costs({ costs }: { costs: LiveCost[] }) {
  return (
    <span className="craft-costs">
      {costs.map(cost => (
        <span key={cost.itemId} className={cost.have >= cost.need ? 'ok' : 'missing'}>
          {cost.name} {cost.have}/{cost.need}
        </span>
      ))}
    </span>
  )
}

const tiers: { label: string; prefix: string }[] = [
  { label: 'Tools and bars', prefix: '' },
  { label: 'Flint', prefix: 'flint-' },
  { label: 'Bronze', prefix: 'bronze-' },
  { label: 'Iron', prefix: 'iron-' },
  { label: 'Steel', prefix: 'steel-' },
]

function tierOf(recipe: LiveRecipe): string {
  const gear = tiers.slice(1).find(tier => recipe.id.startsWith(tier.prefix) && recipe.item.id.startsWith('ow-'))
  return gear?.label ?? 'Tools and bars'
}

function RecipeRow({ recipe, onCraft }: { recipe: LiveRecipe; onCraft: (id: string) => void }) {
  return (
    <li className={recipe.unlocked ? undefined : 'locked'}>
      <ItemIcon item={recipe.item} />
      <span className="craft-name">
        <strong>
          {recipe.item.name}
          {recipe.quantity > 1 ? ` ×${recipe.quantity}` : ''}
        </strong>
        {recipe.unlocked ? <Costs costs={recipe.costs} /> : <span className="label">Beat the {recipe.requires} to learn it</span>}
      </span>
      <button type="button" className="primary" disabled={!recipe.canCraft} onClick={() => onCraft(recipe.id)}>
        Make
      </button>
    </li>
  )
}

interface BenchProps {
  bench: LiveBench
  onCraft: (recipeId: string) => void
  onUpgrade: (entryId: number) => void
  onClose: () => void
}

export function BenchPanel({ bench, onCraft, onUpgrade, onClose }: BenchProps) {
  const [tab, setTab] = useState<'craft' | 'improve'>('craft')
  const [open, setOpen] = useState<string>(() => {
    const unlocked = tiers.filter(tier => bench.recipes.some(recipe => tierOf(recipe) === tier.label && recipe.unlocked))
    return unlocked[unlocked.length - 1]?.label ?? 'Flint'
  })

  return (
    <div className="shop craft-panel" role="dialog" aria-label="Workbench">
      <div className="home-create-head">
        <h2>Workbench</h2>
        <button onClick={onClose}>Close</button>
      </div>
      <div className="segmented">
        <button type="button" className={tab === 'craft' ? 'active' : undefined} onClick={() => setTab('craft')}>
          Make
        </button>
        <button type="button" className={tab === 'improve' ? 'active' : undefined} onClick={() => setTab('improve')}>
          Improve ({bench.upgrades.length})
        </button>
      </div>
      {tab === 'craft' ? (
        <div className="craft-tiers">
          {tiers.map(tier => {
            const recipes = bench.recipes.filter(recipe => tierOf(recipe) === tier.label)
            if (recipes.length === 0) return null
            const locked = recipes.every(recipe => !recipe.unlocked)
            return (
              <section key={tier.label}>
                <button type="button" className="craft-tier" onClick={() => setOpen(open === tier.label ? '' : tier.label)}>
                  {tier.label}
                  {locked && <span className="label"> · beat the {recipes[0].requires}</span>}
                </button>
                {open === tier.label && (
                  <ul className="craft-list">
                    {recipes.map(recipe => (
                      <RecipeRow key={recipe.id} recipe={recipe} onCraft={onCraft} />
                    ))}
                  </ul>
                )}
              </section>
            )
          })}
        </div>
      ) : (
        <ul className="craft-list">
          {bench.upgrades.map(upgrade => (
            <li key={upgrade.entryId}>
              <ItemIcon item={upgrade.item} />
              <span className="craft-name">
                <strong>
                  {upgrade.item.name} · {upgrade.item.rarity} → {upgrade.item.rarity === 'Common' ? 'Rare' : 'Epic'}
                </strong>
                <Costs costs={upgrade.costs} />
              </span>
              <button type="button" className="primary" disabled={!upgrade.canUpgrade} onClick={() => onUpgrade(upgrade.entryId)}>
                Improve
              </button>
            </li>
          ))}
          {bench.upgrades.length === 0 && <li className="label">Common and Rare open world gear in your backpack can be improved here, up to Epic.</li>}
        </ul>
      )}
    </div>
  )
}

interface FireProps {
  recipes: LiveRecipe[]
  fireOut?: string | null
  onCraft: (recipeId: string) => void
  onClose: () => void
}

export function FirePanel({ recipes, fireOut, onCraft, onClose }: FireProps) {
  return (
    <div className="shop craft-panel" role="dialog" aria-label="Fire">
      <div className="home-create-head">
        <h2>Fire</h2>
        <button onClick={onClose}>Close</button>
      </div>
      <p className="label">Cook here. Its warmth keeps the snow's cold away.</p>
      {fireOut && <p className="craft-warning">{fireOut}</p>}
      <ul className="craft-list">
        {recipes.map(recipe => (
          <RecipeRow key={recipe.id} recipe={recipe} onCraft={onCraft} />
        ))}
      </ul>
    </div>
  )
}

export function RackPanel({ recipes, onCraft, onClose }: FireProps) {
  return (
    <div className="shop craft-panel" role="dialog" aria-label="Drying rack">
      <div className="home-create-head">
        <h2>Drying rack</h2>
        <button onClick={onClose}>Close</button>
      </div>
      <p className="label">Dried meat is as filling as raw meat and never goes bad.</p>
      <ul className="craft-list">
        {recipes.map(recipe => (
          <RecipeRow key={recipe.id} recipe={recipe} onCraft={onCraft} />
        ))}
      </ul>
    </div>
  )
}

interface StorageProps {
  title: string
  note: string
  slots: LiveDepositSlot[]
  capacity: number
  backpack: InventoryEntryState[]
  onStore: (entryId: number) => void
  onTake: (index: number) => void
  onClose: () => void
}

export function StoragePanel({ title, note, slots, capacity, backpack, onStore, onTake, onClose }: StorageProps) {
  return (
    <div className="shop overworld-deposit" role="dialog" aria-label={title}>
      <div className="home-create-head">
        <h2>
          {title} · {slots.length}/{capacity}
        </h2>
        <button onClick={onClose}>Close</button>
      </div>
      <p className="label">{note}</p>
      <div className="overworld-deposit-columns">
        <section>
          <h3 className="label">Inside</h3>
          <ul>
            {slots.map(slot => (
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
            {slots.length === 0 && <li className="label">Empty</li>}
          </ul>
        </section>
        <section>
          <h3 className="label">Backpack</h3>
          <ul>
            {backpack.map(entry => (
              <li key={entry.id}>
                <button type="button" disabled={slots.length >= capacity} onClick={() => onStore(entry.id)}>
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

interface PaletteProps {
  options: LiveBuildOption[]
  selected: PieceKind
  rotation: number
  valid: boolean
  onSelect: (kind: PieceKind) => void
  onRotate: () => void
  onPlace: () => void
  onDismantle: () => void
  onClose: () => void
}

const pieceNotes: Record<string, [string, string]> = {
  Floor: ['▦', 'Ground for your hut. You walk on it.'],
  Wall: ['▮', 'Stops monsters and keeps the cold out.'],
  Door: ['⌂', 'Heroes walk through, monsters cannot.'],
  Roof: ['⛺', 'Covers your hut. It fades when you step inside.'],
  Bed: ['🛏', 'Rest here (X) and you wake up here after dying.'],
  Chest: ['▣', 'Shared storage for everyone in this world.'],
  Fire: ['🔥', 'Cook meat and stay warm in the snow. Rain and snow put it out unless a roof covers it.'],
  Bench: ['⚒', 'Make tools and gear. Needed to build nearby.'],
  Locker: ['🔒', 'Personal chest: only you can open it.'],
  Rack: ['🥩', 'Drying rack: two raw meat make dried meat that never goes bad.'],
  Planter: ['🌱', 'Planter: plant 2 berries, pick 5 ten minutes later.'],
}

export function BuildPalette({ options, selected, rotation, valid, onSelect, onRotate, onPlace, onDismantle, onClose }: PaletteProps) {
  const current = options.find(option => option.kind === selected)
  const hasBench = options.some(option => option.kind === 'Bench')

  return (
    <div className="build-palette" onPointerDown={event => event.stopPropagation()}>
      <h3>Build</h3>
      <div className="build-options">
        {options.map((option, index) => (
          <button
            type="button"
            key={option.kind}
            className={`build-option${option.kind === selected ? ' active' : ''}${option.canAfford ? '' : ' poor'}`}
            onClick={() => onSelect(option.kind)}
          >
            <span className="build-key">{index + 1}</span>
            <span className="build-icon" aria-hidden="true">
              {pieceNotes[option.kind]?.[0] ?? '■'}
            </span>
            <span className="build-name">{option.name}</span>
          </button>
        ))}
      </div>
      {current && (
        <div className="build-detail">
          <strong>{current.name}</strong>
          <p>{pieceNotes[current.kind]?.[1]}</p>
          <Costs costs={current.costs} />
          {!valid && <p className="build-warning">Red ghost: too far, something is in the way{hasBench ? ', or no workbench within 10 steps' : ''}.</p>}
        </div>
      )}
      <p className="build-help">Aim with the camera · Q/E or 1–9 change piece · wheel turns it · click places</p>
      <div className="build-actions">
        <button type="button" onClick={onRotate}>
          Rotate (wheel) · {['north', 'east', 'south', 'west'][rotation]}
        </button>
        <button type="button" className="primary" disabled={!valid || !current?.canAfford} onClick={onPlace}>
          Place (click)
        </button>
        <button type="button" onClick={onDismantle}>
          Take down (middle click)
        </button>
        <button type="button" onClick={onClose}>
          Done (C · right click)
        </button>
      </div>
    </div>
  )
}
