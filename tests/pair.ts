import { chromium, type Page } from 'playwright'
import assert from 'node:assert/strict'
import { temporaryServer } from './isolated.ts'

// Two browser profiles drive a real LAN room, using only the visible interface.
// The synthetic map has unobstructed spawns so either side can complete a round.
const { child, origin } = await temporaryServer('test-results/room.bsmap')
const browser = await chromium.launch({
  channel: 'chromium',
  args: ['--enable-gpu', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])],
})
const errors: string[] = []
async function player(name: string, host: boolean) {
  const page = await browser.newPage({ viewport: { width: 1024, height: 640 } })
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  page.setDefaultTimeout(15000)
  await page.goto(origin)
  await page.waitForSelector('#status.online')
  if (host) {
    await page.click('#mapCard')
    await page.selectOption('#custom', '1')
    await page.click('#done')
  }
  await page.click('#local')
  await page.fill('#nick', name)
  const download = page.waitForResponse((r) => r.url().endsWith('.glb'))
  await page.click('#join')
  assert.ok((await download).ok())
  await page.waitForFunction(() => document.querySelector('#team')!.textContent?.includes('Pokój testowy'))
  if (host)
    await page.waitForFunction(() => document.querySelector('#message')!.textContent?.includes('Czekam'))
  return page
}

async function live(p: Page, round: number) {
  await p.waitForFunction((n) => document.querySelector('#score small')?.textContent === 'RUNDA ' + n, round)
  await p.waitForSelector('#cross:visible')
  assert.equal(await p.locator('#layer').isVisible(), false)
}
try {
  const players = [await player('Ala', true), await player('Patryk', false)]
  const score = [0, 0]
  for (let round = 1; round <= 3; round++) {
    await Promise.all(players.map((p) => live(p, round)))
    const side = (round - 1) % 2
    const p = players[side]
    await p.mouse.move(512, 320)
    await p.mouse.down()
    score[side]++
    try {
      await Promise.all(
        players.map(async (client, i) => {
          await client.waitForFunction(
            (expected) =>
              Array.from(document.querySelectorAll('#score b'), (b) => Number(b.textContent)).join('-') ===
              expected,
            score.join('-'),
            { timeout: 5000 },
          )
          assert.match(await client.locator('#message').innerText(), i === side ? /wygrana/i : /przegrana/i)
        }),
      )
    } finally {
      await p.mouse.up()
    }
    console.log('Chromium • runda', round, '• zgodny wynik', score.join('–'))
  }
  await Promise.all(players.map((p) => live(p, 4)))
  for (const p of players) {
    await p.keyboard.down('Tab')
    await p.waitForSelector('#board:visible')
    assert.match(await p.locator('#board').innerText(), /Ala/i)
    assert.match(await p.locator('#board').innerText(), /Patryk/i)
    await p.keyboard.up('Tab')
  }
  assert.deepEqual(errors, [])
  console.log('Dwa konteksty, trzy rozstrzygnięcia i wspólny początek czwartej rundy bez odświeżenia OK.')
} finally {
  child.kill()
  await browser.close()
}
