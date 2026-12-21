import { describe, expect, it } from 'vitest'
import { BoxGeometry, Group, Mesh, MeshStandardMaterial } from 'three'
import { kitOf } from './kit'

describe('kitOf', () => {
  it('flattens a model once and gives every zone the same pieces', () => {
    const scene = new Group()
    const holder = new Group()
    holder.name = 'rock'
    holder.add(new Mesh(new BoxGeometry(), new MeshStandardMaterial()))
    scene.add(holder)

    const first = kitOf(scene)
    const second = kitOf(scene)

    expect(second).toBe(first)
    expect(first.rock.geometry).toBe(second.rock.geometry)
    expect(first.rock.geometry.getAttribute('position').count).toBeGreaterThan(0)
  })
})
