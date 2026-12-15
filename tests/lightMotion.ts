import type { View } from '../src/client/render.ts'

// Run inside Chromium. Keep the scene fixed and pan in steps as small as
// half a render pixel. A pure rotation gives a depth-independent mapping
// between both images. Only sample the desk and static background, above
// the moving foreground and outside the illustrated display.
export function lightMotion() {
  const data = (window as any).qa,
    view = data.view as View
  const scene = view.scene,
    cam = view.camera,
    yaw = cam.rotation.y
  const sheet = document.createElement('canvas'),
    w = (sheet.width = view.canvas.width),
    h = (sheet.height = view.canvas.height)
  const ctx = sheet.getContext('2d', { willReadFrequently: true })!
  const f = (0.5 * h) / Math.tan(cam.fov * 0.5)
  function shot(dx: number) {
    cam.rotation.y = yaw + dx / f
    scene.render()
    ctx.drawImage(view.canvas, 0, 0)
    return { image: ctx.getImageData(0, 0, w, h).data, axes: Array.from(cam.getWorldMatrix().m) }
  }
  const last = data.freeze
  data.freeze = true
  try {
    const base = shot(0)
    let sum = 0,
      samples = 0,
      edges = 0,
      edgeSum = 0,
      maxReturn = 0
    const hist = new Uint32Array(256)
    for (const step of [0.5, 1, 1.5, 2, -1, -2, 0]) {
      const next = shot(step)
      const dot = (i: number, j: number) =>
        base.axes[i] * next.axes[j] +
        base.axes[i + 1] * next.axes[j + 1] +
        base.axes[i + 2] * next.axes[j + 2]
      const a = dot(0, 0),
        b = dot(4, 0),
        c = dot(8, 0),
        d = dot(0, 4),
        e = dot(4, 4),
        g = dot(8, 4),
        k = dot(0, 8),
        l = dot(4, 8),
        m = dot(8, 8)
      for (const [x0, y0, x1, y1] of [
        [342, 422, 481, 573],
        [173, 368, 383, 476],
        [936, 389, 1261, 495],
        [481, 391, 677, 461],
      ]) {
        for (let y = Math.round((y0 * h) / 768); y < Math.round((y1 * h) / 768); y++)
          for (let x = Math.round((x0 * w) / 1366); x < Math.round((x1 * w) / 1366); x++) {
            const u = x + 0.5 - w * 0.5,
              v = h * 0.5 - y - 0.5
            const iz = f / (k * u + l * v + m * f)
            const px = w * 0.5 - 0.5 + (a * u + b * v + c * f) * iz,
              py = h * 0.5 - 0.5 - (d * u + e * v + g * f) * iz
            const x2 = Math.floor(px),
              y2 = Math.floor(py)
            const i = 4 * (y * w + x) + 1,
              j = 4 * (y2 * w + x2) + 1
            const s = base.image,
              r = next.image
            if (!step) {
              maxReturn = Math.max(maxReturn, Math.abs(s[i] - r[i]))
              continue
            }
            const tx = px - x2,
              ty = py - y2
            const val =
              (1 - ty) * ((1 - tx) * r[j] + tx * r[j + 4]) +
              ty * ((1 - tx) * r[j + w * 4] + tx * r[j + w * 4 + 4])
            const change = Math.abs(val - s[i])
            const range = Math.max(
              Math.abs(s[i + 4] - s[i]),
              Math.abs(s[i - 4] - s[i]),
              Math.abs(s[i + 4 * w] - s[i]),
              Math.abs(s[i - 4 * w] - s[i]),
            )
            if (range > 14) {
              edges++
              edgeSum += change
            } else {
              sum += change
              samples++
              hist[Math.round(change)]++
            }
          }
      }
    }
    function percentile(limit: number) {
      let count = 0
      for (let j = 0; j < hist.length; j++) if ((count += hist[j]) >= limit * samples) return j
      return 255
    }
    const post = scene.postProcesses.find((p) => p.name === 'Local visibility')
    return {
      w,
      h,
      visibility: post ? [post.width, post.height] : null,
      samples,
      mean: sum / samples,
      p95: percentile(0.95),
      p99: percentile(0.99),
      edges,
      edgeMean: edgeSum / edges,
      maxReturn,
    }
  } finally {
    data.freeze = last
    cam.rotation.y = yaw
  }
}
