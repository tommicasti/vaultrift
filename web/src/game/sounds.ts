import type { GameEvent } from '../api/types'
import { onSettings, settings, sliderGain } from './settings'
import { duckAttackMs, duckFloor, duckHoldMs, duckReleaseMs, nextCallSeconds, vary, type Ambience, type CallKind, type Surface } from './soundscape'

export type SoundName = 'swing' | 'hit' | 'crit' | 'miss' | 'block' | 'hurt' | 'kill' | 'arrow' | 'spell' | 'break' | 'coins' | 'level' | 'fall'

const storageKey = 'vaultrift.sound'
const baseVolume = 0.45
const minGapMs = 45
const stepGapMs = 140
const stepLevel = 0.6
const bedFadeSeconds = 1.5
const bedNoiseSeconds = 4

let enabled = readSetting()
let context: AudioContext | null = null
let master: GainNode | null = null
let effects: GainNode | null = null
let ambienceLevel: GainNode | null = null
let ducking: GainNode | null = null
let noise: AudioBuffer | null = null
let bedNoise: AudioBuffer | null = null
const lastPlayed = new Map<SoundName | 'step', number>()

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
  applyLevels()
  refreshBed()

  try {
    localStorage.setItem(storageKey, value ? 'on' : 'off')
  } catch {
    return
  }
}

function applyLevels() {
  if (!context || !master || !effects || !ambienceLevel) return
  const chosen = settings()
  const now = context.currentTime
  master.gain.setTargetAtTime(enabled ? baseVolume * sliderGain(chosen.master) : 0, now, 0.04)
  effects.gain.setTargetAtTime(sliderGain(chosen.effects), now, 0.04)
  ambienceLevel.gain.setTargetAtTime(sliderGain(chosen.ambience), now, 0.04)
}

function whiteNoise(audioContext: AudioContext, seconds: number): AudioBuffer {
  const buffer = audioContext.createBuffer(1, Math.floor(audioContext.sampleRate * seconds), audioContext.sampleRate)
  const samples = buffer.getChannelData(0)
  for (let index = 0; index < samples.length; index++) samples[index] = Math.random() * 2 - 1
  return buffer
}

interface Mixer {
  context: AudioContext
  effects: GainNode
  ambience: GainNode
  noise: AudioBuffer
  bedNoise: AudioBuffer
}

function audio(): Mixer | null {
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
    master.gain.value = 0
    master.connect(context.destination)
    effects = context.createGain()
    effects.connect(master)
    ducking = context.createGain()
    ducking.connect(master)
    ambienceLevel = context.createGain()
    ambienceLevel.connect(ducking)
    noise = whiteNoise(context, 0.5)
    bedNoise = whiteNoise(context, bedNoiseSeconds)
    applyLevels()
    onSettings(applyLevels)
  }

  if (context.state === 'suspended') void context.resume().catch(() => undefined)
  return effects && ambienceLevel && noise && bedNoise ? { context, effects, ambience: ambienceLevel, noise, bedNoise } : null
}

interface Voice {
  context: AudioContext
  output: AudioNode
  at: number
  pitch: number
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
  oscillator.frequency.setValueAtTime(from * voice.pitch, shifted.at)
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(to * voice.pitch, 1), shifted.at + attack + decay)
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
  shape.frequency.setValueAtTime(from * voice.pitch, shifted.at)
  shape.frequency.exponentialRampToValueAtTime(Math.max(to * voice.pitch, 1), shifted.at + attack + decay)
  source.connect(shape)
  shape.connect(envelope(shifted, peak, attack, decay))
  source.start(shifted.at, Math.random() * Math.max(0, buffer.duration - attack - decay - 0.05))
  source.stop(shifted.at + attack + decay + 0.02)
}

