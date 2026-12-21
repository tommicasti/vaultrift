import { describe, expect, it, vi } from 'vitest'
import { BoxGeometry, Group, Mesh, MeshBasicMaterial } from 'three'
import { builtOnce, disposeGeometries, sharedModel } from './modelCache'

const crate = () => {
  const group = new Group()
  group.add(new Mesh(new BoxGeometry(), new MeshBasicMaterial()))
  return group
}

describe('model cache', () => {
  it('builds each model once and hands out copies that share the geometry', () => {
    const build = vi.fn(crate)
    const first = sharedModel('crate', build)
    const second = sharedModel('crate', build)

    expect(build).toHaveBeenCalledTimes(1)
    expect(first).not.toBe(second)
    expect((first.children[0] as Mesh).geometry).toBe((second.children[0] as Mesh).geometry)
  })

  it('keeps one model per builder function', () => {
    const build = vi.fn(crate)
    expect(builtOnce(build)).toBe(builtOnce(build))
    expect(build).toHaveBeenCalledTimes(1)
  })

  it('releases every geometry of a model made for one use', () => {
    const model = crate()
    const geometry = (model.children[0] as Mesh).geometry
    const released = vi.fn()
    geometry.addEventListener('dispose', released)

    disposeGeometries(model)

    expect(released).toHaveBeenCalledTimes(1)
  })
})
