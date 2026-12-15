import { chromium } from 'playwright'
import { temporaryServer } from './isolated.ts'
import assert from 'node:assert/strict'
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
let stop = () => {}
try {
  const { child, origin } = await temporaryServer('test-results/room.bsmap')
  stop = () => child.kill()
  const page = await browser.newPage({ viewport: { width: 1024, height: 640 } })
  page.setDefaultTimeout(26000)
  const failures: string[] = []
  let corrupted = false
  let checksumRejected = false
  page.on('pageerror', (err) => {
    console.error(err.message)
    failures.push(err.message)
  })
  page.on('console', (m) => {
    if (m.type() !== 'error') return
    const text = m.text().slice(0, 480)
    if (corrupted && text.startsWith('GLB Error: Niezgodna suma modelu GLB')) {
      checksumRejected = true
      return
    }
    failures.push(text)
  })
  await page.goto(origin)
  await page.waitForSelector('#status.online')
  await page.click('#mapCard')
  await page.selectOption('#custom', '1')
  await page.click('#done')
  const model = page.waitForResponse((r) => r.url().endsWith('.glb'))
  await page.click('#solo')
  assert.ok((await model).ok())
  await page.waitForSelector('#cross:visible')
  assert.match(await page.locator('#team').innerText(), /Pokój testowy/i)
  await page.screenshot({ path: 'test-results/import.jpg', quality: 92 })
  await page.keyboard.down('KeyW')
  await page.waitForTimeout(1400)
  await page.keyboard.up('KeyW')
  await page.keyboard.press('Escape')
  await page.click('#leave')
  await page.click('#mapCard')
  await page.selectOption('#mode', '1')
  await page.selectOption('#size', '0')
  await page.selectOption('#custom', '1')
  await page.click('#done')
  await page.click('#local')
  await page.click('#join')
  await page.waitForSelector('#begin')
  assert.match(await page.locator('#panel').innerText(), /Pokój testowy/)
  await page.click('#leave')
  await page.route('**/*.glb', async (r) => {
    const response = await r.fetch()
    const bytes = await response.body()
    corrupted = true
    bytes[bytes.length - 1] ^= 1
    await r.fulfill({ response, body: bytes })
  })
  await page.click('#solo')
  await page.waitForFunction(() => document.querySelector('#notice')?.textContent?.includes('modelu mapy'))
  assert.ok(await page.locator('#home').isVisible())
  assert.deepEqual(failures, [])
  assert.ok(corrupted && checksumRejected, 'Brak potwierdzenia błędnej sumy')
  console.log('Paczka GLB, pojedynek, lobby 2 na 2 i odrzucenie niezgodnej wersji modelu OK.')
} finally {
  stop()
  await browser.close()
}