export function playStep(surface: Surface, strength = 1) {
  if (!enabled) return
  const now = performance.now()
  if (now - (lastPlayed.get('step') ?? -Infinity) < stepGapMs) return
  lastPlayed.set('step', now)

  const ready = audio()
  if (!ready) return

  const variation = vary()
  const level = stepLevel * Math.min(1.2, Math.max(0.2, strength)) * variation.gain
  const voice: Voice = { context: ready.context, output: ready.effects, at: ready.context.currentTime + 0.005, pitch: variation.pitch }
  const buffer = ready.noise

  switch (surface) {
    case 'grass':
      hiss(voice, buffer, 'lowpass', 1800, 600, 0.2 * level, 0.005, 0.09)
      hiss(voice, buffer, 'highpass', 3500, 2500, 0.05 * level, 0.002, 0.04)
      break
    case 'mud':
      tone(voice, 'sine', 95, 60, 0.22 * level, 0.01, 0.12)
      hiss(voice, buffer, 'lowpass', 700, 200, 0.2 * level, 0.01, 0.14)
      break
    case 'snow':
      hiss(voice, buffer, 'bandpass', 2600, 1200, 0.22 * level, 0.004, 0.11)
      hiss(voice, buffer, 'highpass', 5000, 4000, 0.06 * level, 0.002, 0.06, 0.02)
      break
    case 'stone':
      tone(voice, 'triangle', 220, 150, 0.16 * level, 0.002, 0.05)
      hiss(voice, buffer, 'bandpass', 2000, 900, 0.12 * level, 0.001, 0.05)
      break
    case 'sand':
      hiss(voice, buffer, 'bandpass', 1400, 800, 0.15 * level, 0.01, 0.12)
      break
    case 'ash':
      hiss(voice, buffer, 'lowpass', 1100, 400, 0.17 * level, 0.006, 0.1)
      tone(voice, 'sine', 120, 80, 0.1 * level, 0.004, 0.08)
      break
    case 'water':
      hiss(voice, buffer, 'bandpass', 900, 2600, 0.22 * level, 0.01, 0.16)
      tone(voice, 'sine', 420, 220, 0.06 * level, 0.01, 0.1)
      break
    case 'wood':
      tone(voice, 'triangle', 160, 110, 0.24 * level, 0.002, 0.08)
      hiss(voice, buffer, 'lowpass', 1200, 500, 0.1 * level, 0.002, 0.06)
      break
  }
}

export function duckAmbience() {
  if (!context || !ducking) return
  const gain = ducking.gain
  const now = context.currentTime
  gain.cancelScheduledValues(now)
  gain.setValueAtTime(gain.value, now)
  gain.linearRampToValueAtTime(duckFloor, now + duckAttackMs / 1000)
  gain.setValueAtTime(duckFloor, now + (duckAttackMs + duckHoldMs) / 1000)
  gain.linearRampToValueAtTime(1, now + (duckAttackMs + duckHoldMs + duckReleaseMs) / 1000)
}

interface Bed {
  key: string
  gain: GainNode
  sources: AudioScheduledSourceNode[]
  timers: number[]
}

let bed: Bed | null = null
let wantedBed: Ambience | null = null

function playCall(kind: CallKind, level: number, mixer: Mixer, output: AudioNode) {
  const variation = vary()
  const voice: Voice = { context: mixer.context, output, at: mixer.context.currentTime + 0.01, pitch: variation.pitch }
  const peak = level * variation.gain
  const buffer = mixer.noise

  switch (kind) {
    case 'bird': {
      const notes = 2 + Math.floor(Math.random() * 3)
      for (let note = 0; note < notes; note++) tone(voice, 'sine', 2800 + Math.random() * 900, 3600 + Math.random() * 900, peak, 0.01, 0.07, note * 0.11)
      break
    }
    case 'cricket':
      for (let pulse = 0; pulse < 4; pulse++) tone(voice, 'square', 4300, 4250, peak * 0.4, 0.004, 0.025, pulse * 0.045)
      break
    case 'frog':
      tone(voice, 'sawtooth', 150, 105, peak * 0.6, 0.02, 0.12)
      tone(voice, 'sawtooth', 145, 100, peak * 0.5, 0.02, 0.1, 0.2)
      break
    case 'drip':
      tone(voice, 'sine', 1300, 2300, peak, 0.002, 0.07)
      break
    case 'crackle':
      for (let pop = 0; pop < 3; pop++) hiss(voice, buffer, 'highpass', 2500, 1800, peak * (0.4 + Math.random() * 0.6), 0.001, 0.02, pop * (0.03 + Math.random() * 0.08))
      break
    case 'howl':
      hiss(voice, buffer, 'bandpass', 380, 950, peak, 0.8, 1.6)
      break
    case 'owl':
      tone(voice, 'sine', 430, 390, peak, 0.05, 0.25)
      tone(voice, 'sine', 410, 370, peak * 0.85, 0.05, 0.35, 0.45)
      break
  }
}

function stopBed(old: Bed, context: AudioContext) {
  for (const timer of old.timers) window.clearTimeout(timer)
  old.timers.length = 0
  old.gain.gain.cancelScheduledValues(context.currentTime)
  old.gain.gain.setTargetAtTime(0, context.currentTime, bedFadeSeconds / 4)
  for (const source of old.sources) {
    try {
      source.stop(context.currentTime + bedFadeSeconds * 1.5)
    } catch {
      continue
    }
  }
}

