export interface SkyPalette {
  zenith: string
  horizon: string
  sun: string
  cloud: string
  shade: string
}

export const skyColors: Record<'day' | 'night' | 'cold' | 'ash', SkyPalette> = {
  day: { zenith: '#86b8e0', horizon: '#ffdcae', sun: '#fff6dc', cloud: '#fffaf0', shade: '#c8b4e0' },
  night: { zenith: '#0b0c24', horizon: '#3a2f62', sun: '#c8d4ff', cloud: '#4a4670', shade: '#221c40' },
  cold: { zenith: '#8ab4e4', horizon: '#e2e6f6', sun: '#ffffff', cloud: '#ffffff', shade: '#b8bce0' },
  ash: { zenith: '#5a3a52', horizon: '#e0906a', sun: '#ffcf8a', cloud: '#a88080', shade: '#5a3a4a' },
}

export function moodOf(biome: string, night: boolean): keyof typeof skyColors {
  if (night) return 'night'
  if (biome === 'snow') return 'cold'
  if (biome === 'volcano') return 'ash'
  return 'day'
}
