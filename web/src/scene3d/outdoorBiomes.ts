export const outdoorBiomeIds: Record<string, string> = { f: 'forest', s: 'swamp', n: 'snow', c: 'castle', d: 'desert', v: 'volcano' }

export function outdoorBiomeAt(biomes: readonly string[], x: number, y: number): string {
  return outdoorBiomeIds[biomes[Math.round(y)]?.[Math.round(x)] ?? 'f'] ?? 'forest'
}
