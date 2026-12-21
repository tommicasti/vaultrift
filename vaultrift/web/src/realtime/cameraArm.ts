export interface Point3 {
  x: number
  y: number
  z: number
}

export const wallTop = 2.9
export const armProbe = 0.7
export const armShortest = 3
export const armGrowRate = 3
export const leadCells = 0.8
export const leadRate = 3.5

export function armLength(from: Point3, to: Point3, solidTop: (tileX: number, tileY: number) => number, cellSize: number): number {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const dz = to.z - from.z
  const full = Math.hypot(dx, dy, dz)
  if (full <= armShortest) return full
  const steps = Math.ceil(full / (cellSize * 0.25))
  for (let step = 1; step <= steps; step++) {
    const share = step / steps
    const x = from.x + dx * share
    const y = from.y + dy * share
    const z = from.z + dz * share
    const top = solidTop(Math.round(x / cellSize), Math.round(z / cellSize))
    if (top > 0 && y - armProbe < top) return Math.max(armShortest, full * share - cellSize * 0.5 - armProbe)
  }
  return full
}

export function easeArm(current: number, wanted: number, seconds: number): number {
  if (wanted <= current) return wanted
  return current + (wanted - current) * (1 - Math.exp(-armGrowRate * Math.max(0, seconds)))
}

export function easeLead(current: { x: number; y: number }, moving: boolean, facing: number | undefined, seconds: number): { x: number; y: number } {
  const goal = moving && facing !== undefined ? { x: Math.sin(facing) * leadCells, y: Math.cos(facing) * leadCells } : { x: 0, y: 0 }
  const share = 1 - Math.exp(-leadRate * Math.max(0, seconds))
  return { x: current.x + (goal.x - current.x) * share, y: current.y + (goal.y - current.y) * share }
}

export function wallsOf(map: readonly string[]): (tileX: number, tileY: number) => number {
  return (tileX, tileY) => (map[tileY]?.[tileX] === '#' ? wallTop : 0)
}
