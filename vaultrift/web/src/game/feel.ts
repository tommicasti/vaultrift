export const feel = {
  hitStopMs: 55,
  criticalStopMs: 110,
  killStopMs: 90,
  bossKillStopMs: 160,
  hitKick: 0.06,
  criticalKick: 0.22,
  killKick: 0.12,
  bossKillKick: 0.6,
  popupMinScale: 0.9,
  popupMaxScale: 1.7,
  popupCriticalBoost: 1.2,
  popupDriftPx: 22,
} as const

export function popupScale(amount: number, maxHealth: number, critical = false): number {
  const share = maxHealth > 0 ? Math.max(0, amount) / maxHealth : 0
  const base = feel.popupMinScale + Math.min(1, share * 2) * (feel.popupMaxScale - feel.popupMinScale)
  return Math.round(Math.min(feel.popupMaxScale * feel.popupCriticalBoost, base * (critical ? feel.popupCriticalBoost : 1)) * 100) / 100
}

export function popupDrift(random: () => number = Math.random): number {
  return Math.round((random() * 2 - 1) * feel.popupDriftPx)
}
