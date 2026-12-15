import type { Level, Vec } from '../shared/level.ts'
import type { Player, Snapshot } from '../shared/rules.ts'
import { el } from './preferences.ts'

export class Radar {
  last = -Infinity
  draw(s: Snapshot, l: Level, me: Player, now: number, yaw: number) {
    if (now - this.last < 65) return
    this.last = now
    const canvas = el<HTMLCanvasElement>('radar')
    canvas.hidden = false
    const c = canvas.getContext('2d')!
    const scale = 378 / Math.max(l.w, l.d)
    c.resetTransform()
    c.clearRect(0, 0, 420, 420)
    c.translate(210, 210)
    const world = (v: Vec) => [v.x * scale, -v.z * scale] as const
    for (const b of l.blocks) {
      const floor = b.kind === 'floor',
        above = b.kind === 'platform' || b.kind === 'stairs'
      if (b.kind === 'wall' && b.y - b.h / 2 > me.y + 1.6) continue
      c.fillStyle = floor
        ? '#42505a'
        : above
          ? me.y > 1.3
            ? '#689dab'
            : '#628290a6'
          : b.kind === 'glass'
            ? '#b8e4ef'
            : '#162128'
      c.fillRect(
        (b.x - b.w * 0.5) * scale,
        (-b.z - b.d * 0.5) * scale,
        Math.max(1.7, b.w * scale),
        Math.max(1.7, b.d * scale),
      )
    }
    const label = (v: Vec, t: string, color = '#ffb46f') => {
      c.font = 'bold 30px "Barlow Condensed"'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.lineWidth = 7
      c.strokeStyle = '#171c21'
      c.strokeText(t, ...world(v))
      c.fillStyle = color
      c.fillText(t, ...world(v))
    }
    for (const ldr of l.ladders ?? []) {
      c.fillStyle = '#ffcf53'
      c.fillRect(ldr.x * scale - 3, -ldr.z * scale - 4, 6, 8)
    }
    if (s.hostages.length) {
      label(l.rescue, 'E', '#92ffe5')
      for (const h of s.hostages) if (!h.saved && (me.side || h.leader < 0)) label(h.pos, '◆')
    } else {
      l.sites.forEach((v, i) => {
        if (s.site < 0 || s.site === i) label(v, i ? 'B' : 'A')
      })
      if (s.device && (!me.side || s.site >= 0)) label(s.device, '◉', '#ffe16f')
    }
    for (const p of l.ladders ? [...s.people.filter((p) => p.id !== me.id), me] : s.people)
      if (p.side === me.side && p.hp > 0) {
        const [x, y] = world(p),
          own = p.id === me.id
        c.save()
        c.translate(x, y)
        if (l.ladders && !own) c.scale(0.63, 0.63)
        c.rotate(own ? yaw : p.yaw)
        c.beginPath()
        c.moveTo(0, own ? -21 : -13)
        c.lineTo(own ? 13 : 9, 10)
        c.lineTo(0, 6)
        c.lineTo(own ? -13 : -9, 10)
        c.closePath()
        c.strokeStyle = '#08191f'
        c.lineWidth = 4
        c.stroke()
        c.fillStyle = own ? 'white' : p.side ? '#ff9b60' : '#82e1fa'
        c.fill()
        if (s.holder === p.id) {
          c.strokeStyle = '#ffd56b'
          c.beginPath()
          c.arc(0, 0, 18, 0, Math.PI * 2)
          c.stroke()
        }
        c.restore()
        if (Math.abs(p.y - me.y) > 1.4) {
          c.fillStyle = 'white'
          c.font = 'bold 23px sans-serif'
          c.fillText(p.y > me.y ? '↑' : '↓', x + 16, y - 9)
        }
      }
  }
}
