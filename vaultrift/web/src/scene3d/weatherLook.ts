export type Weather = 'Clear' | 'Rain' | 'Snow' | 'Sandstorm' | 'Ashfall'

export interface Precipitation {
  count: number
  color: string
  size: number
  fall: number
  drift: number
  streak: number
  opacity: number
}

export interface WeatherLook {
  near: number
  far: number
  tint: string | null
  tintShare: number
  dim: number
  precipitation: Precipitation | null
  label: string
  icon: string
}

const looks: Record<Weather, WeatherLook> = {
  Clear: { near: 1, far: 1, tint: null, tintShare: 0, dim: 1, precipitation: null, label: 'Clear', icon: '' },
  Rain: {
    near: 0.6,
    far: 0.75,
    tint: '#8a96a6',
    tintShare: 0.35,
    dim: 0.82,
    precipitation: { count: 2200, color: '#e4ecf7', size: 0.12, fall: 26, drift: 2, streak: 2.6, opacity: 0.8 },
    label: 'Rain: fires without a roof go out',
    icon: '🌧',
  },
  Snow: {
    near: 0.5,
    far: 0.6,
    tint: '#e8eef5',
    tintShare: 0.45,
    dim: 0.95,
    precipitation: { count: 1200, color: '#ffffff', size: 0.35, fall: 2.2, drift: 1.4, streak: 0, opacity: 0.85 },
    label: 'Snowfall: fires without a roof go out',
    icon: '❄',
  },
  Sandstorm: {
    near: 0.2,
    far: 0.35,
    tint: '#d9b77a',
    tintShare: 0.7,
    dim: 0.85,
    precipitation: { count: 1600, color: '#e0c38a', size: 0.22, fall: 0.6, drift: 14, streak: 0.6, opacity: 0.6 },
    label: 'Sandstorm: you see less',
    icon: '🌪',
  },
  Ashfall: {
    near: 0.5,
    far: 0.6,
    tint: '#6b6060',
    tintShare: 0.45,
    dim: 0.8,
    precipitation: { count: 900, color: '#4a4444', size: 0.3, fall: 1.5, drift: 1, streak: 0, opacity: 0.8 },
    label: 'Ashfall',
    icon: '🌋',
  },
}

export function asWeather(value: string | null | undefined): Weather {
  return value && value in looks ? (value as Weather) : 'Clear'
}

export function weatherLook(value: string | null | undefined): WeatherLook {
  return looks[asWeather(value)]
}

export function mixColor(from: string, to: string | null, share: number): string {
  if (!to || share <= 0) return from
  const amount = Math.min(1, share)
  const channel = (hex: string, at: number) => parseInt(hex.slice(1 + at * 2, 3 + at * 2), 16)
  const mixed = [0, 1, 2].map(at => Math.round(channel(from, at) + (channel(to, at) - channel(from, at)) * amount))
  return `#${mixed.map(value => value.toString(16).padStart(2, '0')).join('')}`
}

export function wrap(value: number, size: number): number {
  const half = size / 2
  return ((((value + half) % size) + size) % size) - half
}
