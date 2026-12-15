import { hearVent, ventSound } from './air.ts'
import { roofRain, throughRoof } from './roof.ts'
import { machinery, printRate } from './machinery.ts'
import { clamp, rayBox, wallDistance, type Level, type Vec } from '../shared/level.ts'
import { eye, type Player } from '../shared/rules.ts'
import * as fx from './audio-palette.ts'

const fades = { enter: 0.47, leave: 0.8 }
const maxVoices = 34
const directions = [
  { x: 1, y: 0, z: 0 },
  { x: -1, y: 0, z: 0 },
  { x: 0, y: 0, z: 1 },
  { x: 0, y: 0, z: -1 },
]

type Channel = 'music' | 'effects' | 'ambience' | 'ui'
type RoomReturns = { small: GainNode; hall: GainNode }
type ActiveVoice = { priority: number; trim: GainNode }

function presetNoise(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 0x80000000 - 1
  }
}

function reflection(ctx: AudioContext, early: number[], time: number, damping: number) {
  const ir = ctx.createBuffer(2, Math.ceil(ctx.sampleRate * time), ctx.sampleRate)
  const noise = presetNoise(271814 + Math.round(time * 100))
  for (let channel = 0; channel < ir.numberOfChannels; channel++) {
    const data = ir.getChannelData(channel)
    early.forEach((delay, index) => {
      const sample = Math.floor(ctx.sampleRate * (delay + channel * (index % 2 ? 0.0038 : -0.0015)))
      data[sample] = (index % 3 === 0 ? -1 : 1) * 0.21 * 0.81 ** index
    })
    const start = Math.floor(ctx.sampleRate * early[0])
    let band = 0
    for (let sample = start; sample < data.length; sample++) {
      const progress = (sample - start) / (data.length - start)
      band += (noise() - band) * damping
      data[sample] += band * (1 - progress) ** 3.2 * 0.018 * Math.min(1, progress * 35)
    }
  }
  return ir
}

function machineHum(ctx: AudioContext) {
  const time = 8
  const buffer = ctx.createBuffer(1, fx.sampleRate * time, fx.sampleRate)
  const data = buffer.getChannelData(0)
  const noise = presetNoise(142917)
  let motor = 0
  let air = 0
  for (let i = 0; i < data.length; i++) {
    const t = i / fx.sampleRate
    motor += (noise() - motor) * 0.026
    air += (noise() - air) * 0.092
    const drift = 0.77 + 0.19 * Math.sin((Math.PI * t) / 4) + 0.047 * Math.sin(Math.PI * t)
    const whir = Math.sin(2 * Math.PI * 50 * t) * 0.045 + Math.sin(2 * Math.PI * 102.5 * t) * 0.019
    const ramp = clamp(Math.min(t, time - t) / 0.1, 0, 1)
    const cycle = t * printRate
    const beat = (cycle * 4 + 0.81) % 1
    const transfer = (cycle + 0.9) % 1
    const teeth = Math.exp(-beat * 38) * (air * 0.27 + 0.058 * Math.sin(t * 2 * Math.PI * 281))
    const roll = Math.exp(-transfer * 8) * (0.19 * air + 0.06 * Math.sin(t * 2 * Math.PI * 164))
    data[i] = (whir + (motor * 0.31 + air * 0.08 + teeth + roll) * ramp) * drift
  }
  return buffer
}

export class AudioBus {
  ctx?: AudioContext
  master?: GainNode
  level?: Level
  volume = 0.5
  mute = false
  mix: Record<Channel, number> = { music: 0.67, effects: 1, ambience: 0.65, ui: 0.85 }
  private buses?: Record<Channel, GainNode>
  private returns?: RoomReturns
  private ambience?: GainNode
  private pressPan?: StereoPannerNode
  private pressFilter?: BiquadFilterNode
  private ambienceSource?: AudioBufferSourceNode
  private ambienceBuffer?: AudioBuffer
  night = false
  ventsOn = false
  private ventBuffer?: AudioBuffer
  private ventilation?: { source: AudioBufferSourceNode; trim: GainNode; balance: StereoPannerNode }
  private rainBuffer?: AudioBuffer
  private weather?: { source: AudioBufferSourceNode; filter: BiquadFilterNode; mix: GainNode }
  private musicFade?: GainNode
  private menu = false
  private menuSource?: AudioBufferSourceNode
  private menuData?: Promise<ArrayBuffer>
  private menuLoading = false
  private musicOffset = 0
  private musicStarted = 0
  private musicTimer?: ReturnType<typeof setTimeout>
  private retryMusicAt = 0
  private listener?: Vec
  private heardLevel?: Level
  private nextRoom = 0
  private room = 0.55
  private readonly cache = new WeakMap<fx.Sound, AudioBuffer[]>()
  private readonly voices = new Map<AudioBufferSourceNode, ActiveVoice>()

