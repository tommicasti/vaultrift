import { describe, expect, it } from 'vitest'

const modules = Object.keys(import.meta.glob(['./**/*.{ts,tsx,js,jsx,json}', '!./**/*.d.ts']))

function clashes(paths: readonly string[]): string[][] {
  const byName = new Map<string, string[]>()
  for (const path of paths) {
    const key = path.replace(/\.(test\.)?(tsx?|jsx?|json)$/, (_, test: string | undefined) => (test ? '.test' : '')).toLowerCase()
    byName.set(key, [...(byName.get(key) ?? []), path])
  }
  return [...byName.values()].filter(group => group.length > 1)
}

describe('module names', () => {
  it('never differ only by case or extension, so imports resolve the same on Windows', () => {
    expect(modules.length).toBeGreaterThan(50)
    expect(clashes(modules)).toEqual([])
  })

  it('spots the clash that broke the game on Windows', () => {
    expect(clashes(['./scene3d/Atmosphere.tsx', './scene3d/atmosphere.ts', './scene3d/atmosphere.test.ts'])).toEqual([
      ['./scene3d/Atmosphere.tsx', './scene3d/atmosphere.ts'],
    ])
    expect(clashes(['./game/feel.ts', './game/feel.test.ts'])).toEqual([])
  })
})
