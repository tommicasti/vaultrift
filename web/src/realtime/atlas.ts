export const biomeColors: Record<string, string> = {
  f: '#4f7a35',
  s: '#55603c',
  n: '#dfe8f0',
  c: '#86837a',
  d: '#d8bb80',
  v: '#5a2a20',
  forest: '#4f7a35',
  swamp: '#55603c',
  snow: '#dfe8f0',
  castle: '#86837a',
  desert: '#d8bb80',
  volcano: '#8a3a20',
}

const symbolColors: Record<string, string> = {
  '#': '#2a2826',
  '~': '#3a6e8a',
  L: '#ff5a1a',
  F: '#ff8a2a',
  o: '#1e3018',
}

const atlasPrefix = 'vaultrift.atlas.'
const atlasPixels = 2
const maxAtlasWorlds = 4

export function tileColor(symbol: string, biome: string | undefined): string {
  return symbolColors[symbol] ?? biomeColors[biome ?? 'f'] ?? '#4f7a35'
}

export function paintZone(map: readonly string[], biomes: readonly string[], explored: ReadonlySet<string>): string | null {
  if (typeof document === 'undefined' || map.length === 0) return null
  const canvas = document.createElement('canvas')
  canvas.width = map[0].length * atlasPixels
  canvas.height = map.length * atlasPixels
  const context = canvas.getContext('2d')
  if (!context) return null

  map.forEach((row, y) => {
    for (let x = 0; x < row.length; x++) {
      if (!explored.has(`${x},${y}`)) continue
      context.fillStyle = tileColor(row[x], biomes[y]?.[x])
      context.fillRect(x * atlasPixels, y * atlasPixels, atlasPixels, atlasPixels)
    }
  })

  try {
    return canvas.toDataURL('image/png')
  } catch {
    return null
  }
}

export type Atlas = Record<number, string>

const cache = new Map<string, Atlas>()

export function atlasOf(worldId: string): Atlas {
  const known = cache.get(worldId)
  if (known) return known
  const loaded = loadAtlas(worldId)
  cache.set(worldId, loaded)
  return loaded
}

function loadAtlas(worldId: string): Atlas {
  const atlas: Atlas = {}
  try {
    localStorage.removeItem(atlasPrefix + worldId)
    const prefix = `${atlasPrefix}${worldId}.`
    for (let index = 0; index < localStorage.length; index++) {
      const key = localStorage.key(index)
      if (!key?.startsWith(prefix)) continue
      const picture = localStorage.getItem(key)
      if (picture) atlas[Number(key.slice(prefix.length))] = picture
    }
  } catch {
    return atlas
  }
  return atlas
}

export function storeZone(worldId: string, zone: number, picture: string): Atlas {
  const atlas = { ...atlasOf(worldId), [zone]: picture }
  cache.set(worldId, atlas)
  try {
    localStorage.setItem(`${atlasPrefix}${worldId}.${zone}`, picture)
    const worlds = [...new Set(Object.keys(localStorage).filter(key => key.startsWith(atlasPrefix)).map(key => key.slice(atlasPrefix.length).split('.')[0]))]
    if (worlds.length > maxAtlasWorlds)
      for (const world of worlds.filter(other => other !== worldId).slice(0, worlds.length - maxAtlasWorlds))
        Object.keys(localStorage)
          .filter(key => key.startsWith(`${atlasPrefix}${world}.`))
          .forEach(key => localStorage.removeItem(key))
  } catch {
    return atlas
  }
  return atlas
}