  activate() {
    if (!this.ctx) {
      if (navigator.userActivation && !navigator.userActivation.hasBeenActive) return
      const ctx = (this.ctx = new AudioContext({ latencyHint: 'interactive' }))
      const master = (this.master = ctx.createGain())
      const limiter = ctx.createDynamicsCompressor()
      limiter.threshold.value = -7
      limiter.knee.value = 12
      limiter.ratio.value = 7
      limiter.attack.value = 0.002
      limiter.release.value = 0.14
      master.connect(limiter).connect(ctx.destination)
      const buses = (this.buses = {
        music: ctx.createGain(),
        effects: ctx.createGain(),
        ambience: ctx.createGain(),
        ui: ctx.createGain(),
      })
      for (const bus of Object.values(buses)) bus.connect(master)
      this.musicFade = ctx.createGain()
      this.musicFade.gain.value = 0
      this.musicFade.connect(buses.music)
      this.ambience = ctx.createGain()
      this.ambience.gain.value = 0
      this.pressPan = ctx.createStereoPanner()
      this.pressFilter = ctx.createBiquadFilter()
      this.pressFilter.type = 'lowpass'
      this.pressFilter.Q.value = -0.8
      this.ambience.connect(this.pressFilter).connect(this.pressPan).connect(buses.ambience)
      this.returns = { small: ctx.createGain(), hall: ctx.createGain() }
      for (const [name, ir] of [
        ['small', reflection(ctx, [0.009, 0.02, 0.034, 0.052, 0.073], 0.36, 0.31)],
        ['hall', reflection(ctx, [0.028, 0.053, 0.087, 0.144, 0.197], 1.43, 0.24)],
      ] as const) {
        const convolver = ctx.createConvolver()
        convolver.normalize = false
        convolver.buffer = ir
        this.returns[name].gain.value = 0.16
        this.returns[name].connect(convolver).connect(buses.effects)
      }
      this.apply()
    }
    if (this.ctx.state === 'running') this.apply()
    else
      void this.ctx
        .resume()
        .then(() => this.apply())
        .catch(() => {})
  }

  apply() {
    const ctx = this.ctx
    if (!ctx || !this.master || !this.buses) return
    this.master.gain.setTargetAtTime(this.mute ? 0 : clamp(this.volume, 0, 1), ctx.currentTime, 0.015)
    const base = { music: 0.63, effects: 1, ambience: 0.61, ui: 0.83 }
    for (const name of Object.keys(this.buses) as Channel[]) {
      this.buses[name].gain.setTargetAtTime(clamp(this.mix[name], 0, 1) * base[name], ctx.currentTime, 0.02)
    }
    this.startMusic()
  }

  setMenu(visible: boolean) {
    if (this.menu === visible) return
    this.menu = visible
    clearTimeout(this.musicTimer)
    if (visible) {
      this.fadeMusic(1, fades.enter)
      this.stopAmbience()
      this.startMusic()
    } else {
      this.fadeMusic(0, fades.leave)
      if (this.menuSource) this.musicTimer = setTimeout(() => this.stopMusic(), (fades.leave + 0.035) * 1000)
      this.nextRoom = 0
    }
  }

  private fadeMusic(value: number, duration: number) {
    const gain = this.musicFade?.gain
    const ctx = this.ctx
    if (!gain || !ctx) return
    gain.cancelAndHoldAtTime(ctx.currentTime)
    gain.linearRampToValueAtTime(value, ctx.currentTime + duration)
  }

