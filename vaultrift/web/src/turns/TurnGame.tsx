import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ApiError,
  activateAbility,
  attack,
  buyBackpackUpgrade,
  buyOffer,
  consumeItem,
  consumeQuickSlot,
  discardItem,
  discardJunk,
  equip,
  face,
  learnSpell,
  leaveTurns,
  leaveTurnsOnExit,
  markItem,
  move,
  openTurns,
  previewEquip,
  previewOffer,
  selectSpell,
  sellItem,
  sellJunk,
  setQuickSlot,
  spendPoint,
  travel,
  unequip,
} from '../api/gamesApi'
import type { Direction, EquipmentSlot, GameState, ItemMark, StatPoint, TrophyInfo, TurnResponse } from '../api/types'
import { Board } from '../components/Board'
import { Controls } from '../components/Controls'
import { DeathBanner } from '../components/DeathBanner'
import { EventLog } from '../components/EventLog'
import { HeaderToggles } from '../components/HeaderToggles'
import { HeroLostScreen } from '../components/HeroLostScreen'
import { InventoryScreen } from '../components/InventoryScreen'
import { MapScreen } from '../components/MapScreen'
import { ShopScreen } from '../components/ShopScreen'
import { SpellBar } from '../components/SpellBar'
import { StatusBar } from '../components/StatusBar'
import { TravelScreen } from '../components/TravelScreen'
import { TrophyToast } from '../components/TrophyToast'
import { VictoryScreen } from '../components/VictoryScreen'
import { describeEvent } from '../game/describeEvent'
import { effectsDuration, effectsForTurn, type Effect } from '../game/effects'
import { useCompactLandscape } from '../game/useCompactLandscape'
import { useExplored } from '../game/useExplored'
import { useFullscreen } from '../game/useFullscreen'
import { hurtKick, kick } from '../game/shake'
import { playTurnSounds } from '../game/sounds'
import { relativeIntent, type Intent } from '../scene3d/firstPerson'
import type { Turn } from '../scene3d/turnCues'
import { visibleTiles } from '../scene3d/vision'
import { loadCameraMode, loadViewMode, saveCameraMode, saveViewMode, type CameraMode, type ViewMode } from '../scene3d/viewMode'
import '../App.css'

const keyDirections: Record<string, Direction> = {
  KeyW: 'Up',
  KeyS: 'Down',
  KeyA: 'Left',
  KeyD: 'Right',
  ArrowUp: 'Up',
  ArrowDown: 'Down',
  ArrowLeft: 'Left',
  ArrowRight: 'Right',
}

const maxLogEntries = 30
const hurtDelayMs = 400
const critDelayMs = 240
const stepIntervalMs = 120
const Scene3D = lazy(() => import('../scene3d/Scene3D'))
const HeroPortrait3D = lazy(() => import('../scene3d/HeroPortrait3D'))

const compactView = { columns: 11, rows: 7 }
const standardView = { columns: 13, rows: 11 }

interface TurnGameProps {
  worldId: string
  heroId: string
  onExit: (message?: string) => void
}

