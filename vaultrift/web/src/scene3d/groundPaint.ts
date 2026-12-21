import { Box3, type BufferGeometry } from 'three'

export type Painter = (paint: PaintContext) => void

export interface PaintContext {
  color: CanvasRenderingContext2D
  glow: CanvasRenderingContext2D
  x: number
  y: number
  size: number
  random: () => number
  wallSides: { up: boolean; down: boolean; left: boolean; right: boolean }
  open: (x: number, y: number) => boolean
}

export interface GroundStyle {
  painter: Painter
  glows: boolean
  opacity: number
}

export function seeded(x: number, y: number, salt = 0): () => number {
  let state = (Math.imul(x + 1, 374761393) ^ Math.imul(y + 1, 668265263) ^ Math.imul(salt + 7, 2246822519)) >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let value = state
    value = Math.imul(value ^ (value >>> 15), value | 1)
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296
  }
}

function blob(context: CanvasRenderingContext2D, cx: number, cy: number, radius: number, color: string, alpha: number) {
  const gradient = context.createRadialGradient(cx, cy, 0, cx, cy, radius)
  gradient.addColorStop(0, rgba(color, alpha))
  gradient.addColorStop(0.6, rgba(color, alpha * 0.75))
  gradient.addColorStop(1, rgba(color, 0))
  context.fillStyle = gradient
  context.beginPath()
  context.arc(cx, cy, radius, 0, Math.PI * 2)
  context.fill()
}

function dots(paint: PaintContext, context: CanvasRenderingContext2D, count: number, color: string, alpha: number, radius: number) {
  const { x, y, size, random } = paint
  context.fillStyle = rgba(color, alpha)
  for (let index = 0; index < count; index++) {
    context.beginPath()
    context.arc((x + random()) * size, (y + random()) * size, radius * size * (0.5 + random()), 0, Math.PI * 2)
    context.fill()
  }
}

function strokes(paint: PaintContext, count: number, colors: string[], length: number, width: number) {
  const { color: context, x, y, size, random } = paint
  context.lineCap = 'round'
  for (let index = 0; index < count; index++) {
    const px = (x + random()) * size
    const py = (y + random()) * size
    const angle = -Math.PI / 2 + (random() - 0.5) * 1.2
    const reach = length * size * (0.5 + random() * 0.8)
    context.strokeStyle = rgba(colors[Math.floor(random() * colors.length)], 0.85)
    context.lineWidth = Math.max(1, width * size)
    context.beginPath()
    context.moveTo(px, py)
    context.lineTo(px + Math.cos(angle) * reach, py + Math.sin(angle) * reach)
    context.stroke()
  }
}

function crack(context: CanvasRenderingContext2D, paint: PaintContext, color: string, alpha: number, width: number, steps: number) {
  const { x, y, size, random } = paint
  let px = (x + random()) * size
  let py = (y + random()) * size
  let angle = random() * Math.PI * 2
  context.strokeStyle = rgba(color, alpha)
  context.lineWidth = Math.max(1, width * size)
  context.lineJoin = 'round'
  context.beginPath()
  context.moveTo(px, py)
  for (let step = 0; step < steps; step++) {
    angle += (random() - 0.5) * 1.4
    px += Math.cos(angle) * size * 0.18
    py += Math.sin(angle) * size * 0.18
    context.lineTo(px, py)
  }
  context.stroke()
}

function drifts(paint: PaintContext, color: string, alpha: number) {
  const { color: context, x, y, size, wallSides } = paint
  const depth = size * 0.42
  const left = x * size
  const top = y * size
  const right = left + size
  const bottom = top + size
  const bands: [boolean, number, number, number, number, number, number, number, number][] = [
    [wallSides.up, 0, top, 0, top + depth, left, top, size, depth],
    [wallSides.down, 0, bottom, 0, bottom - depth, left, bottom - depth, size, depth],
    [wallSides.left, left, 0, left + depth, 0, left, top, depth, size],
    [wallSides.right, right, 0, right - depth, 0, right - depth, top, depth, size],
  ]
  for (const [wall, fromX, fromY, toX, toY, rectX, rectY, width, height] of bands) {
    if (!wall) continue
    const gradient = context.createLinearGradient(fromX, fromY, toX, toY)
    gradient.addColorStop(0, rgba(color, alpha))
    gradient.addColorStop(1, rgba(color, 0))
    context.fillStyle = gradient
    context.fillRect(rectX, rectY, width, height)
  }
}