  private startMusic() {
    const ctx = this.ctx
    if (!ctx || ctx.state !== 'running' || !this.menu || this.mute || this.mix.music <= 0) return
    if (this.menuSource || this.menuLoading || performance.now() < this.retryMusicAt) return
    this.menuLoading = true
    this.menuData ??= fetch(`${import.meta.env.BASE_URL}audio/night-shift.opus`).then((response) => {
      if (!response.ok) throw new Error(`Night Shift: HTTP ${response.status}`)
      return response.arrayBuffer()
    })
    void this.menuData
      .then(async (data) => {
        if (!this.menu || this.mute) return
        const buffer = await ctx.decodeAudioData(data.slice(0))
        if (!this.menu || this.mute) return
        const source = ctx.createBufferSource()
        source.buffer = buffer
        source.loop = true
        source.connect(this.musicFade!)
        this.menuSource = source
        this.musicOffset %= buffer.duration
        this.musicStarted = ctx.currentTime
        this.musicFade!.gain.cancelScheduledValues(ctx.currentTime)
        this.musicFade!.gain.setValueAtTime(0, ctx.currentTime)
        this.fadeMusic(1, fades.enter)
        source.start(0, this.musicOffset)
      })
      .catch(() => {
        this.menuData = undefined
        this.retryMusicAt = performance.now() + 5000
      })
      .finally(() => (this.menuLoading = false))
  }

  private stopMusic() {
    const track = this.menuSource
    if (!track || !this.ctx || this.menu) return
    this.musicOffset = (this.musicOffset + this.ctx.currentTime - this.musicStarted) % track.buffer!.duration
    track.stop()
    track.disconnect()
    this.menuSource = undefined
  }

  listen(p: Player, yaw: number) {
    const ctx = this.ctx
    if (!ctx) return
    const at = (this.listener = eye(p))
    const listener = ctx.listener
    listener.positionX.value = at.x
    listener.positionY.value = at.y
    listener.positionZ.value = -at.z
    listener.forwardX.value = Math.sin(yaw)
    listener.forwardZ.value = -Math.cos(yaw)
    if (this.level !== this.heardLevel || ctx.currentTime >= this.nextRoom) {
      this.heardLevel = this.level
      this.nextRoom = ctx.currentTime + 0.17
      this.updateRoom(at, yaw)
    }
  }

