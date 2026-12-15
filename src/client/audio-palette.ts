// Original synthetic foley shared by the spatial and local signal paths.
export const sampleRate = 32_000
const tau = Math.PI * 2

type Layer = {
  frequency: number
  duration: number
  gain: number
  delay?: number
  attack?: number
  end?: number
  fall?: number
  noise?: 'air' | 'body' | 'crack'
  ring?: number
}
export type Sound = readonly Layer[]

export function renderSound(sound: Sound, variant: number) {
  const duration = Math.max(...sound.map((part) => (part.delay ?? 0) + part.duration))
  const output = new Float32Array(Math.ceil(duration * sampleRate))
  let seed = 0x7db07daa + variant * 9161
  const pitch = [0.92, 0.974, 1.02, 1.079][variant % 4]
  for (const part of sound) {
    const offset = Math.round((part.delay ?? 0) * sampleRate)
    const count = Math.min(output.length - offset, Math.ceil(part.duration * sampleRate))
    const frequency = part.frequency * pitch
    const sweep = frequency - frequency * (part.end ?? 0.84)
    const sweepTime = part.duration * 0.19
    const attack = part.attack ?? 0.003
    const fall = part.fall ?? 4.3 / part.duration
    const coefficient = Math.min(0.94, 1 - Math.exp((-tau * frequency) / sampleRate))
    let low = 0,
      high = 0
    for (let i = 0; i < count; i++) {
      const t = i / sampleRate
      const phase = tau * ((frequency - sweep) * t + sweep * sweepTime * (1 - Math.exp(-t / sweepTime)))
      let wave: number
      if (part.noise) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
        const random = seed / 0x80000000 - 1
        low += (random - low) * coefficient * 0.23
        high += (random - high) * coefficient
        wave =
          part.noise === 'body' ? high : part.noise === 'air' ? (high - low) * 1.7 : (random - low) * 0.73
      } else {
        wave = Math.sin(phase)
      }
      if (part.ring) {
        wave += (Math.sin(phase * 2.317) * 0.49 + Math.sin(phase * 3.712) * 0.27) * part.ring
      }
      const envelope = Math.min(1, t / attack, (part.duration - t) / 0.012) * Math.exp(-t * fall)
      output[offset + i] += wave * envelope * part.gain
    }
  }
  for (let i = 0; i < output.length; i++) output[i] = Math.tanh(output[i])
  return output
}

const thud = (frequency: number, duration: number, gain: number, end = 0.5, delay = 0): Layer => ({
  frequency,
  duration,
  gain,
  end,
  delay,
})
const grit = (
  frequency: number,
  duration: number,
  gain: number,
  delay = 0,
  noise: Layer['noise'] = 'air',
): Layer => ({ frequency, duration, gain, delay, noise })
const metal = (frequency: number, duration: number, gain: number, delay = 0): Layer => ({
  frequency,
  duration,
  gain,
  delay,
  end: 0.995,
  ring: 0.7,
})

// Attack, casing, and pressure tail are baked into a single mono source per shot.
function shot(
  body: number,
  crack: number,
  weight: number,
  air: number,
  length: number,
  action: number,
  scatter = 0,
): Sound {
  return [
    { ...grit(crack, 0.054, 0.98 * weight, 0, 'crack'), attack: 0.0007 },
    { ...thud(body, length * 0.6, 0.78 * weight), attack: 0.0015 },
    grit(air, length, 0.56 * weight, 0.005, 'body'),
    grit(air * 2, length * 0.55, 0.25 * weight, 0.032),
    metal(action, 0.095, 0.072, 0.035),
    ...(scatter ? [grit(crack * 0.8, 0.073, 0.48 * weight, scatter, 'crack')] : []),
  ]
}

