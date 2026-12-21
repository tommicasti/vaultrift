import { describe, expect, it } from 'vitest'
import { biomeProps, propGeometry, scatterProps, type PropKind, type PropRule } from './groundProps'
import { biomeIds, cell } from './models'

const room = ['#####', '#...#', '#.L.#', '#...#', '#####']
const grass: PropRule = { kind: 'grass', perTile: 2, scale: [0.5, 1], tints: ['#00ff00'] }

describe('groundProps', () => {
  it('gives every biome something to stand on the floor', () => {
    for (const biome of biomeIds) expect(biomeProps[biome]?.length, biome).toBeGreaterThan(0)
  })

  it('never puts a prop on walls, lava, the stairs hole or a blocked tile', () => {
    const placed = scatterProps(room, grass, 1, 1, { x: 1, y: 1 }, new Set(['3,3']))
    const tiles = new Set(placed.map(prop => `${Math.round(prop.x / cell)},${Math.round(prop.z / cell)}`))

    expect(placed.length).toBeGreaterThan(0)
    for (const tile of ['1,1', '2,2', '3,3', '0,0']) expect(tiles.has(tile)).toBe(false)
  })

  it('scatters the same floor the same way every time', () => {
    expect(scatterProps(room, grass, 4, 1)).toEqual(scatterProps(room, grass, 4, 1))
  })

  it('thins props out on weaker devices', () => {
    expect(scatterProps(room, grass, 4, 0.5).length).toBeLessThan(scatterProps(room, grass, 4, 1).length)
  })

  it('keeps wall props against the walls', () => {
    const open = ['#######', '#.....#', '#.....#', '#.....#', '#.....#', '#.....#', '#######']
    const drifts = scatterProps(open, { ...grass, nearWall: true }, 2, 1)

    expect(drifts.every(prop => prop.x / cell !== 3 || prop.z / cell !== 3)).toBe(true)
    expect(drifts.some(prop => Math.abs(prop.x / cell - 3) < 0.5 && Math.abs(prop.z / cell - 3) < 0.5)).toBe(false)
  })

  it('builds a coloured shape for every kind of prop', () => {
    const kinds = new Set<PropKind>(Object.values(biomeProps).flatMap(rules => rules.map(rule => rule.kind)))
    for (const kind of kinds) {
      const geometry = propGeometry(kind)
      expect(geometry.getAttribute('position').count, kind).toBeGreaterThan(0)
      expect(geometry.getAttribute('color'), kind).toBeDefined()
      geometry.dispose()
    }
  })
})