  private updateRoom(at: Vec, yaw: number) {
    const level = this.level
    const ctx = this.ctx!
    if (!level) {
      this.stopAmbience()
      return
    }
    if (this.menu || ctx.state !== 'running') return
    let size = Infinity
    let material = ''
    for (const room of level.rooms ?? []) {
      const floor = room.floor ?? 0
      if (
        at.y < floor ||
        at.y > room.ceiling ||
        Math.abs(at.x - room.x) > room.w / 2 ||
        Math.abs(at.z - room.z) > room.d / 2
      )
        continue
      const volume = room.w * room.d * (room.ceiling - floor)
      if (volume >= size) continue
      size = volume
      material = room.surface ?? ''
    }
    if (!Number.isFinite(size)) {
      const walls = directions.map((direction) => Math.min(24, wallDistance(level, at, direction)))
      size = (walls[0] + walls[1]) * (walls[2] + walls[3]) * 5.5
    }
    this.room = clamp((Math.log(Math.max(100, size)) - 5.2) / 3.4, 0, 1)
    const reflectivity = material === 'biuro' ? 0.66 : material === 'drewno' ? 0.79 : 1
    this.returns?.small.gain.setTargetAtTime((0.23 - this.room * 0.19) * reflectivity, ctx.currentTime, 0.19)
    this.returns?.hall.gain.setTargetAtTime((0.035 + this.room * 0.37) * reflectivity, ctx.currentTime, 0.23)
    const { nearest: closest, pan } = machinery(level, at, yaw)
    this.pressPan?.pan.setTargetAtTime(pan, ctx.currentTime, 0.088)
    this.pressFilter?.frequency.setTargetAtTime(740 + 8700 / (1 + closest * 0.23), ctx.currentTime, 0.16)
    if (!this.ambienceSource) {
      const source = ctx.createBufferSource()
      this.ambienceBuffer ??= machineHum(ctx)
      source.buffer = this.ambienceBuffer
      source.loop = true
      source.connect(this.ambience!)
      source.start()
      this.ambienceSource = source
    }
    const air = this.ventsOn ? hearVent(level, at, yaw) : { gain: 0, pan: 0 }
    if (air.gain > 0 && !this.ventilation) {
      const rate = 24000
      if (!this.ventBuffer) {
        const samples = ventSound(rate)
        this.ventBuffer = ctx.createBuffer(1, samples.length, rate)
        this.ventBuffer.copyToChannel(samples, 0)
      }
      const source = ctx.createBufferSource(),
        trim = ctx.createGain(),
        balance = ctx.createStereoPanner()
      trim.gain.value = 0
      source.buffer = this.ventBuffer
      source.loop = true
      source.connect(balance).connect(trim).connect(this.buses!.ambience)
      source.start()
      this.ventilation = { source, balance, trim }
    }
    const duct = this.ventilation
    if (duct) {
      duct.trim.gain.setTargetAtTime(air.gain * reflectivity, ctx.currentTime, 0.125)
      duct.balance.pan.setTargetAtTime(air.pan, ctx.currentTime, 0.078)
    }
    if (this.night) {
      if (!this.weather) {
        if (!this.rainBuffer) {
          const sampleRate = 24000
          const left = roofRain(sampleRate, 0)
          this.rainBuffer = ctx.createBuffer(2, left.length, sampleRate)
          this.rainBuffer.copyToChannel(left, 0)
          this.rainBuffer.copyToChannel(roofRain(sampleRate, 1), 1)
        }
        const source = ctx.createBufferSource(),
          filter = ctx.createBiquadFilter(),
          mix = ctx.createGain()
        source.buffer = this.rainBuffer
        source.loop = true
        filter.type = 'lowpass'
        filter.Q.value = 0.3
        mix.gain.value = 0
        source.connect(filter).connect(mix).connect(this.buses!.ambience)
        source.start()
        this.weather = { source, filter, mix }
      }
      const roof = throughRoof(level, at)
      this.weather.mix.gain.setTargetAtTime(roof.gain, ctx.currentTime, 0.25)
      this.weather.filter.frequency.setTargetAtTime(roof.cutoff, ctx.currentTime, 0.19)
    } else this.stopWeather()
    const machineLevel = 0.13 + 0.34 / (1 + closest * 0.12) + this.room * 0.084
    this.ambience?.gain.setTargetAtTime(machineLevel * reflectivity, ctx.currentTime, 0.27)
  }

  private stopWeather() {
    if (!this.weather || !this.ctx) return
    const { source, filter, mix } = this.weather
    mix.gain.setTargetAtTime(0, this.ctx.currentTime, 0.095)
    source.onended = () => {
      source.disconnect()
      filter.disconnect()
      mix.disconnect()
    }
    source.stop(this.ctx.currentTime + 0.49)
    this.weather = undefined
  }
  private stopAmbience() {
    this.stopWeather()
    if (this.ventilation && this.ctx) {
      const { source, trim, balance } = this.ventilation
      trim.gain.setTargetAtTime(0, this.ctx.currentTime, 0.085)
      source.onended = () => {
        source.disconnect()
        trim.disconnect()
        balance.disconnect()
      }
      source.stop(this.ctx.currentTime + 0.45)
      this.ventilation = undefined
    }
    const source = this.ambienceSource
    const ctx = this.ctx
    if (!source || !ctx) return
    this.ambience?.gain.setTargetAtTime(0, ctx.currentTime, 0.1)
    source.onended = () => source.disconnect()
    source.stop(ctx.currentTime + 0.48)
    this.ambienceSource = undefined
  }

  private obstruction(at: Vec) {
    const from = this.listener
    if (!this.level || !from) return 0
    const dir = { x: at.x - from.x, y: at.y - from.y, z: at.z - from.z }
    let obstruction = 0
    for (const b of this.level.blocks) {
      const t = rayBox(from, dir, b)
      if (t <= 0.012 || t >= 0.985) continue
      obstruction += b.kind === 'glass' ? 0.48 : b.kind === 'roll' || b.kind === 'box' ? 0.66 : 1
      if (obstruction >= 2.8) break
    }
    return obstruction
  }

