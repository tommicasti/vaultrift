import { useThree } from '@react-three/fiber'
import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { Group, InstancedMesh, Object3D } from 'three'
import { paintedTarget } from './paintedTarget'
import { ZoneReady } from './zoneReady'
import { noteMoment } from './hitchLog'

export const warmUpLimitMs = 2500

function freezeInstances(root: Object3D) {
  root.traverse(object => {
    if ((object as InstancedMesh).isInstancedMesh && object.matrixAutoUpdate) {
      object.updateMatrix()
      object.matrixAutoUpdate = false
    }
  })
}

export function StaticGroup({ x, z, children }: { x: number; z: number; children: ReactNode }) {
  const group = useRef<Group>(null)
  const gl = useThree(state => state.gl)
  const camera = useThree(state => state.camera)
  const scene = useThree(state => state.scene)
  const [built, setBuilt] = useState(false)
  const markBuilt = useCallback(() => setBuilt(true), [])

  useLayoutEffect(() => {
    const root = group.current
    if (!root) return
    root.visible = false
    const limit = setTimeout(() => {
      root.visible = true
      noteMoment('zone shown late')
    }, warmUpLimitMs)
    return () => clearTimeout(limit)
  }, [])

  useLayoutEffect(() => {
    const root = group.current
    if (!root || !built) return
    let alive = true
    freezeInstances(root)
    root.updateMatrixWorld(true)
    const frame = requestAnimationFrame(() => {
      if (!alive) return
      const previous = gl.getRenderTarget()
      gl.setRenderTarget(paintedTarget())
      const ready = gl.compileAsync(root, camera, scene)
      gl.setRenderTarget(previous)
      ready
        .catch(() => undefined)
        .finally(() => {
          if (!alive) return
          root.visible = true
          noteMoment('zone shown')
        })
    })
    return () => {
      alive = false
      cancelAnimationFrame(frame)
    }
  }, [built, gl, camera, scene])

  useLayoutEffect(() => {
    const root = group.current
    if (!root) return
    root.position.set(x, 0, z)
    root.updateMatrix()
    root.matrixAutoUpdate = false
    freezeInstances(root)
    root.updateMatrixWorld(true)
  }, [x, z])

  return (
    <group ref={group}>
      <ZoneReady.Provider value={markBuilt}>{children}</ZoneReady.Provider>
    </group>
  )
}
