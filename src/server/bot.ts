import { quay } from '../shared/terminal.ts'
import {
  angle,
  clamp,
  distance,
  floorHeight,
  point,
  unobstructed,
  visible,
  type Vec,
} from '../shared/level.ts'
import {
  eye,
  gear,
  idle,
  keys,
  randomGenerator,
  smokeLength,
  type Player,
  type Rules,
  type Snapshot,
} from '../shared/rules.ts'
import { Retrieval } from './retrieve.ts'
import type { Navigation } from './navigation.ts'

interface Observation {
  id: number
  pos: Vec
  clear: boolean
  feet: Vec
}
export class Brain {
  random: () => number
  nav: Navigation
  rules: Rules
  state = 'Patrol'
  path: Vec[] = []
  goal: Vec | null = null
  target: Observation | null = null
  lastSeen: Vec | null = null
  forget = 0
  reaction = 0
  errorX = 0
  errorY = 0
  change = 0
  strafe = 1
  nextTurn = 0
  lastPos: Vec | undefined
  pickup = new Retrieval()
  investigatedSpawn = false
  guardCache = new WeakMap<Vec, Vec>()
  triggerUp = 0
  stuck = 0
  sideStep = 0
  constructor(nav: Navigation, rules: Rules, seed: number) {
    this.nav = nav
    this.rules = rules
    this.random = randomGenerator(seed)
  }
  hear(me: Player, pos: Vec, loud: boolean, now: number) {
    if (this.target || this.forget > now) return
    if (distance(me, pos) > (loud ? 32 : 10)) return
    const direct = unobstructed(this.nav.level, eye(me), { ...pos, y: pos.y + 0.4 })
    if (Math.hypot(distance(me, pos), me.y - pos.y) > (loud ? 32 : 10) * (direct ? 1 : 0.55)) return
    const cell = direct ? 2 : 5
    const estimate = point(Math.round(pos.x / cell) * cell, Math.round(pos.z / cell) * cell, pos.y)
    const y = floorHeight(this.nav.level, estimate)
    this.lastSeen = Number.isFinite(y) ? { ...estimate, y } : this.nav.nodes[this.nav.nearest(estimate)]
    this.forget = now + 95
  }
  perceive(me: Player, s: Snapshot): Observation | null {
    if (me.flash > 10) return null
    const a = eye(me)
    let best: Observation | null = null
    let nearest = Infinity
    for (const other of s.people) {
      if (other.side === me.side || other.hp <= 0) continue
      const d = distance(me, other)
      if (d > 48 || d >= nearest) continue
      const theta = Math.atan2(other.x - me.x, other.z - me.z)
      if (Math.abs(angle(theta - me.yaw)) > 1.12) continue
      const b = eye(other)
      if (Math.abs(Math.atan2(b.y - a.y, d) - me.pitch) > 0.92 || smokeLength(a, b, s.effects) > 0.42)
        continue
      const clear = unobstructed(this.nav.level, a, b)
      if (!clear && !visible(this.nav.level, a, b)) continue
      // An unobstructed opponent always takes precedence over one behind glass.
      const cost = d + (clear ? 0 : 48)
      if (cost >= nearest) continue
      best = { id: other.id, pos: b, clear, feet: point(other.x, other.z, other.y) }
      nearest = cost
    }
    return best
  }
  guard(goal: Vec, rank: number, side: number) {
    // Different positions around a shared objective keep squad members off the same corner.
    const known = this.guardCache.get(goal)
    if (known) return known
    const dest = point(
      goal.x + [-2.8, 2.6, 0][rank % 3],
      goal.z + (side ? 1 : -1) * (2.2 + (rank % 2)),
      goal.y,
    )
    const node = this.nav.nodes[this.nav.nearest(dest)]
    this.guardCache.set(goal, node)
    return node
  }
  act(me: Player, s: Snapshot) {
    const i = idle(me.yaw),
      now = s.tick,
      skill = this.rules.skill
    if (this.rules.profile === 2) {
      this.state = 'Nieruchomy'
      return i
    }
    if (this.rules.profile === 1) {
      this.state = 'Ruchomy'
      if (Math.abs(me.x) > 2.7) this.strafe = -Math.sign(me.x)
      i.x = -this.strafe
      return i
    }
    if (me.climb) {
      this.state = 'Wspinanie'
      return i
    }
    if (now % 6 === me.id % 6) {
      const visible = this.perceive(me, s)
      if (visible) {
        if (this.target?.id !== visible.id) {
          this.reaction = now + [30, 18, 12][skill] + Math.floor(this.random() * [13, 10, 7][skill])
          this.change = 0
        }
        this.lastSeen = visible.feet
        this.forget = now + [90, 180, 240][skill]
      }
      this.target = visible
    }
    if (this.forget < now) this.lastSeen = null
    if (!me.ammo[me.weapon]) i.bits |= keys.reload
    if (!me.ammo[me.weapon] && !me.reserve[me.weapon])
      i.slot = me.ammo[me.secondary] > 0 || me.reserve[me.secondary] > 0 ? me.secondary : 5
    const { mode } = this.rules
    const rank = s.people.filter((p) => p.side === me.side && p.id < me.id).length
    const escorts = mode === 'rescue' && me.side === 1
    const following = escorts && s.hostages.some((h) => !h.saved && h.leader === me.id)
    const runner =
      escorts &&
      (rank % 2 === 0 || following || s.people.filter((p) => p.side === 1 && p.hp && p.bot).length === 1)
    if (
      this.target &&
      (this.target.clear || this.nav.level.id === 'terminal') &&
      me.progress < 1 &&
      (!runner || distance(me, this.target.pos) < (following ? 4.5 : 7.5))
    ) {
      const p = this.target.pos,
        d = distance(me, p)
      this.state = now < this.reaction ? 'Reakcja' : 'Kontakt'
      if (now < this.reaction) {
        i.pitch = me.pitch
        return i
      }
      if (now >= this.change) {
        const error = [0.16, 0.085, 0.043][skill]
        this.errorX = (this.random() - 0.5) * 2 * error
        this.errorY = (this.random() - 0.5) * error
        this.change = now + 12 + Math.floor(this.random() * 12)
      }
      const theta = Math.atan2(p.x - me.x, p.z - me.z)
      i.yaw += clamp(angle(theta - me.yaw + this.errorX), -0.087, 0.087)
      const elev = Math.atan2(p.y - 0.38 - eye(me).y, d) + this.errorY
      i.pitch = me.pitch + clamp(elev - me.pitch, -0.06, 0.06)
      if (now > this.nextTurn) {
        this.strafe = [-1, 0, 1][Math.floor(this.random() * 3)]
        this.nextTurn = now + 35
      }
      i.x = this.strafe
      i.z = me.weapon === 5 ? 1 : d > 15 ? 1 : d < 3 ? -1 : 0
      const weapon = gear[me.weapon]
      if (
        Math.abs(angle(theta - i.yaw)) < 0.2 &&
        (this.nav.level.id === 'terminal'
          ? visible(this.nav.level, eye(me), p)
          : unobstructed(this.nav.level, eye(me), p)) &&
        now % 43 < [18, 25, 33][skill] &&
        (weapon.auto || (now >= this.triggerUp && me.cool <= 1))
      ) {
        i.bits |= keys.fire
        if (!weapon.auto) this.triggerUp = now + Math.max(3, weapon.interval)
      }
      return i
    }
    this.state = this.lastSeen ? 'Sprawdza miejsce' : 'Patrol'
    let pos = runner ? null : this.lastSeen
    const level = this.nav.level
    const inReach = (goal: Vec, range: number) =>
      distance(me, goal) < range &&
      Math.abs(me.y - goal.y) < 1.1 &&
      unobstructed(level, eye(me), { ...goal, y: goal.y + 0.65 })
    if (mode === 'mission' && !me.side) {
      const retrieve = this.pickup.control(this.nav, me, s.site < 0 ? s.device : null)
      if (retrieve) {
        this.state = s.device && s.site < 0 ? 'Odzyskuje moduł' : 'Zejście'
        this.goal = null
        return retrieve
      }
    }
    if (mode === 'mission' && level.sites.length) {
      const holder = s.people.find((p) => p.id === s.holder && p.side === me.side)
      const attackSite = (s.round - 1 + (holder ? Math.floor(holder.id / 2) : 0)) % level.sites.length
      const assignment = me.side
        ? rank + s.round - 1
        : attackSite + (me.id !== s.holder && rank % 3 === 2 ? 1 : 0)
      const site = level.sites[assignment % level.sites.length]
      if (s.site >= 0 && s.device) {
        if (me.side) {
          pos = s.device
          if (inReach(pos, 2.4)) i.bits |= keys.use
        } else if (!pos) pos = this.guard(s.device, rank, me.side)
      } else if (!me.side && s.device) pos = s.device
      else if (me.id === s.holder) {
        pos = site
        if (inReach(site, 2.55)) i.bits |= keys.use
      } else if (!pos) {
        const gallery = me.side === 1 && rank === 3 ? level.rooms?.find((r) => r.name === 'Galeria') : null
        if (level.id === 'terminal' && (rank === 3 || rank === 8)) pos = point(site.x, 0, quay)
        else pos = gallery ? point(gallery.x, gallery.z, gallery.floor) : this.guard(site, rank, me.side)
      }
    }
    if (mode === 'rescue' && (!pos || me.progress > 0)) {
      if (me.side === 1) {
        const available = s.hostages.filter((h) => !h.saved && h.leader < 0)
        if (following || !available.length) pos = level.rescue
        else {
          pos = available[rank % available.length].pos
          if (inReach(pos, 1.9)) i.bits |= keys.use
        }
      } else if (level.captives.length) {
        const station =
          rank % 3 === 1 && level.sites.length
            ? level.sites[(rank + s.round - 1) % level.sites.length]
            : level.captives[(rank + s.round - 1) % level.captives.length]
        pos = this.guard(station, rank, me.side)
      }
    }
    if (mode === 'duel' && !pos && !this.investigatedSpawn) {
      pos = level.starts[me.side ? 0 : 1][0]
      if (distance(me, pos) < 2) this.investigatedSpawn = true
    }
    if (i.bits & keys.use) {
      this.state = 'Cel'
      return i
    }
    if (
      pos &&
      distance(me, pos) < (s.device === pos && s.site < 0 ? 0.65 : 0.95) &&
      Math.abs(pos.y - me.y) < 0.95
    ) {
      i.yaw += 0.037
      if (pos === this.lastSeen) this.lastSeen = null
      return i
    }
    if (
      !this.goal ||
      !this.path.length ||
      (pos && distance(this.goal, pos) > 1.2) ||
      distance(me, this.goal) < 0.7
    ) {
      this.goal = pos ?? this.nav.nodes[Math.floor(this.random() * this.nav.nodes.length)]
      this.path = this.nav.path(me, this.goal)
    }
    const waypoint = this.nav.nextPoint(me, this.path)
    if (!waypoint) {
      this.goal = null
      return i
    }
    const theta = Math.atan2(waypoint.x - me.x, waypoint.z - me.z)
    i.yaw += clamp(angle(theta - me.yaw), -0.105, 0.105)
    i.z = Math.cos(theta - i.yaw)
    i.x = Math.sin(theta - i.yaw)
    if (now % 42 === me.id % 42) {
      if (this.lastPos && distance(me, this.lastPos) < 0.42) {
        this.stuck++
        this.goal = null
        this.sideStep = now + 14 + (this.stuck % 3) * 4
      } else this.stuck = 0
      this.lastPos = point(me.x, me.z)
    }
    if (this.sideStep > now) {
      i.x = this.stuck % 2 ? 1 : -1
      i.z = -0.2
      if (this.stuck > 1 && me.ground) i.bits |= keys.jump
      this.state = 'Zmiana trasy'
    }
    return i
  }
}