export function setAmbience(recipe: Ambience | null) {
  wantedBed = recipe
  refreshBed()
}

function refreshBed() {
  const recipe = enabled ? wantedBed : null
  if (bed && recipe && bed.key === recipe.key) return

  const mixer = recipe ? audio() : null
  if (bed && context) stopBed(bed, context)
  bed = null
  if (!recipe || !mixer) return

  const { context: audioContext } = mixer
  const now = audioContext.currentTime
  const gain = audioContext.createGain()
  gain.gain.setValueAtTime(0, now)
  gain.gain.linearRampToValueAtTime(1, now + bedFadeSeconds)
  gain.connect(mixer.ambience)
  const sources: AudioScheduledSourceNode[] = []

  const wind = audioContext.createBufferSource()
  wind.buffer = mixer.bedNoise
  wind.loop = true
  const band = audioContext.createBiquadFilter()
  band.type = 'bandpass'
  band.Q.value = 0.6
  band.frequency.value = Math.sqrt(recipe.wind.low * recipe.wind.high)
  const windLevel = audioContext.createGain()
  windLevel.gain.value = recipe.wind.level
  wind.connect(band)
  band.connect(windLevel)
  windLevel.connect(gain)
  const sway = audioContext.createOscillator()
  sway.frequency.value = 0.06 + Math.random() * 0.05
  const swayDepth = audioContext.createGain()
  swayDepth.gain.value = ((recipe.wind.high - recipe.wind.low) / 2) * recipe.wind.sway
  sway.connect(swayDepth)
  swayDepth.connect(band.frequency)
  const gust = audioContext.createOscillator()
  gust.frequency.value = 0.09 + Math.random() * 0.06
  const gustDepth = audioContext.createGain()
  gustDepth.gain.value = recipe.wind.level * recipe.wind.sway * 0.6
  gust.connect(gustDepth)
  gustDepth.connect(windLevel.gain)
  wind.start(now, Math.random() * bedNoiseSeconds)
  sway.start(now)
  gust.start(now)
  sources.push(wind, sway, gust)

  if (recipe.rain) {
    const rain = audioContext.createBufferSource()
    rain.buffer = mixer.bedNoise
    rain.loop = true
    const hiss = audioContext.createBiquadFilter()
    hiss.type = 'bandpass'
    hiss.Q.value = 0.4
    hiss.frequency.value = Math.sqrt(recipe.rain.low * recipe.rain.high)
    const rainLevel = audioContext.createGain()
    rainLevel.gain.value = recipe.rain.level
    rain.connect(hiss)
    hiss.connect(rainLevel)
    rainLevel.connect(gain)
    rain.start(now, Math.random() * bedNoiseSeconds)
    sources.push(rain)
  }

  if (recipe.drone) {
    for (const detune of [0, 0.7]) {
      const drone = audioContext.createOscillator()
      drone.type = 'sine'
      drone.frequency.value = recipe.drone.frequency + detune
      const droneLevel = audioContext.createGain()
      droneLevel.gain.value = recipe.drone.level / 2
      drone.connect(droneLevel)
      droneLevel.connect(gain)
      drone.start(now)
      sources.push(drone)
    }
  }

  const next: Bed = { key: recipe.key, gain, sources, timers: [] }
  for (const call of recipe.calls) {
    const schedule = () => {
      if (bed !== next) return
      if (typeof document === 'undefined' || document.visibilityState !== 'hidden') playCall(call.kind, call.level, mixer, gain)
      next.timers.push(window.setTimeout(schedule, nextCallSeconds(call) * 1000))
    }
    next.timers.push(window.setTimeout(schedule, nextCallSeconds(call) * 1000))
  }
  bed = next
}

export function playSound(name: SoundName, strength = 1) {
  if (!enabled) return
  const now = performance.now()
  if (now - (lastPlayed.get(name) ?? -Infinity) < minGapMs) return
  lastPlayed.set(name, now)

  const ready = audio()
  if (!ready) return

  const variation = vary()
  const level = Math.min(1.4, Math.max(0.3, strength)) * variation.gain
  const voice: Voice = { context: ready.context, output: ready.effects, at: ready.context.currentTime + 0.005, pitch: name === 'level' || name === 'coins' ? 1 : variation.pitch }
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
