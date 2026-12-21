import { useFrame } from '@react-three/fiber'
import { useEffect, useRef, useState } from 'react'
import type { WebGLRenderer } from 'three'
import { addFrame, formatCount, openWindow, sampleMs, summarize, type FrameStats, type FrameWindow } from './frameStatsMath'
import { clearHitches, countFrame, hitchReport, hitchSummary, FrameTimes, isHitch, noteLongTask, recordHitch } from './hitchLog'
import { machineOf } from './machine'

let latest: FrameStats | null = null

export function FrameStatsProbe() {
  const span = useRef<FrameWindow | null>(null)
  const renderer = useRef<WebGLRenderer | null>(null)
  const previous = useRef<{ at: number; programs: number; geometries: number; textures: number } | null>(null)
  const times = useRef(new FrameTimes())

  useEffect(() => {
    if (typeof PerformanceObserver === 'undefined' || !PerformanceObserver.supportedEntryTypes?.includes('longtask')) return
    const observer = new PerformanceObserver(list => {
      for (const entry of list.getEntries()) noteLongTask(entry.startTime, entry.duration)
    })
    observer.observe({ type: 'longtask', buffered: false })
    return () => observer.disconnect()
  }, [])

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
    countFrame(now)
    const programs = gl.info.programs?.length ?? 0
    const before = previous.current
    if (before) {
      const ms = now - before.at
      const typical = times.current.typical()
      if (typical > 0 && isHitch(ms, typical))
        recordHitch({
          at: now,
          ms,
          typicalMs: typical,
          programs: programs - before.programs,
          geometries: gl.info.memory.geometries - before.geometries,
          textures: gl.info.memory.textures - before.textures,
          calls: gl.info.render.calls,
          triangles: gl.info.render.triangles,
        })
      times.current.add(ms)
    }
    previous.current = { at: now, programs, geometries: gl.info.memory.geometries, textures: gl.info.memory.textures }
    gl.info.reset()
    const stats = summarize(span.current, gl.info.memory)
    if (!stats) return
    latest = stats
    span.current = openWindow(now)
  })

  return null
}

export function FrameStatsOverlay({ view }: { view: string }) {
  const [stats, setStats] = useState<FrameStats | null>(null)
  const [hitches, setHitches] = useState(hitchSummary)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    const timer = setInterval(() => {
      setStats(latest)
      setHitches(hitchSummary())
    }, sampleMs)
    return () => clearInterval(timer)
  }, [])

  const copy = () => {
    const report = hitchReport(machineOf(view))
    const done = () => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    }
    navigator.clipboard?.writeText(report).then(done, () => window.prompt('Copy this report', report))
  }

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
          <span className={hitches.count > 0 ? 'frame-stats-low' : undefined}>
            {hitches.count} hitches{hitches.count > 0 ? ` · worst ${Math.round(hitches.worstMs)} ms` : ''}
          </span>
          <span className="frame-stats-actions">
            <button type="button" onPointerDown={event => event.stopPropagation()} onClick={copy}>
              {copied ? 'Copied' : 'Copy report'}
            </button>
            <button
              type="button"
              onPointerDown={event => event.stopPropagation()}
              onClick={() => {
                clearHitches()
                setHitches(hitchSummary())
              }}
            >
              Reset
            </button>
          </span>
        </>
      ) : (
        <span>Measuring…</span>
      )}
    </div>
  )
}
