import { createContext, useContext, useEffect, useState } from 'react'

export const ZoneReady = createContext<(() => void) | null>(null)

export const zoneStages = 5

export function nextStage(stage: number, last: number): number {
  return Math.min(last, stage + 1)
}

export function useZoneStages(last = zoneStages): number {
  const ready = useContext(ZoneReady)
  const [stage, setStage] = useState(ready ? 0 : last)

  useEffect(() => {
    if (stage >= last) {
      ready?.()
      return
    }
    const frame = requestAnimationFrame(() => setStage(current => nextStage(current, last)))
    return () => cancelAnimationFrame(frame)
  }, [stage, last, ready])

  return stage
}
