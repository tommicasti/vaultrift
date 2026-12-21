import natureUrl from '../assets/cutouts/nature.webp'
import natureFrames from '../assets/cutouts/nature.json'
import type { CutoutFrame } from './Cutouts'

export interface CutoutLook {
  frame: string
  height: number
  sway: number
}

export interface BiomeCutouts {
  scatter: CutoutLook[]
  grass: CutoutLook[]
}

export const cutoutAtlas = { url: natureUrl, frames: natureFrames as Record<string, CutoutFrame> }

const look = (frame: string, height: number, sway = 0): CutoutLook => ({ frame, height, sway })

export const biomeCutouts: Record<string, BiomeCutouts | undefined> = {
  f: {
    scatter: [look('f-bush', 1.5, 0.04), look('g-flowers', 0.5, 0.06), look('g-toadstool', 0.55), look('g-fern', 0.8, 0.06), look('g-stump', 0.8)],
    grass: [look('g-grass', 0.9, 0.08)],
  },
  s: {
    scatter: [look('s-reeds', 1.4, 0.07), look('g-reeds', 1.3, 0.07), look('g-fern', 0.8, 0.06), look('g-toadstool', 0.5)],
    grass: [look('g-grass', 0.9, 0.08)],
  },
  n: {
    scatter: [],
    grass: [],
  },
  c: {
    scatter: [look('c-blocks', 0.9), look('c-lamp', 2.6), look('g-grass', 0.8, 0.08)],
    grass: [look('g-grass', 0.8, 0.08)],
  },
  d: {
    scatter: [look('d-barrel', 1.0), look('d-skull', 0.6)],
    grass: [],
  },
  v: {
    scatter: [],
    grass: [],
  },
}