export const weapons: readonly Sound[] = [
  shot(186, 8150, 0.91, 1580, 0.21, 1820), // Punkt P12
  shot(135, 7600, 1.08, 1300, 0.3, 1040), // Pasmo K24
  shot(91, 6250, 1.36, 842, 0.52, 740), // Raster L5
  shot(199, 6810, 0.77, 1650, 0.18, 1460), // Sygnal S30
  shot(102, 5600, 1.32, 1130, 0.42, 937, 0.012), // Prisma R6
  [grit(1580, 0.11, 0.65, 0.017), thud(173, 0.14, 0.43, 0.45, 0.04)], // Impuls
  [shot(64, 5700, 1.5, 550, 0.75, 710, 0.019), [thud(54, 0.58, 0.68, 0.62, 0.06)]].flat(), // Fala
  [metal(1500, 0.16, 0.25), grit(5400, 0.69, 0.46, 0.031), grit(805, 0.82, 0.42, 0.065, 'body')], // Dym
  [shot(224, 10_400, 0.74, 1880, 0.14, 2400), [metal(2022, 0.43, 0.31, 0.033)]].flat(), // Błysk
  shot(208, 9870, 0.72, 1960, 0.14, 2200), // Klisza D8
  shot(147, 8890, 0.96, 1420, 0.252, 1270), // Offset B21
  shot(112, 5290, 1.22, 1110, 0.41, 630), // Matryca M14
  shot(171, 6620, 0.84, 1770, 0.21, 1610, 0.007), // Rotacja R48
]

// A soft low transient followed by clustered, rising individual drops.
const splash: Sound = [
  grit(1330, 0.16, 0.41, 0.002, 'body'),
  grit(4130, 0.163, 0.34, 0.018),
  grit(6560, 0.177, 0.28, 0.036),
  ...Array.from({ length: 11 }, (_, i) => ({
    ...thud(
      561 + ((373 * i) % 1683),
      0.038 + 0.006 * (i % 4),
      0.15 - 0.007 * i,
      1.28 + 0.1 * (i % 5),
      0.016 + 0.015 * i + 0.006 * Math.sin(i * 1.6),
    ),
    attack: 0.004,
  })),
]
export const surfaces: Record<string, Sound> = {
  woda: [thud(128, 0.14, 0.42), ...splash],
  beton: [thud(137, 0.105, 0.34), grit(2310, 0.15, 0.45, 0.006), grit(4060, 0.09, 0.24, 0.035)],
  metal: [
    thud(191, 0.105, 0.38),
    metal(493, 0.28, 0.34),
    metal(1147, 0.14, 0.23, 0.009),
    grit(4860, 0.12, 0.29),
  ],
  drewno: [thud(154, 0.14, 0.5), metal(306, 0.119, 0.23), grit(1470, 0.15, 0.31, 0.024)],
  biuro: [thud(111, 0.11, 0.28), grit(920, 0.125, 0.39, 0.006, 'body'), grit(2100, 0.072, 0.17, 0.05)],
  szklo: [
    thud(222, 0.085, 0.29),
    metal(732, 0.232, 0.29),
    metal(1694, 0.173, 0.31, 0.009),
    grit(5230, 0.11, 0.22),
  ],
}

export const impacts: Record<string, Sound> = {
  woda: splash,
  beton: [grit(3550, 0.115, 0.62, 0, 'crack'), thud(166, 0.085, 0.33), grit(6480, 0.11, 0.24, 0.032)],
  metal: [metal(1015, 0.285, 0.47), metal(1828, 0.24, 0.35), grit(7090, 0.072, 0.5, 0.004)],
  drewno: [thud(209, 0.115, 0.41), grit(2990, 0.11, 0.51, 0, 'crack'), grit(4500, 0.094, 0.29, 0.027)],
  biuro: [thud(127, 0.1, 0.56), grit(1550, 0.125, 0.47, 0.005)],
  szklo: [metal(2192, 0.36, 0.41), metal(3483, 0.21, 0.31, 0.038), grit(7950, 0.22, 0.55, 0.005, 'crack')],
}

