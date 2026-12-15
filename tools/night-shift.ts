import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

// Browser Strike original score. Run with Node 26 and FFmpeg with libopus.
const bpm = 94
const sampleRate = 48_000
const beat = 60 / bpm
const bars = 48
const samples = Math.round(bars * 4 * beat * sampleRate)
const stem = () => [new Float32Array(samples), new Float32Array(samples)] as const
const mix = stem()
const room = stem()
const echo = stem()
const tau = Math.PI * 2
let seed = 0x9185f12c
function noise() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 0x80000000 - 1
}

const hz = (note: number) => 440 * 2 ** ((note - 69) / 12)
const decay = (t: number, time: number) => Math.exp(-t / time)
const attack = (t: number, time: number) => Math.min(1, t / time)
const release = (t: number, end: number, time: number) => attack(end - t, time)
const smooth = (t: number) => t * t * (3 - 2 * t)

function voice(
  start: number,
  duration: number,
  level: number,
  pan: number,
  wet: number,
  delay: number,
  wave: (t: number) => number,
) {
  const phase = ((Math.round(start * beat * sampleRate) % samples) + samples) % samples
  const left = Math.sqrt((1 - pan) / 2) * level
  const right = Math.sqrt((1 + pan) / 2) * level
  for (let i = 0; i < Math.round(duration * sampleRate); i++) {
    const index = (phase + i) % samples
    const value = wave(i / sampleRate)
    const l = value * left
    const r = value * right
    mix[0][index] += l
    mix[1][index] += r
    if (wet) {
      room[0][index] += l * wet
      room[1][index] += r * wet
    }
    if (delay) {
      echo[0][index] += l * delay
      echo[1][index] += r * delay
    }
  }
}

function kick(start: number, level: number) {
  let dirt = 0
  voice(start, 0.53, level, 0, 0.035, 0, (t) => {
    const n = noise()
    dirt += (n - dirt) * 0.14
    const phase = tau * (44 * t + 6.1 * (1 - decay(t, 0.036)))
    const body = Math.tanh(1.44 * Math.sin(phase)) * decay(t, 0.105)
    const heel = Math.sin(tau * (112 * t + 0.7 * (1 - decay(t, 0.022)))) * decay(t, 0.048)
    return (body + heel * 0.26 + dirt * 0.22 * decay(t, 0.018)) * attack(t, 0.002) * release(t, 0.53, 0.12)
  })
}

function drum(start: number, level: number, pan: number, big: boolean) {
  const time = big ? 0.57 : 0.2
  const skew = 1 + noise() * 0.065
  let low = 0
  let high = 0
  voice(start, time, level, pan, big ? 0.43 : 0.31, big ? 0.13 : 0.03, (t) => {
    const n = noise()
    low += (n - low) * 0.026
    high += (n - high) * 0.53
    const steel =
      Math.sin(tau * skew * 484 * t) * 0.32 +
      Math.sin(tau * skew * 817 * t) * 0.22 +
      Math.sin(tau * skew * 1373 * t + 0.43 * Math.sin(692 * t)) * 0.21
    const pressure = Math.sin(tau * (154 * t + 2.8 * (1 - decay(t, 0.018))))
    const paper = (high - low) * decay(t, big ? 0.088 : 0.019)
    const hard = steel * decay(t, big ? 0.093 : 0.041)
    return (
      (paper * 0.95 + hard + pressure * decay(t, 0.059) * 0.35) * attack(t, 0.003) * release(t, time, 0.065)
    )
  })
}

function brush(start: number, level: number, pan: number, open: boolean) {
  const time = open ? 0.43 : 0.092
  let slow = 0
  let fast = 0
  const variant = noise() * 420
  voice(start, time, level, pan, 0.21, 0.048, (t) => {
    const n = noise()
    slow += (n - slow) * 0.21
    fast += (n - fast) * 0.75
    const wire = Math.sin(tau * (5640 + variant) * t) * Math.sin(tau * 2691 * t)
    return (
      (fast - slow + wire * 0.16) * attack(t, 0.003) * decay(t, open ? 0.111 : 0.025) * release(t, time, 0.06)
    )
  })
}

