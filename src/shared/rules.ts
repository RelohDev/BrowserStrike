import type { DropStart } from './drop.ts'
import type { Ascent } from './climb.ts'
import { clamp, type Vec } from './level.ts'
export const HZ = 60,
  STEP = 1000 / HZ,
  gravity = 18,
  VERSION = 14
export const modes = ['duel', 'mission', 'rescue'] as const
export const skills = ['Łatwy', 'Normalny', 'Trudny']
export const profiles = ['Aktywny', 'Ruchomy', 'Nieruchomy']
export type Rules = {
  course?: boolean
  custom?: boolean
  terminal?: boolean
  expanded?: boolean
  night?: boolean
  lobby?: boolean
  starter: number
  mode: (typeof modes)[number]
  size: number
  online: boolean
  skill: number
  profile: number
  seed: number
  brake: number
}
export function levelId(r: Rules) {
  if (r.mode === 'duel') return r.expanded ? 'hala-02' : 'hala-01'
  if (r.terminal || r.size === 12) return 'terminal'
  return r.size === 2 ? 'drukarnia-mala' : r.size === 3 ? 'drukarnia-srednia' : 'drukarnia'
}
export function roundTicks(r: Rules) {
  if (levelId(r) === 'terminal') return HZ * (r.mode === 'rescue' ? 180 : 150)
  return r.mode === 'duel' ? 3600 : r.size === 2 ? 3300 : 4200
}
export const standard: Rules = {
  starter: 1,
  mode: 'duel',
  size: 1,
  online: false,
  skill: 1,
  profile: 0,
  seed: 42,
  brake: 40,
}
export type Control = {
  seq: number
  x: number
  z: number
  yaw: number
  pitch: number
  bits: number
  view: number
  slot: number
}
export const keys = {
  jump: 1,
  walk: 2,
  crouch: 4,
  fire: 8,
  reload: 16,
  use: 32,
  zoom: 64,
  drop: 128,
  slide: 256,
  cancel: 512,
  signal: 1024,
}
export const idle = (yaw = 0): Control => ({ seq: 0, x: 0, z: 0, yaw, pitch: 0, bits: 0, view: 0, slot: -1 })
export type Category = 'primary' | 'secondary' | 'melee' | 'effect' | 'protection'
type Item = {
  name: string
  cost: number
  power: number
  mag: number
  stock: number
  interval: number
  load: number
  settle: number
  auto: boolean
  category: Category
  description: string
  burst?: number
  scope?: boolean
  pellets?: number
  effect?: 'wave' | 'smoke' | 'flash'
  mobile?: boolean
}
export const gear: Item[] = [
  {
    name: 'Punkt P12',
    category: 'secondary',
    description: 'Rytmiczne pojedyncze impulsy',
    cost: 0,
    power: 30,
    mag: 12,
    stock: 36,
    interval: 12,
    load: 72,
    settle: 12,
    auto: false,
  },
  {
    name: 'Pasmo K24',
    category: 'primary',
    description: 'Uniwersalny automat',
    cost: 2000,
    power: 27,
    mag: 24,
    stock: 72,
    interval: 6,
    load: 96,
    settle: 15,
    auto: true,
  },
  {
    name: 'Raster L5',
    category: 'primary',
    scope: true,
    description: 'Dwa poziomy powiększenia',
    cost: 3400,
    power: 100,
    mag: 5,
    stock: 15,
    interval: 72,
    load: 132,
    settle: 27,
    auto: false,
  },
  {
    name: 'Sygnał S30',
    category: 'primary',
    mobile: true,
    description: 'Stabilny w ruchu',
    cost: 1600,
    power: 19,
    mag: 30,
    stock: 90,
    interval: 5,
    load: 84,
    settle: 13,
    auto: true,
  },
  {
    name: 'Prisma R6',
    category: 'primary',
    pellets: 8,
    description: 'Wiązka krótkiego zasięgu',
    cost: 1700,
    power: 15,
    mag: 6,
    stock: 24,
    interval: 45,
    load: 120,
    settle: 20,
    auto: false,
  },
  {
    name: 'Impuls',
    category: 'melee',
    description: 'Kontakt bezpośredni',
    cost: 0,
    power: 54,
    mag: 1,
    stock: 0,
    interval: 30,
    load: 0,
    settle: 5,
    auto: false,
  },
  {
    name: 'Fala',
    category: 'effect',
    effect: 'wave',
    description: 'Energia obszarowa',
    cost: 350,
    power: 65,
    mag: 1,
    stock: 0,
    interval: 45,
    load: 0,
    settle: 5,
    auto: false,
  },
  {
    name: 'Dym',
    category: 'effect',
    effect: 'smoke',
    description: 'Zasłona na 7 s',
    cost: 300,
    power: 0,
    mag: 1,
    stock: 0,
    interval: 45,
    load: 0,
    settle: 5,
    auto: false,
  },
  {
    name: 'Błysk',
    category: 'effect',
    effect: 'flash',
    description: 'Chwilowy błysk',
    cost: 250,
    power: 0,
    mag: 1,
    stock: 0,
    interval: 45,
    load: 0,
    settle: 5,
    auto: false,
  },
  {
    name: 'Klisza D8',
    category: 'secondary',
    description: 'Osiem precyzyjnych impulsów',
    cost: 650,
    power: 44,
    mag: 8,
    stock: 24,
    interval: 19,
    load: 84,
    settle: 17,
    auto: false,
  },
  {
    name: 'Offset B21',
    category: 'primary',
    description: 'Serie po trzy impulsy',
    burst: 3,
    cost: 2200,
    power: 26,
    mag: 21,
    stock: 63,
    interval: 4,
    load: 105,
    settle: 17,
    auto: false,
  },
  {
    name: 'Matryca M14',
    category: 'primary',
    description: 'Szybki powrót celności',
    cost: 2600,
    power: 46,
    mag: 14,
    stock: 42,
    interval: 14,
    load: 102,
    settle: 11,
    auto: false,
  },
  {
    name: 'Rotacja R48',
    category: 'primary',
    description: 'Duży zapas, dłuższa stabilizacja',
    cost: 2900,
    power: 25,
    mag: 48,
    stock: 96,
    interval: 6,
    load: 148,
    settle: 26,
    auto: true,
  },
  {
    name: 'Pancerz',
    category: 'protection',
    description: '100 punktów ochrony',
    cost: 550,
    power: 0,
    mag: 0,
    stock: 0,
    interval: 0,
    load: 0,
    settle: 0,
    auto: false,
  },
  {
    name: 'Hełm',
    category: 'protection',
    description: 'Ochrona górnej strefy',
    cost: 300,
    power: 0,
    mag: 0,
    stock: 0,
    interval: 0,
    load: 0,
    settle: 0,
    auto: false,
  },
]
export const starters = gear.flatMap((g, w) =>
  g.category === 'primary' || g.category === 'secondary' ? [w] : [],
)
export const owns = (p: Player, w: number) =>
  w === 13 ? p.armor >= 100 : w === 14 ? p.helmet : p.ammo[w] >= 0