  private play(
    sound: fx.Sound,
    loudness: number,
    priority: number,
    where?: Vec,
    channel: 'effects' | 'ui' = 'effects',
    reach = 58,
    reflections = 0.65,
    varied = true,
  ) {
    const ctx = this.ctx
    const bus = this.buses?.[channel]
    if (!ctx || !bus || ctx.state !== 'running' || this.mute || this.mix[channel] <= 0) return
    const a = this.listener
    const distance = a && where ? Math.hypot(where.x - a.x, where.y - a.y, where.z - a.z) : 0
    if (distance > reach) return
    const blocked = where ? this.obstruction(where) : 0
    const score = priority - distance / reach - blocked * 0.37
    if (this.voices.size >= maxVoices) {
      let quietest: [AudioBufferSourceNode, ActiveVoice] | undefined
      for (const entry of this.voices)
        if (!quietest || entry[1].priority < quietest[1].priority) quietest = entry
      if (!quietest || quietest[1].priority > score) return
      quietest[1].trim.gain.setTargetAtTime(0, ctx.currentTime, 0.003)
      quietest[0].stop(ctx.currentTime + 0.02)
      this.voices.delete(quietest[0])
    }

    const source = ctx.createBufferSource()
    const variant = varied ? Math.floor(Math.random() * 4) : 2
    let variants = this.cache.get(sound)
    if (!variants) {
      variants = []
      this.cache.set(sound, variants)
    }
    if (!variants[variant]) {
      const data = fx.renderSound(sound, variant)
      const buffer = ctx.createBuffer(1, data.length, fx.sampleRate)
      buffer.getChannelData(0).set(data)
      variants[variant] = buffer
    }
    source.buffer = variants[variant]
    const trim = ctx.createGain()
    trim.gain.value = loudness * (varied ? 0.91 + Math.random() * 0.18 : 1)
    source.connect(trim)
    const nodes: AudioNode[] = [source, trim]
    let direct: AudioNode = trim
    if (where) {
      const damping = ctx.createBiquadFilter()
      damping.type = 'lowpass'
      damping.Q.value = 0.31
      damping.frequency.value = clamp(
        13_700 / (1 + 0.02 * distance ** 1.43) / (1 + blocked * 2.45),
        410,
        13_700,
      )
      const panner = ctx.createPanner()
      panner.panningModel = 'HRTF'
      panner.distanceModel = 'inverse'
      panner.refDistance = 2.35
      panner.maxDistance = 90
      panner.rolloffFactor = 0.9
      panner.positionX.value = where.x
      panner.positionY.value = where.y
      panner.positionZ.value = -where.z
      trim.gain.value *= 0.67 ** blocked
      trim.connect(damping).connect(panner)
      nodes.push(damping, panner)
      direct = panner
    }
    direct.connect(bus)
    if (reflections > 0 && channel === 'effects' && this.returns) {
      const send = ctx.createGain()
      send.gain.value = reflections * (where ? 0.9 + blocked * 0.16 : 0.55)
      direct.connect(send)
      send.connect(this.returns.small)
      send.connect(this.returns.hall)
      nodes.push(send)
    }
    this.voices.set(source, { priority: score, trim })
    source.onended = () => {
      this.voices.delete(source)
      for (const node of nodes) node.disconnect()
    }
    source.start()
  }

  layer(frequency: number, duration: number, gain: number, delay = 0, where?: Vec, noise = false) {
    if (frequency <= 0 || duration <= 0 || gain <= 0 || delay < 0) return
    this.play(
      [{ frequency, duration, gain, delay, end: 0.38, noise: noise ? 'body' : undefined }],
      1,
      1,
      where,
    )
  }

  shot(w = 1, where?: Vec) {
    this.play(
      fx.weapons[w] ?? fx.weapons[1],
      where ? 0.77 : 0.61,
      where ? 3.1 : 4.9,
      where,
      'effects',
      76,
      0.92,
    )
  }

  foot(surface: boolean | string, where?: Vec) {
    const material = typeof surface === 'boolean' ? (surface ? 'metal' : 'beton') : surface
    const at = where && { ...where, y: where.y + 0.16 }
    const sound = Object.hasOwn(fx.surfaces, material) ? fx.surfaces[material] : fx.surfaces.beton
    this.play(sound, at ? 0.46 : 0.26, 1.1, at, 'effects', 27, 0.47)
  }

