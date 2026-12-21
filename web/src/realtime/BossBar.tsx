import type { LiveMonster } from './types'

export function BossBar({ boss }: { boss: LiveMonster }) {
  const share = Math.max(0, Math.min(1, boss.health / Math.max(1, boss.maxHealth)))

  return (
    <div className={`boss-bar${boss.enraged ? ' enraged' : ''}`} role="status" aria-label={`${boss.name} health`}>
      <div className="boss-bar-name">
        <strong>{boss.name}</strong>
        {boss.enraged && <span className="boss-bar-rage">Enraged</span>}
      </div>
      <div className="boss-bar-track">
        <div className="boss-bar-fill" style={{ width: `${share * 100}%` }} />
        <div className="boss-bar-half" />
      </div>
    </div>
  )
}
