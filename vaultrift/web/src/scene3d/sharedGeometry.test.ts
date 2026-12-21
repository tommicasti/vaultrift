import { describe, expect, it } from 'vitest'
import { shapes, sharedGeometry } from './sharedGeometry'
import { BoxGeometry } from 'three'

describe('shared geometry', () => {
  it('hands out the same geometry for the same shape and size', () => {
    expect(shapes.octa()).toBe(shapes.octa())
    expect(shapes.ring(1, 1.3, 24)).toBe(shapes.ring(1, 1.3, 24))
    expect(shapes.ring(1, 1.3, 24)).not.toBe(shapes.ring(1, 1.4, 24))
    expect(shapes.torus(0.06, 6, 32)).toBe(shapes.torus(0.06, 6, 32))
  })

  it('builds a keyed geometry only once', () => {
    let built = 0
    const make = () => {
      built++
      return new BoxGeometry()
    }
    sharedGeometry('test-box', make)
    sharedGeometry('test-box', make)
    expect(built).toBe(1)
  })
})
