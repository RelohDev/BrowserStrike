import { chromium, type Page } from 'playwright'
import { strict as assert } from 'node:assert'
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { summarize } from '../src/client/benchmark.ts'
import { temporaryServer } from './isolated.ts'

const issues: string[] = []
const server = process.env.ARENA_URL ? undefined : await temporaryServer()
const url = process.env.ARENA_URL ?? server!.origin
const browser = await chromium.launch({
  channel: 'chromium',
  args: ['--enable-gpu', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])],
})
mkdirSync('test-results', { recursive: true })
async function fresh() {
  const p = await browser.newPage({ viewport: { width: 1920, height: 1080 }, acceptDownloads: true })
  p.setDefaultTimeout(15500)
  // Opt in only during diagnosis. Timing individual calls perturbs measurements.
  if (process.env.ARENA_TRACE_GL) {
    p.on('console', (m) => {
      if (m.text().startsWith('WebGL slow')) console.log(m.text())
    })
    await p.addInitScript(() => {
      const proto = WebGL2RenderingContext.prototype
      const source = new WeakMap<WebGLShader, string>()
      const programs = new WeakMap<WebGLProgram, WebGLShader[]>()
      const attach = proto.attachShader,
        define = proto.shaderSource,
        locate = proto.getUniformLocation
      proto.attachShader = function (program, shader) {
        const list = programs.get(program) || []
        list.push(shader)
        programs.set(program, list)
        return attach.call(this, program, shader)
      }
      proto.shaderSource = function (shader, code) {
        source.set(shader, code)
        return define.call(this, shader, code)
      }
      // gpu.useProgram is cheaper to observe than every draw. On ANGLE a
      // linked shader can still trigger expensive work on its first draw.
      const bind = proto.useProgram
      const firstBind = new WeakSet<WebGLProgram>()
      proto.useProgram = function (program) {
        if (program && !firstBind.has(program)) {
          firstBind.add(program)
          const when = performance.now()
          if (when > 18000) {
            const meta = programs
              .get(program)
              ?.map((shader) =>
                (source.get(shader) || '')
                  .match(
                    /^#define (?:SHADER_NAME|CLIPPLANE|ALPHATEST|ALPHABLEND|PREPASS|NUM_BONE_INFLUENCERS|INSTANCES|VERTEXCOLOR)\b.*/gm,
                  )
                  ?.slice(0, 10)
                  .join(' '),
              )
              .join(' / ')
            console.log('WebGL slow first-use', Math.round(when), meta)
          }
        }
        return bind.call(this, program)
      }
      const seen = new WeakSet<WebGLProgram>()
      const ids = new WeakMap<WebGLProgram, number>()
      let counter = 0
      proto.getUniformLocation = function (program, name) {
        const start = performance.now()
        const value = locate.call(this, program, name)
        const ms = performance.now() - start
        if (ms > 14 || (start > 18000 && !seen.has(program))) {
          seen.add(program)
          ids.set(program, ++counter)
          const meta = programs
            .get(program)
            ?.map((shader) =>
              (source.get(shader) || '')
                .match(
                  /^#define (?:SHADER_NAME|NONUNIFORMSCALING|CLIPPLANE|ALPHATEST|ALPHABLEND|DIFFUSE|REFLECTION|NUM_BONE_INFLUENCERS|INSTANCES|EMISSIVE|BUMP|ALBEDO|DEPTHPREPASS|SHADOW0|LIGHT0|FOG|VERTEXCOLOR)\b.*/gm,
                )
                ?.slice(0, 20)
                .join(' '),
            )
            .join(' / ')
          console.log('WebGL slow', counter, Math.round(start), name, ms, meta)
        }
        return value
      }
    })
  }
  p.on('pageerror', (e) => {
    issues.push(e.message)
    console.error(e.message)
  })
  p.on('console', (m) => {
    if (m.type() === 'error') issues.push(m.text().slice(0, 200))
  })
  p.on('request', (req) => {
    if (req.url().startsWith('http') && !req.url().startsWith(url)) issues.push(req.url())
  })
  await p.goto(url)
  await p.waitForSelector('#status.online')
  await p.evaluate(() => document.fonts.ready)
  return p
}
async function shot(p: Page, name: string) {
  await p.screenshot({ path: 'test-results/' + name + '.jpg', quality: 90 })
}
async function join(p: Page) {
  await p.click('#local')
  await p.fill('#nick', 'Próba')
  await p.click('#join')
  await p.waitForSelector('.roster')
}
try {
  const a = await fresh()
  const cold = await a.evaluate(() => ({
    timeMs: performance.now(),
    bytes: performance
      .getEntriesByType('resource')
      .reduce((n, r) => n + (r as PerformanceResourceTiming).transferSize, 0),
  }))
  const music = a.waitForResponse((r) => r.url().endsWith('night-shift.opus'))
  if (process.env.ARENA_QUALITY) {
    await a.click('[data-panel="settings"]')
    await a.selectOption('#quality', process.env.ARENA_QUALITY)
    await a.click('#done')
  }
  await a.click('#mapCard')
  assert.ok((await music).ok())
  await a.selectOption('#mode', '2')
  await a.selectOption('#size', '2')
  if (process.env.ARENA_NIGHT === '1') await a.selectOption('#shift', '1')
  await a.click('#done')
  const t0 = performance.now()
  await join(a)
  const lobbyMs = performance.now() - t0
  await a.click('#pick1')
  await a.waitForSelector('#pick1:disabled')
  assert.equal(await a.locator('.roster .row').count(), 12)
  const guest = await fresh()
  await join(guest)
  await guest.waitForSelector('#pick0:disabled')
  assert.equal(await guest.locator('#begin').count(), 0)
  await a.waitForFunction(() => document.querySelector('.roster')!.textContent!.includes('Próba 2'))
  await shot(a, 'lobby')
  await guest.click('#leave')
  await a.bringToFront()
  await a.waitForFunction(() => !document.querySelector('.roster')!.textContent!.includes('Próba 2'))
  await guest.close()
  await a.click('#begin')
  await a.waitForFunction(() => document.querySelector('#goal')!.textContent!.includes('Rozgrzewka'))
  await a.keyboard.press('Enter')
  await a.waitForFunction(() => document.querySelector('#message')!.textContent!.includes('Zakupy'))
  await a.keyboard.press('KeyB')
  await a.waitForSelector('[data-buy="13"]')
  await shot(a, 'shop')
  await a.click('[data-buy="13"]')
  await a.waitForFunction(() => document.querySelector('#armor')!.textContent!.includes('100'))
  await a.keyboard.press('KeyB')
  await a.click('[data-buy="14"]')
  await a.waitForFunction(() => document.querySelector('#armor')!.textContent!.includes('Hełm'))
  await a.waitForSelector('#radar:visible')
  await a.keyboard.press('KeyP')
  await a.waitForSelector('#stats:visible')
  const radar = (await a.locator('#radar').boundingBox())!
  const stats = (await a.locator('#stats').boundingBox())!
  assert.ok(radar && stats && radar.y + radar.height < stats.y)
  await a.keyboard.press('KeyP')
  await a.keyboard.down('Tab')
  await a.waitForSelector('#board:visible')
  assert.equal(await a.locator('#board tbody tr').count(), 12)
  await shot(a, 'scoreboard')
  await a.keyboard.up('Tab')
  await a.waitForSelector('#cross:visible')
  await a.keyboard.down('KeyW')
  await a.waitForTimeout(1000)
  await a.keyboard.up('KeyW')
  await shot(a, 'office-match')
  await a.waitForTimeout(2000)
  await a.keyboard.press('Escape')
  await a.click('#retry')
  await a.waitForFunction(() => document.querySelector('#team')!.textContent!.includes('2200'))
  console.log('Lobby, dwie przeglądarki, drużyny, rozgrzewka, sklep, ochrona i restart OK', cold, { lobbyMs })
  await a.waitForSelector('#cross:visible')
  // Match long presentation intervals to Chromium's main thread timeline.
  // Limit collection to the benchmark page and avoid persisting script URLs.
  await a.evaluate(() => {
    const blockers: {
      type: string
      start: number
      ms: number
      scripts: number
      blocking?: number
      beforeRender?: number
      styling?: number
      afterLayoutStart?: number
    }[] = []
    ;(window as any).officeTiming = blockers
    for (const type of ['long-animation-frame', 'longtask']) {
      if (!PerformanceObserver.supportedEntryTypes.includes(type)) continue
      const obs = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) {
          const e = entry as PerformanceEntry & {
            blockingDuration?: number
            renderStart?: number
            styleAndLayoutStart?: number
            scripts?: { duration: number }[]
          }
          blockers.push({
            type,
            start: e.startTime,
            ms: e.duration,
            blocking: e.blockingDuration,
            beforeRender: e.renderStart ? e.renderStart - e.startTime : undefined,
            styling:
              e.styleAndLayoutStart && e.renderStart ? e.styleAndLayoutStart - e.renderStart : undefined,
            afterLayoutStart: e.styleAndLayoutStart
              ? e.startTime + e.duration - e.styleAndLayoutStart
              : undefined,
            scripts: e.scripts?.reduce((sum, t) => sum + t.duration, 0) ?? 0,
          })
          if (blockers.length > 512) blockers.shift()
        }
      })
      obs.observe({ type })
    }
  })
  // Restart cleared warmup and the UI screenshots. Only live rounds feed this distribution.
  for (let i = 0; i < Number(process.env.ARENA_SECONDS ?? 90); i++) {
    if (i % 6 === 0) {
      await a.keyboard.down('KeyW')
      await a.mouse.down()
    }
    if (i % 6 === 2) {
      await a.keyboard.up('KeyW')
      await a.mouse.up()
    }
    await a.waitForTimeout(1000)
  }
  await a.keyboard.up('KeyW')
  await a.mouse.up()
  if (await a.isVisible('#layer')) assert.fail('Oczekiwano trwającej sesji')
  await a.keyboard.press('Escape')
  await a.click('#panel [data-panel=diagnostics]')
  const download = a.waitForEvent('download')
  await a.click('#export')
  const result = await download
  const target = 'test-results/office.json'
  await result.saveAs(target)
  const { framesMs, slowFrames = [] } = JSON.parse(readFileSync(target, 'utf8'))
  const records = (await a.evaluate(() => (window as any).officeTiming)) as { start: number; ms: number }[]
  const correlated = slowFrames.map((event: { at: number; ms: number; tick: number }) => ({
    ...event,
    work: records.filter((task) => task.start < event.at && task.start + task.ms >= event.at - event.ms),
  }))
  writeFileSync('test-results/office-timing.json', JSON.stringify({ records, correlated }, null, 2))
  console.log(
    'Najdłuższe odstępy',
    slowFrames.sort((a: { ms: number }, b: { ms: number }) => b.ms - a.ms).slice(0, 4),
  )
  const output = {
    cold,
    lobbyMs,
    resolution: await a.locator('#canvas').evaluate((c: HTMLCanvasElement) => [c.width, c.height]),
    frames: framesMs.length,
    activeSeconds: framesMs.reduce((a: number, b: number) => a + b, 0) / 1000,
    summary: summarize(framesMs),
  }
  console.log('Pomiar meczu 6 na 6', output)
  writeFileSync('test-results/office-summary.json', JSON.stringify(output, null, 2))
  assert.ok(output.frames > 40)
  await a.click('#done')
  await a.click('#leave')
  await a.waitForFunction(async () => !(await (await fetch('/api/status')).json()).lan)
  assert.deepEqual(issues, [])
} finally {
  await browser.close()
  server?.child.kill()
}
