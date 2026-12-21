export const nearbyBase = 100_000_000

export function isNearby(id: number): boolean {
  return id < 0
}

export function nearbyId(dx: number, dy: number, id: number): number {
  return -(((dy + 1) * 3 + dx + 2) * nearbyBase + id)
}

export function nearbyOrigin(id: number): { dx: number; dy: number; id: number } {
  if (id >= 0) return { dx: 0, dy: 0, id }
  const value = -id
  const slot = Math.floor(value / nearbyBase) - 1
  return { dx: (slot % 3) - 1, dy: Math.floor(slot / 3) - 1, id: value % nearbyBase }
}

export function remapNearby(id: number, stepX: number, stepY: number): number | null {
  const origin = nearbyOrigin(id)
  const dx = origin.dx - stepX
  const dy = origin.dy - stepY
  if (Math.abs(dx) > 1 || Math.abs(dy) > 1) return null
  return dx === 0 && dy === 0 ? origin.id : nearbyId(dx, dy, origin.id)
}
