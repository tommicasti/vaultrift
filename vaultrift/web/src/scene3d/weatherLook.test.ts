import { describe, expect, it } from 'vitest'
import { asWeather, mixColor, weatherLook, wrap } from './weatherLook'

describe('weather look', () => {
  it('reads what the server sends and falls back to clear', () => {
    expect(asWeather('Rain')).toBe('Rain')
    expect(asWeather('Sandstorm')).toBe('Sandstorm')
    expect(asWeather('Hail')).toBe('Clear')
    expect(asWeather(null)).toBe('Clear')
    expect(weatherLook(undefined).precipitation).toBeNull()
  })

  it('closes the fog in, the sandstorm most of all', () => {
    for (const weather of ['Rain', 'Snow', 'Sandstorm', 'Ashfall']) {
      const look = weatherLook(weather)
      expect(look.far).toBeLessThan(1)
      expect(look.near).toBeLessThanOrEqual(look.far)
      expect(look.precipitation?.count).toBeGreaterThan(0)
    }
    expect(weatherLook('Sandstorm').far).toBeLessThan(weatherLook('Rain').far)
  })

  it('makes rain fall fast in streaks and snow drift slowly in flakes', () => {
    expect(weatherLook('Rain').precipitation!.fall).toBeGreaterThan(weatherLook('Snow').precipitation!.fall * 5)
    expect(weatherLook('Rain').precipitation!.streak).toBeGreaterThan(0)
    expect(weatherLook('Snow').precipitation!.streak).toBe(0)
    expect(weatherLook('Sandstorm').precipitation!.drift).toBeGreaterThan(weatherLook('Sandstorm').precipitation!.fall)
  })

  it('mixes the fog colour toward the weather tint', () => {
    expect(mixColor('#000000', '#ffffff', 0.5)).toBe('#808080')
    expect(mixColor('#102030', null, 0.5)).toBe('#102030')
    expect(mixColor('#102030', '#ffffff', 0)).toBe('#102030')
    expect(mixColor('#000000', '#ff0000', 2)).toBe('#ff0000')
  })

  it('wraps particles around the hero so the box never runs dry', () => {
    expect(wrap(0, 10)).toBe(0)
    expect(wrap(6, 10)).toBe(-4)
    expect(wrap(-6, 10)).toBe(4)
    expect(wrap(25, 10)).toBe(-5)
  })
})
