import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushExplored, layoutKey, remember, revealedTiles, visibleTiles } from './vision'

const room = [
  '##########',
  '#....#...#',
  '#....#...#',
  '#....+...#',
  '##.#######',
  '##.#######',
  '##.#######',
].map(row => row.replace('+', '.'))

describe('visibleTiles', () => {
  it('reveals the whole room the player stands in', () => {
    const visible = visibleTiles(room, 1, 1, 1)

    expect(visible(4, 3)).toBe(true)
    expect(visible(1, 3)).toBe(true)
  })

  it('does not see through walls', () => {
    const visible = visibleTiles(room, 1, 1, 10)

    expect(visible(7, 1)).toBe(false)
  })

  it('limits sight in a corridor to the radius', () => {
    const corridor = ['#####', '#...#', '#.###', '#.###', '#.###', '#.###', '#.###', '#####']
    const visible = visibleTiles(corridor, 1, 2, 3)

    expect(visible(1, 5)).toBe(true)
    expect(visible(1, 6)).toBe(false)
  })
})

describe('explored memory', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('keeps the same key when only obstacles or lava change', () => {
    const smashed = room.map(row => row.replace('....', '.o..'))

    expect(layoutKey('game', 3, smashed)).toBe(layoutKey('game', 3, room))
    expect(layoutKey('game', 4, room)).not.toBe(layoutKey('game', 3, room))
  })

  it('changes the key when the floor is generated again with other walls', () => {
    const rebuilt = room.map((row, y) => (y === 2 ? '#.##.#...#' : row))

    expect(layoutKey('game', 3, rebuilt)).not.toBe(layoutKey('game', 3, room))
  })

  it('remembers explored tiles across page loads', () => {
    const storage = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => void storage.set(key, value),
      removeItem: (key: string) => void storage.delete(key),
      key: () => null,
      length: 0,
    })

    const key = layoutKey('saved', 1, room)
    remember(key, room, (x, y) => x === 2 && y === 1)
    for (let other = 0; other < 5; other++) remember(`other-${other}`, room, () => false)

    expect(remember(key, room, () => false).has('2,1')).toBe(true)
  })

  it('writes the explored map once per burst of steps instead of on every tile', () => {
    vi.useFakeTimers()
    const writes: string[] = []
    const storage = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => {
        writes.push(key)
        storage.set(key, value)
      },
      removeItem: (key: string) => void storage.delete(key),
      key: () => null,
      length: 0,
    })

    const key = layoutKey('walk', 2, room)
    for (let x = 1; x <= 8; x++) remember(key, room, (tileX, tileY) => tileX === x && tileY === 1)
    expect(writes).toEqual([])

    vi.advanceTimersByTime(2000)
    expect(writes.filter(written => written.endsWith(key))).toHaveLength(1)

    flushExplored()
    vi.useRealTimers()
  })
})

describe('revealedTiles', () => {
  const rooms = ['###########', '#...#.....#', '#.........#', '#...#.....#', '###########']

  it('reveals the whole room the hero stands in', () => {
    const revealed = revealedTiles(rooms, 1, 1)

    expect(revealed(3, 3)).toBe(true)
    expect(revealed(2, 2)).toBe(true)
  })

  it('keeps the next room dark until the hero walks into it', () => {
    const revealed = revealedTiles(rooms, 2, 2)

    expect(revealed(5, 2)).toBe(false)
    expect(revealed(7, 1)).toBe(false)
    expect(revealedTiles(rooms, 6, 2)(9, 3)).toBe(true)
  })

  it('lights only a short stretch of a corridor', () => {
    const corridor = ['############', '#..........#', '############']
    const revealed = revealedTiles(corridor, 1, 1)

    expect(revealed(3, 1)).toBe(true)
    expect(revealed(6, 1)).toBe(false)
  })
})

describe('rooms joined by a wide corridor', () => {
  it('treats a two-tile corridor as a corridor, not as part of the rooms', () => {
    const map = ['##########', '#....#...#', '#.......##', '#.......##', '#....#...#', '##########']
    const left = revealedTiles(map, 2, 2)

    expect(left(1, 4)).toBe(true)
    expect(left(8, 1)).toBe(false)
  })
})