function bass(start: number, length: number, note: number, level: number, accent: boolean) {
  const time = length * beat + 0.095
  const f = hz(note)
  voice(start, time, level, accent ? -0.07 : 0.07, 0.075, 0, (t) => {
    const ph = tau * (f * t + 0.11 * (1 - decay(t, 0.067)))
    const color = (accent ? 0.79 : 0.56) * decay(t, 0.19) + 0.13
    const current = Math.sin(ph + color * Math.sin(ph * 2))
    const edge = Math.sin(ph * 2.004 + 0.37 * Math.sin(ph * 3)) * color * 0.32
    return (Math.sin(ph) * 0.51 + current * 0.49 + edge) * attack(t, 0.018) * release(t, time, 0.1)
  })
}

function pad(start: number, length: number, chord: number[], level: number, width: number) {
  const time = length * beat + 2.1
  chord.forEach((note, i) => {
    const f = hz(note)
    const pan = [-0.71, 0.63, -0.39, 0.76, 0.19][i] * width
    const variation = noise()
    voice(start, time, level * [0.87, 0.69, 0.57, 0.51, 0.38][i], pan, 0.47, 0.083, (t) => {
      const p = tau * f * t
      const vibrato = Math.sin(tau * (0.25 + 0.043 * i) * t + variation) * 0.31
      const shimmer = 0.12 + 0.12 * Math.sin(tau * (0.11 + 0.023 * i) * t + i)
      const pulse = 0.91 - 0.07 * Math.cos((tau * t) / beat)
      const main = Math.sin(p + vibrato + shimmer * Math.sin(p * 2.005))
      const twin = Math.sin(p * (0.9988 - 0.00052 * i) - vibrato) * 0.52
      const sheen = Math.sin(p * 3.003 + vibrato * 2) * 0.115
      return (
        (main + twin + sheen) * smooth(attack(t, 0.85 + i * 0.08)) * smooth(release(t, time, 2.5)) * pulse
      )
    })
  })
}

function signal(start: number, note: number, length: number, level: number, pan: number, held = false) {
  const time = length * beat + (held ? 0.7 : 0.43)
  const f = hz(note)
  voice(start, time, level, pan, 0.38, held ? 0.35 : 0.46, (t) => {
    const p = tau * (f * t + (held ? 0.42 : 0.18) * (1 - decay(t, 0.11)))
    const tone = Math.sin(p + 0.51 * Math.sin(p * 2.012) * decay(t, 0.21))
    const glass = Math.sin(p * 3.013 + 0.24 * Math.sin(p * 1.5)) * 0.33 * decay(t, 0.095)
    const air = Math.sin(p * 1.002 + 0.35 * Math.sin(tau * 2.3 * t)) * 0.34
    return (
      (tone + glass + air) *
      smooth(attack(t, held ? 0.19 : 0.015)) *
      smooth(release(t, time, held ? 0.86 : 0.46)) *
      decay(t, held ? 2.3 : 0.48)
    )
  })
}

function sweep(start: number, length: number, level: number, reverse: boolean) {
  const time = length * beat
  let motor = 0
  let cavity = 0
  voice(start, time, level, reverse ? -0.47 : 0.47, 0.62, 0.2, (t) => {
    const amount = reverse ? 1 - t / time : t / time
    const n = noise()
    motor += (n - motor) * 0.086
    cavity += (n - cavity) * (0.09 + amount * 0.45)
    const hum = Math.sin(tau * (61 * t + (reverse ? -1 : 1) * 11 * t * t)) * 0.14
    const edge = smooth(attack(t, 0.16)) * smooth(release(t, time, 0.26))
    return ((cavity - motor) * 0.87 + hum) * amount * amount * edge
  })
}

