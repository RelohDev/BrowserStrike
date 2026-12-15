import { chromium } from 'playwright'
import { mkdir } from 'node:fs/promises'
import assert from 'node:assert/strict'
const runs = Math.min(5, Math.max(1, Number(process.env.ARENA_RUNS ?? 1)))
const native = process.argv.includes('--gpu')
const browser = await chromium.launch(
  native
    ? {
        channel: 'chromium',
        args: ['--enable-gpu', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : [])],
      }
    : { args: ['--enable-unsafe-swiftshader'] },
)
try {
  const page = await browser.newPage({
    viewport: native ? { width: 1920, height: 1080 } : { width: 1024, height: 640 },
    acceptDownloads: true,
  })
  const failures: string[] = []
  page.on('pageerror', (err) => failures.push(err.message))
  await mkdir('test-results', { recursive: true })
  await page.goto(process.env.ARENA_URL ?? 'http://127.0.0.1:4783')
  const gpu = await page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2')
    if (!gl) return false
    const debug = gl.getExtension('WEBGL_debug_renderer_info')
    return debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : 'Unknown GPU'
  })
  console.log('WebGL 2', gpu)
  if (!gpu || (native && /swiftshader|software|llvmpipe/i.test(gpu))) throw Error('Brak żądanego renderera')
  if (native) {
    await page.click('[data-panel="settings"]')
    await page.selectOption('#quality', process.env.ARENA_QUALITY ?? '0')
    await page.click('#done')
  }
  if (process.env.ARENA_NIGHT === '1') {
    await page.click('#mapCard')
    await page.selectOption('#shift', '1')
    await page.click('#done')
  }
  await page.click('[data-panel="diagnostics"]')
  for (let n = 1; n <= runs; n++) {
    await page.click('#graphics')
    await page.waitForFunction(() => document.querySelector('#notice')?.textContent?.includes('Test grafiki'))
    await page.screenshot({ path: 'test-results/render-test.jpg', quality: 92 })
    await page.waitForSelector('#graphicsData', { timeout: 105000 })
    console.log(await page.locator('#graphicsData').innerText())
    const download = page.waitForEvent('download')
    await page.click('#graphicsExport')
    const output = native ? 'test-results/graphics-gpu' : 'test-results/graphics'
    await (await download).saveAs(output + (runs > 1 ? '-' + n : '') + '.json')
    if (n < runs) await page.waitForTimeout(1000)
  }
  assert.deepEqual(failures, [])
} finally {
  await browser.close()
}
