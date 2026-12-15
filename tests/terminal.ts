import { chromium } from 'playwright'
import { readdirSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
import { Match } from '../src/server/match.ts'
import { standard } from '../src/shared/rules.ts'
import { initPhysics } from '../src/shared/motion.ts'
import { initNavigation } from '../src/server/navMesh.ts'
import { temporaryServer } from './isolated.ts'
import type { View } from '../src/client/render.ts'
await initPhysics()
await initNavigation()
const match = new Match({ ...standard, mode: 'mission', size: 12, terminal: true })
match.attach(0, 'Test')
match.reset()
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
    console.error(e.stack)
  })
  page.on('console', (m) => {
    if (m.type() === 'error') {
      issues.push(m.text())
      console.error(m.text().slice(0, 480))
    }
  })
  await page.goto(origin)
  await page.evaluate(
    async ({ url, state }) => {
      const mod = await import(url)
      const Renderer = Object.values(mod).find(
        (v: any) => v?.prototype?.syncEffect && v.prototype.draw,
      ) as typeof View
      document.getElementById('home')!.hidden = true
      document.getElementById('game')!.hidden = false
      document.getElementById('hud')!.hidden = true
      await document.fonts.ready
      const view = new Renderer(document.querySelector<HTMLCanvasElement>('#canvas')!)
      view.quality = 3
      state.people.length = 1
      state.holder = -1
      const data = ((window as any).qa = { view, state, yaw: 0, pitch: 0, count: 0 })
      const frame = (t: number) => {
        if (view.scene) {
          view.draw(state, 0, data.yaw, data.pitch, t, false)
          data.count++
        }
        requestAnimationFrame(frame)
      }
      requestAnimationFrame(frame)
    },
    { url, state: match.s },
  )
  for (const [label, x, y, z, yaw, pitch, night] of [
    ['gate', 0, 0, -100, 0, 0.14, false],
    ['port', -106.9, 8.64, -36.7, 1.18, -0.104, false],
    ['panorama', -94, 17, -58, 0.48, -0.245, false],
    ['tower', -85, 0, -23, -2.16, 0.22, false],
    ['shed', -23, 0, -28, -2.45, 0.21, false],
    ['quay', -68, 4.32, -3, 1.52, -0.035, false],
    ['cargo', -30, 0, -87, 0.69, 0.08, false],
    ['glass', 0, 0, -87, 0, 0, false],
    ['open', 0, 0, -87, 0, 0, false],
    ['restored', 0, 0, -87, 0, 0, false],
    ['night', 0, 0, -100, 0, 0.14, true],
    ['dark', 109, 8.64, 36.7, -1.77, -0.094, true],
  ] as const) {
    if (process.env.BS_PLAY) break
    await page.evaluate(
      ({ x, y, z, yaw, pitch, night, label }) => {
        const q = (window as any).qa,
          view = q.view as View
        if (!view.scene || view.night !== night) view.load('terminal', undefined, undefined, night)
        const pane = view.level.blocks.find(
          (b) => b.pane !== undefined && b.z === -83 && b.x === 0 && b.y < 3,
        )
        q.state.broken = label === 'open' ? [pane!.pane] : []
        Object.assign(q.state.people[0], { x, y, z, yaw, pitch })
        Object.assign(q, { yaw, pitch, count: 0 })
      },
      { x, y, z, yaw, pitch, night, label },
    )
    await page.waitForFunction(() => {
      const q = (window as any).qa
      return q.count > 15 && q.view.scene.isReady()
    })
    const data = await page.evaluate(() => {
      const view = (window as any).qa.view as View
      return {
        visible: view.scene.meshes.filter((m) => m.name.startsWith('pane ') && m.isEnabled()).length,
        vertices: view.scene.getTotalVertices(),
        fps: Math.round(view.engine.getFps()),
      }
    })
    console.log(label, data)
    assert.equal(data.visible, label === 'open' ? 31 : 32)
    await page.screenshot({ path: 'test-results/terminal-' + label + '.jpg', quality: 92 })
  }
  if (!process.env.BS_SHOTS) {
    await page.goto(origin)
    await page.waitForSelector('#status.online')
    await page.click('#mapCard')
    await page.selectOption('#mode', '2')
    await page.selectOption('#location', '1')
    await page.selectOption('#size', '0')
    await page.selectOption('#shift', '1')
    await page.click('#done')
    assert.match(await page.locator('#modeTitle').innerText(), /6 na 6.*noc/i)
    assert.equal(await page.locator('#thumbnail').getAttribute('src'), '/terminal-night.jpg')
    await page.click('#solo')
    await page.waitForSelector('#cross:visible')
    assert.match(await page.innerText('#team'), /^CT/)
    assert.match(await page.innerText('#goal'), /Eskortuj do wyjścia/)
    await page.screenshot({ path: 'test-results/terminal-evac.jpg', quality: 90 })
    await page.keyboard.press('Escape')
    await page.click('#leave')
    await page.click('#mapCard')
    await page.selectOption('#mode', '1')
    await page.selectOption('#shift', '0')
    await page.selectOption('#location', '1')
    assert.match(await page.locator('#size option:checked').innerText(), /12 na 12/)
    await page.screenshot({ path: 'test-results/terminal-menu.jpg', quality: 90 })
    await page.click('#done')
    assert.match(await page.locator('#levelTitle').innerText(), /Terminal Północny/i)
    await page.click('#local')
    await page.fill('#nick', 'Test')
    await page.click('#join')
    await page.waitForSelector('.roster')
    assert.equal(await page.locator('.roster .row').count(), 24)
    assert.ok(await page.locator('#notice').isHidden())
    await page.screenshot({ path: 'test-results/terminal-lobby.jpg', quality: 90 })
    await page.click('#leave')
    await page.waitForSelector('#home:visible')
    await page.click('#solo')
    await page.waitForSelector('#cross:visible')
    await page.keyboard.down('Tab')
    await page.waitForSelector('#board:visible')
    assert.equal(await page.locator('#board tbody tr').count(), 24)
    await page.screenshot({ path: 'test-results/terminal-table.jpg', quality: 91 })
    await page.keyboard.up('Tab')
    await page.waitForSelector('#board', { state: 'hidden' })
    await page.waitForTimeout(900)
    await page.screenshot({ path: 'test-results/terminal-game.jpg', quality: 91 })
    await page.keyboard.press('KeyP')
    await page.keyboard.down('KeyW')
    await page.waitForFunction(() =>
      document.querySelector('#context')?.textContent?.includes('Wejdź po drabinie'),
    )
    await page.keyboard.up('KeyW')
    await page.keyboard.press('KeyE', { delay: 85 })
    await page.waitForFunction(() => document.querySelector('#context')?.textContent?.includes('Odskocz'))
    await page.waitForTimeout(440)
    await page.screenshot({ path: 'test-results/terminal-ladder.jpg', quality: 90 })
    await page.waitForFunction(() =>
      document.querySelector('#context')?.textContent?.includes('Zejdź po drabinie'),
    )
    await page.waitForTimeout(1100)
    await page.keyboard.press('KeyE', { delay: 85 })
    await page.waitForFunction(() =>
      document.querySelector('#context')?.textContent?.includes('Wejdź po drabinie'),
    )
    // Fire through the lower dispatch pane, then cross the opening. The second
    // ladder is twelve metres further on the same axis.
    await page.mouse.click(683, 384, { delay: 96 })
    await page.waitForTimeout(240)
    await page.keyboard.down('KeyW')
    await page.waitForFunction(
      () => !document.querySelector('#context')?.textContent?.includes('Wejdź po drabinie'),
    )
    await page.waitForFunction(
      () => document.querySelector('#context')?.textContent?.includes('Wejdź po drabinie'),
      undefined,
      { timeout: 4600 },
    )
    await page.keyboard.up('KeyW')
    await page.screenshot({ path: 'test-results/terminal-crossed.jpg', quality: 90 })
    assert.ok(
      await page.evaluate(() => {
        const labels = Array.from(document.querySelectorAll('#marks span'), (el) =>
          el.getBoundingClientRect(),
        )
        return labels.every((a, i) =>
          labels
            .slice(i + 1)
            .every((b) => a.bottom <= b.top || a.top >= b.bottom || a.right <= b.left || a.left >= b.right),
        )
      }),
      'Oznaczenia drużyny i celów powinny pozostać czytelne',
    )
    await page.waitForTimeout(process.env.BS_EXTENDED ? 30000 : 1200)
    console.log(
      'Solo 12 na 12, 23 boty, tabela wyników, drabina i przejście przez rozbitą szybę OK',
      await page.locator('#stats').innerText(),
    )
  }
  assert.deepEqual(issues, [])
} finally {
  await browser.close()
  child.kill()
  match.free()
}
