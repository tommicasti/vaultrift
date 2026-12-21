import type { Machine } from './hitchLog'

let gpu: string | null = null

function gpuName(): string {
  if (gpu !== null) return gpu
  try {
    const context = document.createElement('canvas').getContext('webgl2') ?? document.createElement('canvas').getContext('webgl')
    const debug = context?.getExtension('WEBGL_debug_renderer_info')
    gpu = context ? String(debug ? context.getParameter(debug.UNMASKED_RENDERER_WEBGL) : context.getParameter(context.RENDERER)) : 'no WebGL'
  } catch {
    gpu = 'unknown'
  }
  return gpu
}

export function machineOf(view: string): Machine {
  return {
    gpu: gpuName(),
    agent: navigator.userAgent,
    pixelRatio: window.devicePixelRatio,
    width: window.innerWidth,
    height: window.innerHeight,
    view,
  }
}