const harmony = {
  factory: { root: 30, upper: [42, 49, 57, 64, 68] }, // F# minor add 9
  glass: { root: 26, upper: [42, 49, 57, 61, 64] }, // D major 9
  platen: { root: 33, upper: [45, 52, 59, 61, 68] }, // A major 9
  belt: { root: 28, upper: [40, 47, 54, 59, 66] }, // E add 9
  lamp: { root: 35, upper: [47, 54, 62, 66, 73] }, // B minor 9
  night: { root: 37, upper: [49, 56, 59, 64, 66] }, // C# suspended minor
}
const { factory, glass, platen, belt, lamp, night } = harmony
const progression = [
  factory,
  factory,
  glass,
  glass,
  factory,
  factory,
  glass,
  belt,
  factory,
  factory,
  glass,
  platen,
  factory,
  belt,
  glass,
  night,
  lamp,
  lamp,
  glass,
  platen,
  lamp,
  glass,
  belt,
  night,
  factory,
  factory,
  glass,
  platen,
  factory,
  belt,
  glass,
  night,
  factory,
  factory,
  platen,
  belt,
  lamp,
  glass,
  platen,
  night,
  glass,
  glass,
  lamp,
  belt,
  night,
  night,
  factory,
  factory,
]

// A printing line waking up, two working shifts, an empty hall, then the presses return.
for (let bar = 0; bar < bars; bar++) {
  const start = bar * 4
  const { root, upper } = progression[bar]
  const opening = bar < 8
  const breakDown = bar >= 16 && bar < 24
  const full = bar >= 24 && bar < 40
  const closing = bar >= 40
  const momentum = [0.78, 0.95, 0.86, 0.99][bar % 4]
  const intensity = opening ? (bar < 4 ? 0.48 : 0.76) : breakDown ? 0.57 : closing ? 0.43 : 0.94

  if (bar === 0 || progression[bar] !== progression[bar - 1]) {
    const held = progression[bar] === progression[bar + 1] ? 8 : 4
    pad(start - 0.38, held + 0.42, upper, full ? 0.093 : breakDown ? 0.079 : 0.065, full ? 1 : 0.81)
  }
  if (bar < 46) {
    const pulse =
      opening && bar < 3
        ? [0]
        : breakDown || closing
          ? [0, 2.75]
          : bar % 4 === 3
            ? [0, 1.5, 2.5, 3.5]
            : [0, 1.75, 2.5]
    for (const [i, offset] of pulse.entries()) {
      kick(start + offset, (i === 0 ? 1 : 0.66) * intensity * 0.63)
    }
    const bassline =
      opening && bar < 4
        ? [[0, 2.7, 0]]
        : breakDown || closing
          ? [
              [0, 1.75, 0],
              [2.5, 1.25, 7],
            ]
          : [
              [0, 0.9, 0],
              [1.25, 0.37, 0],
              [1.75, 0.6, 12],
              [2.5, 0.59, 0],
              [3.25, 0.43, bar % 4 === 3 ? 10 : 7],
            ]
    for (const [offset, length, step] of bassline) {
      bass(start + offset + 0.039, length, root + step, 0.4 * intensity * momentum, offset === 0)
    }
  }
  if (bar >= 4 && bar < 46) {
    for (const offset of breakDown || closing ? [3] : [1, 3]) {
      drum(start + offset + 0.017, 0.37 * intensity * momentum, offset === 1 ? -0.16 : 0.12, true)
    }
    for (const [i, offset] of [0.5, 1.5, 2.25, 3.5].entries()) {
      drum(start + offset + 0.013 + noise() * 0.017, 0.116 * intensity, i % 2 === 0 ? 0.59 : -0.54, false)
    }
  } else {
    drum(start + 2.49, 0.105 * intensity, -0.5, false)
  }
  if (bar >= 6 && (bar < 16 || full)) {
    for (let tick = 0; tick < 8; tick++) {
      const open = tick === 3 || tick === 7
      brush(
        start + tick * 0.5 + (tick % 2 ? 0.034 : 0),
        (open ? 0.17 : 0.09) * momentum,
        tick % 2 ? -0.49 : 0.42,
        open,
      )
    }
  }
  if (bar % 4 === 3 && bar > 2 && bar < 44) {
    drum(start + 3.49, 0.16 * intensity, -0.38, false)
    drum(start + 3.76, 0.19 * intensity, 0.36, false)
  }
  if (bar % 4 === 2 || bar === 47) sweep(start + 3.16, 0.83, bar === 47 ? 0.12 : 0.32, false)
  if (bar % 8 === 0) sweep(start, 1.3, full ? 0.46 : 0.25, true)
}

