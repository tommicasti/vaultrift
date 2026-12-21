import { useFrame, useThree } from '@react-three/fiber'
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { PerspectiveCamera, Vector3, type Group } from 'three'

interface SceneLabelProps {
  position: [number, number, number]
  center?: boolean
  zIndexRange?: [number, number]
  className?: string
  drop?: number
  children: ReactNode
}

const world = new Vector3()
const view = new Vector3()

export function SceneLabel({ position, center = false, zIndexRange = [20, 0], className, drop = 0, children }: SceneLabelProps) {
  const group = useRef<Group>(null)
  const element = useRef<HTMLDivElement | null>(null)
  const root = useRef<Root | null>(null)
  const placed = useRef('')
  const gl = useThree(state => state.gl)

  useLayoutEffect(() => {
    const host = document.createElement('div')
    host.style.cssText = 'position:absolute;top:0;left:0;pointer-events:none;display:none;'
    gl.domElement.parentNode?.appendChild(host)
    const current = createRoot(host)
    element.current = host
    root.current = current
    placed.current = ''

    return () => {
      element.current = null
      root.current = null
      host.style.display = 'none'
      setTimeout(() => {
        current.unmount()
        host.remove()
      })
    }
  }, [gl])

  useLayoutEffect(() => {
    root.current?.render(
      <div className={className} style={{ position: 'absolute', transform: center ? 'translate3d(-50%,-50%,0)' : 'none' }}>
        {children}
      </div>
    )
  })

  useFrame(({ camera, size }) => {
    const host = element.current

    if (!group.current || !host)
      return

    group.current.getWorldPosition(world)
    view.copy(world).applyMatrix4(camera.matrixWorldInverse)

    if (view.z >= 0) {
      host.style.display = 'none'
      placed.current = ''
      return
    }

    world.project(camera)
    const x = Math.round(((world.x + 1) * size.width) / 2)
    const unit = drop > 0 && camera instanceof PerspectiveCamera ? size.height / ((2 * Math.tan((camera.fov * Math.PI) / 360) * -view.z) / camera.zoom) : 0
    const y = Math.round(((1 - world.y) * size.height) / 2 + drop * unit)
    const [far, near] = zIndexRange
    const depth = camera instanceof PerspectiveCamera ? (-view.z - camera.near) / (camera.far - camera.near) : 0
    const zIndex = Math.round(far + (near - far) * Math.min(Math.max(depth, 0), 1))
    const key = `${x},${y},${zIndex}`

    if (key === placed.current)
      return

    placed.current = key
    host.style.transform = `translate3d(${x}px,${y}px,0)`
    host.style.zIndex = String(zIndex)
    host.style.display = ''
  })

  return <group ref={group} position={position} />
}
