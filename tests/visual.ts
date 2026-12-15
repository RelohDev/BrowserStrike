import { yardMotion } from './yardMotion.ts'
import { lightMotion } from './lightMotion.ts'
import { chromium } from 'playwright'
import { readdirSync, mkdirSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { strict as assert } from 'node:assert'
import { Match } from '../src/server/match.ts'
import { standard, body, idle, keys } from '../src/shared/rules.ts'
import { levels, point } from '../src/shared/level.ts'
import { initPhysics, Motion } from '../src/shared/motion.ts'
import { initNavigation } from '../src/server/navMesh.ts'
import { temporaryServer } from './isolated.ts'
import type { View } from '../src/client/render.ts'
await initPhysics()
await initNavigation()
const s = new Match({ ...standard, mode: 'mission', size: 6 })
s.attach(0, 'Test')
s.reset()
s.buy(0, 1)
const practice = new Motion(levels['hala-02'])
const subject = body(point(5.7, -11.72, 0.012), 0)
for (let i = 0; i < 6; i++) practice.step(subject, { ...idle(), z: 1, bits: keys.jump }, 40)
const catching = body(point(5.7, -12.49, 0.012), 0)
catching.vz = 5
for (let j = 0; j < 20; j++) {
  practice.step(catching, { ...idle(), z: 1, bits: keys.jump }, 40)
  if (catching.climb && catching.climb.step === 5) break
}
practice.free()
assert.ok(subject.climb)
assert.ok(catching.climb && catching.climb.carry?.caught && catching.crouch > 0.1)
const url = '/assets/' + readdirSync('dist/assets').find((f) => /^render-.*\.js$/.test(f))
const { origin, child } = await temporaryServer()
const issues: string[] = []
const browser = await chromium.launch({
  channel: 'chromium',
  args: ['--enable-gpu', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])],
})
try {
  mkdirSync('test-results', { recursive: true })
  const page = await browser.newPage({ viewport: { width: 1366, height: 768 } })
  page.on('pageerror', (e) => {
    issues.push(e.message)
    console.error(e.message)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') {
      issues.push(m.text())
      console.error(m.text().slice(0, 220))
    }
  })
  await page.goto(origin)
  await page.evaluate(
    async ({ url, state }) => {
      const mod = await import(url)
      const Renderer = Object.values(mod).find(
        (v: any) => v?.prototype?.syncEffect && v.prototype.draw,
      ) as typeof View
      const canvas = document.querySelector<HTMLCanvasElement>('#canvas')!
      document.getElementById('home')!.hidden = true
      document.getElementById('game')!.hidden = false
      document.getElementById('hud')!.hidden = true
      await document.fonts.ready
      const view = new Renderer(canvas)
      const data = ((window as any).qa = { view, state, yaw: 0, pitch: 0, module: false, inspect: false })
      const frame = (t: number) => {
        if (view.scene && !(data as any).freeze)
          view.draw(state, 0, data.yaw, data.pitch, t, data.inspect, data.module)
        requestAnimationFrame(frame)
      }
      requestAnimationFrame(frame)
    },
    { url, state: s.s },
  )
  for (const [label, map, x, z, y, yaw, quality, smoke, module] of [
    ['yard-paper', 'hala-02', -8.13, -14.5, 0, -2.62, 3, false, false],
    ['night-yard-paper', 'hala-02', -8.13, -14.5, 0, -2.62, 3, false, false],
    ['yard-sun', 'hala-02', -0.36, -9.6, 0, -1.899, 3, false, false],
    ['night-yard-sun', 'hala-02', -0.36, -9.6, 0, -1.899, 3, false, false],
    ['yard-sky', 'hala-02', 1.57, -9.17, 0, 0.994, 3, false, false],
    ['night-yard-sky', 'hala-02', 1.57, -9.17, 0, 0.994, 3, false, false],
    ['yard-bay', 'drukarnia', 14.21, -0.18, 3.06, 1.38, 3, false, false],
    ['night-yard-bay', 'drukarnia', 14.21, -0.18, 3.06, 1.38, 3, false, false],
    ['yard-west', 'hala-01', 5.49, -6.29, 1.44, -1.29, 3, false, false],
    ['night-yard-west', 'hala-01', 5.49, -6.29, 1.44, -1.29, 3, false, false],
    ['proof-sign', 'drukarnia', 2.45, 3.61, 3.06, -0.47, 3, false, false],
    ['night-link-sign', 'drukarnia', 13.41, 2.14, 3.06, 2.824, 3, false, false],
    ['dispatch-sign', 'drukarnia', 22.35, -5.96, 0, 0.348, 3, false, false],
    ['night-press-sign', 'drukarnia-srednia', -15.6, -2.97, 0, 2.725, 3, false, false],
    ['factory', 'drukarnia', -20, -30.6, 0, -0.68, 2, false, false],
    ['warehouse', 'drukarnia', -31.96, -10.6, 2.1, Math.PI, 2, false, false],
    ['desk', 'drukarnia', -1.32, 2.85, 3.06, -1.51, 3, false, false],
    ['night-desk', 'drukarnia', -1.32, 2.85, 3.06, -1.51, 3, false, false],
    ['office', 'drukarnia', 2.9, 1.15, 3.06, -0.95, 2, false, false],
    ['gallery', 'drukarnia', -1, -1.7, 3.06, 1.08, 2, false, false],
    ['bridge', 'drukarnia', 5.38, 3, 3.06, 1.42, 2, false, true],
    ['expedition', 'drukarnia', 25.6, -15.1, 0, 0.13, 2, false, false],
    ['hall', 'hala-02', 0, -11.6, 0, 0, 2, false, false],
    ['drop', 'hala-02', 0, -11.6, 0, 0, 2, false, false],
    ['smoke', 'hala-02', 0, -11.6, 0, 0, 2, true, false],
    ['smoke-low', 'hala-02', 0, -11.6, 0, 0, 0, true, false],
    ['smoke-medium', 'hala-02', 0, -11.6, 0, 0, 1, true, false],
    ['corner', 'hala-02', -0.5, -2.015, 0, 0, 3, false, false],
    ['masonry', 'hala-02', -9.48, 2, 0, -1.11, 3, false, false],
    ['extractor', 'hala-02', -7.5, 0.36, 0, -1.52, 3, false, false],
    ['night-extractor', 'hala-02', -7.5, 0.36, 0, -1.52, 3, false, false],
    ['runner', 'hala-02', 5.16, -15.53, 0, 0, 3, false, false],
    ['night-runner', 'hala-02', 4.91, -6.8, 0, 0, 3, false, false],
    ['catch', 'hala-02', 5.7, -12.49, 0, 0, 3, false, false],
    ['night-catch', 'hala-02', 5.7, -12.49, 0, 0, 3, false, false],
    ['climb', 'hala-02', 5.7, -11.72, 0, 0, 3, false, false],
    ['boots', 'hala-02', 0.81, -9.4, 0, -1.195, 3, false, false],
    ['shadow', 'hala-02', 0.81, -9.4, 0, -1.195, 3, false, false],
    ['boots-stair', 'hala-02', 9.7, -7.94, 0.18, 0, 3, false, false],
    ['proofs', 'hala-02', 0.35, -8.24, 0, 0, 3, false, false],
    ['treads', 'hala-02', 4.91, 1.98, 0, Math.PI, 3, false, false],
    ['boots-wall', 'hala-02', -0.5, -2.015, 0, 0, 3, false, false],
    ['boots-crouch', 'hala-02', 0.81, -9.4, 0, 0.13, 3, false, false],
    ['boots-air', 'hala-02', 0.81, -9.4, 0.73, 0.13, 3, false, false],
    ['boots-slide', 'hala-02', 0.81, -9.4, 0, 0.13, 3, false, false],
    ['hall-ultra', 'hala-02', 0, -11.6, 0, 0, 3, false, false],
    ['haze', 'hala-02', 0, -11.6, 0, 0, 3, true, false],
    ['smoke-ultra', 'hala-02', 0, -11.6, 0, 0, 3, true, false],
    ['press', 'drukarnia', -25.3, -26.91, 0, 0.03, 3, false, false],
    ['factory-ultra', 'drukarnia', -20, -30.6, 0, -0.68, 3, false, false],
    ['district', 'drukarnia', 8, 3, 3.06, 0, 3, false, false],
    ['courtyard', 'drukarnia', 8.5, 3.2, 3.06, 3.06, 3, false, false],
    ['line', 'drukarnia', -19, -10.14, 0, 1.22, 3, false, false],
    ['expedition-ultra', 'drukarnia', 25.6, -15.1, 0, 0.13, 3, false, false],
    ['worker', 'drukarnia', 26, -15.1, 0, 0, 3, false, false],
    ['foreman', 'drukarnia', 26, -15.1, 0, -0.54, 3, false, false],
    ['night-worker', 'drukarnia', 26, -15.1, 0, 0, 3, false, false],
    ['escort', 'drukarnia', 26, -15.1, 0, -0.72, 3, false, false],
    ['crew', 'drukarnia', 26, -15.1, 0, -0.19, 3, false, false],
    ['portrait', 'drukarnia', 26, -15.1, 0, -0.19, 3, false, false],
    ['cloth', 'drukarnia', 26, -15.1, 0, -0.19, 3, false, false],
    ['pool', 'drukarnia', 31.7, -15.1, 0, -0.035, 3, false, false],
    ['pool-high', 'drukarnia', 31.7, -15.1, 0, -0.035, 2, false, false],
    ['pool-medium', 'drukarnia', 31.7, -15.1, 0, -0.035, 1, false, false],
    ['pool-low', 'drukarnia', 31.7, -15.1, 0, -0.035, 0, false, false],
    ['slide', 'drukarnia', 26, -15.1, 0, -0.19, 3, false, false],
    ['impact', 'drukarnia', 26, -15.1, 0, -0.19, 3, false, false],
    ['fall', 'drukarnia', 26, -15.1, 0, -0.19, 3, false, false],
    ['fade', 'drukarnia', 26, -15.1, 0, -0.19, 3, false, false],
    ['rest', 'drukarnia', 26, -15.1, 0, -0.19, 3, false, false],
    ['recovery', 'drukarnia', 26, -15.1, 0, -0.19, 3, false, false],
    ['yard', 'drukarnia-srednia', 20, -14, 0, -0.2, 3, false, false],
    ['mill', 'drukarnia-mala', 1, -12, 0, 0, 2, false, false],
    ['classic', 'hala-01', 0, -11, 0, 0, 2, false, false],
    ['fallback', 'hala-01', 0, -11, 0, 0, 3, false, false],
    ['reflected', 'hala-02', 4.91, -6.8, 0, 0, 3, false, false],
    ['shadow-cast', 'hala-02', -2.72, -13.1, 0, 0, 3, false, false],
    ['night-reflected', 'hala-02', 4.91, -6.8, 0, 0, 3, false, false],
    ['night-shadow-cast', 'hala-02', -2.72, -13.1, 0, 0, 3, false, false],
    ['night-hall', 'hala-02', 0, -11.6, 0, 0, 3, false, false],
    ['night-low', 'hala-02', 0, -11.6, 0, 0, 0, false, false],
    ['night-smoke', 'hala-02', 0, -11.6, 0, 0, 3, true, false],
    ['night-factory', 'drukarnia', -20, -30.6, 0, -0.68, 3, false, false],
    ['night-office', 'drukarnia', 2.9, 1.15, 3.06, -0.95, 2, false, false],
    ['night-crew', 'drukarnia', 26, -15.1, 0, -0.19, 3, false, false],
    ['night-lamps', 'drukarnia', -27, -17.1, 0, 0.2, 3, false, false],
    ['night-yard', 'drukarnia', 8, 3, 3.06, 0, 3, false, false],
    ['glass', 'drukarnia', 8, 3.64, 3.06, 0, 3, false, false],
    ['night-glass', 'drukarnia', 8, 3.64, 3.06, 0, 3, false, false],
    ['night-bridge', 'drukarnia', 5.38, 3, 3.06, 1.42, 3, false, true],
    ['night-pool', 'drukarnia', 31.7, -15.1, 0, -0.035, 3, false, false],
    ['night-expedition', 'drukarnia', 25.6, -15.1, 0, 0.13, 3, false, false],
    ['stairs', 'drukarnia', 0.87, -9.83, 0, 0.06, 3, false, false],
    ['night-stairs', 'drukarnia', 0.87, -9.83, 0, 0.06, 3, false, false],
    ['steps', 'hala-02', 8.67, -8.78, 0, 0.35, 3, false, false],
    ['boots-descent', 'hala-02', 9.7, -6.17, 1.106, Math.PI, 3, false, false],
  ] as const) {
    if (process.env.BS_VIEWS && !process.env.BS_VIEWS.split(',').includes(label)) continue
    if (label === 'fallback')
      await page.route('**/light/hala-01-*.bin', (route) => route.fulfill({ status: 200, body: 'invalid' }), {
        times: 1,
      })
    const sample = await page.evaluate(
      async (cfg) => {
        const data = (window as any).qa,
          view = data.view as View
        const night = cfg.label.startsWith('night-')
        if (view.night !== night || view.quality !== cfg.quality || view.level?.id !== cfg.map) {
          view.quality = cfg.quality
          view.resize()
          view.load(cfg.map, undefined, undefined, night)
        }
        if (view.night !== night) throw Error('Zła pora dnia')
        data.freeze = false
        data.contacts = 0
        view.onTumble = () => data.contacts++
        data.state.epoch = (data.state.epoch ?? 0) + 1
        data.yaw = cfg.yaw
        data.pitch = cfg.label === 'warehouse' ? 0.127 : cfg.label === 'drop' ? -0.54 : -0.05
        data.state.loot =
          cfg.label === 'drop'
            ? [10, 4, 7].map((weapon, i) => ({
                weapon,
                pos: { x: i - 1, y: 0, z: cfg.z + 2.5 },
                ammo: 1,
                reserve: 1,
              }))
            : []
        data.module = cfg.module
        data.inspect = cfg.smoke
        const me = data.state.people[0]
        Object.assign(me, {
          x: cfg.x,
          z: cfg.z,
          y: cfg.y,
          climb: 0,
          pace: 0,
          land: 0,
          impact: 0,
          ground: true,
          vx: 0,
          vy: 0,
          vz: 0,
          crouch: 0,
          slide: 0,
        })
        if (cfg.label.endsWith('yard-paper')) data.pitch = 0.49
        if (cfg.label.endsWith('yard-bay')) data.pitch = 0.076
        if (cfg.label.endsWith('yard-sun')) data.pitch = 0.39
        if (cfg.label.endsWith('yard-sky')) data.pitch = 0.949
        if (cfg.label.endsWith('yard-west')) data.pitch = 0.244
        if (cfg.label.endsWith('-sign')) data.pitch = cfg.y > 2 ? 0.29 : 0.45
        if (cfg.label === 'masonry') data.pitch = 0.36
        if (cfg.label.endsWith('extractor')) data.pitch = 0.418
        if (cfg.label.startsWith('boots')) data.pitch = -1.46
        if (cfg.label === 'shadow') data.pitch = -0.668
        const windowCheck = cfg.label === 'glass' || cfg.label === 'night-glass'
        if (cfg.label.endsWith('desk')) data.pitch = -0.31
        if (windowCheck) data.pitch = -0.1
        if (cfg.label === 'proofs') data.pitch = -1.02
        if (cfg.label === 'treads') data.pitch = -0.914
        if (cfg.label === 'steps') data.pitch = -0.63
        if (cfg.label === 'boots-descent') {
          Object.assign(me, { crouch: 1, slide: 22, vz: -5.51 })
          data.pitch = -1.24
        }
        if (cfg.label === 'boots-slide') {
          Object.assign(me, { crouch: 1, slide: 23, vz: 3.94 })
          data.pitch = -0.89
        }
        if (cfg.label === 'boots-crouch' || cfg.label === 'boots-wall') me.crouch = 1
        if (cfg.label === 'boots-wall') me.slide = 24
        if (cfg.label === 'boots-air') Object.assign(me, { ground: false, vz: 4.26 })
        if (cfg.label === 'climb') {
          Object.assign(me, cfg.subject)
          data.pitch = -0.42
        }
        const catchView = cfg.label.endsWith('catch')
        if (catchView) {
          Object.assign(me, cfg.catching)
          data.pitch = -0.61
        }
        const near = ['cloth', 'crew', 'portrait', 'night-crew'].includes(cfg.label)
        const motion = ['impact', 'fall', 'fade', 'rest', 'recovery'].includes(cfg.label)
        if (motion) data.pitch = -0.31
        const distance =
          cfg.label === 'portrait'
            ? 0.92
            : cfg.label === 'slide'
              ? 3.14
              : cfg.label === 'night-lamps'
                ? 6.62
                : motion
                  ? 2.45
                  : near
                    ? 1.65
                    : 7.5
        const goal = cfg.map === 'hala-02'
        data.state.people.forEach((p: any, i: number) => {
          if (i > 1) p.hp = goal ? 0 : 100
          if (i === 1)
            Object.assign(p, {
              slide: 0,
              crouch: 0,
              vx: 0,
              vz: 0,
              hp: ['district', 'courtyard', 'night-yard', 'glass', 'night-glass'].includes(cfg.label)
                ? 0
                : 100,
              armor:
                cfg.label === 'night-crew' || cfg.label === 'crew' || cfg.label === 'portrait' || motion
                  ? 100
                  : 0,
              helmet:
                cfg.label === 'night-crew' || cfg.label === 'crew' || cfg.label === 'portrait' || motion,
              skin: near ? 0 : p.skin,
              x: cfg.x + Math.sin(cfg.yaw) * distance,
              z: cfg.z + Math.cos(cfg.yaw) * distance,
              y: cfg.label.endsWith('stairs')
                ? 2.52
                : cfg.label === 'steps'
                  ? 1.452
                  : cfg.label === 'boots-descent'
                    ? 0
                    : cfg.y,
              yaw: cfg.yaw + Math.PI + (near ? 0.53 : 0),
            })
        })
        const worker = cfg.label.endsWith('worker'),
          foreman = cfg.label === 'foreman',
          escort = cfg.label === 'escort'
        data.state.hostages = []
        if (worker || foreman || escort) {
          const d = escort ? 2.9 : 0.79
          data.pitch = escort ? -0.245 : -0.037
          const staff = (offset: number, saved = false) => ({
            pos: {
              x: cfg.x + Math.sin(cfg.yaw) * d + offset * Math.cos(cfg.yaw),
              y: cfg.y,
              z: cfg.z + Math.cos(cfg.yaw) * d - offset * Math.sin(cfg.yaw),
            },
            leader: escort ? 0 : -1,
            saved,
          })
          data.state.hostages = foreman
            ? [staff(-4, true), staff(0)]
            : escort
              ? [staff(-0.49), staff(0.49)]
              : [staff(0)]
        }
        const mirrorCheck = cfg.label.endsWith('reflected'),
          lightCheck = cfg.label.endsWith('shadow-cast')
        if (lightCheck || mirrorCheck) {
          data.pitch = mirrorCheck ? -0.34 : -0.385
          Object.assign(data.state.people[1], {
            x: cfg.x - 0.35,
            z: cfg.z + (mirrorCheck ? 4.7 : 3.26),
            yaw: Math.PI - 0.75,
            armor: 100,
            helmet: true,
          })
        }
        const course = cfg.label.endsWith('runner')
        if (course) {
          data.state.race = { elapsed: night ? 120 : 30, splits: [night ? [100] : [], []] }
          Object.assign(me, { pace: 512, vz: 5 })
          data.pitch = -0.27
          Object.assign(data.state.people[1], { yaw: 0.1, x: cfg.x + 1.01, z: cfg.z + 2.35, vz: 4.7 })
        } else delete data.state.race
        if (cfg.label.startsWith('pool') || cfg.label === 'night-pool') data.pitch = -0.365
        if (cfg.label === 'slide') {
          Object.assign(data.state.people[1], {
            x: cfg.x - 0.98,
            yaw: Math.PI - 0.96,
            slide: 22,
            crouch: 1,
            vx: 2.8,
            vz: -1.9,
            armor: 100,
            helmet: true,
          })
          data.pitch = -0.285
        }
        data.state.effects = cfg.smoke
          ? [
              {
                kind: 7,
                pos: { x: 0, y: 1.55, z: cfg.quality === 2 || cfg.label === 'haze' ? -3.2 : -7.9 },
                until: 500,
              },
            ]
          : []
        await new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r())))
        let deadline = 0
        try {
          await Promise.race([
            view.scene.whenReadyAsync(),
            new Promise<never>((_, reject) => {
              deadline = window.setTimeout(
                () =>
                  reject(
                    Error(
                      'Scena nadal niegotowa · ' +
                        cfg.label +
                        ' · ' +
                        view.scene.meshes
                          .filter((m) => m.subMeshes?.length && !m.isReady(true))
                          .slice(0, 6)
                          .map((m) => m.name)
                          .join(', '),
                    ),
                  ),
                17000,
              )
            }),
          ])
        } finally {
          window.clearTimeout(deadline)
        }
        await new Promise((r) => setTimeout(r, 640))
        if (motion) {
          data.freeze = true
          const p = data.state.people[1]
          const t = view.previous
          const event = {
            t: 'event',
            id: 0,
            victim: 1,
            pos: { x: p.x, y: p.y, z: p.z },
            damage: 38,
            zone: 1,
          } as const
          let frame = 0
          const advance = (n: number) => {
            for (let i = 0; i < n; i++)
              view.draw(data.state, 0, data.yaw, data.pitch, t + ++frame * 50, false)
          }
          view.event({ ...event, kind: 'hit' }, 0)
          advance(1)
          if (cfg.label !== 'impact') {
            view.event({ ...event, kind: 'out' }, 0)
            advance(1) // event arriving just before a delayed snapshot
            p.hp = 0
            advance(cfg.label === 'fall' ? 8 : cfg.label === 'fade' ? 71 : 28)
            if (cfg.label === 'recovery') {
              p.hp = 100
              advance(3)
            }
          }
        }
        let glassPixels = 0,
          chimes = 0
        if (windowCheck) {
          data.freeze = true
          const t = view.previous
          view.onChips = (at, speed) => {
            if (at.y < 3 || at.y > 3.1 || speed < 2.1) throw Error('Błędny kontakt ze szkłem')
            chimes++
          }
          const hit = {
            t: 'event',
            kind: 'shot',
            id: 0,
            pos: { x: 8, y: 4.62, z: 3.64 },
            end: { x: 7.86, y: 4.43, z: 4.88 },
            material: 'szklo',
          } as const
          view.event(hit, 0)
          view.draw(data.state, 0, data.yaw, data.pitch, t + 65, false)
          if (!view.glass?.mesh.isEnabled()) throw Error('Brak pęknięcia w szybie')
          const flakes = view.sparks.filter((f) => f.glass && f.m.isEnabled())
          if (flakes.length !== 9) throw Error('Liczba odłamków ' + flakes.length)
          const centers = flakes.map((f) => f.m.position.clone())
          data.state.paused = true
          for (let k = 1; k <= 8; k++) view.draw(data.state, 0, data.yaw, data.pitch, t + 65 + 100 * k, false)
          if (flakes.some((f, i) => !f.m.isEnabled() || !f.m.position.equals(centers[i])))
            throw Error('Ruch odłamków w pauzie')
          data.state.paused = false
          view.draw(data.state, 0, data.yaw, data.pitch, t + 885, false)
          if (flakes.every((f, i) => f.m.position.equals(centers[i]))) throw Error('Brak ruchu odłamków')
          if (chimes) throw Error('Dźwięk przed kontaktem')
          for (let k = 1; k <= 12; k++)
            view.draw(data.state, 0, data.yaw, data.pitch, t + 885 + 100 * k, false)
          if (chimes < 1 || chimes > 3) throw Error('Dźwięk szkła ' + chimes)
          view.onChips = undefined
          data.state.epoch++
          view.draw(data.state, 0, data.yaw, data.pitch, t + 2101, false)
          if (view.glass.mesh.isEnabled()) throw Error('Ślad w następnej rundzie')
          view.event(hit, 0)
          view.draw(data.state, 0, data.yaw, data.pitch, t + 2185, false)
          const c = document.createElement('canvas')
          c.width = 1366
          c.height = 768
          const ctx = c.getContext('2d', { willReadFrequently: true })!
          const target = view.glass!.mesh
          const read = (show: boolean) => {
            target.setEnabled(show)
            view.scene.render()
            ctx.drawImage(view.canvas, 0, 0, c.width, c.height)
            return ctx.getImageData(270, 110, 790, 480).data
          }
          const clear = read(false),
            cracked = read(true)
          for (let k = 0; k < clear.length; k += 4)
            if (
              Math.abs(clear[k] - cracked[k]) +
                Math.abs(clear[k + 1] - cracked[k + 1]) +
                Math.abs(clear[k + 2] - cracked[k + 2]) >
              42
            )
              glassPixels++
        }
        let airborne = 0
        if (cfg.label === 'proofs') {
          data.freeze = true
          let rustles = 0
          view.onPaper = () => rustles++
          const t = view.previous
          Object.assign(me, { impact: 8.6, land: 8 })
          data.state.paused = true
          view.draw(data.state, 0, data.yaw, data.pitch, t + 60, false)
          if (rustles) throw Error('Szelest podczas pauzy')
          data.state.paused = false
          for (let n = 1; n <= 6; n++) view.draw(data.state, 0, data.yaw, data.pitch, t + 60 + n * 40, false)
          if (Number(rustles) !== 1) throw Error('Szelestów po lądowaniu ' + rustles)
          airborne = view.paper!.sheet.thinInstanceGetWorldMatrices().filter((m) => m.m[13] > 0.1).length
          view.onPaper = undefined
        }
        if (cfg.label === 'press') {
          data.freeze = true
          const paper = view.scene.textures.find((t) => t.name === 'rotary press') as any
          const offset = paper.vOffset
          const t = view.previous
          data.state.paused = true
          view.draw(data.state, 0, data.yaw, data.pitch, t + 50, false)
          if (paper.vOffset !== offset) throw Error('Przesuw papieru podczas pauzy')
          data.state.paused = false
          view.draw(data.state, 0, data.yaw, data.pitch, t + 100, false)
          if (paper.vOffset === offset) throw Error('Brak ruchu papieru')
        }
        if (cfg.label === 'drop') {
          data.freeze = true
          const t = view.previous
          let count = 0
          view.onDrop = () => count++
          const s = data.state
          const firstTick = s.tick
          for (const item of s.loot) item.release = [firstTick, item.pos.x - 0.3, 1.18, item.pos.z, 0]
          function frame(ticks: number) {
            s.tick = firstTick + ticks
            view.draw(s, 0, data.yaw, data.pitch, t + (ticks * 1000) / 60, false)
          }
          frame(1)
          const firstHeight = view.pickups[0].position.y
          s.paused = true
          frame(12)
          if (view.pickups[0].position.y !== firstHeight) throw Error('Ruch podczas pauzy')
          s.paused = false
          for (let dt = 14; dt <= 66; dt += 2) frame(dt)
          if (count !== 3 || view.pickups[0].position.y > firstHeight - 0.9)
            throw Error('Brak pojedynczego kontaktu z podłożem')
          const heading = view.pickups[1].rotation.y
          const removed = s.loot.shift()
          frame(68)
          if (view.pickups[0].rotation.y !== heading) throw Error('Zmiana orientacji innego przedmiotu')
          s.loot.unshift(removed)
          frame(70)
          view.onDrop = undefined
        }
        let wetPixels = 0
        if (cfg.label.startsWith('pool')) {
          data.freeze = true
          const water = view.water!
          if (!water || water.reflections !== (cfg.quality === 3)) throw Error('Profil wody')
          const pos = { x: 30.3, z: -12.25, y: 0.01 }
          water.ripples.emit(view.level, pos, view.bodyTime * 0.001, 1.3)
          view.draw(data.state, 0, data.yaw, data.pitch, view.previous + 83, false)
          const age = water.ripples.data[2]
          if (water.ripples.count !== 1 || age <= 0.07) throw Error('Brak reakcji na kontakt z wodą')
          data.state.paused = true
          view.draw(data.state, 0, data.yaw, data.pitch, view.previous + 110, false)
          if (water.ripples.data[2] !== age) throw Error('Fala podczas pauzy')
          // Render the same frozen scene with and without the layer. An
          // allocated but empty texture would pass the simulation checks.
          const layer = view.scene.getMeshByName('wet concrete')!
          const canvas = document.createElement('canvas')
          canvas.width = 342
          canvas.height = 192
          const ctx = canvas.getContext('2d', { willReadFrequently: true })!
          const capture = (show: boolean) => {
            layer.isVisible = show
            view.scene.render()
            ctx.drawImage(view.canvas, 0, 0, canvas.width, canvas.height)
            return ctx.getImageData(0, 0, canvas.width, canvas.height).data
          }
          const dry = capture(false),
            wet = capture(true)
          for (let j = 342 * 74 * 4; j < wet.length; j += 4)
            if (
              Math.abs(wet[j] - dry[j]) +
                Math.abs(wet[j + 1] - dry[j + 1]) +
                Math.abs(wet[j + 2] - dry[j + 2]) >
              30
            )
              wetPixels++
          data.state.paused = false
        }
        const actor = view.actors.get(1)
        let visibilityRatio = 0
        if (cfg.label === 'fade') {
          const c = document.createElement('canvas')
          c.width = 684
          c.height = 384
          const ctx = c.getContext('2d', { willReadFrequently: true })!
          const bone = actor!.near.isEnabled() ? actor!.near : actor!.far
          const value = bone.visibility
          if (value <= 0.2 || value >= 0.8 || bone.material!.needAlphaBlendingForMesh(bone))
            throw Error('Tryb zanikania ' + value)
          const capture = (alpha: number) => {
            bone.visibility = alpha
            view.scene.render()
            ctx.drawImage(view.canvas, 0, 0, c.width, c.height)
            return ctx.getImageData(22, 76, 640, 296).data
          }
          const shader = bone.subMeshes[0].effect
          const empty = capture(0.00001),
            full = capture(1),
            mid = capture(value)
          if (shader !== bone.subMeshes[0].effect) throw Error('Zmiana programu w trakcie zanikania')
          let maximum = 0,
            partial = 0
          for (let i = 0; i < empty.length; i += 4)
            for (let j = i; j < i + 3; j++) {
              maximum += Math.abs(full[j] - empty[j])
              partial += Math.abs(mid[j] - empty[j])
            }
          visibilityRatio = partial / maximum
          if (!(visibilityRatio > 0.18 && visibilityRatio < 0.87))
            throw Error('Zanikanie postaci ' + visibilityRatio)
        }
        let clockChange = 0,
          clockReturn = 0
        if (cfg.label.endsWith('desk')) {
          data.freeze = true
          const t = view.previous
          const panel = view.scene.textures.find((v) => v.name === 'offset monitor') as any
          const ctx = panel.getContext() as CanvasRenderingContext2D
          const read = () => ctx.getImageData(540, 115, 209, 94).data
          const before = read(),
            left = data.state.left
          data.state.paused = true
          view.draw(data.state, 0, data.yaw, data.pitch, t + 100, false)
          const delta = () => {
            const after = read()
            let sum = 0
            for (let k = 0; k < after.length; k += 4)
              if (
                Math.abs(after[k] - before[k]) +
                  Math.abs(after[k + 1] - before[k + 1]) +
                  Math.abs(after[k + 2] - before[k + 2]) >
                54
              )
                sum++
            return sum
          }
          if (delta()) throw Error('Zegar w pauzie')
          data.state.paused = false
          data.state.left = left + 60
          view.draw(data.state, 0, data.yaw, data.pitch, t + 116, false)
          clockChange = delta()
          if (clockChange < 150) throw Error('Zegar stoi ' + clockChange)
          data.state.left = left
          view.draw(data.state, 0, data.yaw, data.pitch, t + 132, false)
          clockReturn = delta()
          if (clockReturn > clockChange * 0.1)
            throw Error('Zegar po wznowieniu ' + clockReturn + ' vs ' + clockChange)
        }
        let silhouette = 0
        if (['night-hall', 'night-factory', 'night-low', 'night-lamps'].includes(cfg.label)) {
          const c = document.createElement('canvas')
          c.width = 1366
          c.height = 768
          const ctx = c.getContext('2d', { willReadFrequently: true })!
          const capture = (show: boolean) => {
            actor!.root.setEnabled(show)
            view.scene.render()
            ctx.drawImage(view.canvas, 0, 0, c.width, c.height)
            return ctx.getImageData(646, 334, 74, 158).data
          }
          const wall = capture(false),
            body = capture(true)
          for (let i = 0; i < wall.length; i += 4)
            if (
              Math.abs(body[i] - wall[i]) +
                Math.abs(body[i + 1] - wall[i + 1]) +
                Math.abs(body[i + 2] - wall[i + 2]) >
              65
            )
              silhouette++
          if (silhouette < 640) throw Error('Za niski kontrast sylwetki · ' + cfg.label + ' · ' + silhouette)
        }
        // Changing pitch and heading after a roll must not retain an old
        // camera up vector. Masked by the initial upright pose in a fresh scene.
        if (cfg.label === 'boots-stair') {
          const t = view.previous
          me.crouch = 1
          me.slide = 19
          view.draw(data.state, 0, 1.15, -0.6, t + 16, false)
          me.slide = me.crouch = 0
          view.draw(data.state, 0, -1.195, -0.67, t + 32, false)
          view.draw(data.state, 0, data.yaw, data.pitch, t + 48, false)
        }
        const basis = view.camera.getWorldMatrix().m
        const cameraError = Math.abs(
          basis[1] - Math.cos(view.camera.rotation.x) * Math.sin(view.camera.rotation.z),
        )
        if (cameraError > 0.001)
          throw Error('Przechył kamery po skręcie · ' + cfg.label + ' · ' + cameraError)
        let shadows = 0,
          reflectionPixels = 0
        const pair: string[] = []
        if (mirrorCheck || lightCheck) {
          const c = document.createElement('canvas')
          c.width = 1366
          c.height = 768
          const ctx = c.getContext('2d', { willReadFrequently: true })!
          const body = view.bodyLight!
          if (body.mirrored < 1) throw Error('Brak postaci w odbiciu')
          const capture = () => {
            view.scene.render()
            ctx.drawImage(view.canvas, 0, 0, 1366, 768)
            return ctx.getImageData(333, 322, 636, 394).data
          }
          function change(a: Uint8ClampedArray, b: Uint8ClampedArray) {
            let changed = 0
            for (let i = 0; i < a.length; i += 4)
              if (Math.abs(b[i] - a[i]) + Math.abs(b[i + 1] - a[i + 1]) + Math.abs(b[i + 2] - a[i + 2]) > 24)
                changed++
            return changed
          }
          const complete = capture()
          pair.push(c.toDataURL('image/jpeg', 0.95))
          body.enabled = false
          const plain = capture()
          shadows = change(complete, plain)
          body.reset()
          const still = capture()
          pair.push(c.toDataURL('image/jpeg', 0.95))
          reflectionPixels = change(plain, still)
          body.enabled = true
          view.draw(data.state, 0, data.yaw, data.pitch, view.previous + 16, false)
        }
        let tapePixels = 0
        if (cfg.label.endsWith('extractor')) {
          const tape = view.scene.getMeshByName('airflow indicators')!,
            rotor = view.scene.getMeshByName('air impeller')!
          const time = view.bodyTime * 0.001
          const shape = () => Array.from(tape.getVerticesData('position')!).join(',')
          const last = shape(),
            a = rotor.rotation.z
          view.feed!(time, data.state.left, data.state.round, me)
          if (shape() !== last || a !== rotor.rotation.z) throw Error('Zmiana podczas pauzy')
          view.feed!(time + 0.05, data.state.left, data.state.round, me)
          if (shape() === last || a === rotor.rotation.z) throw Error('Brak ruchu wentylacji')
          const c = document.createElement('canvas')
          c.width = 1366
          c.height = 768
          const ctx = c.getContext('2d', { willReadFrequently: true })!
          const snap = (shown: boolean) => {
            tape.setEnabled(shown)
            view.scene.render()
            ctx.drawImage(view.canvas, 0, 0, 1366, 768)
            return ctx.getImageData(500, 400, 240, 172).data
          }
          const without = snap(false),
            withTape = snap(true)
          for (let j = 0; j < without.length; j += 4)
            if (
              Math.abs(withTape[j] - without[j]) +
                Math.abs(withTape[j + 1] - without[j + 1]) +
                Math.abs(withTape[j + 2] - without[j + 2]) >
              30
            )
              tapePixels++
        }
        let selfPixels = 0
        if (cfg.label === 'treads') {
          const prints = view.water!.ripples.prints
          const t = view.bodyTime * 0.001
          for (const side of [0, 1]) prints.place(view.level, { x: 4.91, y: 0, z: -3.22 }, 0, side, t - 1.6)
          for (let i = 0; i < 5; i++) {
            const side = i % 2
            prints.place(
              view.level,
              { x: 4.91 + (side ? 0.147 : -0.147), y: 0, z: -0.81 + i * 0.54 },
              0,
              side,
              t - 1.3 + i * 0.238,
            )
          }
          view.water!.update(t)
          if (prints.marks.length < 4) throw Error('Brak odcisków po wyjściu z wody')
        }
        if (cfg.label.startsWith('boots') || cfg.label === 'shadow' || cfg.label === 'treads') {
          const c = document.createElement('canvas')
          c.width = 683
          c.height = 384
          const ctx = c.getContext('2d', { willReadFrequently: true })!
          const self = view.self!
          const target =
            cfg.label === 'treads'
              ? view.scene.getMeshByName('wet boot prints')!
              : cfg.label === 'shadow'
                ? self.far
                : self.near
          if ((self.far.layerMask & view.camera.layerMask) !== 0)
            throw Error('Górna część własnej sylwetki w kamerze')
          if (self.far.skeleton !== self.near.skeleton) throw Error('Ruch cienia odbiega od ruchu nóg')
          const capture = (show: boolean) => {
            target.setEnabled(show)
            view.scene.render()
            ctx.drawImage(view.canvas, 0, 0, c.width, c.height)
            return ctx.getImageData(45, 76, 565, 308).data
          }
          const before = capture(false),
            after = capture(true)
          for (let i = 0; i < before.length; i += 4)
            if (
              Math.abs(after[i] - before[i]) +
                Math.abs(after[i + 1] - before[i + 1]) +
                Math.abs(after[i + 2] - before[i + 2]) >
              52
            )
              selfPixels++
        }
        // Green channel of a clean patch on the slab and a sunlit panel.
        // Measure the actual WebGL output before JPEG or CSS resampling.
        let surfaceSample
        if (cfg.label === 'factory' || cfg.label === 'masonry') {
          const wall = cfg.label === 'masonry'
          const box = wall ? [560, 150, 149, 67] : [480, 525, 107, 92]
          const c = document.createElement('canvas')
          c.width = view.canvas.width
          c.height = view.canvas.height
          const ctx = c.getContext('2d', { willReadFrequently: true })!
          view.scene.render()
          ctx.drawImage(view.canvas, 0, 0)
          const [x, y, w, h] = box.map((v) => Math.round((v * c.width) / 1366))
          const pixels = ctx.getImageData(x - 1, y - 1, w + 2, h + 2).data
          const row = (w + 2) * 4
          let total = 0,
            clipped = 0
          const diff: number[] = []
          for (let j = 1; j <= h; j++)
            for (let i = 1; i <= w; i++) {
              const t = j * row + 4 * i + 1
              total += pixels[t]
              if (pixels[t] === 255) clipped++
              diff.push(
                Math.abs(
                  pixels[t] - (pixels[t - 4] + pixels[t + 4] + pixels[t - row] + pixels[t + row]) * 0.25,
                ),
              )
            }
          diff.sort((a, b) => a - b)
          surfaceSample = {
            mean: total / diff.length,
            clipped: clipped / diff.length,
            p95: diff[Math.floor(0.95 * diff.length)],
          }
        }
        let eyelidPixels = 0
        if (worker || foreman || escort) {
          if (!view.scene.textures.some((t) => t.name === 'staff ready')) throw Error('Brak materiału skóry')
          const person = view.hostages[foreman ? 1 : 0]
          if (!person?.near.isEnabled() || !person.root.isEnabled()) throw Error('Brak załogi')
          if (worker) {
            data.freeze = true
            data.state.paused = true
            const c = document.createElement('canvas')
            c.width = 1366
            c.height = 768
            const ctx = c.getContext('2d', { willReadFrequently: true })!
            const lids = person.root.getChildTransformNodes().find((n) => n.name === 'eyelids')!
            const capture = (closed: boolean) => {
              // Hold every other joint and the lighting steady. Exercise
              // just the bind-space eyelids, including the skinning shader.
              lids.rotation.x = closed ? 0 : -1.24
              lids.position.z = closed ? 0.061 : 0.051
              view.scene.render()
              ctx.drawImage(view.canvas, 0, 0, c.width, c.height)
              return ctx.getImageData(620, 314, 117, 43).data
            }
            const closed = capture(true),
              open = capture(false)
            for (let i = 0; i < open.length; i += 4) {
              const d =
                Math.abs(open[i] - closed[i]) +
                Math.abs(open[i + 1] - closed[i + 1]) +
                Math.abs(open[i + 2] - closed[i + 2])
              if (d > 22) eyelidPixels++
            }
            data.state.paused = false
            data.freeze = false
          }
        }
        let frameChange = 0
        if (cfg.label.endsWith('-sign')) {
          const holder = view.scene.getMeshByName('caster')
          const boards = view.scene.meshes.filter((m) => m.skeleton?.name === 'overhead signs')
          if (
            !holder ||
            boards.length !== 1 ||
            boards[0].skeleton!.bones.length !== 9 ||
            boards[0].material?.name !== 'fired enamel'
          )
            throw Error('Brak wspólnej geometrii znaków')
          data.freeze = true
          const c = document.createElement('canvas')
          c.width = 1366
          c.height = 768
          const ctx = c.getContext('2d', { willReadFrequently: true })!
          const pivots = view.scene.transformNodes.filter((n) => n.name.startsWith('pivot '))
          if (pivots.length !== 9) throw Error('Brak mocowania')
          const angles = pivots.map((n) => n.rotation.x)
          if (!angles.some((v) => Math.abs(v) > 0.0005)) throw Error('Brak ruchu')
          const capture = (tilt: number) => {
            for (const p of pivots) p.rotation.x = tilt
            view.scene.render()
            ctx.drawImage(view.canvas, 0, 0, c.width, c.height)
            return ctx.getImageData(341, 110, 700, 390).data
          }
          const back = capture(-0.021),
            forward = capture(0.021)
          pivots.forEach((p, i) => (p.rotation.x = angles[i]))
          for (let i = 0; i < back.length; i += 4) {
            if (
              Math.abs(back[i] - forward[i]) +
                Math.abs(back[i + 1] - forward[i + 1]) +
                Math.abs(back[i + 2] - forward[i + 2]) >
              30
            )
              frameChange++
          }
          view.scene.render()
          data.freeze = false
        }
        return {
          pair,
          frameChange,
          eyelidPixels,
          surfaceSample,
          aggregate: view.scene.textures.some((t) => t.name === 'poured slab'),
          glassPixels,
          chimes,
          airborne,
          shadows,
          reflectionPixels,
          mirrored: view.bodyLight?.mirrored ?? 0,
          cameraError,
          selfPixels,
          clockReturn,
          clockChange,
          visibilityRatio,
          silhouette,
          wetPixels,
          impacts: data.contacts,
          close: view.carry.close.value,
          probe: view.scene.textures.some((t) => t.name === 'hall on lenses'),
          tapePixels,
          tag: view.scene.meshes.some((m) => m.name === 'course gate' && m.isEnabled()),
          firstPerson: view.rig.root.isEnabled(),
          carrying: actor?.held?.isEnabled() ?? false,
          checker: view.scene.textures.some((t) => t.name === 'checker plate'),
          masonry: view.scene.textures.some((t) => t.name === 'limewash ready'),
          hands: view.scene.meshes.filter((m) => m.name === 'climbing glove' && m.isEnabled()).length,
          offset: actor?.root.position.y ?? 0,
          wardrobe: view.scene.textures.find((t) => t.name === 'rig-wardrobe')?.getSize().width ?? 0,
          actor: view.actors.get(1)?.root.isEnabled() ?? false,
          canvasSize: [view.canvas.width, view.canvas.height],
          fibres: !!view.fibres,
          indirect: view.scene.textures.some((t) => t.name === 'Indirect light ready'),
          fog: !!view.shadowClouds,
          paper: view.paper?.sheet.thinInstanceCount ?? 0,
          reflection: view.scene.textures.some((t) => t.name === 'Burnished concrete'),
          pickups: view.pickups.map((m) => m.metadata),
          outline: view.markers.some((m) => m.isEnabled()),
          calls: view.drawCalls,
          triangles: view.triangles,
          gpu: view.gpuMs,
          cpu: view.cpuMs,
        }
      },
      { label, map, x, z, y, yaw, quality, smoke, module, subject, catching },
    )
    if (label.endsWith('-sign'))
      assert.ok(sample.frameChange > 800, 'Brak widocznego ruchu znaku ' + sample.frameChange)
    assert.equal(
      sample.actor,
      !smoke && !['district', 'courtyard', 'night-yard', 'glass', 'night-glass'].includes(label),
    )
    if (label.startsWith('pool'))
      assert.ok(sample.wetPixels > 2100, 'Powierzchnia wody w kadrze ' + sample.wetPixels)
    if (label.startsWith('boots') || label === 'shadow')
      assert.ok(sample.selfPixels > 2400, 'Brak własnej postaci lub jej cienia · ' + label)
    if (label === 'night-glass' || label === 'glass')
      assert.ok(sample.glassPixels > 1100, 'Widoczność pęknięcia ' + sample.glassPixels)
    if (label === 'proofs') assert.ok(sample.airborne > 0)
    if (label === 'treads') assert.ok(sample.selfPixels > 60, 'Mokry ślad w obrazie ' + sample.selfPixels)
    if (label.endsWith('reflected'))
      assert.ok(sample.reflectionPixels > 900, 'Brak odbicia postaci w wodzie · ' + sample.reflectionPixels)
    if (label.endsWith('shadow-cast'))
      assert.ok(sample.shadows > 1500, 'Brak cieni pod postacią · ' + sample.shadows)
    if (label === 'corner') assert.ok(sample.close > 0.95)
    if (label === 'rest') assert.equal(sample.impacts, 1)
    assert.equal(sample.probe, quality >= 2)
    assert.equal(sample.masonry, quality >= 2)
    assert.equal(sample.checker, quality >= 2)
    assert.equal(sample.aggregate, quality >= 1)
    if (label === 'factory' || label === 'masonry') {
      const patch = sample.surfaceSample!
      if (label === 'masonry')
        assert.ok(patch.mean > 168 && patch.clipped < 0.12, 'Prześwietlony albo ciemny mur')
      else
        assert.ok(
          patch.mean > 90 && patch.p95 > 1 && patch.p95 < 11,
          'Brak szczegółów lub nadmierne ziarno posadzki',
        )
    }
    if (label.endsWith('extractor'))
      assert.ok(sample.tapePixels > 100, 'Paski niewidoczne ' + sample.tapePixels)
    assert.equal(sample.tag, label.endsWith('runner'))
    if (sample.tag) {
      assert.equal(sample.firstPerson, false)
      assert.equal(sample.carrying, false)
    }
    assert.equal(
      sample.hands,
      label === 'climb' || label.endsWith('catch') || label.endsWith('runner') ? 2 : 0,
    )
    assert.equal(sample.wardrobe, quality >= 2 ? 1536 : 0)
    if (label.endsWith('worker'))
      assert.ok(
        sample.eyelidPixels > 18 && sample.eyelidPixels < 910,
        'Mrugnięcie w obrazie ' + sample.eyelidPixels,
      )
    if (label === 'rest') assert.ok(sample.offset > 0.08 && sample.offset < 0.39)
    if (label === 'recovery') assert.equal(sample.offset, 0)
    if (smoke) {
      assert.equal(sample.outline, false)
      assert.equal(sample.mirrored, 0)
    }
    assert.equal(sample.fibres, quality === 3)
    assert.equal(sample.indirect, quality >= 2 && label !== 'fallback')
    assert.equal(sample.fog, quality >= 2)
    assert.equal(sample.reflection, quality === 3)
    assert.equal(sample.paper > 0, quality >= 2)
    if (quality === 3) assert.ok(sample.canvasSize[0] > 1366 && sample.canvasSize[1] > 768)
    assert.deepEqual(sample.pickups, label === 'drop' ? [10, 4, 7] : [])
    const { pair, ...summary } = sample
    pair.forEach((url, i) =>
      writeFileSync(
        'test-results/' + label + (i ? '-off' : '-on') + '.jpg',
        Buffer.from(url.split(',')[1], 'base64'),
      ),
    )
    console.log(label, summary)
    await page.screenshot({ path: 'test-results/' + label + '.jpg', quality: 94 })
    if (label.endsWith('yard-sun') || label.endsWith('yard-bay')) {
      const motion = await page.evaluate(yardMotion)
      console.log('WINDOW ' + label, JSON.stringify(motion))
      assert.equal(motion.strip, 3072)
      assert.ok(motion.panes >= 1 && motion.prints >= 4 && motion.visible.pixels > 1000)
      assert.equal(motion.stick.pixels, 0)
      assert.ok(motion.wind.pixels > (label.endsWith('yard-sun') ? 1300 : 25))
      if (label.startsWith('night-')) assert.ok(motion.rain.pixels > 900)
      else assert.equal(motion.rain.pixels, 0)
      assert.deepEqual(motion.held, { feet: 0, top: 0 })
      assert.equal(motion.moving.top, 0)
      assert.ok(motion.moving.feet > 0.09)
    }
    if (label.endsWith('desk')) {
      const motion = await page.evaluate(lightMotion)
      console.log('STABILITY ' + label, JSON.stringify(motion))
      assert.deepEqual(motion.visibility, [Math.floor(motion.w * 0.5), Math.floor(motion.h * 0.5)])
      assert.ok(motion.samples > 600000 && motion.edges > 80000)
      assert.ok(motion.maxReturn <= 1 && motion.mean < 2 && motion.edgeMean < 12 && motion.p99 <= 11)
    }
  }
  // Validate the offline gallery and the shipped before/after assets.
  await page.goto(pathToFileURL('docs/compare.html').href)
  for (const name of ['hall', 'factory', 'office', 'crew']) {
    await page.click('[data-scene="' + name + '"]')
    await page.evaluate(() => Promise.all(Array.from(document.images, (img) => img.decode())))
    const dims = await page.evaluate(() =>
      Array.from(document.images, (img) => [img.naturalWidth, img.naturalHeight]),
    )
    assert.deepEqual(dims, [
      [1366, 768],
      [1366, 768],
    ])
    await page.selectOption('#baseline', 'panes19')
    await page.evaluate(() => Promise.all(Array.from(document.images, (img) => img.decode())))
    const yard = { hall: 'night-yard-sun', factory: 'yard-bay', crew: 'yard-west', office: 'night-yard-bay' }[
      name
    ]!
    for (const [selector, version] of [
      ['#earlier', '18'],
      ['#latest', '19'],
    ]) {
      const photo = page.locator(selector)
      assert.ok((await photo.getAttribute('src'))?.endsWith(yard + '-' + version + '.jpg'))
      assert.deepEqual(
        await photo.evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight]),
        [1366, 768],
      )
    }
    await page.selectOption('#baseline', 'signs18')
    await page.evaluate(() => Promise.all(Array.from(document.images, (img) => img.decode())))
    const sign = {
      hall: 'night-link-sign',
      factory: 'dispatch-sign',
      crew: 'night-press-sign',
      office: 'proof-sign',
    }[name]!
    for (const [selector, version] of [
      ['#earlier', '17'],
      ['#latest', '18'],
    ]) {
      const photo = page.locator(selector)
      assert.ok((await photo.getAttribute('src'))?.endsWith(sign + '-' + version + '.jpg'))
      assert.deepEqual(
        await photo.evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight]),
        [1366, 768],
      )
    }
    await page.selectOption('#baseline', 'staff17')
    await page.evaluate(() => Promise.all(Array.from(document.images, (img) => img.decode())))
    const staff = { hall: 'worker', factory: 'foreman', crew: 'escort', office: 'night-worker' }[name]!
    for (const [selector, version] of [
      ['#earlier', '16'],
      ['#latest', '17'],
    ]) {
      const photo = page.locator(selector)
      assert.ok((await photo.getAttribute('src'))?.endsWith(staff + '-' + version + '.jpg'))
      assert.deepEqual(
        await photo.evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight]),
        [1366, 768],
      )
    }
    await page.selectOption('#baseline', 'detail16')
    await page.evaluate(() => Promise.all(Array.from(document.images, (img) => img.decode())))
    const current = { hall: 'factory', factory: 'masonry', crew: 'night-pool', office: 'stairs' }[name]!
    for (const [selector, version] of [
      ['#earlier', '15'],
      ['#latest', '16'],
    ]) {
      const photo = page.locator(selector)
      assert.ok((await photo.getAttribute('src'))?.endsWith(current + '-' + version + '.jpg'))
      assert.deepEqual(
        await photo.evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight]),
        [1366, 768],
      )
    }
    await page.selectOption('#baseline', 'hall')
    await page.evaluate(() => Promise.all(Array.from(document.images, (img) => img.decode())))
    const frame = { hall: 'runner', factory: 'masonry', crew: 'extractor', office: 'night-extractor' }[name]!
    for (const [selector, version] of [
      ['#earlier', '14'],
      ['#latest', '15'],
    ]) {
      const photo = page.locator(selector)
      assert.ok((await photo.getAttribute('src'))?.endsWith(frame + '-' + version + '.jpg'))
      assert.deepEqual(
        await photo.evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight]),
        [1366, 768],
      )
    }
    await page.selectOption('#baseline', 'details')
    await page.evaluate(() => Promise.all(Array.from(document.images, (img) => img.decode())))
    const sceneName = { hall: 'desk', factory: 'glass', crew: 'pool', office: 'office' }[name]!
    for (const [selector, period] of [
      ['#earlier', 'day'],
      ['#latest', 'night'],
    ]) {
      const photo = page.locator(selector)
      assert.ok((await photo.getAttribute('src'))?.endsWith(sceneName + '-13-' + period + '.jpg'))
      assert.deepEqual(
        await photo.evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight]),
        [1366, 768],
      )
    }
    await page.selectOption('#baseline', 'lighting')
    await page.evaluate(() => Promise.all(Array.from(document.images, (img) => img.decode())))
    const pair = await page.evaluate(() =>
      Array.from(document.images, (img) => [img.naturalWidth, img.naturalHeight, img.src.split('/').pop()]),
    )
    const file = {
      hall: 'night-reflected',
      factory: 'reflected',
      crew: 'night-shadow-cast',
      office: 'shadow-cast',
    }[name]
    assert.deepEqual(pair, [
      [1366, 768, file + '-on.jpg'],
      [1366, 768, file + '-off.jpg'],
    ])
    await page.selectOption('#baseline', 'shift')
    await page.evaluate(() => Promise.all(Array.from(document.images, (img) => img.decode())))
    assert.ok((await page.locator('#earlier').getAttribute('src'))?.endsWith(name + '-day.jpg'))
    assert.ok((await page.locator('#latest').getAttribute('src'))?.endsWith(name + '-night.jpg'))
    assert.match((await page.locator('#new').textContent())!, /Noc/)
    await page.selectOption('#baseline', '07')
    await page.evaluate(() => Promise.all(Array.from(document.images, (img) => img.decode())))
    assert.ok((await page.locator('#earlier').getAttribute('src'))?.endsWith(name + '-07.jpg'))
    assert.ok((await page.locator('#latest').getAttribute('src'))?.endsWith(name + '-08.jpg'))
    assert.match((await page.locator('#old').textContent())!, /0\.7\.0/)
    await page.selectOption('#baseline', 'before')
    await page.locator('input').press('Home')
    assert.ok(await page.locator('#old').isHidden())
    await page.locator('input').press('End')
    assert.ok(await page.locator('#new').isHidden())
    await page.locator('input').press('ArrowLeft')
    assert.equal(await page.locator('input').inputValue(), '99')
  }
  assert.deepEqual(issues, [])
} finally {
  child.kill()
  s.free()
  await browser.close()
}
