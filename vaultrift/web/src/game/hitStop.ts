const longestMs = 160

let heldUntil = 0

export function hitStop(ms: number, now = performance.now()) {
  heldUntil = Math.max(heldUntil, now + Math.min(longestMs, Math.max(0, ms)))
}

export function isHeld(now = performance.now()): boolean {
  return now < heldUntil
}

export function releaseHitStop() {
  heldUntil = 0
}