export const equipped = (p: Player, category: Category) =>
  gear.findIndex((g, w) => g.category === category && p.ammo[w] >= 0)
export type Body = Vec & {
  vx: number
  vy: number
  vz: number
  ground: boolean
  crouch: number
  land: number
  impact: number
  ladder: import('./ladder.ts').Ride | 0
  useHeld: boolean
  climb: Ascent | 0
  takeoff: { y: number } | 0
  slide: number
  slideHeld: boolean
  slideBuffer: number
  pace: number
  jumpBuffer: number
  edgeGrace: number
  yaw: number
  pitch: number
  jump: boolean
}
export function body(pos: Vec, side: number): Body {
  return {
    ...pos,
    vx: 0,
    vy: 0,
    vz: 0,
    ground: true,
    crouch: 0,
    land: 0,
    impact: 0,
    ladder: 0,
    useHeld: false,
    climb: 0,
    takeoff: 0,
    slide: 0,
    slideHeld: false,
    slideBuffer: 0,
    pace: 0,
    jumpBuffer: 0,
    edgeGrace: 0,
    yaw: side ? Math.PI : 0,
    pitch: 0,
    jump: false,
  }
}
export type Player = Body & {
  id: number
  name: string
  side: number
  bot: boolean
  hp: number
  armor: number
  helmet: boolean
  secondary: number
  burst: number
  hits: number
  eliminator: number
  ack: number
  money: number
  weapon: number
  ammo: number[]
  reserve: number[]
  cool: number
  loading: number
  chain: number
  since: number
  zoom: number
  kills: number
  deaths: number
  assists: number
  flash: number
  progress: number
  activity: string
  skin: number
  ping?: number
}
export type Effect = { kind: number; pos: Vec; until: number }
export type Pickup = { pos: Vec; release?: DropStart; weapon: number; ammo: number; reserve: number }
export type EscortPose = Pick<Body, 'yaw' | 'vx' | 'vy' | 'vz' | 'pace' | 'ground' | 'land' | 'impact'> & {
  look: number
}
export type Hostage = { pos: Vec; leader: number; saved: boolean; waiting?: boolean; gait?: EscortPose }
export type Phase = 'warmup' | 'waiting' | 'ready' | 'live' | 'break' | 'over'
export type Snapshot = {
  broken?: number[]
  race?: import('./course.ts').Race
  t: 'state'
  tick: number
  round: number
  phase: Phase
  left: number
  people: Player[]
  score: number[]
  verdict: string
  loot: Pickup[]
  effects: Effect[]
  holder: number
  device: Vec | null
  released?: DropStart
  site: number
  hostages: Hostage[]
  paused: boolean
  stateAI: string
  host?: number
  offline?: number[]
  epoch?: number
}
export type Action = {
  t: 'event'
  kind:
    'shot' | 'foot' | 'slide' | 'jump' | 'grip' | 'land' | 'load' | 'end' | 'buy' | 'action' | 'hit' | 'out'
  seq?: number
  tick?: number
  material?: string
  impact?: number
  zone?: number
  absorbed?: number
  trace?: { pos: Vec; height: number; end: Vec }
  id: number
  pos: Vec
  end?: Vec
  victim?: number
  damage?: number
  reason?: string
  weapon?: number
  rewind?: number
  spread?: number
}
export type Hello = {
  t: 'hello'
  id: number
  level: string
  rules: Rules
  v: number
  token: string
  map?: import('./level.ts').Level
  model?: string
  hash?: string
}
export type Output =
  | Hello
  | Action
  | Snapshot
  | { t: 'notice'; text: string }
  | { t: 'error'; text: string }
  | { t: 'pong'; sent: number }
