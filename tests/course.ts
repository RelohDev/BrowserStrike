import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { temporaryServer } from './isolated.ts'

const server = await temporaryServer()
const issues: string[] = []
await mkdir('test-results', { recursive: true })
const browser = await chromium.launch({
  channel: 'chromium',
  args: ['--enable-gpu', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])],
})
const p = await browser.newPage({ viewport: { width: 1440, height: 900 } })
p.setDefaultTimeout(22000)
p.on('pageerror', (e) => issues.push(e.message))
p.on('console', (m) => {
  if (m.type() === 'error') issues.push(m.text().slice(0, 200))
})
const shot = (id: string) => p.screenshot({ path: 'test-results/course-' + id + '.jpg', quality: 92 })
const count = async (n: number) =>
  p.waitForFunction((n) => document.querySelector('#runCount')?.textContent === n + ' / 8', n, {
    timeout: 4800,
  })
try {
  await p.goto(server.origin)
  await p.waitForSelector('#status.online')
  await p.click('#mapCard')
  await p.selectOption('#mode', '3')
  await p.locator('#shift').selectOption(process.env.ARENA_NIGHT ? '1' : '0')
  await p.click('#done')
  assert.match(await p.innerText('#solo'), /biegnij/i)
  await p.click('#solo')
  await p.waitForSelector('#layer', { state: 'hidden', timeout: 45000 })
  await p.waitForSelector('#runReady:visible')
  await count(0)
  assert.ok((await p.isHidden('#cross')) && (await p.isHidden('#score')))
  await p.keyboard.down('w')
  await p.waitForTimeout(740)
  await shot('start')
  await p.waitForFunction(() => document.querySelector('#runAction')?.textContent?.includes('Przytrzymaj'))
  await p.keyboard.down('Space')
  await p.waitForFunction(
    () => document.querySelector('#runAction')?.textContent?.includes('Chwyt w locie'),
    undefined,
    { timeout: 2700 },
  )
  console.log('Chwyt w locie', await p.innerText('#runTime'))
  await shot('catch')
  await p.keyboard.up('Space')
  await count(1)
  console.log('Wspinanie', await p.innerText('#runTime'))
  await p.waitForFunction(
    () => document.querySelector('#runAction')?.textContent?.includes('Teraz'),
    undefined,
    { timeout: 3000 },
  )
  await p.keyboard.press('v', { delay: 100 })
  await count(2)
  await p.keyboard.up('w')
  console.log('Ślizg', await p.innerText('#runTime'))
  await shot('turn')
  await p.keyboard.down('Tab')
  await p.waitForSelector('#runTable:visible')
  assert.equal(await p.locator('#runTable tbody tr').count(), 8)
  await shot('table')
  await p.keyboard.up('Tab')
  await p.keyboard.press('Escape')
  await p.waitForSelector('#resume')
  await p.waitForTimeout(350)
  const frozen = await p.innerText('#runTime')
  await p.waitForTimeout(300)
  assert.equal(await p.innerText('#runTime'), frozen)
  await p.click('#resume')
  await p.keyboard.press('r')
  await count(0)
  assert.equal(await p.innerText('#runTime'), '0:00,00')
  await p.waitForSelector('#runReady:visible')
  // Steer only from information visible to a human. No access to the game
  // worker, game objects or socket. The two lanes use different approaches.
  await p.mouse.down({ button: 'right' })
  const result = await p.evaluate(async () => {
    const label = (id: string) => document.getElementById(id)!.textContent ?? ''
    const down = new Set<string>()
    function press(code: string, on: boolean) {
      if (on === down.has(code)) return
      if (on) down.add(code)
      else down.delete(code)
      document.dispatchEvent(
        new KeyboardEvent(on ? 'keydown' : 'keyup', { code, bubbles: true, cancelable: true }),
      )
    }
    const marks: string[] = []
    let last = -1,
      step = -1
    const frames: number[] = []
    const start = performance.now()
    while (performance.now() - start < 29000 && !document.querySelector('#panel[data-screen="over"]')) {
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
      const angle = Number(document.getElementById('runArrow')!.style.transform.slice(7, -4))
      const n = parseInt(label('runCount')),
        tip = label('runAction')
      if (n !== last) {
        last = n
        marks.push(n + ' ' + label('runTime'))
      }
      if (label('runTime') !== '0:00,00') frames.push(performance.now())
      const turn = Math.min(0.25, Math.max(-0.25, angle))
      if (Math.abs(turn) > 0.006)
        document.dispatchEvent(new PointerEvent('pointermove', { movementX: Math.round(turn / 0.002) }))
      press('KeyW', Math.abs(angle) < 0.59)
      const act = tip.includes('Teraz') && step !== n
      press('Space', act && n !== 1)
      press('KeyV', act && n === 1)
      if (act) step = n
    }
    for (const key of down) press(key, false)
    return { marks, frames }
  })
  await p.mouse.up({ button: 'right' })
  console.log(result.marks)
  assert.equal(result.marks.length, 9)
  console.log(
    'Klatki',
    result.frames.length,
    'średnia',
    (1000 * (result.frames.length - 1)) / (result.frames.at(-1)! - result.frames[0]),
  )
  await p.waitForSelector('#panel[data-screen="over"]')
  await shot('finish')
  const record = await p.evaluate(() =>
    JSON.parse(localStorage.getItem('browserstrike.course.hala02.1') ?? '[]'),
  )
  assert.equal(record.length, 8)
  await p.click('#resume')
  await count(0)
  assert.ok(!(await p.innerText('#runSplit')).includes('—'))

  await p.keyboard.press('Escape')
  await p.click('#leave')
  await p.click('#mapCard')
  await p.selectOption('#mode', '0')
  await p.click('#done')
  await p.click('#solo')
  await p.waitForSelector('#cross:visible')
  assert.ok(await p.isHidden('#course'))
  assert.ok(await p.isVisible('#score'))
  assert.deepEqual(issues, [])
  console.log('Hala 02 • trening, międzyczasy, pauza, ponowny bieg i powrót do pojedynku OK')
} catch (err) {
  await shot('error')
  console.error(issues, await p.locator('#course').innerText())
  throw err
} finally {
  await browser.close()
  server.child.kill()
}
