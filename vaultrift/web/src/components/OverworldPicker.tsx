import { useState } from 'react'
import type { VaultHero, VaultOverworld } from '../api/vaultApi'

interface OverworldPickerProps {
  hero: VaultHero
  worlds: VaultOverworld[]
  shared: boolean
  busy: boolean
  onClose: () => void
  onPlay: (world: VaultOverworld) => void
  onNew: (seed: string) => void
  onForget: (world: VaultOverworld) => void
}

const seedLength = 32

function playTime(seconds: number) {
  const minutes = Math.floor(seconds / 60)
  if (minutes < 60) return `${minutes} min`
  return `${Math.floor(minutes / 60)} h ${minutes % 60} min`
}

export function OverworldPicker({ hero, worlds, shared, busy, onClose, onPlay, onNew, onForget }: OverworldPickerProps) {
  const [creating, setCreating] = useState(worlds.length === 0)
  const [seed, setSeed] = useState('')

  return (
    <div className="home-worlds" role="dialog" aria-label="Open worlds">
      <div className="home-card home-worlds-card">
        <div className="home-create-head">
          <h2>{shared ? 'Host an open world' : `${hero.name} sets out`}</h2>
          <button onClick={onClose}>Cancel</button>
        </div>

        {!creating && (
          <ul className="home-world-list">
            {worlds.map(world => (
              <li key={world.id} className="home-world-row">
                <span className="home-badge overworld-badge">Open</span>
                <span className="home-world-text">
                  <strong>Seed {world.seed}</strong>
                  <span className="label">
                    {world.visited} {world.visited === 1 ? 'region' : 'regions'} explored · {playTime(world.playSeconds)}
                    {world.isOpen && ' · open right now'}
                  </span>
                </span>
                <button className="primary" disabled={busy || world.isOpen} onClick={() => onPlay(world)}>
                  Enter
                </button>
                <button className="forget-button" disabled={busy || world.isOpen} aria-label="Delete this open world" title="Delete this open world" onClick={() => onForget(world)}>
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}

        {!creating ? (
          <button className="home-play home-new-world" disabled={busy} onClick={() => setCreating(true)}>
            New open world
          </button>
        ) : (
          <form
            className="home-new-world-panel"
            onSubmit={event => {
              event.preventDefault()
              onNew(seed)
            }}
          >
            {worlds.length > 0 && (
              <button type="button" className="home-back-to-worlds" onClick={() => setCreating(false)}>
                ← Your open worlds
              </button>
            )}
            <p className="label">
              One big world of forests, swamps, snow, castles and deserts. The farther you walk from the start, the stronger the monsters. The volcano stays sealed
              until the desert falls.
            </p>
            <label className="overworld-seed">
              <span className="label">Seed (optional)</span>
              <input
                value={seed}
                maxLength={seedLength}
                placeholder="Leave empty for a random world"
                autoComplete="off"
                spellCheck={false}
                onChange={event => setSeed(event.target.value)}
              />
            </label>
            <button type="submit" className="home-play" disabled={busy}>
              Create the world
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
