import { readFileSync, writeFileSync } from 'node:fs'
const licenses = [
  ['@babylonjs/core', 'license.md', 'NOTICE.md'],
  ['@babylonjs/loaders', 'license.md'],
  ['@dimforge/rapier3d-compat'],
  ['@msgpack/msgpack', 'LICENSE'],
  ['@fontsource/anton', 'LICENSE'],
  ['@fontsource/barlow', 'LICENSE'],
  ['@fontsource/barlow-condensed', 'LICENSE'],
  ['fflate', 'LICENSE'],
  ['gltf-validator', 'LICENSE', 'NOTICES'],
  ['recast-navigation', 'LICENSE'],
  ['@recast-navigation/core', 'LICENSE'],
  ['@recast-navigation/generators', 'LICENSE'],
  ['@recast-navigation/wasm', 'LICENSE'],
  ['ws', 'LICENSE'],
]
const output = licenses.map(([name, ...docs]) => {
  const read = (file: string) => readFileSync('node_modules/' + name + '/' + file, 'utf8')
  const info = JSON.parse(read('package.json'))
  const title = [name, info.version, info.license, info.repository?.url].filter(Boolean).join('  ')
  const files = docs.length ? docs.map(read) : [readFileSync('node_modules/gltf-validator/LICENSE', 'utf8')]
  return [title, ...files].join('\n\n')
})
writeFileSync(
  'public/credits.txt',
  output
    .join('\n\n------------------------\n\n')
    .replace(/\r/g, '')
    .replace(/[ \t]+$/gm, ''),
)
