import type { Level } from '../shared/level.ts'

// Bake a low-frequency light field once on level entry. Each sample represents
// a 1/3 m cube. Channels are proximity to solids, overhead occlusion, cool
// work lamps and warm reflected light. This also covers off-screen geometry.
export function lightField(level: Level) {
  const scale = 3
  const w = Math.ceil(level.w * scale),
    h = 30,
    d = Math.ceil(level.d * scale)
  const data = new Uint8Array(w * h * d * 4)
  function stamp(
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    depth: number,
    range: number,
    channel: number,
    gain: number,
  ) {
    const x0 = Math.max(0, Math.floor(w / 2 + (x - width / 2 - range) * scale))
    const x1 = Math.min(w, Math.ceil(w / 2 + (x + width / 2 + range) * scale))
    const y0 = Math.max(0, Math.floor((y - height / 2 - range) * scale))
    const y1 = Math.min(h, Math.ceil((y + height / 2 + range) * scale))
    const z0 = Math.max(0, Math.floor(d / 2 + (z - depth / 2 - range) * scale))
    const z1 = Math.min(d, Math.ceil(d / 2 + (z + depth / 2 + range) * scale))
    for (let k = z0; k < z1; k++) {
      const dz = Math.max(0, Math.abs((k + 0.5 - d / 2) / scale - z) - depth / 2)
      for (let j = y0; j < y1; j++) {
        const dy = Math.max(0, Math.abs((j + 0.5) / scale - y) - height / 2)
        let at = 4 * ((k * h + j) * w + x0) + channel
        const base = dy * dy + dz * dz
        if (base > range * range) continue
        for (let i = x0; i < x1; i++, at += 4) {
          const dx = Math.max(0, Math.abs((i + 0.5 - w / 2) / scale - x) - width / 2)
          const strength = Math.max(0, 1 - Math.sqrt(base + dx * dx) / range)
          const value = 255 * gain * strength * strength
          if (channel === 0) data[at] = Math.min(255, data[at] + value)
          else data[at] = Math.max(data[at], value)
        }
      }
    }
  }
  for (const b of level.blocks) {
    if (b.kind === 'floor' || b.kind === 'glass') continue
    stamp(b.x, b.y, b.z, b.w, b.h, b.d, 1.58, 0, b.kind === 'stairs' ? 0.16 : 0.66)
    if (b.kind === 'platform') stamp(b.x, b.y * 0.5, b.z, b.w, b.y, b.d, 2.4, 1, 0.95)
    if (b.kind === 'box' || b.kind === 'roll') stamp(b.x, b.y, b.z, b.w, b.h, b.d, 2.3, 3, 0.6)
    if (b.kind === 'press')
      for (const side of [-1, 1]) {
        stamp(b.x + b.w * 0.28, b.y + 0.1, b.z + side * (b.d * 0.5 + 0.2), 0.4, 0.33, 0.2, 1.36, 2, 1)
        for (const end of [-1, 1])
          stamp(b.x + end * 0.43 * b.w, b.y + 0.5 * b.h, b.z + side * b.d * 0.32, 0.1, 0.1, 0.1, 0.74, 3, 1)
      }
  }
  const decks = level.rooms?.slice(0, 2) ?? [{ x: 0, z: 0, w: level.w, d: level.d, ceiling: 9 }]
  for (const hall of decks) {
    const bays = Math.ceil(hall.d / 5)
    for (const side of [-1, 1]) {
      for (let n = 0; n < bays; n++)
        stamp(
          hall.x + side * hall.w * 0.257,
          hall.ceiling - 1.42,
          hall.z + hall.d * ((n + 0.5) / bays - 0.5),
          2.65,
          0.12,
          0.32,
          4,
          2,
          0.97,
        )
      stamp(
        hall.x + side * (hall.w * 0.5 - 0.24),
        6.57,
        hall.z,
        0.12,
        2.2,
        hall.d,
        4.2,
        side > 0 ? 3 : 2,
        0.93,
      )
    }
  }
  return { data, w, h, d }
}