export const height = (p: Body) => 1.8 - p.crouch * 0.56
export const eye = (p: Body): Vec => ({ x: p.x, y: p.y + height(p) - 0.16, z: p.z })
export const speed = (p: Body) => Math.hypot(p.vx, p.vz)
export function scatter(p: Player) {
  const walk = clamp((speed(p) - 0.25) / 4.75, 0, 1)
  return (
    (p.ground && p.land <= 0 ? 0 : 0.066) +
    walk * (gear[p.weapon].mobile ? 0.021 : 0.045) +
    Math.min(1, p.chain / 8) * 0.026 +
    (gear[p.weapon].scope && !p.zoom ? 0.036 : 0)
  )
}
export function vector(yaw: number, pitch: number): Vec {
  return { x: Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: Math.cos(yaw) * Math.cos(pitch) }
}
export function randomGenerator(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}
export function smokeLength(a: Vec, b: Vec, effects: Effect[]) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    dz = b.z - a.z,
    len = Math.hypot(dx, dy, dz) || 0.001
  let total = 0
  for (const e of effects) {
    if (e.kind !== 7) continue
    const x = e.pos.x - a.x,
      y = e.pos.y - a.y,
      z = e.pos.z - a.z
    const proj = (x * dx + y * dy + z * dz) / len
    const chord = Math.sqrt(Math.max(0, 9 - x * x - y * y - z * z + proj * proj))
    total += Math.max(0, Math.min(len, proj + chord) - Math.max(0, proj - chord))
  }
  return total
}
