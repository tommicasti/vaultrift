import type { GameEvent } from '../api/types'

export type SoundName = 'swing' | 'hit' | 'crit' | 'miss' | 'block' | 'hurt' | 'kill' | 'arrow' | 'spell' | 'break' | 'coins' | 'level' | 'fall'

const storageKey = 'vaultrift.sound'
const masterVolume = 0.45
const minGapMs = 45

let enabled = readSetting()
let context: AudioContext | null = null
let master: GainNode | null = null
let noise: AudioBuffer | null = null
const lastPlayed = new Map<SoundName, number>()

function readSetting(): boolean {
  try {
    return localStorage.getItem(storageKey) !== 'off'
  } catch {
    return true
  }
}

export function soundEnabled(): boolean {
  return enabled
}

export function setSoundEnabled(value: boolean) {
  enabled = value

  try {
    localStorage.setItem(storageKey, value ? 'on' : 'off')
  } catch {
    return
  }
}

function audio(): { context: AudioContext; master: GainNode; noise: AudioBuffer } | null {
  if (typeof window === 'undefined') return null
  const Constructor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Constructor) return null

  if (!context) {
    try {
      context = new Constructor()
    } catch {
      return null
    }
    master = context.createGain()
    master.gain.value = masterVolume
    master.connect(context.destination)
    noise = context.createBuffer(1, Math.floor(context.sampleRate * 0.5), context.sampleRate)
    const samples = noise.getChannelData(0)
    for (let index = 0; index < samples.length; index++) samples[index] = Math.random() * 2 - 1
  }

  if (context.state === 'suspended') void context.resume().catch(() => undefined)
  return master && noise ? { context, master, noise } : null
}

interface Voice {
  context: AudioContext
  output: AudioNode
  at: number
}

function envelope(voice: Voice, peak: number, attack: number, decay: number): GainNode {
  const gain = voice.context.createGain()
  gain.gain.setValueAtTime(0.0001, voice.at)
  gain.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), voice.at + attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, voice.at + attack + decay)
  gain.connect(voice.output)
  return gain
}

function tone(voice: Voice, type: OscillatorType, from: number, to: number, peak: number, attack: number, decay: number, delay = 0) {
  const shifted = { ...voice, at: voice.at + delay }
  const oscillator = voice.context.createOscillator()
  oscillator.type = type
  oscillator.frequency.setValueAtTime(from, shifted.at)
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(to, 1), shifted.at + attack + decay)
  oscillator.connect(envelope(shifted, peak, attack, decay))
  oscillator.start(shifted.at)
  oscillator.stop(shifted.at + attack + decay + 0.02)
}

function hiss(voice: Voice, buffer: AudioBuffer, filter: BiquadFilterType, from: number, to: number, peak: number, attack: number, decay: number, delay = 0) {
  const shifted = { ...voice, at: voice.at + delay }
  const source = voice.context.createBufferSource()
  source.buffer = buffer
  const shape = voice.context.createBiquadFilter()
  shape.type = filter
  shape.Q.value = filter === 'bandpass' ? 1.4 : 0.7
  shape.frequency.setValueAtTime(from, shifted.at)
  shape.frequency.exponentialRampToValueAtTime(Math.max(to, 1), shifted.at + attack + decay)
  source.connect(shape)
  shape.connect(envelope(shifted, peak, attack, decay))
  source.start(shifted.at, Math.random() * 0.3)
  source.stop(shifted.at + attack + decay + 0.02)
}

