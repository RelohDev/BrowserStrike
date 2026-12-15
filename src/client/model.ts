import { SceneLoaderFlags } from '@babylonjs/core/Loading/sceneLoaderFlags'
import { AppendSceneAsync } from '@babylonjs/core/Loading/sceneLoader'
import '@babylonjs/loaders/glTF/glTFFileLoader'
import '@babylonjs/loaders/glTF/2.0/glTFLoader'
import type { Scene } from '@babylonjs/core/scene'

export async function append(file: string, scene: Scene, expected?: string) {
  const res = await fetch(file, { credentials: 'same-origin' })
  if (!res.ok) throw Error('Mapa niedostępna')
  const assets = new Uint8Array(await res.arrayBuffer())
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', assets)), (b) =>
    b.toString(16).padStart(2, '0'),
  ).join('')
  if (hash !== expected) throw Error('Niezgodna suma modelu GLB')
  // The game owns a cancellable loading dialog.
  SceneLoaderFlags.ShowLoadingScreen = false
  await AppendSceneAsync(assets, scene, { pluginExtension: '.glb' })
}