const painters: Record<string, GroundStyle> = {
  snow: {
    glows: false,
    opacity: 0.92,
    painter: paint => {
      const { color, x, y, size, random } = paint
      for (let index = 0; index < 4; index++) blob(color, (x + random()) * size, (y + random()) * size, size * (0.4 + random() * 0.5), '#f6faff', 0.4 + random() * 0.3)
      drifts(paint, '#ffffff', 0.95)
      if (random() < 0.35) blob(color, (x + random()) * size, (y + random()) * size, size * 0.3, '#bcd6f2', 0.35)
      dots(paint, color, 6, '#ffffff', 0.95, 0.012)
    },
  },
  forest: {
    glows: false,
    opacity: 1,
    painter: paint => {
      const { color, x, y, size, random } = paint
      for (let index = 0; index < 3; index++) blob(color, (x + random()) * size, (y + random()) * size, size * (0.35 + random() * 0.45), random() < 0.5 ? '#3f6b2a' : '#557f30', 0.55)
      drifts(paint, '#2f5a22', 0.7)
      strokes(paint, 16, ['#6fa040', '#4f8a30', '#88b850'], 0.07, 0.016)
      if (random() < 0.4) dots(paint, color, 4, random() < 0.5 ? '#c8782a' : '#a05a22', 0.85, 0.03)
    },
  },
  desert: {
    glows: false,
    opacity: 1,
    painter: paint => {
      const { color, x, y, size, random } = paint
      for (let index = 0; index < 3; index++) blob(color, (x + random()) * size, (y + random()) * size, size * (0.5 + random() * 0.5), '#ecd09a', 0.6)
      drifts(paint, '#f2d8a2', 0.9)
      color.strokeStyle = rgba('#a8824a', 0.6)
      color.lineWidth = Math.max(1, size * 0.03)
      for (let ripple = 0; ripple < 3; ripple++) {
        const py = (y + 0.2 + ripple * 0.3 + random() * 0.1) * size
        color.beginPath()
        color.moveTo(x * size, py)
        color.bezierCurveTo((x + 0.33) * size, py - size * 0.08, (x + 0.66) * size, py + size * 0.08, (x + 1) * size, py)
        color.stroke()
      }
      dots(paint, color, 5, '#a8865a', 0.6, 0.012)
    },
  },
  volcano: {
    glows: true,
    opacity: 1,
    painter: paint => {
      const { color, glow, x, y, size, random } = paint
      for (let index = 0; index < 3; index++) blob(color, (x + random()) * size, (y + random()) * size, size * (0.4 + random() * 0.5), '#2a2220', 0.6)
      if (random() < 0.55) {
        crack(color, paint, '#1a0e08', 0.9, 0.05, 6)
        const again = seeded(x, y, 99)
        crack(glow, { ...paint, random: again }, '#ff6a1a', 1, 0.022, 6)
      }
      dots(paint, color, 5, '#5a5250', 0.7, 0.015)
    },
  },
  swamp: {
    glows: false,
    opacity: 1,
    painter: paint => {
      const { color, x, y, size, random } = paint
      for (let index = 0; index < 3; index++) blob(color, (x + random()) * size, (y + random()) * size, size * (0.4 + random() * 0.5), '#3a3a1e', 0.6)
      if (random() < 0.35) {
        const px = (x + 0.25 + random() * 0.5) * size
        const py = (y + 0.25 + random() * 0.5) * size
        blob(color, px, py, size * 0.35, '#1e2a1a', 0.85)
        blob(color, px - size * 0.08, py - size * 0.08, size * 0.1, '#9ab0a0', 0.4)
      }
      drifts(paint, '#4a6a2a', 0.7)
      strokes(paint, 10, ['#5a7a2a', '#6a8a3a'], 0.08, 0.016)
    },
  },
  fungal: {
    glows: true,
    opacity: 1,
    painter: paint => {
      const { color, glow, x, y, size, random } = paint
      for (let index = 0; index < 3; index++) blob(color, (x + random()) * size, (y + random()) * size, size * (0.4 + random() * 0.5), '#4a2a5a', 0.55)
      drifts(paint, '#6a3a7a', 0.7)
      dots(paint, glow, 5, random() < 0.5 ? '#7ae0ff' : '#ff8ae0', 0.9, 0.018)
      dots(paint, color, 4, '#c8a0e0', 0.6, 0.02)
    },
  },
  crypt: {
    glows: false,
    opacity: 0.9,
    painter: paint => {
      const { color, x, y, size, random } = paint
      for (let index = 0; index < 2; index++) blob(color, (x + random()) * size, (y + random()) * size, size * (0.4 + random() * 0.4), '#5a5048', 0.35)
      drifts(paint, '#3a3430', 0.55)
      if (random() < 0.4) crack(color, paint, '#2a2420', 0.7, 0.025, 5)
      if (random() < 0.12) dots(paint, color, 3, '#ece4d0', 0.9, 0.025)
    },
  },
  castle: {
    glows: false,
    opacity: 1,
    painter: paint => {
      const { color, x, y, size, random, open } = paint
      if (open(x + 1, y) && open(x - 1, y) && open(x, y + 1) && open(x, y - 1) && ((x + y * 3) % 7 === 0 || random() < 0.1)) {
        const inset = size * 0.12
        color.fillStyle = rgba('#7a1a22', 0.9)
        color.fillRect(x * size + inset, y * size + inset, size - inset * 2, size - inset * 2)
        color.strokeStyle = rgba('#d8a040', 0.9)
        color.lineWidth = Math.max(1, size * 0.035)
        color.strokeRect(x * size + inset * 1.6, y * size + inset * 1.6, size - inset * 3.2, size - inset * 3.2)
      } else {
        blob(color, (x + random()) * size, (y + random()) * size, size * 0.5, '#4a4440', 0.25)
        if (random() < 0.3) strokes(paint, 6, ['#c8a860', '#b89850'], 0.06, 0.012)
      }
      drifts(paint, '#2a2630', 0.45)
    },
  },
  ruins: {
    glows: true,
    opacity: 1,
    painter: paint => {
      const { color, glow, x, y, size, random } = paint
      for (let index = 0; index < 3; index++) blob(color, (x + random()) * size, (y + random()) * size, size * (0.4 + random() * 0.4), '#2a5a52', 0.5)
      drifts(paint, '#1f4a40', 0.7)
      if (random() < 0.3) blob(color, (x + 0.5) * size, (y + 0.5) * size, size * 0.35, '#1a3a48', 0.7)
      if (random() < 0.25) dots(paint, glow, 3, '#9af0d0', 0.8, 0.012)
    },
  },
  mines: {
    glows: true,
    opacity: 1,
    painter: paint => {
      const { color, glow, x, y, size, random } = paint
      for (let index = 0; index < 2; index++) blob(color, (x + random()) * size, (y + random()) * size, size * (0.4 + random() * 0.4), '#3a3430', 0.45)
      drifts(paint, '#2a2624', 0.55)
      dots(paint, color, 14, '#6a6058', 0.85, 0.018)
      if (random() < 0.25) dots(paint, glow, 3, '#7ae8ff', 0.95, 0.014)
    },
  },
  sky: {
    glows: true,
    opacity: 0.95,
    painter: paint => {
      const { color, glow, x, y, size, random } = paint
      blob(color, (x + random()) * size, (y + random()) * size, size * (0.5 + random() * 0.4), '#fff8ec', 0.35)
      if (random() < 0.6) crack(color, paint, '#c89a3a', 0.75, 0.018, 7)
      if (random() < 0.3) crack(glow, { ...paint, random: seeded(x, y, 41) }, '#ffd870', 0.7, 0.012, 6)
      drifts(paint, '#ffffff', 0.85)
    },
  },
  rift: {
    glows: true,
    opacity: 1,
    painter: paint => {
      const { color, glow, x, y, size, random } = paint
      blob(color, (x + random()) * size, (y + random()) * size, size * 0.6, '#1a0a2a', 0.55)
      if (random() < 0.5) crack(glow, paint, '#b07aff', 0.9, 0.02, 7)
    },
  },
}

export function groundStyle(biome: string | undefined): GroundStyle | undefined {
  return painters[biome ?? '']
}

export function rgba(hex: string, alpha: number): string {
  const value = parseInt(hex.slice(1), 16)
  return `rgba(${(value >> 16) & 255},${(value >> 8) & 255},${value & 255},${Math.max(0, Math.min(1, alpha))})`
}

export function pixelsPerTile(columns: number, rows: number, limit = 2048, best = 40): number {
  return Math.max(8, Math.min(best, Math.floor(limit / Math.max(1, columns, rows))))
}

export function topOf(geometry: BufferGeometry | undefined, fallback: number): number {
  if (!geometry) return fallback
  geometry.computeBoundingBox()
  return (geometry.boundingBox ?? new Box3()).max.y
}

export function depthOf(geometry: BufferGeometry | undefined, fallback: number): number {
  if (!geometry) return fallback
  geometry.computeBoundingBox()
  const box = geometry.boundingBox
  return box ? Math.max(0.2, box.max.z - box.min.z) : fallback
}