export function TurnGame({ worldId, heroId, onExit }: TurnGameProps) {
  const [game, setGame] = useState<GameState | null>(null)
  const [log, setLog] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [inventoryOpen, setInventoryOpen] = useState(false)
  const [mapOpen, setMapOpen] = useState(false)
  const [shopOpen, setShopOpen] = useState(false)
  const [travelOpen, setTravelOpen] = useState(false)
  const [effects, setEffects] = useState<Effect[]>([])
  const [lastTurn, setLastTurn] = useState<Turn | null>(null)
  const [viewMode, setViewMode] = useState<ViewMode>(loadViewMode)
  const [cameraMode, setCameraMode] = useState<CameraMode>(loadCameraMode)
  const firstPerson = viewMode === '3d' && cameraMode === 'first'
  const [seenBosses, setSeenBosses] = useState<ReadonlySet<number>>(() => new Set())
  const queuedMove = useRef<Direction | null>(null)
  const lastMoveAt = useRef(0)
  const moveTimer = useRef<number | null>(null)
  const [moveTick, setMoveTick] = useState(0)
  const heldKey = useRef<string | null>(null)
  const heldDirection = useRef<Direction | null>(null)
  const holdTimer = useRef<number | null>(null)
  const moveRef = useRef<(direction: Direction) => void>(() => undefined)
  const [victoryDismissed, setVictoryDismissed] = useState(false)
  const [trophyQueue, setTrophyQueue] = useState<TrophyInfo[]>([])
  const nextTrophy = useCallback(() => setTrophyQueue(queue => queue.slice(1)), [])
  const [lostDismissed, setLostDismissed] = useState(false)
  const turnCounter = useRef(0)
  const compact = useCompactLandscape()
  const fullscreen = useFullscreen()
  const [fallenAt, setFallenAt] = useState<number | null>(null)
  const [levelUpAt, setLevelUpAt] = useState<number | null>(null)
  const [hurtAt, setHurtAt] = useState<number | null>(null)
  const explored = useExplored(game)
  const sightMap = game?.map
  const sightX = game?.player.x
  const sightY = game?.player.y
  const sight = useMemo(
    () => (sightMap && sightX !== undefined && sightY !== undefined ? visibleTiles(sightMap, sightX, sightY) : undefined),
    [sightMap, sightX, sightY],
  )
  const view = compact ? compactView : standardView
  const hasGame = game !== null
  const leaving = useRef(false)

  useEffect(() => {
    let cancelled = false
    openTurns(worldId, heroId)
      .then(state => {
        if (cancelled) return
        setGame(state)
        setVictoryDismissed(state.isConquered)
        setLog(['You enter the vault. Every step is a turn: monsters move only when you do.'])
      })
      .catch(failure => {
        if (cancelled) return
        if (failure instanceof ApiError && failure.status === 409) onExit('That hero or world is busy in another game right now.')
        else if (failure instanceof ApiError && failure.status === 404) onExit('That world or hero no longer exists.')
        else onExit('Could not open the world. Try again in a moment.')
      })
    return () => {
      cancelled = true
    }
  }, [worldId, heroId, onExit])

  useEffect(() => {
    const id = worldId
    const onPageHide = () => {
      if (!leaving.current) leaveTurnsOnExit(id)
    }
    window.addEventListener('pagehide', onPageHide)
    return () => window.removeEventListener('pagehide', onPageHide)
  }, [worldId])

  useEffect(() => {
    if (levelUpAt === null) return
    const timer = window.setTimeout(() => setLevelUpAt(null), 4200)
    return () => window.clearTimeout(timer)
  }, [levelUpAt])

  const exit = useCallback(
    (message?: string) => {
      leaving.current = true
      void leaveTurns(worldId)
        .catch(() => leaveTurnsOnExit(worldId))
        .finally(() => onExit(message))
    },
    [worldId, onExit],
  )

  function toggleViewMode() {
    const next: ViewMode = viewMode === '3d' ? '2d' : '3d'
    saveViewMode(next)
    setViewMode(next)
  }

  const toggleCameraMode = useCallback(() => {
    setCameraMode(current => {
      const next: CameraMode = current === 'first' ? 'third' : 'first'
      saveCameraMode(next)
      return next
    })
  }, [])

  const changeFirstPerson = useCallback((value: boolean) => {
    const next: CameraMode = value ? 'first' : 'third'
    saveCameraMode(next)
    setCameraMode(next)
  }, [])

  const noticeBoss = useCallback(
    (state: GameState) => {
      const boss = state.enemies.find(enemy => enemy.isBoss)
      if (!boss) return
      const near = Math.abs(boss.x - state.player.x) <= view.columns / 2 && Math.abs(boss.y - state.player.y) <= view.rows / 2
      if (near) setSeenBosses(current => (current.has(state.floor) ? current : new Set(current).add(state.floor)))
    },
    [view.columns, view.rows],
  )

  const play = useCallback(
    async (action: (gameId: string) => Promise<TurnResponse>) => {
      if (!game || busy || game.isLost) return

      setBusy(true)
      setError(null)

      try {
        const turn = await action(game.id)
        const enemyNames = new Map([...game.enemies, ...turn.state.enemies].map(enemy => [enemy.id, enemy.name]))
        const messages = turn.events.map(gameEvent => describeEvent(gameEvent, enemyNames)).filter((message): message is string => message !== null)
        const trophies = turn.trophies ?? []
        if (trophies.length > 0) {
          setTrophyQueue(queue => [...queue, ...trophies])
          messages.push(...trophies.map(trophy => `Trophy unlocked: ${trophy.name}!`))
        }

        turnCounter.current++
        setEffects(effectsForTurn(turn.events, game.enemies, turn.state.enemies, turn.state.player, turnCounter.current))
        const startedAt = performance.now()
        setLastTurn({ id: turnCounter.current, events: turn.events, enemiesBefore: game.enemies, startedAt })
        playTurnSounds(turn.events)
        const struck = turn.events.filter(gameEvent => gameEvent.type === 'EnemyAttackedPlayer' && !gameEvent.isDodged && (gameEvent.damage ?? 0) > 0)
        if (struck.length > 0) {
          const damage = struck.reduce((total, gameEvent) => total + (gameEvent.damage ?? 0), 0)
          window.setTimeout(() => {
            hurtKick(damage, turn.state.player.maxHealth)
            setHurtAt(performance.now())
          }, hurtDelayMs)
        }
        if (turn.events.some(gameEvent => gameEvent.type === 'PlayerAttackedEnemy' && gameEvent.isCritical)) window.setTimeout(() => kick(0.22), critDelayMs)
        if (turn.events.some(gameEvent => (gameEvent.type === 'PlayerScorched' || gameEvent.type === 'PlayerPoisonDamaged') && (gameEvent.damage ?? 0) > 0)) kick(0.12)
        if (!turn.state.isLost && turn.events.some(gameEvent => gameEvent.type === 'PlayerDefeated')) setFallenAt(turnCounter.current)
        if (turn.events.some(gameEvent => gameEvent.type === 'LeveledUp')) setLevelUpAt(turnCounter.current)
        noticeBoss(turn.state)
        setGame(turn.state)

        if (turn.events.some(gameEvent => gameEvent.type === 'MerchantGreeted')) setShopOpen(true)
        if (turn.events.some(gameEvent => gameEvent.type === 'WaystoneTouched' && (gameEvent.amount ?? 0) > 0)) setTravelOpen(true)
        else if (!turn.state.merchant?.isNearby) setShopOpen(false)

        setLog(previous => [...messages.reverse(), ...previous].slice(0, maxLogEntries))
      } catch (failure) {
        if (failure instanceof ApiError && failure.status === 401) onExit('Your session has expired. Sign in again.')
        else if (failure instanceof ApiError && failure.status === 404) onExit('This world was closed. Enter it again from the vault.')
        else setError('The action failed. Try again.')
      } finally {
        setBusy(false)
      }
    },
    [game, busy, noticeBoss, onExit],
  )

  const handleMove = useCallback(
    (direction: Direction) => {
      const wait = stepIntervalMs - (performance.now() - lastMoveAt.current)

      if (busy || wait > 0) {
        queuedMove.current = direction

        if (!busy && moveTimer.current === null)
          moveTimer.current = window.setTimeout(() => {
            moveTimer.current = null
            setMoveTick(tick => tick + 1)
          }, wait)

        return
      }

      lastMoveAt.current = performance.now()
      void play(gameId => move(gameId, direction))
    },
    [play, busy],
  )

  useEffect(() => {
    moveRef.current = handleMove
  }, [handleMove])

  useEffect(() => {
    function stopHolding() {
      heldKey.current = null
      if (holdTimer.current !== null) window.clearInterval(holdTimer.current)
      holdTimer.current = null
    }

    const handleKeyUp = (event: KeyboardEvent) => {
      if (event.code === heldKey.current) stopHolding()
    }

    window.addEventListener('keyup', handleKeyUp)
    window.addEventListener('blur', stopHolding)
    return () => {
      window.removeEventListener('keyup', handleKeyUp)
      window.removeEventListener('blur', stopHolding)
      stopHolding()
    }
  }, [])

  useEffect(() => {
    if (busy || queuedMove.current === null) return

    const direction = queuedMove.current
    queuedMove.current = null
    handleMove(direction)
  }, [busy, handleMove, moveTick])

  const gameId = game?.id

  const handlePreview = useCallback(
    (entryId: number, hand?: EquipmentSlot) => (gameId ? previewEquip(gameId, entryId, hand) : Promise.reject(new Error('No game'))),
    [gameId],
  )

  const handlePreviewOffer = useCallback((offerId: number) => (gameId ? previewOffer(gameId, offerId) : Promise.reject(new Error('No game'))), [gameId])

  const handleFace = useCallback((direction: Direction) => void play(id => face(id, direction)), [play])

  const handleAttack = useCallback(() => void play(attack), [play])

  const facing = game?.player.facing ?? 'Down'

  const handleRelative = useCallback(
    (pressed: Direction) => {
      const intent = relativeIntent(pressed, facing)
      if (intent.kind === 'move') handleMove(intent.direction)
      else handleFace(intent.direction)
    },
    [facing, handleMove, handleFace],
  )

  const handleEquip = useCallback((entryId: number, hand?: EquipmentSlot) => void play(id => equip(id, entryId, hand)), [play])
  const handleUnequip = useCallback((slot: EquipmentSlot) => void play(id => unequip(id, slot)), [play])
  const handleUse = useCallback((entryId: number) => void play(id => consumeItem(id, entryId)), [play])
  const handleAssignQuickSlot = useCallback((entryId: number, slot: number) => void play(id => setQuickSlot(id, entryId, slot)), [play])
  const handleUseQuickSlot = useCallback((slot: number) => void play(id => consumeQuickSlot(id, slot)), [play])
  const handleSelectSpell = useCallback((index: number) => void play(id => selectSpell(id, index)), [play])
  const handleLearn = useCallback((entryId: number, key: number) => void play(id => learnSpell(id, entryId, key)), [play])
  const handleBuy = useCallback((offerId: number) => void play(id => buyOffer(id, offerId)), [play])
  const handleBuyUpgrade = useCallback(() => void play(buyBackpackUpgrade), [play])
  const handleSell = useCallback((entryId: number) => void play(id => sellItem(id, entryId)), [play])
  const handleSellJunk = useCallback(() => void play(sellJunk), [play])
  const handleUseAbility = useCallback(() => void play(activateAbility), [play])
  const handleDiscard = useCallback((entryId: number) => void play(id => discardItem(id, entryId)), [play])
  const handleDiscardJunk = useCallback(() => void play(discardJunk), [play])
  const handleMark = useCallback((entryId: number, mark: ItemMark) => void play(id => markItem(id, entryId, mark)), [play])
  const handleSpendPoint = useCallback((stat: StatPoint) => void play(id => spendPoint(id, stat)), [play])

  function handleTravel(floor: number) {
    setTravelOpen(false)
    void play(id => travel(id, floor))
  }

  const spellCount = game?.player.spells.length ?? 0

  useEffect(() => {
    if (effects.length === 0) return

    const timer = window.setTimeout(() => setEffects([]), effectsDuration(effects))
    return () => window.clearTimeout(timer)
  }, [effects])

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (!hasGame) return

      if (shopOpen) {
        if (event.code === 'Escape') setShopOpen(false)
        if (event.code === 'Space' || event.code === 'Tab') event.preventDefault()
        return
      }

      if (event.code === 'Tab') {
        event.preventDefault()
        setInventoryOpen(open => !open)
        return
      }

      if (event.code === 'KeyM' && !inventoryOpen && !document.querySelector('[role="dialog"]')) {
        event.preventDefault()
        setMapOpen(true)
        return
      }

      if (inventoryOpen) {
        if (event.code === 'Escape') setInventoryOpen(false)
        if (event.code === 'Space') event.preventDefault()
        return
      }

      const direction = keyDirections[event.code]

      if (direction) {
        event.preventDefault()
        if (event.repeat) return

        const intent: Intent = firstPerson ? relativeIntent(direction, facing) : { kind: event.shiftKey ? 'face' : 'move', direction }

        if (intent.kind === 'face') {
          handleFace(intent.direction)
          return
        }

        heldKey.current = event.code
        heldDirection.current = intent.direction
        handleMove(intent.direction)
        if (holdTimer.current !== null) window.clearInterval(holdTimer.current)
        holdTimer.current = window.setInterval(() => {
          const held = heldKey.current ? heldDirection.current : null
          if (held && !document.querySelector('[role="dialog"]')) moveRef.current(held)
        }, stepIntervalMs)
      } else if (event.code === 'Space') {
        event.preventDefault()
        if (event.target instanceof HTMLElement) event.target.blur()
        handleAttack()
      } else if (event.code === 'KeyQ') {
        event.preventDefault()
        handleUseQuickSlot(0)
      } else if (event.code === 'KeyR') {
        event.preventDefault()
        handleUseQuickSlot(1)
      } else if (event.code === 'KeyF') {
        event.preventDefault()
        handleUseQuickSlot(2)
      } else if (/^Digit[1-4]$/.test(event.code) && Number(event.code.slice(5)) <= spellCount) {
        event.preventDefault()
        handleSelectSpell(Number(event.code.slice(5)) - 1)
      } else if (event.code === 'KeyE') {
        event.preventDefault()
        handleUseAbility()
      } else if (event.code === 'KeyV' && viewMode === '3d') {
        event.preventDefault()
        toggleCameraMode()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [hasGame, inventoryOpen, shopOpen, spellCount, firstPerson, facing, viewMode, toggleCameraMode, handleMove, handleFace, handleAttack, handleUseQuickSlot, handleUseAbility, handleSelectSpell])

  if (!game) {
    return (
      <main className="app start">
        <p className="label">Opening the vault…</p>
      </main>
    )
  }

  const bossTarget = seenBosses.has(game.floor) ? game.enemies.find(enemy => enemy.isBoss) : undefined

  return (
    <main className={viewMode === '3d' && (compact || fullscreen.immersive) ? 'app immersive' : 'app'}>
      {hurtAt !== null && <div key={hurtAt} className="hurt-flash" aria-hidden="true" />}
      {fallenAt !== null && <DeathBanner key={fallenAt} onDone={() => setFallenAt(null)} />}
      {trophyQueue.length > 0 && <TrophyToast key={trophyQueue[0].id} trophy={trophyQueue[0]} onDone={nextTrophy} />}
      <header className="app-header">
        <h1>Vaultrift</h1>
        <div className="header-actions">
          <span className="turns-badge" title="Every step is a turn: monsters move only when you do">
            Turns
          </span>
          <HeaderToggles />
          <button className="icon-toggle" aria-pressed={viewMode === '3d'} title={viewMode === '3d' ? 'Switch to the 2D board' : 'Switch to the 3D view'} onClick={toggleViewMode}>
            {viewMode === '3d' ? '2D' : '3D'}
          </button>
          {viewMode === '3d' && (
            <button
              className="icon-toggle"
              aria-pressed={firstPerson}
              title={firstPerson ? 'Switch to the third-person camera (V)' : 'Switch to the first-person camera (V)'}
              onClick={toggleCameraMode}
            >
              {firstPerson ? '3rd' : '1st'}
            </button>
          )}
          {game.merchant?.isNearby && <button onClick={() => setShopOpen(true)}>Trade</button>}
          <button onClick={() => setMapOpen(true)} title="Dungeon map (M)">
            Map
          </button>
          <button onClick={() => setInventoryOpen(true)}>Backpack</button>
          <button onClick={() => exit()} disabled={busy}>
            Leave
          </button>
        </div>
      </header>
      <StatusBar
        player={game.player}
        deaths={game.deaths}
        graveFloor={game.graveFloor}
        floor={game.floor}
        floorCount={game.floorCount}
        biome={game.biome}
        difficulty={game.difficulty}
        onOpenInventory={() => setInventoryOpen(true)}
      />
      <SpellBar
        spells={game.player.spells}
        active={game.player.activeSpell}
        mana={game.player.mana}
        overloaded={game.player.isOverloaded}
        disabled={busy}
        onSelect={handleSelectSpell}
      />
      {viewMode === '3d' ? (
        <Suspense fallback={<div className="scene3d-placeholder">Loading the 3D view…</div>}>
          <Scene3D
            game={game}
            viewColumns={view.columns}
            viewRows={view.rows}
            effects={effects}
            turn={lastTurn}
            bossTarget={bossTarget}
            firstPerson={firstPerson}
            paused={inventoryOpen || mapOpen || shopOpen || travelOpen || game.isLost || (game.isConquered && !victoryDismissed)}
            onFirstPersonChange={changeFirstPerson}
            onTurn={handleFace}
            onAttack={handleAttack}
          />
        </Suspense>
      ) : (
        <Board
          game={game}
          viewColumns={view.columns}
          viewRows={view.rows}
          effects={effects}
          bossTarget={bossTarget}
          levelUp={levelUpAt}
          explored={explored}
          visible={sight}
          onAttack={handleAttack}
        />
      )}
      <p className="keyboard-hint">
        {firstPerson ? 'W forward · A D turn · S turn around · click the view to look with the mouse, Esc to release it' : 'WASD to move · Shift+WASD to turn'} · Space or click to attack · E ability · Q R potions · F scroll · 1–4 spells · Tab backpack · M map
        {viewMode === '3d' && ' · V camera'}
      </p>
      <Controls
        disabled={game.isLost}
        quickSlots={game.player.quickSlots}
        ability={game.player.ability}
        onMove={firstPerson ? handleRelative : handleMove}
        onFace={firstPerson ? handleRelative : handleFace}
        onAttack={handleAttack}
        onUseQuickSlot={handleUseQuickSlot}
        onUseAbility={handleUseAbility}
      />
      {error && <p className="error">{error}</p>}
      <EventLog entries={log} />
      {shopOpen && game.merchant && (
        <ShopScreen
          merchant={game.merchant}
          coins={game.player.coins}
          entries={game.inventory}
          capacity={game.inventoryCapacity}
          disabled={busy}
          player={game.player}
          onPreviewOffer={handlePreviewOffer}
          onBuy={handleBuy}
          onBuyUpgrade={handleBuyUpgrade}
          onSell={handleSell}
          onSellJunk={handleSellJunk}
          onClose={() => setShopOpen(false)}
        />
      )}
      {mapOpen && <MapScreen game={game} explored={explored} boss={bossTarget} onClose={() => setMapOpen(false)} />}
      {travelOpen && game.waystone && (
        <TravelScreen waystone={game.waystone} currentFloor={game.floor} disabled={busy} onTravel={handleTravel} onClose={() => setTravelOpen(false)} />
      )}
      {inventoryOpen && (
        <InventoryScreen
          player={game.player}
          entries={game.inventory}
          capacity={game.inventoryCapacity}
          disabled={busy}
          onEquip={handleEquip}
          onUnequip={handleUnequip}
          onUse={handleUse}
          onAssignQuickSlot={handleAssignQuickSlot}
          onSpendPoint={handleSpendPoint}
          onDiscard={handleDiscard}
          onDiscardJunk={handleDiscardJunk}
          onLearn={handleLearn}
          onMark={handleMark}
          onPreview={handlePreview}
          onClose={() => setInventoryOpen(false)}
          portrait={
            viewMode === '3d' ? (
              <Suspense fallback={null}>
                <HeroPortrait3D player={game.player} />
              </Suspense>
            ) : undefined
          }
        />
      )}
      {game.isConquered && !victoryDismissed && (
        <VictoryScreen heroName={game.player.name} deaths={game.deaths} onKeepExploring={() => setVictoryDismissed(true)} onNewGame={() => exit()} />
      )}
      {game.isLost && !lostDismissed && (
        <HeroLostScreen heroName={game.player.name} floor={game.floor} level={game.player.level} onLookAround={() => setLostDismissed(true)} onNewGame={() => onExit()} />
      )}
    </main>
  )
}
