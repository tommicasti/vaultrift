import { useState } from 'react'
import { hapticsEnabled, hapticsSupported, setHapticsEnabled, tap } from '../game/haptics'
import { playSound, setSoundEnabled, soundEnabled } from '../game/sounds'
import { useFullscreen } from '../game/useFullscreen'

export function HeaderToggles() {
  const fullscreen = useFullscreen()
  const [vibration, setVibration] = useState(hapticsEnabled)
  const [sound, setSound] = useState(soundEnabled)
  const [tipOpen, setTipOpen] = useState(false)
  const touch = typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches

  function toggleVibration() {
    const next = !vibration
    setHapticsEnabled(next)
    setVibration(next)
    if (next) tap()
  }

  function toggleSound() {
    const next = !sound
    setSoundEnabled(next)
    setSound(next)
    if (next) playSound('hit')
  }

  return (
    <span className="header-toggles">
      <button className={sound ? 'icon-toggle on' : 'icon-toggle'} aria-pressed={sound} title={sound ? 'Sound on' : 'Sound off'} onClick={toggleSound}>
        <span aria-hidden="true">{sound ? '🔊' : '🔇'}</span>
        <span className="visually-hidden">Sound</span>
      </button>
      {touch && hapticsSupported() && (
        <button
          className={vibration ? 'icon-toggle on' : 'icon-toggle'}
          aria-pressed={vibration}
          title={vibration ? 'Vibration on' : 'Vibration off'}
          onClick={toggleVibration}
        >
          <span aria-hidden="true">{vibration ? '📳' : '📴'}</span>
          <span className="visually-hidden">Vibration</span>
        </button>
      )}
      {fullscreen.installHint && (
        <button className="icon-toggle" aria-expanded={tipOpen} title="Full screen" onClick={() => setTipOpen(open => !open)}>
          <span aria-hidden="true">⛶</span>
          <span className="visually-hidden">Full screen</span>
        </button>
      )}
      {tipOpen && (
        <span className="install-tip" role="note" onClick={() => setTipOpen(false)}>
          On iPhone, full screen comes from the home screen: tap Share, then Add to Home Screen, and open Vaultrift from the new icon.
        </span>
      )}
      {fullscreen.supported && (
        <button
          className="icon-toggle"
          aria-pressed={fullscreen.active}
          title={fullscreen.active ? 'Exit full screen' : 'Full screen'}
          onClick={() => void fullscreen.toggle()}
        >
          <span aria-hidden="true">{fullscreen.active ? '🗗' : '⛶'}</span>
          <span className="visually-hidden">{fullscreen.active ? 'Exit full screen' : 'Full screen'}</span>
        </button>
      )}
    </span>
  )
}
