import { useEffect, useState } from 'react'
import { playSound } from '../game/sounds'
import { defaultSettings, onSettings, sensitivityRange, settings, updateSettings, type Settings } from '../game/settings'
import { kick } from '../game/shake'

interface SliderProps {
  label: string
  value: number
  min: number
  max: number
  step: number
  shown: string
  onChange: (value: number) => void
  onRelease?: () => void
}

function Slider({ label, value, min, max, step, shown, onChange, onRelease }: SliderProps) {
  return (
    <label className="settings-row">
      <span className="settings-label">{label}</span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={event => onChange(Number(event.target.value))}
        onPointerUp={onRelease}
        onKeyUp={onRelease}
      />
      <span className="settings-value">{shown}</span>
    </label>
  )
}

const percent = (value: number) => `${Math.round(value * 100)}%`

export function SettingsPanel({ onClose }: { onClose: () => void }) {
  const [chosen, setChosen] = useState<Settings>(settings)

  useEffect(() => onSettings(setChosen), [])

  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [onClose])

  return (
    <div className="settings-panel" role="dialog" aria-label="Settings" onPointerDown={event => event.stopPropagation()} onKeyDown={event => {
        event.stopPropagation()
        if (event.key === 'Escape') onClose()
      }}
    >
      <div className="settings-head">
        <strong>Settings</strong>
        <button className="settings-close" onClick={onClose} aria-label="Close settings">
          ✕
        </button>
      </div>
      <p className="settings-group">Sound</p>
      <Slider label="Master" value={chosen.master} min={0} max={1} step={0.05} shown={percent(chosen.master)} onChange={master => updateSettings({ master })} onRelease={() => playSound('hit')} />
      <Slider label="Effects" value={chosen.effects} min={0} max={1} step={0.05} shown={percent(chosen.effects)} onChange={effects => updateSettings({ effects })} onRelease={() => playSound('hit')} />
      <Slider label="Ambience" value={chosen.ambience} min={0} max={1} step={0.05} shown={percent(chosen.ambience)} onChange={ambience => updateSettings({ ambience })} />
      <p className="settings-group">Camera</p>
      <Slider
        label="Look speed"
        value={chosen.sensitivity}
        min={sensitivityRange.min}
        max={sensitivityRange.max}
        step={0.05}
        shown={`${chosen.sensitivity.toFixed(2)}×`}
        onChange={sensitivity => updateSettings({ sensitivity })}
      />
      <label className="settings-row settings-check">
        <span className="settings-label">Invert vertical look</span>
        <input type="checkbox" checked={chosen.invertY} onChange={event => updateSettings({ invertY: event.target.checked })} />
      </label>
      <Slider label="Screen shake" value={chosen.shake} min={0} max={1.5} step={0.05} shown={chosen.shake === 0 ? 'Off' : percent(chosen.shake)} onChange={shake => updateSettings({ shake })} onRelease={() => kick(0.35)} />
      <p className="settings-group">Display</p>
      <label className="settings-row settings-check">
        <span className="settings-label">Show performance (F3)</span>
        <input type="checkbox" checked={chosen.stats} onChange={event => updateSettings({ stats: event.target.checked })} />
      </label>
      <button className="settings-reset" onClick={() => updateSettings(defaultSettings)}>
        Reset to defaults
      </button>
    </div>
  )
}
