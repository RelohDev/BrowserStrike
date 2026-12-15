import { standard, type Rules } from '../shared/rules.ts'
export const fallbackKeys: Record<string, string> = {
  forward: 'KeyW',
  back: 'KeyS',
  left: 'KeyA',
  right: 'KeyD',
  walk: 'ShiftLeft',
  crouch: 'KeyC',
  slide: 'KeyV',
  jump: 'Space',
  reload: 'KeyR',
  use: 'KeyE',
  signal: 'KeyF',
  drop: 'KeyG',
  previous: 'KeyQ',
  shop: 'KeyB',
  score: 'Tab',
  team: 'KeyM',
  stats: 'KeyP',
  slot1: 'Digit1',
  slot2: 'Digit2',
  slot3: 'Digit3',
  slot4: 'Digit4',
  slot5: 'Digit5',
}
export const actions: Record<string, string> = {
  forward: 'Naprzód',
  back: 'Wstecz',
  left: 'W lewo',
  right: 'W prawo',
  walk: 'Cichy chód',
  crouch: 'Kucanie',
  slide: 'Ślizg po rozbiegu',
  jump: 'Skok',
  reload: 'Przeładuj',
  use: 'Interakcja',
  signal: 'Zatrzymaj lub wznów eskortę',
  drop: 'Upuść',
  previous: 'Poprzedni przedmiot',
  shop: 'Sklep',
  score: 'Wyniki',
  team: 'Drużyny',
  stats: 'Pomiary',
  slot1: 'Główne',
  slot2: 'Boczne',
  slot3: 'Kontakt',
  slot4: 'Efekty',
  slot5: 'Moduł misji',
}
const defaults = {
  name: 'Gracz',
  skin: 0,
  rescueCT: true,
  volume: 55,
  music: 36,
  effects: 92,
  ambience: 54,
  ui: 60,
  mute: false,
  sens: 50,
  scope: 100,
  invert: false,
  quality: 3,
  settingsVersion: 2,
  cap: 0,
  stats: false,
  inspect: false,
  bindings: { ...fallbackKeys },
  rules: { ...standard, expanded: true } as Rules,
}
export const prefs = structuredClone(defaults)
// Preserve existing assignments for returning players. There are fewer
// assignable actions than letters, even when the player changed every key.
export function bindingsWithSlide(old: Record<string, string> = {}) {
  const values = { ...fallbackKeys, ...old }
  // Install new bindings in release order. Never steal the key used by
  // a saved action, even when both slide and signal were missing.
  const added = ['slide', 'signal'].filter((k) => !old[k])
  const used = new Set(
    Object.entries(values)
      .filter(([k]) => !added.includes(k))
      .map(([, v]) => v),
  )
  for (const name of added) {
    const choices = fallbackKeys[name].slice(-1) + 'VXZFNKLQWERTYUIOPASDGHJCBM'
    const free = Array.from(choices, (c) => 'Key' + c).find((k) => !used.has(k))
    if (free) {
      values[name] = free
      used.add(free)
    }
  }
  return values
}
const key = 'browserstrike.preferences.v1'
try {
  const old = JSON.parse(localStorage.getItem(key) ?? '{}')
  Object.assign(prefs, old, {
    bindings: bindingsWithSlide(old.bindings),
    rules: { ...standard, expanded: true, ...old.rules },
    quality:
      old.settingsVersion === 2 ? old.quality : old.quality === 3 ? 0 : (old.quality ?? defaults.quality),
    settingsVersion: 2,
  })
} catch {
  /* default options for private browsing */
}
export function save() {
  try {
    localStorage.setItem(key, JSON.stringify(prefs))
  } catch {
    /* session only */
  }
}
export const shortcut = (key: string) =>
  key
    .replace(/^Key|^Digit/, '')
    .replace('ShiftLeft', 'Shift')
    .replace('Space', 'Spacja')
export const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
export const text = (id: string, v: string) => {
  if (el(id).textContent !== v) el(id).textContent = v
}
export const html = (id: string, v: string) => {
  if (el(id).innerHTML !== v) el(id).innerHTML = v
}
export const esc = (v: string) =>
  v.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
export const modeNames = { duel: 'Pojedynek', mission: 'Punkty A/B', rescue: 'Ewakuacja' }
export const clock = (left: number) => {
  const s = Math.ceil(left / 60)
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0')
}
