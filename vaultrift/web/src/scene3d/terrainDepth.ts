import { cell } from './models'

let rows: string[] | null = null

export function setWadingMap(map: string[] | null) {
  rows = map
}

const wet = (x: number, y: number) => {
  const symbol = rows?.[y]?.[x]
  return symbol === '~' ? 1 : 0
}

export function wadingDepth(worldX: number, worldZ: number): number {
  if (!rows) return 0
  const fx = worldX / cell + 0.5
  const fy = worldZ / cell + 0.5
  const x0 = Math.floor(fx)
  const y0 = Math.floor(fy)
  const tx = fx - x0
  const ty = fy - y0
  const corner = (cx: number, cy: number) => (wet(cx - 1, cy - 1) + wet(cx, cy - 1) + wet(cx - 1, cy) + wet(cx, cy)) / 4
  const level =
    (corner(x0, y0) * (1 - tx) + corner(x0 + 1, y0) * tx) * (1 - ty) + (corner(x0, y0 + 1) * (1 - tx) + corner(x0 + 1, y0 + 1) * tx) * ty
  const depth = Math.min(1, Math.max(0, (level - 0.2) / 0.5))
  const deep = Math.min(1, Math.max(0, (level - 0.85) / 0.15))
  return depth * depth * (3 - 2 * depth) * 1.05 + deep * (0.75 + Math.sin(performance.now() / 420) * 0.08)
}