// A descending three-note figure is passed between the pad and a brighter lead.
const motifs: [number, [number, number, number][]][] = [
  [
    1,
    [
      [0.5, 73, 1.3],
      [2.25, 69, 0.7],
      [3.5, 68, 0.45],
    ],
  ],
  [
    3,
    [
      [0.5, 69, 1.4],
      [2.75, 66, 0.82],
    ],
  ],
  [
    5,
    [
      [0.5, 73, 0.6],
      [1.5, 76, 0.45],
      [2.25, 69, 0.7],
      [3.5, 68, 0.62],
    ],
  ],
  [
    7,
    [
      [1.5, 71, 0.73],
      [2.75, 68, 0.53],
    ],
  ],
  [
    9,
    [
      [0.5, 73, 1.25],
      [2.25, 69, 0.7],
      [3.5, 68, 0.62],
    ],
  ],
  [
    11,
    [
      [0.5, 76, 1.65],
      [2.75, 73, 1.1],
    ],
  ],
  [
    13,
    [
      [0.5, 71, 0.54],
      [1.25, 73, 1.22],
      [3.5, 68, 0.68],
    ],
  ],
  [
    15,
    [
      [0.5, 68, 0.8],
      [2.25, 66, 1.23],
    ],
  ],
  [
    17,
    [
      [0.5, 74, 1.21],
      [2.25, 73, 0.58],
      [3.5, 69, 1.19],
    ],
  ],
  [
    19,
    [
      [0.5, 69, 1.8],
      [2.75, 64, 1.1],
    ],
  ],
  [
    21,
    [
      [0.5, 73, 0.95],
      [2.25, 76, 1.27],
    ],
  ],
  [
    23,
    [
      [0.5, 71, 1.05],
      [2.25, 68, 1.18],
    ],
  ],
  [
    24,
    [
      [0.25, 66, 1.3],
      [1.75, 73, 0.45],
      [2.75, 76, 0.81],
    ],
  ],
  [
    25,
    [
      [0.5, 78, 1.65],
      [2.25, 73, 0.67],
      [3.5, 69, 0.61],
    ],
  ],
  [
    27,
    [
      [0.5, 76, 1.6],
      [2.25, 73, 1.1],
      [3.75, 71, 0.61],
    ],
  ],
  [
    29,
    [
      [0.5, 71, 0.63],
      [1.25, 73, 1.22],
      [3.5, 68, 0.68],
    ],
  ],
  [
    31,
    [
      [0.5, 76, 0.82],
      [2.25, 73, 1.4],
    ],
  ],
  [
    32,
    [
      [0.25, 66, 1.1],
      [1.75, 73, 0.52],
      [2.75, 76, 0.61],
    ],
  ],
  [
    33,
    [
      [0.5, 78, 1.15],
      [2.25, 76, 0.56],
      [3.5, 73, 0.75],
    ],
  ],
  [
    35,
    [
      [0.5, 73, 0.7],
      [2.25, 71, 0.56],
      [3.5, 68, 0.67],
    ],
  ],
  [
    37,
    [
      [0.5, 74, 1.12],
      [2.25, 73, 0.69],
      [3.5, 69, 0.57],
    ],
  ],
  [
    39,
    [
      [0.5, 71, 1.05],
      [2.25, 68, 1.19],
    ],
  ],
  [
    41,
    [
      [0.5, 73, 1.05],
      [2.25, 69, 1.32],
    ],
  ],
  [
    43,
    [
      [0.5, 71, 1.44],
      [2.75, 68, 1.1],
    ],
  ],
  [
    46,
    [
      [0.5, 66, 1.14],
      [2.25, 73, 1.2],
    ],
  ],
]
for (const [bar, notes] of motifs) {
  const level = bar >= 24 && bar < 40 ? 0.162 : bar >= 16 && bar < 24 ? 0.12 : bar >= 40 ? 0.069 : 0.107
  for (const [i, [offset, note, length]] of notes.entries()) {
    signal(bar * 4 + offset, note, length, level, i % 2 === 0 ? -0.23 : 0.31, length > 0.7)
  }
}