export const jump: Sound = [
  thud(127, 0.085, 0.3),
  grit(1600, 0.15, 0.37, 0.012, 'body'),
  { ...grit(3660, 0.16, 0.26, 0.037), attack: 0.025 },
]
// Movement foley follows the two hand contacts and the drag of the sleeve.
export const climb: Sound = [
  { ...grit(1810, 0.28, 0.38, 0.012), attack: 0.034 },
  thud(216, 0.108, 0.38, 0.53, 0.075),
  grit(4400, 0.113, 0.32, 0.082),
  thud(168, 0.124, 0.47, 0.6, 0.107),
  { ...grit(2870, 0.33, 0.42, 0.138, 'body'), attack: 0.053 },
  metal(1180, 0.067, 0.084, 0.237),
  { ...grit(3390, 0.22, 0.32, 0.298), attack: 0.037 },
]
// A handful of chips ringing at different times after surface contact.
export const shards: Sound = [
  grit(6200, 0.056, 0.17, 0, 'crack'),
  metal(4724, 0.117, 0.19, 0.001),
  metal(3031, 0.201, 0.18, 0.006),
  metal(6255, 0.082, 0.14, 0.012),
  metal(3392, 0.164, 0.16, 0.043),
  grit(5300, 0.086, 0.14, 0.04),
  metal(5014, 0.123, 0.16, 0.078),
  metal(2693, 0.198, 0.13, 0.115),
  metal(4130, 0.158, 0.092, 0.183),
  metal(4511, 0.109, 0.066, 0.245),
]
export const paper: Sound = [
  { ...grit(3440, 0.13, 0.43, 0.002, 'body'), attack: 0.008 },
  grit(6880, 0.042, 0.28, 0.024),
  { ...grit(4930, 0.19, 0.45, 0.046), attack: 0.024 },
  grit(5770, 0.06, 0.16, 0.111),
  { ...grit(2750, 0.235, 0.31, 0.155, 'body'), attack: 0.065 },
]
export const slide: Sound = [
  thud(143, 0.116, 0.44, 0.47),
  { ...grit(1850, 0.51, 0.46, 0.008, 'body'), attack: 0.025, fall: 5.7 },
  { ...grit(4230, 0.43, 0.32, 0.045), attack: 0.084, fall: 7.3 },
  { ...grit(1328, 0.32, 0.25, 0.135, 'body'), attack: 0.099 },
  grit(3030, 0.083, 0.177, 0.334),
]
export const tumble: Sound = [
  thud(108, 0.23, 0.72, 0.42),
  grit(687, 0.25, 0.69, 0.007, 'body'),
  thud(138, 0.19, 0.41, 0.5, 0.066),
  grit(3440, 0.18, 0.33, 0.035),
  metal(853, 0.086, 0.106, 0.098),
  grit(1470, 0.23, 0.4, 0.14),
  thud(185, 0.106, 0.22, 0.65, 0.194),
]
export const land: Sound = [
  thud(119, 0.151, 0.63, 0.51),
  thud(155, 0.11, 0.31, 0.41, 0.037),
  grit(2320, 0.16, 0.45, 0.009),
  grit(3470, 0.11, 0.34, 0.05),
]
export const reload: Sound = [
  metal(1250, 0.14, 0.49),
  grit(4170, 0.104, 0.3, 0.024),
  metal(1650, 0.086, 0.27, 0.16),
  { ...grit(3030, 0.3, 0.25, 0.23, 'body'), attack: 0.057 },
  thud(190, 0.113, 0.51, 0.51, 0.56),
  metal(1220, 0.155, 0.48, 0.58),
  grit(4560, 0.11, 0.39, 0.685),
  metal(1610, 0.13, 0.42, 0.87),
  grit(5560, 0.117, 0.31, 0.88),
]

function chime(notes: number[], interval: number, gain: number, length = 0.26): Sound {
  return notes.flatMap((frequency, index) => {
    const delay = index * interval
    return [
      { frequency, delay, duration: length, gain, end: 1, attack: 0.012 },
      { ...metal(frequency * 2, length * 0.75, gain * 0.19, delay), attack: 0.006 },
    ]
  })
}
export const ui = chime([540], 0, 0.32, 0.105)
export const uiHigh = chime([810, 1080], 0.053, 0.29, 0.11)
export const hit: Sound = [metal(1540, 0.088, 0.38), metal(1190, 0.085, 0.24, 0.032)]
export const win = chime([392, 523.25, 587.33, 783.99], 0.137, 0.37, 0.38)
export const loss = chime([587.33, 466.16, 349.23], 0.19, 0.32, 0.39)
export const planted = chime([659.25, 587.33, 659.25], 0.17, 0.52, 0.26)
export const beep = chime([960], 0, 0.52, 0.155)
export const positive = chime([587.33, 698.46, 880], 0.115, 0.46, 0.32)
export const alarm = chime([783.99, 523.25, 783.99, 349.23], 0.2, 0.43, 0.42)
export const objective = chime([587.33, 698.46], 0.11, 0.38)
