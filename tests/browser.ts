import { chromium, type Page } from 'playwright'
import { strict as assert } from 'node:assert'
import { mkdir } from 'node:fs/promises'
const base = process.env.ARENA_URL ?? 'http://127.0.0.1:4783'
const native = process.argv.includes('--gpu')
const browser = await chromium.launch(
  native
    ? {
        channel: 'chromium',
        args: ['--enable-gpu', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])],
      }
    : { args: ['--enable-unsafe-swiftshader'] },
)
const issues: string[] = []
await mkdir('test-results', { recursive: true })
async function fresh() {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  p.setDefaultTimeout(18000)
  p.on('pageerror', (err) => {
    console.error(err.stack)
    issues.push(err.message)
  })
  p.on('console', (m) => {
    if (m.type() === 'error') issues.push(m.text().slice(0, 320))
  })
  await p.route('**/*', (route) => {
    const url = route.request().url()
    if (url.startsWith('http') && !url.startsWith(base)) {
      issues.push(url)
      return route.abort()
    }
    return route.continue()
  })
  await p.goto(base)
  await p.waitForSelector('#status.online')
  await p.evaluate(() => document.fonts.ready)
  return p
}
async function snap(p: Page, name: string) {
  await p.screenshot({ path: 'test-results/' + name + '.jpg', quality: 92, timeout: 12000 })
}
async function live(p: Page) {
  await p.waitForSelector('#layer', { state: 'hidden' })
  await p.waitForSelector('#cross:visible')
  await p.waitForTimeout(200)
}
async function pause(p: Page) {
  await p.keyboard.press('Escape')
  await p.waitForSelector('#resume')
}
async function lan(p: Page) {
  await p.click('#local')
  await p.fill('#nick', 'Kamil')
  await p.click('#join')
  await p.waitForSelector('#game:visible')
  await p.waitForSelector('#layer', { state: 'hidden' })
}
try {
  const a = await fresh()
  await snap(a, 'home')
  await a.setViewportSize({ width: 390, height: 844 })
  await snap(a, 'mobile')
  await a.setViewportSize({ width: 1024, height: 640 })
  await a.click('#easier')
  assert.equal(await a.locator('#skill strong').textContent(), 'Łatwy')
  await a.click('#harder')
  await a.click('#solo')
  await live(a)
  await a.waitForFunction(() => document.querySelectorAll('#score b')[1]?.textContent === '1', undefined, {
    timeout: 65000,
  })
  await pause(a)
  await a.click('#leave')
  console.log('Aktywny bot zdobył punkt')
  await a.click('[data-panel="diagnostics"]')
  await a.check('#monitor')
  await a.selectOption('#profile', '2')
  await a.click('#done')
  await a.click('#solo')
  await live(a)
  console.log(
    'GPU & lock',
    await a.evaluate(() => {
      const gl = document.querySelector('canvas')!.getContext('webgl2')!
      return [
        document.pointerLockElement?.id,
        gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')!.UNMASKED_RENDERER_WEBGL),
      ]
    }),
  )
  await snap(a, 'game')
  console.log('Pojedynek', await a.locator('#stats').innerText())
  if (!(await a.evaluate(() => document.pointerLockElement !== null))) await a.mouse.move(512, 320)
  await a.mouse.down()
  await a.waitForFunction(() => document.querySelector('#score b')!.textContent === '1', undefined, {
    timeout: 4500,
  })
  await a.mouse.up()
  console.log('Punkt przyznany, wynik', await a.locator('#score').innerText())
  await live(a)
  await a.keyboard.down('KeyW')
  await a.waitForTimeout(380)
  await a.keyboard.up('KeyW')
  await a.keyboard.down('Tab')
  await a.waitForSelector('#board:visible')
  await a.keyboard.up('Tab')
  await pause(a)
  await a.waitForTimeout(400)
  const frozen = await a.locator('#score span').textContent()
  await a.waitForTimeout(1300)
  assert.equal(await a.locator('#score span').textContent(), frozen)
  await a.click('#leave')
  if (native) {
    await a.click('#solo')
    await live(a)
    await a.waitForFunction(() => !document.querySelector('#message')?.textContent?.includes('Start za'))
    await a.keyboard.down('KeyD')
    // Read the short lateral approach window every frame. Slower locator
    // retries can pass the far edge before the keyboard release is sent.
    await a.waitForFunction(
      () => document.querySelector('#context')?.textContent?.includes('Wejdź na skrzynię'),
      undefined,
      { timeout: 6500 },
    )
    await a.keyboard.up('KeyD')
    await a.waitForTimeout(230)
    assert.match(await a.locator('#context').innerText(), /Wejdź na skrzynię/)
    await a.keyboard.down('KeyW')
    await a.keyboard.down('Space')
    await a.locator('#context').filter({ hasText: 'Przerwij wspinanie' }).waitFor({ timeout: 1300 })
    await a.keyboard.up('Space')
    await a.keyboard.up('KeyW')
    await a
      .locator('#stats')
      .filter({ hasText: /grunt\s+Y 1\.4\d m/ })
      .waitFor({ timeout: 2300 })
    await snap(a, 'climbed')
    await a.keyboard.down('KeyS')
    await a
      .locator('#stats')
      .filter({ hasText: /grunt\s+Y 0\.0\d m/ })
      .waitFor({ timeout: 2600 })
    await a.keyboard.up('KeyS')
    await pause(a)
    await a.click('#leave')
    console.log('Podejście, wspinanie na ładunek i zejście OK')
    await a.click('#solo')
    await live(a)
    await a.waitForFunction(() => !document.querySelector('#message')?.textContent?.includes('Start za'))
    await a.keyboard.down('KeyW')
    await a.waitForTimeout(475)
    await a.keyboard.down('KeyV')
    const slide = a.locator('#context').filter({ hasText: 'Zatrzymaj ślizg' })
    await slide.waitFor({ timeout: 1350 })
    await a.keyboard.up('KeyV')
    await snap(a, 'slide-first-person')
    await a.keyboard.down('KeyS')
    await slide.waitFor({ state: 'hidden', timeout: 410 })
    await a.keyboard.up('KeyW')
    await a.keyboard.up('KeyS')
    await pause(a)
    await a.click('#leave')
    console.log('Ślizg po rozbiegu i powrót do biegu OK')
  }
  await a.click('#mapCard')
  await a.selectOption('#mode', '1')
  await a.selectOption('#size', '2')
  await a.selectOption('#shift', '1')
  await a.click('#done')
  assert.match(await a.locator('#modeTitle').innerText(), /noc/i)
  assert.match((await a.locator('#thumbnail').getAttribute('src'))!, /night/)
  await snap(a, 'night-menu')
  await a.click('#solo')
  await a.waitForFunction(() => document.querySelector('#team')!.textContent?.includes('2200'))
  await a.keyboard.press('KeyB')
  await a.click('[data-buy="1"]')
  await a.waitForFunction(() => document.querySelector('#ammo')!.textContent?.includes('Pasmo'))
  await a.waitForFunction(() => document.querySelector('#team')!.textContent?.includes(' 200 kr'))
  await snap(a, 'printworks')
  if (native) {
    await live(a)
    await a.waitForTimeout(7400)
    console.log('Mecz 6 na 6', await a.locator('#stats').innerText())
  }
  await pause(a)
  await a.click('#leave')
  console.log('Solo, pauza, tryb 6x6 i zakupy OK')
  if (native) {
    for (const ct of [true, false]) {
      await a.click('#mapCard')
      if (ct) {
        await a.selectOption('#mode', '2')
        await a.selectOption('#size', '0')
        assert.equal(await a.inputValue('#rescueSide'), '1')
        await a.locator('#panel img').evaluate((picture: HTMLImageElement) => picture.decode())
        await snap(a, 'choose-escort')
      } else await a.selectOption('#rescueSide', '0')
      await a.click('#done')
      await a.click('#solo')
      await live(a)
      await a
        .locator('#goal')
        .filter({ hasText: ct ? /Eskortuj do wyjścia/ : /Zatrzymaj ewakuację/ })
        .waitFor()
      assert.match(await a.innerText('#team'), ct ? /^CT/ : /^T /)
      await snap(a, ct ? 'rescue-ct' : 'rescue-t')
      await pause(a)
      await a.click('#leave')
    }
    console.log('Obie strony ewakuacji w grze z botami OK')
  }
  await a.click('[data-panel="diagnostics"]')
  await a.selectOption('#starter', '1')
  await a.click('#done')
  await a.click('#mapCard')
  await a.selectOption('#mode', '0')
  assert.equal(await a.inputValue('#shift'), '1')
  await a.selectOption('#shift', '0')
  await a.click('#done')
  assert.doesNotMatch(await a.locator('#modeTitle').innerText(), /noc/i)
  await a.click('#solo')
  await live(a)
  await a.mouse.click(512, 320, { button: 'right' })
  await a.waitForSelector('#scope:visible')
  await a.mouse.click(512, 320)
  await a.waitForFunction(() => document.querySelector('#score b')!.textContent === '1', undefined, {
    timeout: 4500,
  })
  console.log('Trening z lunetą OK')
  await pause(a)
  await a.click('#leave')
  const b = await fresh()
  await lan(a)
  await a.waitForFunction(() => document.querySelector('#message')!.textContent?.includes('Czekam'))
  await lan(b)
  await Promise.all([live(a), live(b)])
  for (const page of [a, b]) {
    await page.keyboard.down('Tab')
    await page.waitForFunction(() => document.querySelector('#board')!.textContent?.includes('Kamil 2'))
    await page.keyboard.up('Tab')
  }
  console.log('Dwa klienty LAN i rozróżnianie pseudonimów OK')
  for (const page of [a, b]) {
    await pause(page)
    await page.click('#leave')
    await page.waitForSelector('#home:visible')
  }
  await a.waitForFunction(async () => !(await (await fetch('/api/status')).json()).lan)
  assert.deepEqual(issues, [])
  await a.close()
  await b.close()
} finally {
  await browser.close()
}
