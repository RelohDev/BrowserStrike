import { ladderAt } from '../shared/ladder.ts'
import { courseHUD } from './courseHUD.ts'
import { climbAt, runningCue } from '../shared/climb.ts'
import { Radar } from './radar.ts'
import { iconFor } from './matchPanel.ts'
import { summarize } from './benchmark.ts'
import {
  eye,
  gear,
  equipped,
  scatter,
  speed,
  smokeLength,
  type Action,
  type Hello,
  type Snapshot,
} from '../shared/rules.ts'
import { distance, point, unobstructed, type Vec } from '../shared/level.ts'
import { clock, el, esc, html, prefs, text, shortcut } from './preferences.ts'
import type { View } from './render.ts'

export type Frame = {
  t: 'frame'
  presentAt: number
  s: Snapshot
  ping: number
  age: number
  correction: number
  queue: number
}
export class Overlay {
  radar = new Radar()
  eliminations: { until: number; line: string }[] = []
  bearing = 0
  damage = 0
  hit = 0
  feed = ''
  until = 0
  last = ''
  lastStats = 0
  samples: number[] = []
  spikes: {
    tick: number
    ms: number
    cpuMs: number
    stages: View['stages']
    gpuMs: number
    calls: number
    at: number
    newShaders: number
    recent: string[]
    fading: number
    mirrored: number
    presented: number
    recentFalls: number
    effects: number
  }[] = []
  private prior = {
    stages: { handsMs: 0, effectsMs: 0, peopleMs: 0, sceneMs: 0 },
    cpu: 0,
    gpu: 0,
    calls: 0,
    shaders: 0,
    added: 0,
    fading: 0,
    mirrored: 0,
    presented: 0,
  }
  private recent: { t: number; kind: string }[] = []
  timing = 0
  showBoard = false
  lost = 0
  dealt = 0
  round = 0
  watch = 0
  boardAt = 0
  report = '—'
  clearMeasurements() {
    this.samples.length = this.spikes.length = this.recent.length = 0
    this.timing = this.lastStats = 0
    this.report = '—'
  }
  event(e: Action, id: number, s: Snapshot) {
    const t = performance.now()
    this.recent.push({ t, kind: e.kind })
    if (this.recent.length > 16) this.recent.shift()
    if (e.kind === 'shot' && e.id === id) {
      this.last =
        (e.reason ?? '') + ' / ' + (e.rewind ?? 0) + ' t / ' + ((e.spread ?? 0) * 1000).toFixed(1) + ' mrad'
    }
    if (e.kind === 'out' && e.victim !== undefined) {
      const a = s.people[e.id],
        b = s.people[e.victim]
      this.eliminations.unshift({
        until: t + 4700,
        line:
          '<div><b class="side' +
          a.side +
          '">' +
          esc(a.name) +
          '</b>' +
          iconFor(e.weapon ?? 0) +
          '<b class="side' +
          b.side +
          '">' +
          esc(b.name) +
          '</b></div>',
      })
      this.eliminations.length = Math.min(4, this.eliminations.length)
    }
    if (e.kind !== 'hit' || !e.damage || (e.victim !== id && e.id !== id)) return
    if (e.victim === id) {
      this.damage = t
      this.lost += e.damage
      const a = s.people[e.id],
        b = s.people[id]
      this.bearing = Math.atan2(a.x - b.x, a.z - b.z)
    } else {
      this.hit = t
      this.dealt += e.damage
    }
    this.feed =
      (e.id === id
        ? 'Trafienie  +' + e.damage + '  ·  ' + ['Góra', 'Środek', 'Dół'][e.zone ?? 1]
        : s.people[e.id].name + '   −' + e.damage) + (e.absorbed ? '  /  osłona ' + e.absorbed : '')
    this.until = t + 1050
  }
  score(s: Snapshot, id: number, ping: number) {
    const rows = s.people
      .slice()
      .sort(
        (p, q) =>
          p.side - q.side || q.kills - p.kills || q.assists - p.assists || p.deaths - q.deaths || p.id - q.id,
      )
      .map(
        (p) =>
          '<tr style="color:' +
          (p.hp ? (p.side ? '#ffa36e' : '#8edbff') : '#949598') +
          '"><td>' +
          (p.side ? 'CT' : 'T') +
          '　' +
          esc(p.name) +
          (p.id === id ? ' ◀' : '') +
          '</td><td>' +
          p.kills +
          '</td><td>' +
          p.assists +
          '</td><td>' +
          p.deaths +
          '</td><td>' +
          (s.offline?.includes(p.id) ? 'Offline' : p.hp ? 'W grze' : 'Poza grą') +
          (s.host === p.id ? ' · Host' : '') +
          '</td><td>' +
          (p.id === id ? ping + ' ms' : p.bot ? 'BOT' : (p.ping ?? 0) + ' ms') +
          '</td></tr>',
      )
    const table = (group: string[]) =>
      '<table><thead><tr><th>Gracz</th><th>Elim.</th><th>Asysty</th><th>Zgony</th><th>Status</th><th>Ping</th></tr></thead><tbody>' +
      group.join('') +
      '</tbody></table>'
    el('board').classList.toggle('large', rows.length > 12)
    html(
      'board',
      '<h2>Wyniki　' +
        s.score.join(' — ') +
        '</h2>' +
        (rows.length > 12
          ? table(rows.slice(0, rows.length / 2)) + table(rows.slice(rows.length / 2))
          : table(rows)),
    )
  }
  update(pkt: Frame, hello: Hello, view: View, time: number, focus: number, kitMode = false) {
    const { s } = pkt,
      { id, rules } = hello,
      p = s.people[id],
      duel = rules.mode === 'duel'
    if (!p) return
    if (this.round !== s.epoch) {
      this.round = s.epoch ?? s.round
      this.eliminations = []
      this.lost = this.dealt = this.until = this.damage = this.hit = 0
    }
    el('hud').classList.toggle('running', !!s.race)
    if (s.race) {
      courseHUD(s, p, view.camera.rotation.y, view.level, this.showBoard)
      this.measure(pkt, view, time, p, s.phase === 'live')
      return
    }
    const frozen = s.phase === 'ready',
      live = s.phase === 'live' || s.phase === 'warmup'
    const me = s.people[focus],
      team = p.side ? 'CT' : 'T',
      waiting = p.bot
    const key = (action: string) => shortcut(prefs.bindings[action])
    if (!duel) this.radar.draw(s, view.level, me, time, view.camera.rotation.y)
    else el('radar').hidden = true
    html(
      'eliminations',
      this.eliminations
        .filter((e) => e.until > time)
        .map((e) => e.line)
        .join(''),
    )
    el('direction').hidden = !this.damage || time - this.damage > 660
    if (!el('direction').hidden)
      el('direction').style.transform =
        'translate(-50%,-50%) rotate(' + (this.bearing - view.camera.rotation.y) + 'rad)'
    html('armor', duel ? '' : '<span>◈</span> ' + me.armor + (me.helmet ? '　◒ Hełm' : ''))
    const items = [equipped(me, 'primary'), me.secondary, 5, ...[6, 7, 8].filter((w) => me.ammo[w] >= 0)]
    html(
      'kit',
      duel
        ? ''
        : items
            .map((w, k) =>
              w < 0
                ? ''
                : '<div class="' +
                  (me.weapon === w && !kitMode ? 'chosen' : '') +
                  '">' +
                  esc(key('slot' + Math.min(k + 1, 4))) +
                  iconFor(w) +
                  '</div>',
            )
            .join('') +
            (s.holder === focus
              ? '<div class="' + (kitMode ? 'chosen' : '') + '">' + esc(key('slot5')) + '　◈</div>'
              : ''),
    )
    const score = el('score')
    const values = [s.score[0], s.score[1], clock(s.left), 'RUNDA ' + s.round]
    score.querySelectorAll('b,span,small').forEach((n, j) => {
      const v = String(values[[0, 2, 3, 1][j]])
      if (n.textContent !== v) n.textContent = v
    })
    let label = duel
      ? (rules.online ? 'Pojedynek LAN' : 'Trening') + '  /  ' + view.level.name
      : team + '  /  ' + p.money + ' kr'
    if (!duel) label += '  ·  ' + s.people.filter((q) => q.side === p.side && q.hp).length + ' żywych'
    text('team', label)
    el('team').style.borderColor = p.side ? '#ff8e4d' : '#62c5e1'
    text('feed', time < this.until ? this.feed : '')
    const led = s.hostages.filter((h) => !h.saved && h.leader === id)
    const objective =
      s.phase === 'warmup'
        ? 'Rozgrzewka' + (s.host === id ? '　·　Enter rozpoczyna mecz' : '')
        : duel
          ? ''
          : rules.mode === 'rescue'
            ? (p.side
                ? led.length
                  ? (led.some((h) => h.waiting)
                      ? key('signal') + ' • Za mną'
                      : key('signal') + ' • Zaczekaj') +
                    '  ·  Prowadzisz ' +
                    led.length
                  : key('use') + ' • Eskortuj do wyjścia'
                : 'Zatrzymaj ewakuację') +
              '  ·  ' +
              s.hostages.filter((h) => h.saved).length +
              '/2'
            : s.site >= 0
              ? (p.side ? 'Rozbrój punkt' : 'Broń punktu') + ' ' + (s.site ? 'B' : 'A')
              : p.side
                ? 'Broń punktów'
                : s.holder === id
                  ? 'Masz moduł • Aktywuj cel klawiszem ' + key('use')
                  : s.device
                    ? 'Odzyskaj moduł'
                    : 'Eskortuj moduł'
    text('goal', objective)
    let msg = '',
      tip = ''
    if (kitMode) tip = 'Moduł • LPM przy celu'
    if (s.phase === 'waiting')
      msg = 'Czekam na drugiego gracza<small>Dołącz z innego komputera przez ten sam adres LAN</small>'
    else if (waiting) msg = 'Dołączysz w kolejnej rundzie'
    else if (frozen)
      msg =
        (duel ? 'Start za ' : s.round === 4 ? 'Zmiana stron • ' : 'Zakupy • ') +
        Math.ceil(s.left / 60) +
        (duel ? '' : '<small>' + esc(key('shop')) + ' • Kup wyposażenie</small>')
    else if (s.phase === 'break') {
      const reason = s.verdict
      const title =
        reason === 'Remis' || (duel && reason === 'Koniec czasu')
          ? 'Remis'
          : duel
            ? p.hp
              ? 'Wygrana runda'
              : 'Przegrana runda'
            : reason
      msg =
        title +
        '<small>Obrażenia zadane ' +
        this.dealt +
        '　Otrzymane ' +
        this.lost +
        '　·　Start za ' +
        Math.ceil(s.left / 60) +
        ' s</small>'
    } else if (!p.hp)
      msg =
        'Eliminacja<small>' +
        (focus !== id
          ? 'Obserwujesz ' + esc(me.name) + ' • LPM zmień widok'
          : 'Oczekiwanie na kolejny start') +
        '</small>'
    else if (p.slideBuffer > 0) tip = key('back') + '  •  Anuluj ślizg po lądowaniu'
    else if (p.slide > 0) tip = key('back') + '  •  Zatrzymaj ślizg'
    else if (p.ladder) tip = key('forward') + ' ↑　' + key('back') + ' ↓　' + key('jump') + ' • Odskocz'
    else if (ladderAt(view.level, p))
      tip = key('use') + (p.y < 0.1 ? ' • Wejdź po drabinie' : ' • Zejdź po drabinie')
    else if (p.climb) tip = key('back') + '  •  Przerwij wspinanie'
    else if (p.activity.startsWith('Podnieś')) tip = key('use') + '  •  ' + p.activity
    else if (p.activity)
      tip =
        (kitMode ? 'LPM' : key('use')) +
        '  •  ' +
        p.activity +
        '  ' +
        Math.round(
          (p.progress /
            (p.activity === 'Aktywacja'
              ? 180
              : p.activity === 'Eskorta' || p.activity === 'Przejmij eskortę'
                ? 30
                : 300)) *
            100,
        ) +
        '%'
    else if (p.loading) tip = 'Przeładowanie…'
    else if (!p.ammo[p.weapon])
      tip = p.reserve[p.weapon] ? key('reload') + '  •  Przeładuj' : 'Brak amunicji  •  Zmień wyposażenie'
    else if (runningCue(view.level, p))
      tip = 'Przytrzymaj ' + key('forward') + ' + ' + key('jump') + '  •  Chwyt w locie'
    else if (climbAt(view.level, p)) tip = key('forward') + ' + ' + key('jump') + '  •  Wejdź na skrzynię'
    html('message', msg)
    text('context', tip)
    const w = me.weapon
    html('hp', '<em>+</em>' + me.hp + '<div><b style="width:' + me.hp + '%"></b></div>')
    html(
      'ammo',
      '<small>' +
        gear[w].name +
        '</small>' +
        (w === 5 ? '∞' : me.ammo[w] + ' <span>/ ' + me.reserve[w] + '</span>'),
    )
    el('cross').hidden = !!me.ladder || !live || !me.hp || !!me.zoom || kitMode
    el('cross').style.setProperty('--gap', 5 + scatter(me) * innerHeight * 0.44 + 'px')
    el('hit').style.opacity = this.hit && time - this.hit < 115 ? '1' : '0'
    el('hurt').style.opacity = String(this.damage ? Math.max(0, 1 - (time - this.damage) / 430) : 0)
    el('scope').hidden = !me.zoom || kitMode
    el('flash').style.opacity = String(
      Math.max(
        Math.min(1, me.flash / 55),
        smokeLength(eye(me), point(me.x, me.z, me.y + 1.6), s.effects) > 0 ? 0.98 : 0,
      ),
    )
    el('help').hidden = live && s.tick > 500
    if (!el('help').hidden) text('helpScore', key('score'))
    el('board').hidden = !this.showBoard
    if (this.showBoard && time - this.boardAt > 100) {
      this.boardAt = time
      this.score(s, id, pkt.ping)
    }
    let marks = ''
    const occupied: { x: number; y: number; half: number }[] = []
    const mark = (v: Vec, name: string, teammate = false) => {
      const screen = view.project(v)
      if (!screen || screen.x < 0 || screen.x > innerWidth || screen.y < 0 || screen.y > innerHeight) return
      // Keep objective markers first. A group of distant allies can be
      // narrower on screen than a single name. Avoid reading DOM geometry.
      const x = Math.round(screen.x)
      let y = Math.round(screen.y)
      const half = 12 + 5 * name.length
      if (view.level.id === 'terminal') {
        const first = y
        while (occupied.some((r) => Math.abs(x - r.x) < half + r.half && Math.abs(y - r.y) < 25)) {
          y -= 26
          if (teammate && (first - y > 52 || y < 14)) return
        }
        occupied.push({ x, y, half })
      }
      marks += '<span style="left:' + x + 'px;top:' + y + 'px">' + esc(name) + '</span>'
    }
    if (!duel && s.phase !== 'warmup') {
      if (rules.mode === 'mission') {
        view.level.sites.forEach((v, i) => {
          if (s.site < 0 || s.site === i)
            mark({ ...v, y: v.y + 2.55 }, (i ? 'B' : 'A') + '  ' + Math.round(distance(v, me)) + ' m')
        })
        if (s.device && s.site < 0 && !p.side) mark({ ...s.device, y: s.device.y + 1 }, 'MODUŁ')
      } else {
        const exit = view.level.rescue
        mark({ ...exit, y: exit.y + 2 }, 'WYJŚCIE  ' + Math.round(distance(me, exit)) + ' m')
        s.hostages.forEach((h, k) => {
          if (h.saved || !p.side) return
          const own = h.leader === id
          const state = h.waiting
            ? own
              ? 'CZEKA'
              : 'DO PRZEJĘCIA'
            : own
              ? 'ZA TOBĄ'
              : h.leader < 0
                ? 'ESKORTA'
                : 'W DRODZE'
          mark(
            { ...h.pos, y: h.pos.y + 2.13 },
            k + 1 + ' · ' + state + '  ' + Math.round(distance(me, h.pos)) + ' m',
          )
        })
      }
      for (const q of s.people)
        if (
          q.side === me.side &&
          q.id !== focus &&
          q.hp &&
          unobstructed(view.level, eye(me), eye(q)) &&
          smokeLength(eye(me), eye(q), s.effects) <= 0.42
        )
          mark({ ...q, y: q.y + 2.01 }, q.name, true)
    }
    html('marks', marks)
    this.measure(pkt, view, time, me, live)
  }
  private measure(pkt: Frame, view: View, time: number, me: Snapshot['people'][number], live: boolean) {
    const { s } = pkt
    if (this.timing && live && !s.paused) {
      const delta = time - this.timing
      this.samples.push(delta)
      // The interval that just ended includes the preceding render, not this
      // one. Record only slow intervals. No player names, inputs or locations.
      if (delta > 67) {
        this.spikes.push({
          at: time,
          tick: s.tick,
          ms: delta,
          cpuMs: this.prior.cpu,
          stages: { ...this.prior.stages },
          gpuMs: this.prior.gpu,
          calls: this.prior.calls,
          newShaders: this.prior.added,
          fading: this.prior.fading,
          mirrored: this.prior.mirrored,
          presented: this.prior.presented,
          recent: [...new Set(this.recent.filter((e) => time - e.t < delta + 200).map((e) => e.kind))],
          recentFalls: Array.from(view.fallen.values()).filter((at) => view.bodyTime - at < 3800).length,
          effects: s.effects.length,
        })
        if (this.spikes.length > 128) this.spikes.shift()
      }
      if (this.samples.length > 36000) this.samples.shift()
    }
    this.prior.added = Math.max(0, view.shaders - this.prior.shaders)
    this.prior.shaders = view.shaders
    Object.assign(this.prior.stages, view.stages)
    this.prior.fading = 0
    for (const actor of view.actors.values())
      if (actor.root.isEnabled() && actor.near.visibility < 1) this.prior.fading++
    this.prior.mirrored = view.bodyLight?.mirrored ?? 0
    this.prior.presented = s.tick
    this.prior.cpu = view.cpuMs
    this.prior.gpu = view.gpuMs
    this.prior.calls = view.drawCalls
    this.timing = live && !s.paused ? time : 0
    el('stats').hidden = !prefs.stats
    if (time - this.lastStats > 650) {
      this.lastStats = time
      const stats = this.samples.length ? summarize(this.samples.slice(-3600)) : null
      this.report = [
        stats
          ? 'FPS ' + Math.round(stats.avgFPS) + '  •  1% low ' + Math.round(stats.low)
          : 'Zbieranie próbek',
        stats ? 'p95 ' + stats.p95.toFixed(1) + ' ms   p99 ' + stats.p99.toFixed(1) + ' ms' : '',
        stats ? 'Spadki ' + stats.drops + '  maks. ' + Math.round(stats.longest) + ' ms' : '',
        'GPU ' +
          (view.gpuMs ? view.gpuMs.toFixed(2) + ' ms' : 'n/d') +
          '   CPU ' +
          view.cpuMs.toFixed(2) +
          ' ms',
        'Rysowanie ' + view.drawCalls + '   △ ' + view.triangles,
        'RTT ' + pkt.ping + ' ms  •  stan ' + Math.round(pkt.age) + ' ms',
        'Korekta ' + (100 * pkt.correction).toFixed(1) + ' cm   kolejka ' + pkt.queue,
        'Ruch ' +
          speed(me).toFixed(2) +
          ' m/s   ' +
          (me.slide > 0
            ? 'ślizg'
            : me.ladder
              ? 'drabina'
              : me.climb
                ? 'wspinanie'
                : me.ground
                  ? 'grunt'
                  : 'skok') +
          '   Y ' +
          me.y.toFixed(2) +
          ' m',
        'AI ' + (s.stateAI || '—'),
        'Akcja ' + this.last,
      ].join('\n')
      text('stats', this.report)
    }
  }
}
