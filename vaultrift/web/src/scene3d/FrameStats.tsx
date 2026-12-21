import { useFrame } from '@react-three/fiber'
import { useEffect, useRef, useState } from 'react'
import type { WebGLRenderer } from 'three'
import { addFrame, formatCount, openWindow, sampleMs, summarize, type FrameStats, type FrameWindow } from './frameStatsMath'

let latest: FrameStats | null = null

export function FrameStatsProbe() {
  const span = useRef<FrameWindow | null>(null)
  const renderer = useRef<WebGLRenderer | null>(null)

  useEffect(
    () => () => {
      if (renderer.current) renderer.current.info.autoReset = true
      latest = null
    },
    [],
  )

  useFrame(({ gl }) => {
    const now = performance.now()
    if (!span.current || renderer.current !== gl) {
      renderer.current = gl
      gl.info.autoReset = false
      gl.info.reset()
      span.current = openWindow(now)
      return
    }
    span.current = addFrame(span.current, now, gl.info.render.calls, gl.info.render.triangles)
    gl.info.reset()
    const stats = summarize(span.current, gl.info.memory)
    if (!stats) return
    latest = stats
    span.current = openWindow(now)
  })

  return null
}

export function FrameStatsOverlay() {
  const [stats, setStats] = useState<FrameStats | null>(null)

  useEffect(() => {
    const timer = setInterval(() => setStats(latest), sampleMs)
    return () => clearInterval(timer)
  }, [])

  return (
    <div className="frame-stats" aria-live="off">
      {stats ? (
        <>
          <span className={stats.fps < 30 ? 'frame-stats-low' : stats.fps < 50 ? 'frame-stats-mid' : 'frame-stats-good'}>{stats.fps} FPS</span>
          <span>
            {stats.ms} ms · worst {stats.worstMs} ms
          </span>
          <span>{stats.calls} draw calls</span>
          <span>{formatCount(stats.triangles)} triangles</span>
          <span>
            {stats.geometries} geometries · {stats.textures} textures
          </span>
        </>
      ) : (
        <span>Measuring…</span>
      )}
    </div>
  )
}
