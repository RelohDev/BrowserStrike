import { escortPose, followRate } from './escort.ts'
import { gridPosition, newRace, record, timeLimit, track } from '../shared/course.ts'
import { paceRunner } from './paceRunner.ts'
import { dropStart, settle } from '../shared/drop.ts'
import {
  clamp,
  distance,
  levels,
  point,
  floorHeight,
  surface,
  block,
  rayBox,
  wallDistance,
  unobstructed,
  type Level,
  type Vec,
} from '../shared/level.ts'
import {
  body,
  eye,
  gear,
  equipped,
  owns,
  height,
  idle,
  keys,
  randomGenerator,
  scatter,
  speed,
  vector,
  type Action,
  type Body,
  type Control,
  type Player,
  levelId,
  roundTicks,
  type Rules,
  type Snapshot,
} from '../shared/rules.ts'
import { contactIndex } from '../shared/pace.ts'
import { Motion } from '../shared/motion.ts'
import { navigation } from './navigation.ts'
import { Brain } from './bot.ts'

const names = [
  'CYJAN',
  'RASTER',
  'FOLIA',
  'INDYGO',
  'BLENDA',
  'TONER',
  'MASKA',
  'OFFSET',
  'PIGMENT',
  'MATRYCA',
  'PUNKT',
  'PAPIER',
  'DOK',
  'PROM',
  'BOJA',
  'RAMA',
  'FARBA',
  'FOIL',
  'ŁADUNEK',
  'KABEL',
  'FAZA',
  'DELTA',
  'FOKA',
  'RUMPEL',
]
const pos = (p: Vec): Vec => ({ x: p.x, y: p.y, z: p.z })
export function zones(p: Body) {
  const h = height(p)
  return [
    block('box', p.x, p.z, 0.356, 0.356, 0.36, p.y + h - 0.36),
    block('box', p.x, p.z, 0.6, 0.48, h * 0.46, p.y + h * 0.54 - 0.36),
    block('box', p.x, p.z, 0.47, 0.42, h * 0.54 - 0.36, p.y),
  ]
}
function newPlayer(id: number): Player {
  return {
    ...body(point(0, 0), id % 2),
    id,
    name: 'BOT ' + names[id],
    side: id % 2,
    bot: true,
    hp: 100,
    armor: 0,
    helmet: false,
    secondary: 0,
    burst: 0,
    hits: 0,
    eliminator: -1,
    ack: 0,
    money: 2200,
    weapon: 1,
    ammo: gear.map((g, w) => (w < 2 ? g.mag : -1)),
    reserve: gear.map((g, w) => (w < 2 ? g.stock : 0)),
    cool: 0,
    loading: 0,
    chain: 0,
    since: 999,
    zoom: 0,
    kills: 0,
    deaths: 0,
    assists: 0,
    flash: 0,
    progress: 0,
    activity: '',
    skin: id % 5,
  }
}
function issue(p: Player, weapon: number) {
  if (weapon === 13) {
    p.armor = 100
    return
  }
  if (weapon === 14) {
    p.helmet = true
    return
  }
  const type = gear[weapon].category
  if (type === 'primary' || type === 'secondary') {
    const other = equipped(p, type)
    if (other >= 0) {
      p.ammo[other] = -1
      p.reserve[other] = 0
    }
    if (type === 'secondary') p.secondary = weapon
  }
  p.burst = 0
  p.ammo[weapon] = gear[weapon].mag
  p.reserve[weapon] = gear[weapon].stock
  p.weapon = weapon
  p.loading = p.zoom = p.chain = 0
}
export class Match {
  rules: Rules
  level: Level
  motion: Motion
  s: Snapshot
  bots = new Map<number, Brain>()
  events: Action[] = []
  commands: Control[] = []
  pressed: number[] = []
  lastReceived: number[] = []
  history: { tick: number; poses: Body[] }[] = []
  hits = new Map<string, { t: number; amount: number }[]>()
  followers: Body[] = []
  using: string[] = []
  random: () => number
  teams = new Map<number, number>()
  liveAt = 0
  lastDrop = -1
  pickupAfter = 0
  pickedAt: boolean[] = []
  hostRoutes: Vec[][] = []
  hostDelays: number[] = []
  constructor(rules: Rules, custom?: Level) {
    if (rules.course)
      rules =
        rules.mode === 'duel' && !rules.online && !rules.custom && !custom
          ? { ...rules, lobby: false, size: 1, expanded: true, profile: 0, brake: 40 }
          : { ...rules, course: false }
    this.rules = rules
    this.random = randomGenerator(rules.seed)
    this.motion = new Motion(custom ?? levels[levelId(rules)])
    this.level = this.motion.level
    this.s = {
      t: 'state',
      tick: 0,
      phase: 'waiting',
      round: 0,
      left: 0,
      people: Array.from({ length: rules.size * 2 }, (_, id) => newPlayer(id)),
      score: [0, 0],
      verdict: '',
      effects: [],
      loot: [],
      holder: -1,
      device: null,
      site: -1,
      hostages: [],
      paused: false,
      stateAI: '',
    }
    this.arrange()
  }
  arrange() {
    const counts = [0, 0]
    for (const p of this.s.people) Object.assign(p, body(this.level.starts[p.side][counts[p.side]++], p.side))
  }
  get duel() {
    return this.rules.mode === 'duel'
  }
  attach(id: number, name: string, skin = 0) {
    const p = this.s.people[id]
    p.name = name
    p.bot = false
    p.skin = skin
    p.ack = 0
    this.bots.delete(id)
    this.commands[id] = idle(p.yaw)
  }
  newSeat(id: number) {
    const p = this.s.people[id]
    p.kills = p.assists = p.deaths = 0
    p.armor = 0
    p.helmet = false
    p.hp = 100
    p.money = 2200
    p.ammo.fill(-1)
    p.reserve.fill(0)
    issue(p, 5)
    issue(p, 0)
  }
  requestTeam(id: number, side: number) {
    if (this.duel || !(side === 0 || side === 1)) return false
    const p = this.s.people[id]
    if (p.bot) return false
    this.teams.delete(id)
    if (p.side === side) return true
    const bot = this.s.people.find(
      (q) => q.side === side && q.bot && ![...this.teams.values()].includes(q.id),
    )
    if (!bot) return false
    if (this.s.phase === 'waiting') {
      bot.side = p.side
      p.side = side
      this.arrange()
    } else this.teams.set(id, bot.id)
    return true
  }
  warmup() {
    this.reset(true)
    this.s.phase = 'warmup'
    this.s.left = 900
    this.s.holder = -1
    this.s.hostages = []
    for (const p of this.s.people) {
      issue(p, 1)
      p.armor = 0
      p.helmet = false
    }
  }
  reset(keepTeams = false) {
    this.teams.clear()
    this.events = []
    const s = this.s
    for (const p of s.people) {
      p.kills = p.assists = p.deaths = 0
      if (!keepTeams) p.side = p.id % 2
    }
    s.score = [0, 0]
    s.round = 0
    s.tick = 0
    s.paused = false
    this.random = randomGenerator(this.rules.seed)
    this.startRound()
  }
  startRound() {
    const s = this.s,
      r = this.rules
    if (this.motion.panes.size) {
      s.broken = []
      this.motion.syncBroken(s.broken)
    }
    s.round++
    s.epoch = (s.epoch ?? 0) + 1
    this.liveAt = 0
    this.using = []
    s.phase = 'ready'
    if (r.course) s.race = newRace()
    s.left = this.duel ? 180 : 600
    s.verdict = ''
    s.effects = []
    s.loot = []
    this.lastDrop = -1
    this.pickupAfter = 0
    s.holder = -1
    s.site = -1
    s.device = null
    delete s.released
    s.hostages =
      r.mode === 'rescue' ? this.level.captives.map((a) => ({ pos: { ...a }, leader: -1, saved: false })) : []
    this.followers = s.hostages.map((h) => body(h.pos, 0))
    this.hostRoutes = []
    this.hostDelays = []
    this.history = []
    this.pressed = []
    this.pickedAt = []
    this.hits.clear()
    this.bots.clear()
    const swap = !this.duel && s.round === 4
    if (swap) s.score.reverse()
    for (const [a, b] of this.teams) {
      const p = s.people[a],
        bot = s.people[b]
      if (!swap && !p.bot && bot.bot) {
        ;[p.side, bot.side] = [bot.side, p.side]
      }
    }
    this.teams.clear()
    const counts = [0, 0]
    for (const p of s.people) {
      if (swap) p.side = 1 - p.side
      const fresh = swap || s.round === 1
      const spawn = s.race
        ? gridPosition(p.id)
        : this.duel && !r.custom && r.profile > 0 && p.bot
          ? point(0, -4)
          : this.level.starts[p.side][counts[p.side]++]
      Object.assign(p, body(spawn, s.race ? 0 : p.side))
      // Give each human a view down a lane instead of facing the back of a printing unit.
      if (!p.bot && !this.duel && this.level.rooms?.length) {
        const left = spawn.x < this.level.rooms[0].x
        p.yaw += (left ? -1 : 1) * (p.side ? -1 : 1) * 0.68
      }
      if (fresh) p.money = 2200
      if (this.duel || fresh || p.hp === 0) {
        p.armor = 0
        p.helmet = false
        p.ammo = gear.map(() => -1)
        p.reserve = gear.map(() => 0)
        issue(p, 5)
        issue(p, 0)
        if (this.duel) issue(p, p.bot ? 1 : r.starter)
      } else
        p.ammo.forEach((v, w) => {
          if (v >= 0) {
            p.ammo[w] = gear[w].mag
            p.reserve[w] = gear[w].stock
          }
        })
      p.hits = p.burst = 0
      p.eliminator = -1
      p.hp = 100
      p.cool = p.loading = p.zoom = p.flash = p.chain = p.progress = 0
      p.since = 999
      p.activity = ''
      this.commands[p.id] = idle(p.yaw)
      this.lastReceived[p.id] = s.tick
      if (p.bot && !s.race) {
        this.bots.set(p.id, new Brain(navigation(this.level), r, r.seed + 100 * s.round + p.id))
        if (!this.duel) {
          if (equipped(p, 'primary') < 0) {
            const menu = [1, 3, 4, 10, 11, 12, 2],
              first = (Math.floor(p.id / 2) + s.round - 1) % menu.length
            for (let n = 0; n < menu.length; n++) {
              const id = menu[(first + n) % menu.length]
              if (p.money >= gear[id].cost) {
                issue(p, id)
                p.money -= gear[id].cost
                break
              }
            }
          }
          for (const id of [13, 14])
            if (!owns(p, id) && p.money >= gear[id].cost) {
              issue(p, id)
              p.money -= gear[id].cost
            }
        }
      }
    }
    if (r.mode === 'mission') {
      const t = s.people.filter((p) => p.side === 0 && !s.offline?.includes(p.id))
      if (t.length) s.holder = t[Math.floor(this.random() * t.length)].id
    }
  }
  canBuy(p: Player) {
    const s = this.s
    return (
      !this.duel &&
      p.hp > 0 &&
      (s.phase === 'ready' || (s.phase === 'live' && s.tick - this.liveAt < 300)) &&
      this.level.starts[p.side].some((v) => distance(v, p) < 5 && Math.abs(p.y - v.y) < 1.1)
    )
  }
  buy(id: number, w: number) {
    const p = this.s.people[id]
    if (
      !this.canBuy(p) ||
      !Number.isInteger(w) ||
      !gear[w] ||
      gear[w].cost === 0 ||
      p.money < gear[w].cost ||
      owns(p, w)
    )
      return false
    issue(p, w)
    p.money -= gear[w].cost
    this.events.push({ t: 'event', kind: 'buy', id, pos: pos(p), weapon: w })
    return true
  }
  input(id: number, i: Control) {
    const p = this.s.people[id],
      prev = this.commands[id]
    if (!p || p.bot || i.seq <= p.ack) return
    // Merge edges when more than one sample arrives before a fixed step.
    if (prev && prev.seq > p.ack) {
      i.bits |= prev.bits
      if (i.slot < 0) i.slot = prev.slot
    }
    this.commands[id] = i
    this.lastReceived[id] = this.s.tick
  }
  disconnect(p: Player) {
    this.drop(p)
    this.commands[p.id] = idle(p.yaw)
    p.hp = 0
    for (const h of this.s.hostages)
      if (h.leader === p.id) {
        h.leader = -1
        delete h.waiting
      }
  }
  drop(p: Player) {
    if (this.s.holder !== p.id) return
    this.s.holder = -1
    this.lastDrop = p.id
    this.pickupAfter = this.s.tick + 75
    this.s.device = this.onFloor(p)
    this.s.released = dropStart(p, this.s.tick)
    this.emit({ t: 'event', kind: 'action', id: p.id, pos: this.s.device, reason: 'Moduł upuszczony' })
  }
  onFloor(v: Vec) {
    const y = floorHeight(this.level, v)
    return point(v.x, v.z, Number.isFinite(y) ? y : v.y)
  }
  discard(p: Player) {
    const w = p.weapon
    if (w === 0 || w === 5 || p.ammo[w] < 0) return
    const loot = this.s.loot
    if (loot.length >= 24) loot.shift()
    const release = dropStart(p, this.s.tick)
    loot.push({
      pos: settle(this.level, p, release),
      release,
      weapon: w,
      ammo: p.ammo[w],
      reserve: p.reserve[w],
    })
    p.ammo[w] = -1
    p.reserve[w] = 0
    if (w === p.secondary) issue(p, 0)
    p.weapon = p.secondary
    p.burst = p.zoom = p.loading = p.chain = 0
  }
  award(p: Player, amount: number) {
    if (!this.duel && this.s.phase === 'live') p.money = Math.min(6000, p.money + amount)
  }
  damage(p: Player, v: Player, amount: number, zone = 1) {
    if (p.side === v.side || v.hp <= 0) return 0
    const helmet = zone === 0 && v.helmet
    const absorbed = helmet
      ? Math.round(amount * 0.35)
      : zone === 1
        ? Math.min(v.armor, Math.round(amount * 0.35))
        : 0
    if (helmet) v.helmet = false
    else v.armor -= absorbed
    const damage = Math.min(v.hp, amount - absorbed)
    v.hp -= damage
    p.hits++
    const key = p.id + '/' + v.id,
      t = this.s.tick
    const recent = (this.hits.get(key) ?? []).filter((hit) => hit.t >= t - 600)
    recent.push({ t, amount: damage })
    this.hits.set(key, recent)
    this.emit({
      t: 'event',
      kind: 'hit',
      id: p.id,
      victim: v.id,
      weapon: p.weapon,
      pos: pos(v),
      damage,
      zone,
      absorbed,
      tick: t,
    })
    if (!v.hp) {
      v.eliminator = p.id
      this.emit({
        t: 'event',
        kind: 'out',
        id: p.id,
        victim: v.id,
        weapon: p.weapon,
        pos: pos(v),
        zone,
        tick: t,
      })
      if (this.s.phase === 'warmup') return damage
      v.deaths++
      p.kills++
      this.award(p, 250)
      this.drop(v)
      for (const q of this.s.people) {
        const history = this.hits.get(q.id + '/' + v.id)
        if (
          q.id !== p.id &&
          history &&
          history.reduce((n, h) => n + (h.t >= t - 600 ? h.amount : 0), 0) >= 25
        ) {
          q.assists++
          this.award(q, 100)
        }
      }
    }
    return damage
  }
  emit(e: Action) {
    this.events.push(e)
    if (e.kind === 'shot' || e.kind === 'foot' || e.kind === 'slide')
      for (const [id, b] of this.bots) {
        const p = this.s.people[id]
        if (p.side !== this.s.people[e.id].side) b.hear(p, e.pos, e.kind === 'shot', this.s.tick)
      }
  }
  shoot(p: Player, input: Control) {
    const s = this.s,
      w = p.weapon,
      g = gear[w],
      from = eye(p),
      spread = scatter(p)
    const past = p.bot
      ? undefined
      : this.history.find((v) => v.tick === clamp(Math.round(input.view), s.tick - 6, s.tick))
    const rewind = past ? s.tick - past.tick : 0
    const e: Action = {
      t: 'event',
      kind: 'shot',
      id: p.id,
      pos: from,
      weapon: w,
      rewind,
      seq: input.seq,
      tick: s.tick,
      spread,
      reason: spread > 0.02 ? 'Ruch lub seria' : 'Poza celem',
    }
    if (g.effect) {
      const v = vector(p.yaw, p.pitch),
        d = clamp(wallDistance(this.level, from, v) - 0.24, 0, 8)
      const center = point(from.x + v.x * d, from.z + v.z * d, Math.max(0.5, from.y + v.y * d))
      s.effects.push({ kind: w, pos: center, until: s.tick + (w === 7 ? 420 : 18) })
      for (const q of s.people) {
        if (!q.hp || !unobstructed(this.level, center, eye(q))) continue
        const range = Math.hypot(distance(center, q), center.y - eye(q).y)
        if (w === 6 && range < 5) this.damage(p, q, Math.ceil(65 * (1 - range / 5)))
        if (w === 8 && range < 8) q.flash = Math.max(q.flash, Math.ceil(120 * (1 - range / 8)))
      }
      e.end = center
      p.ammo[w] = -1
      p.weapon = p.secondary
    } else {
      const amount = g.pellets ?? 1
      for (let n = 0; n < amount; n++) {
        const a = this.random() * Math.PI * 2,
          r = Math.sqrt(this.random()) * (spread + (w === 4 ? 0.071 : 0))
        const dir = vector(
          p.yaw + r * Math.cos(a),
          p.pitch + r * Math.sin(a) + Math.min(0.023, p.chain * 0.0025),
        )
        let nearest = Math.min(w === 5 ? 1.6 : 95, wallDistance(this.level, from, dir)),
          victim: Player | undefined,
          zone = 0
        for (const v of s.people) {
          if (v.side === p.side || v.hp <= 0) continue
          const hitZones = zones(past?.poses[v.id] ?? v)
          for (let k = 0; k < hitZones.length; k++) {
            const t = rayBox(from, dir, hitZones[k])
            if (t < nearest) {
              nearest = t
              victim = v
              zone = k
            }
          }
        }
        if (!n || victim)
          e.end = { x: from.x + dir.x * nearest, y: from.y + dir.y * nearest, z: from.z + dir.z * nearest }
        if (victim) {
          e.victim = victim.id
          const pose = past?.poses[victim.id] ?? victim
          if (!this.rules.online) e.trace = { pos: pos(pose), height: height(pose), end: e.end! }
          e.material = undefined
          e.zone = zone
          e.damage =
            (e.damage ?? 0) + this.damage(p, victim, Math.round(g.power * [1.6, 1, 0.75][zone]), zone)
          e.reason = ['Górna strefa', 'Środek', 'Dolna strefa'][zone]
        } else if (!n && nearest < (w === 5 ? 1.6 : 95)) {
          const b = this.level.blocks.find((b) => Math.abs(rayBox(from, dir, b) - nearest) < 0.0001)
          if (b) {
            if (b.pane !== undefined) {
              const ids = (this.s.broken ??= [])
              ids.push(b.pane)
              this.motion.syncBroken(ids)
            }
            e.material =
              b.surface ??
              (
                { glass: 'szklo', box: 'drewno', roll: 'drewno', wall: 'beton', floor: 'beton' } as Record<
                  string,
                  string
                >
              )[b.kind] ??
              'metal'
            e.reason = b.kind === 'glass' ? 'Szkło' : nearest < 4 ? 'Przeszkoda' : e.reason
          }
        }
      }
      if (w !== 5) p.ammo[w]--
    }
    if (g.burst) p.burst = Math.min(p.ammo[w], p.burst > 0 ? p.burst - 1 : g.burst - 1)
    p.cool = g.burst && !p.burst ? 18 : g.interval
    p.chain = Math.min(10, p.chain + 1)
    p.since = 0
    this.emit(e)
  }
  action(p: Player, i: Control, edge: number) {
    if (
      edge & keys.signal &&
      this.rules.mode === 'rescue' &&
      this.s.phase === 'live' &&
      p.hp &&
      p.side &&
      !p.bot
    ) {
      const group = this.s.hostages.filter((h) => !h.saved && h.leader === p.id)
      if (group.length) {
        const wait = !group.some((h) => h.waiting)
        for (const h of group) {
          if (wait) h.waiting = true
          else delete h.waiting
          this.hostRoutes[this.s.hostages.indexOf(h)] = []
        }
        this.emit({ t: 'event', kind: 'action', id: p.id, pos: pos(p), reason: wait ? 'wait' : 'follow' })
      }
    }
    if (p.climb || p.ladder) {
      p.zoom = p.loading = p.burst = p.chain = 0
      p.cool = Math.max(0, p.cool - 1)
      if (p.flash > 0) p.flash--
      return
    }
    if (i.slot >= 0 && p.ammo[i.slot] >= 0 && i.slot !== p.weapon) {
      p.burst = 0
      p.weapon = i.slot
      p.loading = p.zoom = p.chain = 0
      p.cool = Math.max(9, p.cool)
    }
    if (edge & keys.drop) {
      if (this.s.holder === p.id) this.drop(p)
      else this.discard(p)
    }
    const w = p.weapon,
      g = gear[w]
    if (w === 2 && edge & keys.zoom) p.zoom = (p.zoom + 1) % 3
    if (p.since++ >= g.settle - 1) p.chain = 0
    if (p.cool > 0) p.cool--
    if (p.flash > 0) p.flash--
    if (p.loading > 0) {
      if (!--p.loading) {
        const add = Math.min(g.mag - p.ammo[w], p.reserve[w])
        p.ammo[w] += add
        p.reserve[w] -= add
      }
      return
    }
    if ((edge & keys.reload || (i.bits & keys.fire && !p.ammo[w])) && p.reserve[w] > 0 && p.ammo[w] < g.mag) {
      p.burst = 0
      p.loading = g.load
      p.zoom = 0
      this.emit({ t: 'event', kind: 'load', id: p.id, pos: pos(p), weapon: w })
      return
    }
    if (p.cool <= 0 && p.ammo[w] > 0 && (p.burst > 0 || (g.auto ? i.bits : edge) & keys.fire))
      this.shoot(p, i)
  }
  near(p: Player, v: Vec, r: number, high = 0.16) {
    return (
      distance(p, v) < r &&
      Math.abs(p.y - v.y) < 1.15 &&
      unobstructed(this.level, eye(p), { ...v, y: v.y + high })
    )
  }
  hold(p: Player, name: string, duration: number) {
    if (this.using[p.id] !== name) {
      this.using[p.id] = name
      p.progress = 0
    }
    return ++p.progress >= duration
  }
  interact(p: Player, i: Control) {
    const s = this.s
    p.activity = ''
    if (p.climb || p.ladder) {
      p.progress = 0
      return
    }
    if (!(i.bits & keys.use)) this.pickedAt[p.id] = false
    if (this.rules.mode === 'mission') {
      if (
        !p.side &&
        s.site < 0 &&
        s.device &&
        this.near(p, s.device, 1.25) &&
        (p.id !== this.lastDrop || s.tick >= this.pickupAfter)
      ) {
        this.emit({ t: 'event', kind: 'action', id: p.id, pos: pos(p), reason: 'Przejęto moduł' })
        s.holder = p.id
        s.device = null
        delete s.released
      }
      const site = this.level.sites.findIndex((v) => this.near(p, v, 2.8))
      if (p.ground && s.holder === p.id && site >= 0) p.activity = 'Aktywacja'
      if (p.side && s.site >= 0 && s.device && p.ground && this.near(p, s.device, 2.6))
        p.activity = 'Rozbrojenie'
      if (p.activity && i.bits & keys.use) {
        if (this.hold(p, p.activity + (p.side ? s.site : site), p.side ? 300 : 180)) {
          this.award(p, 300)
          this.emit({
            t: 'event',
            kind: 'action',
            id: p.id,
            pos: pos(p),
            reason: p.side ? 'defuse' : 'armed',
          })
          if (p.side) this.finish(1, 'Rozbrojono cel')
          else {
            s.site = site
            s.holder = -1
            s.device = this.onFloor(p)
            s.left = 1500
            p.activity = ''
            p.progress = 0
          }
        }
        return
      }
    } else if (this.rules.mode === 'rescue' && p.side) {
      const h = s.hostages.find(
        (h) =>
          !h.saved &&
          (h.leader < 0 || (!p.bot && h.waiting && h.leader !== p.id)) &&
          this.near(p, h.pos, 2.1, 1.1),
      )
      if (h) {
        p.activity = h.waiting ? 'Przejmij eskortę' : 'Eskorta'
        if (i.bits & keys.use) {
          if (this.hold(p, 'escort' + s.hostages.indexOf(h), 30)) {
            this.hostRoutes[s.hostages.indexOf(h)] = []
            this.emit({ t: 'event', kind: 'action', id: p.id, pos: pos(h.pos), reason: 'Eskorta' })
            h.leader = p.id
            delete h.waiting
            p.progress = 0
          }
          return
        }
      }
    }
    if (!p.bot && !p.activity) {
      const index = s.loot.findIndex(
        (item) =>
          distance(item.pos, p) < 1.35 &&
          Math.abs(item.pos.y - p.y) < 1.1 &&
          p.ammo[item.weapon] < 0 &&
          unobstructed(this.level, eye(p), { ...item.pos, y: item.pos.y + 0.15 }),
      )
      if (index !== -1) {
        const item = s.loot[index]
        p.activity = 'Podnieś ' + gear[item.weapon].name
        if (i.bits & keys.use && p.cool === 0 && this.pickedAt[p.id] !== true) {
          this.pickedAt[p.id] = true
          s.loot.splice(index, 1)
          const type = gear[item.weapon].category
          if (type === 'primary' || type === 'secondary') {
            const other = equipped(p, type)
            if (other !== -1) {
              p.weapon = other
              this.discard(p)
            }
          }
          issue(p, item.weapon)
          p.ammo[item.weapon] = item.ammo
          p.reserve[item.weapon] = item.reserve
          p.cool = 12
          p.activity = ''
        }
      }
    }
    p.progress = 0
  }
  escort() {
    const nav = navigation(this.level)
    this.s.hostages.forEach((h, k) => {
      if (h.saved) return
      const f = this.followers[k],
        i = idle(f.yaw)
      if (h.leader >= 0 && !this.s.people[h.leader]?.hp) {
        h.leader = -1
        delete h.waiting
      }
      const p = this.s.people[h.leader]
      let focus: Vec | undefined
      if (p) {
        const d = distance(p, h.pos)
        const clear = d < 3.2 && Math.abs(p.y - h.pos.y) < 0.6 && this.near(p, h.pos, 3.2, 1.1)
        if (clear) focus = p
        if (p.bot && h.waiting) delete h.waiting
        if (!h.waiting && (!clear || d > 1.25)) {
          if (!this.hostRoutes[k]?.length || this.s.tick >= this.hostDelays[k]) {
            this.hostRoutes[k] = nav.path(h.pos, p)
            this.hostDelays[k] = this.s.tick + 26
          }
          const dest = nav.nextPoint(h.pos, this.hostRoutes[k]) ?? p
          i.yaw = Math.atan2(dest.x - f.x, dest.z - f.z)
          i.z = followRate(f, dest, p, this.s.hostages, k, clear)
        } else this.hostRoutes[k] = []
      } else if (!h.gait || (!speed(f) && f.ground && !f.land && !h.gait.look && !h.gait.vx && !h.gait.vz))
        return
      // An interrupted escort still brakes and lands before waiting in place.
      const before = contactIndex(f.pace)
      this.motion.step(f, i, this.rules.brake)
      h.gait = escortPose(h, f, focus)
      h.pos = pos(f)
      if (!p) return
      if (contactIndex(f.pace) > before && Math.hypot(h.gait.vx, h.gait.vz) > 2.6) {
        this.emit({
          t: 'event',
          kind: 'foot',
          id: p.id,
          pos: pos(f),
          reason: 'escort',
          material: surface(this.level, f),
        })
      }
      if (distance(h.pos, this.level.rescue) < 4 && Math.abs(f.y - this.level.rescue.y) < 1) {
        h.saved = true
        delete h.waiting
        h.leader = -1
        this.award(p, 300)
        this.emit({ t: 'event', kind: 'action', id: p.id, pos: h.pos, reason: 'saved' })
      }
    })
    if (this.s.hostages.every((h) => h.saved)) this.finish(1, 'Udana ewakuacja')
  }
  finish(side: number, verdict: string) {
    const s = this.s
    if (s.phase !== 'live') return
    if (side >= 0) s.score[side]++
    s.verdict = verdict
    for (const p of s.people) p.money = Math.min(6000, p.money + (p.side === side ? 2200 : 1400))
    const over = Math.max(...s.score) >= (this.duel ? 5 : 4) || (!this.duel && s.round >= 6)
    s.phase = over ? 'over' : 'break'
    s.left = over ? 0 : this.duel ? 180 : 300
    this.emit({ t: 'event', kind: 'end', id: side, pos: point(0, 0), reason: verdict })
  }
  step() {
    const s = this.s
    if (s.paused || s.phase === 'waiting' || s.phase === 'over') return
    s.tick++
    s.left--
    if (s.phase === 'warmup' && s.left <= 0) {
      this.reset(true)
      return
    }
    if (s.phase === 'break') {
      if (s.left <= 0) this.startRound()
      return
    }
    if (s.phase === 'ready' && s.left <= 0) {
      s.phase = 'live'
      s.left = roundTicks(this.rules)
      this.liveAt = s.tick
    }
    if (s.phase === 'ready') {
      for (const p of s.people) {
        const i = this.commands[p.id]
        p.yaw = i.yaw
        p.pitch = i.pitch
        p.ack = i.seq
      }
      return
    }
    if (s.race) s.left = timeLimit - ++s.race.elapsed
    s.effects = s.effects.filter((e) => e.until > s.tick)
    // Keep launch details transient. Static items have the same size as before.
    if (s.released && s.tick - s.released[0] > 150) delete s.released
    for (const item of s.loot) if (item.release && s.tick - item.release[0] > 150) delete item.release
    const commands: Control[] = []
    for (const p of s.people) {
      if (!p.hp) continue
      const brain = this.bots.get(p.id)
      let input =
        s.race && p.bot
          ? paceRunner(p, s.race, this.level, this.rules.skill, p.id)
          : brain
            ? brain.act(p, s)
            : this.commands[p.id]
      if (!brain && !(s.race && p.bot) && s.tick - this.lastReceived[p.id] > 10)
        input = { ...idle(p.yaw), pitch: p.pitch, seq: p.ack }
      commands[p.id] = input
      p.ack = input.seq
      const wasSliding = p.slide > 0,
        wasGround = p.ground,
        planted = contactIndex(p.pace)
      const rung = Math.floor(p.y / 0.72)
      const jumped = this.motion.step(p, input, this.rules.brake)
      const sound = (kind: 'jump' | 'grip' | 'land' | 'foot' | 'slide') =>
        this.emit({
          t: 'event',
          kind,
          id: p.id,
          pos: pos(p),
          material: p.ladder ? 'metal' : surface(this.level, p),
          ...(kind === 'jump' && p.climb ? { reason: 'climb' } : {}),
          ...(kind === 'land' ? { impact: p.impact } : {}),
        })
      if (!wasSliding && p.slide > 0) sound('slide')
      if (p.ladder && rung !== Math.floor(p.y / 0.72)) sound('grip')
      if (jumped && !p.ground && p.vy > 0) sound('jump')
      if (p.climb && p.climb.step === 1 && p.climb.carry?.caught) sound('grip')
      if (!wasGround && p.ground && p.impact > 2.3) sound('land')
      if (contactIndex(p.pace) > planted && speed(p) > 2.6 && !(input.bits & (keys.crouch | keys.walk)))
        sound('foot')
      if (s.race && record(s.race, p.id, p)) s.score[p.id]++
    }
    if (s.race) {
      const [player, bot] = s.race.splits
      const finish = player[track.length - 1],
        rival = bot[track.length - 1]
      if (finish || s.left <= 0) {
        s.phase = 'over'
        s.left = 0
        s.verdict = !finish
          ? 'Koniec czasu'
          : !rival || finish < rival
            ? 'Wyprzedzasz bota'
            : finish === rival
              ? 'Remis'
              : 'Bot był szybszy'
      }
      return
    }
    this.history.push({ tick: s.tick, poses: s.people.map((p) => ({ ...p })) })
    if (this.history.length > 15) this.history.shift()
    // Resolve the shots of everyone alive at the start of this tick.
    for (const p of s.people) {
      const i = commands[p.id]
      if (!i) continue
      this.action(p, i, i.bits & ~this.pressed[p.id])
      this.pressed[p.id] = i.bits
    }
    if (s.phase === 'warmup') {
      const counts = [0, 0]
      for (const p of s.people) {
        const index = counts[p.side]++
        if (!p.hp && !s.offline?.includes(p.id)) {
          Object.assign(p, body(this.level.starts[p.side][index], p.side))
          p.hp = 100
          p.flash = 0
          p.cool = 30
          issue(p, 1)
        }
      }
      return
    }
    if (!this.duel) for (const p of s.people) if (!p.hp && commands[p.id]) this.discard(p)
    for (const p of s.people) if (p.hp > 0 && commands[p.id]) this.interact(p, commands[p.id])
    if (this.rules.mode === 'rescue') this.escort()
    s.stateAI = this.rules.online ? '' : (this.bots.get(1)?.state ?? '')
    const t = s.people.some((p) => !p.side && p.hp > 0),
      at = s.people.some((p) => p.side && p.hp > 0)
    if (!t && !at && this.duel) this.finish(-1, 'Remis')
    else if (!at) this.finish(0, 'Eliminacja')
    else if (!t && s.site < 0) this.finish(1, 'Eliminacja')
    else if (s.left <= 0)
      this.finish(
        this.duel ? -1 : this.rules.mode === 'rescue' || s.site >= 0 ? 0 : 1,
        s.site < 0 ? 'Koniec czasu' : 'Cel aktywowany',
      )
  }
  free() {
    this.motion.free()
  }
}
