import type { WebGLRenderTarget } from 'three'

let active: WebGLRenderTarget | null = null

export function paintedTarget(): WebGLRenderTarget | null {
  return active
}

export function setPaintedTarget(target: WebGLRenderTarget): void {
  active = target
}

export function clearPaintedTarget(target: WebGLRenderTarget): void {
  if (active === target) active = null
}