  chips(at: Vec, speed: number) {
    this.play(
      fx.shards,
      Math.min(0.37, speed * 0.053),
      1.41,
      { x: at.x, y: at.y + 0.033, z: at.z },
      'effects',
      12,
      0.31,
    )
  }

  paper(at: Vec, gain: number) {
    this.play(fx.paper, 0.25 * gain, 1.18, { x: at.x, y: at.y + 0.2, z: at.z }, 'effects', 12, 0.36)
  }

  slide(material: string, pos?: Vec) {
    const at = pos && { ...pos, y: pos.y + 0.14 }
    this.play(fx.slide, at ? 0.52 : 0.4, 1.27, at, 'effects', 26, 0.54)
    if (Object.hasOwn(fx.surfaces, material))
      this.play(fx.surfaces[material], 0.195, 1.23, at, 'effects', 20, 0.39)
  }

  jump(pos?: Vec, climb = false) {
    const at = pos && { ...pos, y: pos.y + 0.32 }
    this.play(climb ? fx.climb : fx.jump, at ? 0.46 : 0.37, 1.2, at, 'effects', 24, 0.36)
  }

  tumble(pos: Vec, impact: number, surface: string) {
    const gain = Math.min(1.3, impact / 4)
    this.play(fx.tumble, 0.52 * gain, 1.3, pos, 'effects', 22, 0.54)
    if (Object.hasOwn(fx.surfaces, surface))
      this.play(fx.surfaces[surface], 0.19 * gain, 1.1, pos, 'effects', 18, 0.38)
  }

  land(pos?: Vec, impact = 5, surface = 'beton') {
    const at = pos && { ...pos, y: pos.y + 0.2 }
    const strength = Math.min(1.43, 0.46 + impact * 0.103)
    this.play(fx.land, (at ? 0.56 : 0.46) * strength, 1.6, at, 'effects', 31, 0.6)
    if (Object.hasOwn(fx.surfaces, surface))
      this.play(fx.surfaces[surface], 0.2 * strength, 1.3, at, 'effects', 23, 0.4)
  }

  setDown(pos: Vec, speed: number, surface: string) {
    const gain = Math.min(1.2, speed / 5)
    const sound = Object.hasOwn(fx.impacts, surface) ? fx.impacts[surface] : fx.impacts.beton
    this.play(sound, 0.32 * gain, 1.24, pos, 'effects', 22, 0.47)
    this.play(fx.surfaces.metal, 0.16 * gain, 1.54, pos, 'effects', 18, 0.32)
  }
  impact(surface: string, pos: Vec) {
    const sound = Object.hasOwn(fx.impacts, surface) ? fx.impacts[surface] : fx.impacts.beton
    this.play(sound, 0.62, 1.85, pos, 'effects', 38, 0.71)
  }

  reload(pos?: Vec) {
    this.play(fx.reload, pos ? 0.38 : 0.62, pos ? 1.1 : 3.7, pos, 'effects', 26, 0.4)
  }

  objective(name: string, pos?: Vec) {
    const cue = name.toLowerCase()
    const sound = /beep|ping|tick/.test(cue)
      ? fx.beep
      : /defus|rescu|sav|rozbro|urat/.test(cue)
        ? fx.positive
        : /plan|arm|podlo/.test(cue)
          ? fx.planted
          : /explod|blast|deton|alarm|wybuch/.test(cue)
            ? fx.alarm
            : fx.objective
    this.play(sound, pos ? 0.63 : 0.67, 4.3, pos, pos ? 'effects' : 'ui', 72, 0.45, false)
  }

  ui(high = false) {
    this.play(high ? fx.uiHigh : fx.ui, 0.42, 4, undefined, 'ui', 1, 0, false)
  }

  hit() {
    this.play(fx.hit, 0.54, 4, undefined, 'ui', 1, 0, false)
  }

  round(win: boolean) {
    this.play(win ? fx.win : fx.loss, 0.57, 4.6, undefined, 'ui', 1, 0, false)
  }
}
