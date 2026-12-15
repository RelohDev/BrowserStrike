import type { View } from '../src/client/render.ts'
import type { ShaderMaterial } from '@babylonjs/core/Materials/shaderMaterial'
import type { Vector2 } from '@babylonjs/core/Maths/math.vector'

// In-page GPU test. Freeze simulation and change just one uniform at a time.
// The main view includes the floor mirror and the downsampled haze pass.
export function yardMotion() {
  const data = (window as any).qa,
    view = data.view as View
  const canvas = document.createElement('canvas'),
    w = (canvas.width = 1366),
    h = (canvas.height = 768)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  const scene = view.scene
  const panes = scene.meshes.filter((m) => m.material?.name === 'clerestory')
  const m = panes[0]?.material as ShaderMaterial
  const prints = scene.meshes.filter((s) => s.name === 'hanging proofs')
  const strip = scene.textures.find((t) => t.name === 'service road')
  if (!m || !strip || !prints.length || !prints[0].isVerticesDataPresent('position'))
    throw Error('Missing backdrop or prints')
  const t = view.bodyTime * 0.001
  const last = data.freeze
  data.freeze = true
  function shot(offset: number, wet: number) {
    m.setVector2('sway', { x: offset, y: 0 } as Vector2)
    m.setFloat('time', wet)
    scene.render()
    ctx.drawImage(view.canvas, 0, 0, w, h)
    return ctx.getImageData(0, 0, w, h).data
  }
  function delta(a: Uint8ClampedArray, b: Uint8ClampedArray, min: number) {
    let pixels = 0,
      peak = 0
    for (let i = 0; i < a.length; i += 4) {
      const d = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])
      if (d > min) pixels++
      peak = Math.max(peak, d)
    }
    return { pixels, peak }
  }
  try {
    const proof = prints[0]
    const base = shot(0, t),
      stick = delta(base, shot(0, t), 3)
    const wind = delta(base, shot(0.114, t), 12)
    const rain = delta(base, shot(0, t + 0.41), 9)
    proof.setEnabled(false)
    const visible = delta(base, shot(0, t), 35)
    proof.setEnabled(true)
    const verts = proof.getVerticesData('position')!
    const points = Array.from(verts)
    const player = data.state.people[0]
    // Advancing the fabric under the same game clock is a no-op, even if a
    // nearby player has moved. Then inject a short local gust at a bracket.
    const me = { ...player, x: points[9], y: 0, z: points[11], vx: 4.71, vz: 1.75 }
    const normal = proof.getVerticesData('normal')!
    me.x += 0.7 * normal[9]
    me.z += 0.7 * normal[11]
    const advance = (q: number) => view.feed?.(q, data.state.left, data.state.round, me)
    advance(t)
    const compare = () => {
      const now = proof.getVerticesData('position')!
      let feet = 0,
        top = 0
      for (let i = 0; i < points.length; i++) {
        const d = Math.abs(now[i] - points[i])
        if (i % 210 < 21) top = Math.max(top, d)
        else feet = Math.max(feet, d)
      }
      return { feet, top }
    }
    const held = compare()
    for (let i = 1; i <= 21; i++) advance(t + i / 60)
    const moving = compare()
    return {
      stick,
      wind,
      rain,
      visible,
      held,
      moving,
      panes: panes.length,
      prints: points.length / 210,
      strip: strip.getSize().width,
    }
  } finally {
    prints[0].setEnabled(true)
    data.freeze = last
  }
}
