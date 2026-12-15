import type { Level } from './level.ts'

// The filename changes if a solid, hall or material assignment changes.
// Include the bake revision so an old static cache cannot silently change lighting.
export function probes(level: Level, night = false) {
  const descriptor = JSON.stringify([1, level.w, level.d, level.rooms, level.blocks])
  let hash = 2166136261
  for (let i = 0; i < descriptor.length; i++) hash = Math.imul(hash ^ descriptor.charCodeAt(i), 16777619)
  return {
    w: Math.ceil(level.w),
    h: 12,
    d: Math.ceil(level.d),
    path: '/light/' + level.id + (night ? '-night1-' : '-') + (hash >>> 0).toString(16) + '.bin',
  }
}
