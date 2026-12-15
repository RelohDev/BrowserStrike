import type { Scene } from '@babylonjs/core/scene'
import { RawTexture3D } from '@babylonjs/core/Materials/Textures/rawTexture3D'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { Constants } from '@babylonjs/core/Engines/constants'
import type { Level } from '../shared/level.ts'
import { probes } from '../shared/probes.ts'

export function probeTexture(scene: Scene, level: Level, night = false) {
  const { w, h, d, path } = probes(level, night)
  const size = w * h * d * 12
  const tex = new RawTexture3D(
    new Uint8Array(size),
    w,
    h,
    3 * d,
    Constants.TEXTUREFORMAT_RGBA,
    scene,
    false,
    false,
    Texture.BILINEAR_SAMPLINGMODE,
  )
  tex.name = 'Indirect light loading'
  tex.wrapU = tex.wrapV = tex.wrapR = Texture.CLAMP_ADDRESSMODE
  const request = new AbortController()
  const timer = setTimeout(() => request.abort(), 6000)
  const disposed = scene.onDisposeObservable.addOnce(() => request.abort())
  scene.addPendingData(request)
  const field = { tex, strength: 0, edge: 0.5 / d }
  async function load() {
    try {
      const file = await fetch(path, { signal: request.signal })
      if (!file.ok || !file.body) throw new Error('Brak pliku oświetlenia')
      const decoded = file.body.pipeThrough(new DecompressionStream('gzip'))
      const data = new Uint8Array(await new Response(decoded).arrayBuffer())
      if (data.length !== size) throw new Error('Nieprawidłowy rozmiar danych oświetlenia')
      if (scene.isDisposed || request.signal.aborted) return
      tex.update(data)
      tex.name = 'Indirect light ready'
      field.strength = 1
    } catch (e) {
      // The analytic field stays active when the static file is missing.
      if (!scene.isDisposed) {
        tex.name = 'Indirect light fallback'
        console.warn('Oświetlenie uproszczone', e)
      }
    } finally {
      clearTimeout(timer)
      if (!scene.isDisposed) {
        scene.onDisposeObservable.remove(disposed)
        scene.removePendingData(request)
      }
    }
  }
  void load()
  return field
}
