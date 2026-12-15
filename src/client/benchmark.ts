import { unitsPerStep } from '../shared/pace.ts'
import type { View } from './render.ts'
import { body, type Player, type Snapshot } from '../shared/rules.ts'
import { point } from '../shared/level.ts'

export function summarize(frames: number[], target = 30) {
  const sorted = [...frames].sort((a, b) => a - b)
  const avg = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length
  const pct = (f: number) => sorted[Math.ceil(f * sorted.length) - 1]
  let streak = 0,
    longest = 0,
    drops = 0,
    slowTime = 0
  for (const dt of frames) {
    // requestAnimationFrame timestamps round to tenths of a millisecond on some displays.
    if (dt > 1000 / target + 0.25) {
      if (!streak) drops++
      streak += dt
      slowTime += dt
      longest = Math.max(longest, streak)
    } else streak = 0
  }
  const avgFPS = 1000 / avg(sorted)
  const low = 1000 / avg(sorted.slice(-Math.ceil(0.01 * sorted.length)))
  return { target, avgFPS, low, p95: pct(0.95), p99: pct(0.99), drops, longest, slowTime }
}
export type Result = {
  cpu: number[]
  gpu: number[]
  quality: number
  night?: boolean
  frames: number[]
  resolution: number[]
  calls: number
  triangles: number
  summary: ReturnType<typeof summarize>
}
export function description(result: Result) {
  const { avgFPS, low, p95, p99, drops, longest, target } = result.summary
  return [
    (result.night ? 'Drukarnia  •  Nocna zmiana  •  ' : 'Drukarnia  •  ') + result.resolution.join(' × '),
    'Średnia ' + avgFPS.toFixed(1) + ' FPS   1% low ' + low.toFixed(1),
    'p95 ' + p95.toFixed(1) + ' ms   p99 ' + p99.toFixed(1) + ' ms',
    'Spadki poniżej ' + target + ' FPS  ' + drops,
    'Najdłuższy spadek  ' + Math.round(longest) + ' ms',
    'CPU p95 ' +
      summarize(result.cpu).p95.toFixed(2) +
      ' ms  ·  GPU p95 ' +
      (result.gpu.length ? summarize(result.gpu).p95.toFixed(2) + ' ms' : 'n/d'),
    'Maks. wywołania ' + result.calls + '  △ ' + result.triangles,
  ].join('\n')
}
// A scripted rendering workload. No network, server, collisions, AI, gameplay HUD or audio.
export function benchmark(view: View, progress: (value: string) => void, signal: AbortSignal) {
  const people: Player[] = Array.from({ length: 12 }, (_, id) => ({
    ...body(point(0, -29), id % 2),
    id,
    name: 'TEST',
    side: id % 2,
    bot: false,
    hp: 100,
    armor: 100,
    helmet: true,
    secondary: 0,
    burst: 0,
    hits: 0,
    eliminator: -1,
    ack: 0,
    money: 0,
    weapon: 1,
    ammo: [12, 24],
    reserve: [0, 0],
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
  }))
  const snapshot: Snapshot = {
    t: 'state',
    tick: 0,
    round: 1,
    phase: 'live',
    left: 5400,
    people,
    score: [0, 0],
    verdict: '',
    loot: [],
    effects: [],
    holder: -1,
    device: null,
    site: -1,
    hostages: [],
    paused: false,
    stateAI: '',
  }
  const frames: number[] = [],
    cpu: number[] = [],
    gpu: number[] = []
  const resolution = [view.engine.getRenderWidth(), view.engine.getRenderHeight()]
  let start = 0,
    prev = 0,
    triangles = 0,
    calls = 0
  return new Promise<Result | undefined>((resolve, reject) => {
    function render(now: number) {
      if (signal.aborted) {
        resolve(undefined)
        return
      }
      if (!start) start = now
      const elapsed = (now - start) / 1000 - 5
      if (elapsed >= 0 && prev > 0) {
        // Match the counters to the preceding frame whose interval we just measured.
        calls = Math.max(calls, view.drawCalls)
        triangles = Math.max(triangles, view.triangles)
        frames.push(now - prev)
        cpu.push(view.cpuMs)
        if (view.gpuMs > 0) gpu.push(view.gpuMs)
      }
      if (elapsed >= 90) {
        resolve({
          frames,
          cpu,
          gpu,
          quality: view.quality,
          night: view.night,
          resolution,
          triangles,
          calls,
          summary: summarize(frames),
        })
        return
      }
      prev = now
      const loop = Math.max(0, elapsed) % 30
      snapshot.tick = Math.floor(elapsed * 60)
      const me = people[0]
      // The clear central aisle of the shipping hall. The rotating camera also sees the bridge.
      me.x = 26 + 1.5 * Math.sin(loop * 0.5)
      me.z = -16 + 0.8 * Math.cos(loop * 0.71)
      for (const q of people.slice(1)) {
        q.x = 26 + (((q.id - 1) % 4) - 1.5) * 2.1 + 0.65 * Math.sin(loop * 3 + q.id)
        q.z = -11 + 3 * Math.floor((q.id - 1) / 4) + Math.sin(loop * 0.84 + q.id)
        q.yaw = Math.PI + 0.34 * Math.sin(loop * 2 + q.id)
        q.vx = 2.3 * Math.cos(loop * 3 + q.id)
        q.vz = 1.4
        q.pace = Math.round((q.id * 0.274 + loop * 2.7) * unitsPerStep)
        if (snapshot.tick % 12 === q.id) view.fire(q.id)
      }
      snapshot.effects =
        loop >= 10 && loop < 21
          ? [
              { kind: 7, pos: point(28, -8, 1.3), until: 2000 },
              { kind: 7, pos: point(22, -4, 1.5), until: 2100 },
            ]
          : []
      if (loop > 10 && loop < 21 && loop % 1 < 0.21)
        snapshot.effects.push({ kind: 6, pos: point(24, -9, 1.2), until: 2200 })
      const yaw = loop < 21 ? 0.21 * Math.sin(loop * 0.8) : Math.sin((loop - 21) * 1.5) * 2.75
      progress(
        elapsed < 0
          ? 'Rozgrzewka  •  ' + Math.ceil(-elapsed) + ' s'
          : 'Test grafiki  •  ' + Math.ceil(90 - elapsed) + ' s  •  Esc kończy test',
      )
      try {
        view.draw(snapshot, 0, yaw, -0.035, now, false)
      } catch (err) {
        reject(err)
        return
      }
      requestAnimationFrame(render)
    }
    requestAnimationFrame(render)
  })
}