// Filtered room reflections and dotted-eighth echoes wrap around the end of the score.
for (const [i, time] of [0.024, 0.039, 0.056, 0.083, 0.117, 0.158, 0.214, 0.302, 0.409, 0.572].entries()) {
  const offset = Math.round(time * sampleRate)
  const coefficient = 0.24 * Math.exp(-time * 4.1)
  for (const channel of [0, 1] as const) {
    const dry = mix[channel]
    const send = room[i % 3 === 0 ? channel : 1 - channel]
    const lowPass = 0.57 - i * 0.049
    let smoothSample = 0
    for (let p = -128; p < samples; p++) {
      const from = (p - offset + samples) % samples
      smoothSample += (send[from] - smoothSample) * lowPass
      if (p >= 0) dry[p] += smoothSample * coefficient
    }
  }
}
for (let tap = 1; tap <= 5; tap++) {
  for (const channel of [0, 1] as const) {
    const dry = mix[channel]
    const send = echo[tap % 2 === 0 ? channel : 1 - channel]
    const offset = Math.round((tap * 0.75 * beat + channel * 0.014) * sampleRate)
    const coefficient = 0.61 ** tap
    let smoothSample = 0
    for (let p = -128; p < samples; p++) {
      smoothSample += (send[(p - offset + samples) % samples] - smoothSample) * (0.31 - tap * 0.032)
      if (p >= 0) dry[p] += smoothSample * coefficient
    }
  }
}

// A continuous, tempo-locked motor texture joins the last room decay to the first kick.
let peak = 0
let power = 0
const wave = Buffer.allocUnsafe(44 + samples * 4)
wave.write('RIFF', 0)
wave.writeUInt32LE(wave.length - 8, 4)
wave.write('WAVEfmt ', 8)
wave.writeUInt32LE(16, 16)
wave.writeUInt16LE(1, 20)
wave.writeUInt16LE(2, 22)
wave.writeUInt32LE(sampleRate, 24)
wave.writeUInt32LE(sampleRate * 4, 28)
wave.writeUInt16LE(4, 32)
wave.writeUInt16LE(16, 34)
wave.write('data', 36)
wave.writeUInt32LE(samples * 4, 40)
for (let i = 0; i < samples; i++) {
  const phase = (tau * i) / samples
  const tremolo = 0.62 + 0.16 * Math.sin(phase * 24) + 0.14 * Math.sin(phase * 192)
  const wash = Math.sin(phase * 6056) * 0.011 + Math.sin(phase * 12_210) * 0.005
  for (const channel of [0, 1] as const) {
    const air = Math.sin(phase * (19_149 + 13 * channel) + 0.72 * Math.sin(phase * 19)) * 0.0034
    const value = 0.92 * Math.tanh((mix[channel][i] + (wash + air) * tremolo) * 1.39)
    peak = Math.max(peak, Math.abs(value))
    power += value ** 2
    wave.writeInt16LE(Math.round(value * 32767 + noise() * 0.5), 44 + i * 4 + channel * 2)
  }
}
const path = fileURLToPath(new URL('../public/audio/night-shift.opus', import.meta.url))
const result = spawnSync(
  'ffmpeg',
  [
    '-hide_banner',
    '-loglevel',
    'error',
    '-y',
    '-i',
    'pipe:0',
    '-c:a',
    'libopus',
    '-b:a',
    '96k',
    '-metadata',
    'title=Night Shift',
    '-metadata',
    'artist=Browser Strike',
    path,
  ],
  { input: wave, stdio: ['pipe', 'inherit', 'inherit'] },
)
if (result.error) throw result.error
if (result.status !== 0) process.exit(result.status ?? 1)
const db = (ratio: number) => (20 * Math.log10(ratio)).toFixed(1)
console.log(
  `Night Shift · ${bpm} BPM · ${(samples / sampleRate).toFixed(3)} s · peak ${db(peak)} dBFS · RMS ${db(Math.sqrt(power / (2 * samples)))} dBFS`,
)