export function playSound(name: SoundName, strength = 1) {
  if (!enabled) return
  const now = performance.now()
  if (now - (lastPlayed.get(name) ?? -Infinity) < minGapMs) return
  lastPlayed.set(name, now)

  const ready = audio()
  if (!ready) return

  const level = Math.min(1.4, Math.max(0.3, strength))
  const voice: Voice = { context: ready.context, output: ready.master, at: ready.context.currentTime + 0.005 }
  const buffer = ready.noise

  switch (name) {
    case 'swing':
      hiss(voice, buffer, 'bandpass', 900, 2600, 0.25 * level, 0.02, 0.12)
      break
    case 'hit':
      tone(voice, 'sine', 150, 55, 0.7 * level, 0.004, 0.14)
      hiss(voice, buffer, 'lowpass', 2400, 400, 0.45 * level, 0.002, 0.09)
      break
    case 'crit':
      tone(voice, 'sine', 180, 45, 0.85 * level, 0.004, 0.2)
      hiss(voice, buffer, 'lowpass', 4200, 500, 0.6 * level, 0.002, 0.13)
      tone(voice, 'square', 1400, 700, 0.12 * level, 0.002, 0.06)
      break
    case 'miss':
      hiss(voice, buffer, 'bandpass', 2200, 700, 0.18 * level, 0.03, 0.16)
      break
    case 'block':
      tone(voice, 'triangle', 980, 900, 0.32 * level, 0.002, 0.22)
      tone(voice, 'triangle', 1470, 1350, 0.18 * level, 0.002, 0.16)
      hiss(voice, buffer, 'highpass', 3000, 2000, 0.2 * level, 0.001, 0.05)
      break
    case 'hurt':
      tone(voice, 'sawtooth', 110, 40, 0.35 * level, 0.004, 0.2)
      tone(voice, 'sine', 90, 35, 0.8 * level, 0.004, 0.22)
      hiss(voice, buffer, 'lowpass', 900, 200, 0.4 * level, 0.003, 0.12)
      break
    case 'kill':
      tone(voice, 'sine', 160, 35, 0.8 * level, 0.004, 0.3)
      hiss(voice, buffer, 'bandpass', 1800, 200, 0.55 * level, 0.004, 0.26)
      hiss(voice, buffer, 'highpass', 2500, 1200, 0.25 * level, 0.002, 0.05, 0.05)
      break
    case 'arrow':
      tone(voice, 'triangle', 560, 260, 0.3 * level, 0.002, 0.12)
      hiss(voice, buffer, 'highpass', 3500, 5000, 0.15 * level, 0.01, 0.12)
      break
    case 'spell':
      tone(voice, 'sine', 300, 1200, 0.25 * level, 0.03, 0.28)
      tone(voice, 'triangle', 600, 2400, 0.1 * level, 0.03, 0.24, 0.02)
      hiss(voice, buffer, 'bandpass', 1200, 5000, 0.15 * level, 0.05, 0.25)
      break
    case 'break':
      hiss(voice, buffer, 'highpass', 1800, 900, 0.5 * level, 0.001, 0.07)
      hiss(voice, buffer, 'bandpass', 700, 250, 0.45 * level, 0.002, 0.18, 0.04)
      tone(voice, 'sine', 120, 50, 0.4 * level, 0.003, 0.15)
      break
    case 'coins':
      tone(voice, 'sine', 1800, 1750, 0.18 * level, 0.002, 0.12)
      tone(voice, 'sine', 2400, 2350, 0.15 * level, 0.002, 0.12, 0.06)
      tone(voice, 'sine', 3000, 2950, 0.12 * level, 0.002, 0.16, 0.12)
      break
    case 'level':
      tone(voice, 'triangle', 523, 523, 0.25, 0.01, 0.2)
      tone(voice, 'triangle', 659, 659, 0.25, 0.01, 0.2, 0.1)
      tone(voice, 'triangle', 784, 784, 0.25, 0.01, 0.2, 0.2)
      tone(voice, 'triangle', 1047, 1047, 0.28, 0.01, 0.4, 0.3)
      break
    case 'fall':
      tone(voice, 'sawtooth', 220, 40, 0.3, 0.01, 0.9)
      tone(voice, 'sine', 110, 30, 0.6, 0.01, 1)
      break
  }
}

export function soundsForTurn(events: GameEvent[]): SoundName[] {
  const sounds: SoundName[] = []

  for (const event of events) {
    switch (event.type) {
      case 'PlayerAttackedEnemy':
      case 'EnemyShocked':
        sounds.push(event.isDodged ? 'miss' : event.isBlocked ? 'block' : event.isCritical ? 'crit' : 'hit')
        break
      case 'PlayerAttackedNothing':
        sounds.push('swing')
        break
      case 'EnemyAttackedPlayer':
        sounds.push(event.isDodged ? 'miss' : event.isBlocked ? 'block' : 'hurt')
        break
      case 'PlayerScorched':
      case 'PlayerShardHit':
      case 'PlayerBlownAway':
        sounds.push('hurt')
        break
      case 'EnemyDefeated':
        sounds.push('kill')
        break
      case 'ArrowFlew':
        sounds.push('arrow')
        break
      case 'SpellCast':
        sounds.push('spell')
        break
      case 'ObstacleSmashed':
      case 'CrystalShattered':
        sounds.push('break')
        break
      case 'ChestOpened':
      case 'ItemBought':
      case 'ItemSold':
        sounds.push('coins')
        break
      case 'LeveledUp':
        sounds.push('level')
        break
      case 'PlayerDefeated':
        sounds.push('fall')
        break
    }
  }

  return [...new Set(sounds)]
}

export function playTurnSounds(events: GameEvent[]) {
  for (const sound of soundsForTurn(events)) playSound(sound)
}
