import { clamp } from '../shared/level.ts'

// Smooth out individual bright grains, keep the relief of holes and shallow
// cracks. Wrap the differences at tile boundaries so the normals meet.
export function packAggregate(image: { width: number; height: number; data: Uint8ClampedArray }) {
  const { width: w, height: h, data } = image
  const z = new Float32Array(w * h),
    field = new Float32Array(w * h)
  for (let i = 0; i < z.length; i++) {
    const shade = (data[4 * i] + 2 * data[4 * i + 1] + data[4 * i + 2]) * 0.25
    z[i] = shade + Math.min(0, shade - 98) * 0.55
  }
  for (let y = 0; y < h; y++) {
    const row = y * w,
      prev = ((y + h - 1) % h) * w,
      next = ((y + 1) % h) * w
    for (let x = 0; x < w; x++) {
      const l = (x + w - 1) % w,
        r = (x + 1) % w
      field[row + x] =
        (4 * z[row + x] +
          2 * (z[row + l] + z[row + r] + z[prev + x] + z[next + x]) +
          z[prev + l] +
          z[prev + r] +
          z[next + l] +
          z[next + r]) *
        0.0625
    }
  }
  for (let y = 0; y < h; y++) {
    const row = y * w,
      prev = ((y + h - 1) % h) * w,
      next = ((y + 1) % h) * w
    for (let x = 0; x < w; x++) {
      const i = row + x,
        l = row + ((x + w - 1) % w),
        r = row + ((x + 1) % w)
      const dx = clamp(0.0042 * (field[l] - field[r]) + 0.0008 * (z[l] - z[r]), -0.21, 0.21)
      const dy = clamp(
        0.0042 * (field[prev + x] - field[next + x]) + 0.0008 * (z[prev + x] - z[next + x]),
        -0.21,
        0.21,
      )
      const k = 127 / Math.sqrt(1 + dx * dx + dy * dy)
      // Babylon detail maps encode tint in R, the tangent normal in AG
      // and the change in roughness in B. Opaque alpha tilts every pixel
      // toward the tangent, even when normal strength is set to zero.
      data[i * 4 + 1] = 128 + dy * k
      data[i * 4 + 3] = 128 + dx * k
    }
  }
  return new Uint8Array(data.buffer, data.byteOffset, data.byteLength)
}
