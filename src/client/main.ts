import './ui.css'
import './hud.css'
import './course.css'
import { raceResult } from './courseHUD.ts'
import { track } from '../shared/course.ts'
import {
  prefs,
  el,
  html,
  text,
  esc,
  shortcut,
  modeNames,
  actions,
  save,
  fallbackKeys,
} from './preferences.ts'
import { store, roster } from './matchPanel.ts'
import { AudioBus } from './audio.ts'
import { samplePose } from './samplePose.ts'
import { Overlay, type Frame } from './hud.ts'
import {
  levelId,
  roundTicks,
  gear,
  equipped,
  idle,
  keys,
  skills,
  profiles,
  modes,
  type Hello,
  type Action,
  type Rules,
} from '../shared/rules.ts'
import { clamp, levels, surface, distance, supports, type MapInfo } from '../shared/level.ts'
import { benchmark, description, type Result } from './benchmark.ts'
import type { View } from './render.ts'

const canvas = el<HTMLCanvasElement>('canvas')
const audio = new AudioBus()
const rules = prefs.rules
const startOrder = [1, 2, 3, 4, 0, 9, 10, 11, 12]
let rosterKey = '',
  beepAt = 0,
  kitMode = false
audio.setMenu(true)
let net: Worker | undefined,
  view: View | undefined,
  priorFrame: Frame | undefined,
  pkt: Frame | undefined,
  hello: Hello | undefined,
  hud = new Overlay()
let active = false,
  modal = '',
  binding = '',
  requesting = false,
  mouseFree = false,
  starting = false,
  drag = false
let yaw = 0,
  pitch = 0,
  frameAt = 0,
  lastShot = 0,
  hitTick = -1,
  localShots: number[] = [],
  lastWeapon = 1,
  round = -1,
  noticeTimer = 0
let buttons = 0,
  keyLock = false,
  server: { auth: boolean; private: boolean; lan: Rules | null; map?: string; mapInfo?: MapInfo } | undefined
let autoFireAt = 0,
  needSolo = false,
  unlockMaps = false
let running: AbortController | undefined, measured: Result | undefined
function download(data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = 'browser-strike-test.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
async function profileGraphics() {
  if (active || running) return
  const controller = (running = new AbortController())
  hideModal()
  audio.setMenu(false)
  el('game').hidden = false
  el('home').hidden = true
  el('hud').hidden = true
  clearTimeout(noticeTimer)
  el('notice').hidden = false
  text('notice', 'Wczytywanie testu…')
  let failure = ''
  try {
    const { View } = await import('./render.ts')
    if (!view) view = new View(canvas)
    view.quality = prefs.quality
    view.resize()
    view.load('drukarnia', undefined, undefined, !!rules.night && !rules.custom)
    const result = await benchmark(view, (v) => text('notice', v), controller.signal)
    if (result) measured = result
  } catch (err) {
    failure = 'Test grafiki nie powiódł się.'
    console.error(err)
  } finally {
    running = undefined
    audio.setMenu(true)
    el('notice').hidden = true
    el('game').hidden = true
    el('home').hidden = false
    el('hud').hidden = false
    panel('diagnostics')
    if (failure) show(failure)
    else if (controller.signal.aborted) show('Test grafiki przerwany.')
    else el('graphicsData')?.scrollIntoView({ block: 'center' })
  }
}
const pressed = new Set<string>()
const icon = (name: string) => '<svg><use href="#' + name + '"/></svg>'
const click = (id: string, fn: () => void) => {
  el(id).onclick = fn
}
const post = (v: unknown) => net?.postMessage(v)
const selfPlayer = () => (pkt && hello ? pkt.s.people[hello.id] : undefined)
const show = (message: string) => {
  text('notice', message)
  el('notice').hidden = false
  clearTimeout(noticeTimer)
  noticeTimer = window.setTimeout(() => (el('notice').hidden = true), 3500)
}
const action = (id: string, label: string, primary = false) =>
  '<button id="' +
  id +
  '" class="action ' +
  (primary ? 'primary' : 'secondary') +
  '">' +
  label +
  icon('next') +
  '</button>'
const select = (id: string, label: string, options: string[], val: number) =>
  '<label>' +
  label +
  '<select id="' +
  id +
  '">' +
  options
    .map((n, k) => '<option value="' + k + '" ' + (val === k ? 'selected' : '') + '>' + n + '</option>')
    .join('') +
  '</select></label>'
const input = (id: string, label: string, kind: string, v: string | number | boolean, params = '') =>
  '<label>' +
  label +
  '<input id="' +
  id +
  '" type="' +
  kind +
  '" ' +
  (typeof v === 'boolean' ? (v ? 'checked' : '') : 'value="' + esc(String(v)) + '"') +
  ' ' +
  params +
  '></label>'
function on(id: string, fn: (v: HTMLInputElement) => void) {
  const elem = el<HTMLInputElement>(id)
  elem.oninput = () => {
    fn(elem)
    save()
    refresh()
  }
}
function mapPreview() {
  if (rules.terminal) return rules.night ? '/terminal-night.jpg' : '/terminal.jpg'
  return rules.night && !rules.custom ? '/materials/district-night.webp' : '/hall.webp'
}
function refresh() {
  audio.ventsOn = prefs.quality >= 2
  audio.mute = prefs.mute
  audio.volume = prefs.volume / 100
  for (const key of ['music', 'effects', 'ambience', 'ui'] as const) audio.mix[key] = prefs[key] / 100
  audio.apply()
  if (view && view.quality !== prefs.quality) {
    view.quality = prefs.quality
    view.resize()
    if (active && view.level && !view.model) view.load(view.level.id, undefined, undefined, view.night)
  }
  html('audio', icon(prefs.mute ? 'mute' : 'sound'))
  el('audio').setAttribute('aria-label', prefs.mute ? 'Włącz dźwięk' : 'Wycisz dźwięk')
  const skill = el('skill')
  skill.querySelector('strong')!.textContent = skills[rules.skill]
  skill
    .querySelectorAll('b')
    .forEach((b, k) => (b.style.background = k <= rules.skill ? 'var(--accent)' : '#ffffff42'))
  text(
    'levelTitle',
    rules.custom && server?.map
      ? server.map
      : rules.mode === 'duel'
        ? rules.expanded
          ? 'Hala 02'
          : 'Hala 01'
        : rules.terminal
          ? 'Terminal Północny'
          : 'Drukarnia',
  )
  text(
    'modeTitle',
    (rules.course
      ? 'Tor przeszkód • solo'
      : modeNames[rules.mode] + ' • ' + rules.size + ' na ' + rules.size) +
      (rules.night && !rules.custom ? ' • Noc' : ''),
  )
  const thumbnail = el<HTMLImageElement>('thumbnail')
  const preview = mapPreview()
  if (thumbnail.getAttribute('src') !== preview) thumbnail.src = preview
  html('local', icon('lan') + (rules.course ? 'LAN • zmień tryb' : 'Graj w LAN') + icon('next'))
  html(
    'solo',
    icon('bot') +
      (rules.course ? 'Biegnij z botem' : rules.mode === 'duel' ? 'Graj z botem' : 'Graj z botami') +
      icon('forward'),
  )
}
async function status() {
  try {
    const res = await fetch('/api/status')
    if (!res.ok) throw Error()
    server = await res.json()
    if (server?.auth && !supports(server.mapInfo, rules.mode, rules.size)) rules.custom = false
    refresh()
    el('status').classList.add('online')
    el('status').querySelector('span')!.textContent = server!.private ? 'Serwer LAN' : 'Serwer lokalny'
  } catch {
    server = undefined
    el('status').classList.remove('online')
    el('status').querySelector('span')!.textContent = 'Brak serwera'
  }
}
function controls(slot = -1, clear = false) {
  const pressedAction = (name: string) => pressed.has(prefs.bindings[name])
  const i = idle(yaw)
  i.x = Number(pressedAction('right')) - Number(pressedAction('left'))
  i.z = Number(pressedAction('forward')) - Number(pressedAction('back'))
  // Keep the cancel edge even when W and S cancel the longitudinal axis.
  i.bits = buttons | (pressedAction('back') ? keys.cancel : 0)
  for (const k of ['jump', 'walk', 'crouch', 'slide', 'reload', 'use', 'signal', 'drop'] as const)
    if (pressedAction(k)) i.bits |= keys[k]
  if ((pressed.has('ControlLeft') || pressed.has('ControlRight')) && prefs.bindings.crouch === 'KeyC')
    i.bits |= keys.crouch
  if (kitMode && i.bits & keys.fire) {
    i.bits &= ~keys.fire
    i.bits |= keys.use
  }
  i.pitch = pitch
  i.slot = slot
  post({ t: 'control', i, clear })
}
function release() {
  buttons = 0
  kitMode = false
  pressed.clear()
  drag = false
  hud.showBoard = false
  controls(-1, true)
}
function unlock() {
  release()
  if (document.pointerLockElement) document.exitPointerLock()
  if (keyLock) (navigator as any).keyboard?.unlock?.()
  keyLock = false
}
function lock() {
  if (!active) return
  mouseFree = false
  requesting = true
  const fallback = (error?: unknown) => {
    if (error) console.warn('Tryb myszy', String(error))
    if (!active || modal) return
    mouseFree = true
    requesting = false
    show('Kursor wolny. Przytrzymaj PPM i przeciągnij, aby obrócić widok.')
  }
  try {
    const result = canvas.requestPointerLock()
    if (result) result.catch(fallback)
    if (document.fullscreenElement && (navigator as any).keyboard) {
      ;(navigator as any).keyboard
        .lock([...new Set(Object.values(prefs.bindings).concat(['ControlLeft', 'ControlRight']))])
        .then(() => {
          keyLock = true
        })
        .catch(() => {})
    }
  } catch {
    fallback()
  }
  window.setTimeout(() => {
    if (requesting && !document.pointerLockElement) fallback()
  }, 550)
}
function hideModal() {
  binding = ''
  modal = ''
  el('layer').hidden = true
  el('panel').replaceChildren()
}
function resume() {
  hideModal()
  if (active) {
    audio.activate()
    canvas.focus()
    lock()
    post({ t: 'pause', value: false })
    frameAt = 0
  }
}
function back() {
  if (modal === 'login' && unlockMaps) {
    unlockMaps = false
    panel('modes')
    return
  }
  if (modal === 'over' || modal === 'loading' || modal === 'lobby') {
    leave()
    return
  }
  if (modal === 'shop' || modal === 'team') resume()
  else if (active && modal !== 'pause') panel('pause')
  else resume()
}
function panel(which: string) {
  el('panel').dataset.screen = which
  if (which === 'loading') {
    modal = which
    el('layer').hidden = false
    html(
      'panel',
      '<h2 id="heading">Wczytywanie areny</h2><p>Przygotowywanie sceny i połączenia…</p>' +
        action('cancel', 'Anuluj'),
    )
    click('cancel', leave)
    return
  }
  const exiting = which === 'pause' || which === 'over'
  binding = ''
  modal = which
  if (active) {
    unlock()
    if (which !== 'shop' && which !== 'team') post({ t: 'pause', value: true })
  }
  const start = (title: string, body: string) => {
    el('layer').hidden = false
    el('panel').innerHTML =
      '<h2 id="heading">' +
      title +
      '<button aria-label="Zamknij" id="close">' +
      icon('exit') +
      '</button></h2>' +
      body
    click('close', back)
    el('panel').scrollTop = 0
    el('panel')
      .querySelectorAll<HTMLButtonElement>('[data-panel]')
      .forEach((n) => (n.onclick = () => panel(n.dataset.panel!)))
  }
  const link = (dest: string, label: string) =>
    '<button class="action secondary" data-panel="' + dest + '">' + label + icon('next') + '</button>'
  if (exiting) {
    const over = which === 'over'
    const canRestart = !hello?.rules.online || (hello.id === pkt?.s.host && pkt.s.phase !== 'waiting')
    const { score, race } = pkt!.s,
      side = selfPlayer()!.side
    const title = over
      ? score[0] === score[1]
        ? 'Remis'
        : score[side] > score[1 - side]
          ? 'Zwycięstwo'
          : 'Porażka'
      : hello?.rules.online
        ? 'Menu meczu'
        : 'Pauza'
    start(
      race ? (over ? esc(pkt!.s.verdict) : 'Pauza • tor przeszkód') : title + '　' + score.join(' – '),
      (race ? raceResult(race, over) : '') +
        (over && !canRestart
          ? '<p>Gospodarz może rozpocząć rewanż.</p>'
          : action('resume', over ? (race ? 'Jeszcze raz' : 'Rewanż') : 'Wróć do gry', true)) +
        (over
          ? ''
          : link('settings', 'Ustawienia') +
            link('controls', 'Sterowanie') +
            link('diagnostics', 'Diagnostyka')) +
        (!over && canRestart ? action('retry', race ? 'Powtórz bieg' : 'Powtórz mecz') : '') +
        action('leave', 'Menu główne'),
    )
    if (el('resume'))
      click('resume', () => {
        if (over) {
          hud.clearMeasurements()
          post({ t: 'again' })
          round = -1
        }
        resume()
      })
    if (el('retry'))
      click('retry', () => {
        hud.clearMeasurements()
        post({ t: 'again' })
        round = -1
        resume()
      })
    click('leave', leave)
  } else if (which === 'settings') {
    start(
      'Ustawienia',
      input('nick', 'Pseudonim', 'text', prefs.name, 'maxlength="16"') +
        select('look', 'Wariant stroju', ['Standard', 'Piasek', 'Grafit', 'Stal', 'Miedź'], prefs.skin) +
        select(
          'quality',
          'Jakość obrazu',
          ['Niska • 720p', 'Średnia • 900p', 'Wysoka • 1080p', 'Ultra • 1440p'],
          prefs.quality,
        ) +
        select('limit', 'Limit klatek', ['Ekran', '30 FPS', '60 FPS'], [0, 30, 60].indexOf(prefs.cap)) +
        input('volume', 'Głośność ogólna', 'range', prefs.volume) +
        input('music', 'Muzyka w menu', 'range', prefs.music) +
        input('effects', 'Efekty gry', 'range', prefs.effects) +
        input('ambience', 'Otoczenie', 'range', prefs.ambience) +
        input('ui', 'Interfejs i sygnały', 'range', prefs.ui) +
        input('sensitivity', 'Czułość myszy', 'range', prefs.sens, 'min="5" max="140"') +
        input('precision', 'Czułość lunety', 'range', prefs.scope, 'min="30" max="150"') +
        input('invert', 'Odwróć oś Y', 'checkbox', prefs.invert) +
        link('controls', 'Sterowanie') +
        action('done', 'Gotowe', true),
    )
    on('nick', (e) => (prefs.name = e.value))
    on('look', (e) => (prefs.skin = +e.value))
    on('quality', (e) => (prefs.quality = +e.value))
    on('limit', (e) => (prefs.cap = [0, 30, 60][+e.value]))
    on('volume', (e) => {
      prefs.volume = +e.value
      prefs.mute = false
    })
    for (const key of ['music', 'effects', 'ambience', 'ui'] as const)
      on(key, (e) => {
        prefs[key] = +e.value
        audio.activate()
      })
    on('sensitivity', (e) => (prefs.sens = +e.value))
    on('precision', (e) => (prefs.scope = +e.value))
    on('invert', (e) => (prefs.invert = e.checked))
    click('done', back)
  } else if (which === 'controls') {
    start(
      'Sterowanie',
      '<p>Kliknij przypisanie, a potem naciśnij nowy klawisz. Esc anuluje zmianę.</p>' +
        Object.keys(actions)
          .map(
            (k) =>
              '<div class="row">' +
              actions[k] +
              '<button data-bind="' +
              k +
              '">' +
              esc(shortcut(prefs.bindings[k])) +
              '</button></div>',
          )
          .join('') +
        '<p>LPM • strzał　 PPM • luneta　 Esc • menu<br>1–5 lub kółko • wybór wyposażenia</p><p>W oknie kucaj klawiszem C. Działa też Ctrl. Poza pełnym ekranem Ctrl + W może zamknąć kartę.</p>' +
        action('resetKeys', 'Przywróć domyślne') +
        action('done', 'Gotowe', true),
    )
    for (const button of document.querySelectorAll<HTMLButtonElement>('[data-bind]'))
      button.onclick = () => {
        if (binding)
          document.querySelector('[data-bind="' + binding + '"]')!.textContent = shortcut(
            prefs.bindings[binding],
          )
        binding = button.dataset.bind!
        button.textContent = 'Naciśnij…'
      }
    click('resetKeys', () => {
      prefs.bindings = { ...fallbackKeys }
      save()
      panel('controls')
    })
    click('done', back)
  } else if (which === 'diagnostics') {
    start(
      'Diagnostyka',
      input('monitor', 'Pomiary podczas gry', 'checkbox', prefs.stats) +
        input('bounds', 'Obrys bota w treningu', 'checkbox', prefs.inspect) +
        select('profile', 'Tryb treningowy', profiles, rules.profile) +
        select(
          'starter',
          'Wyposażenie pojedynku',
          startOrder.map((w) => gear[w].name),
          startOrder.indexOf(rules.starter),
        ) +
        select('brake', 'Hamowanie', ['A • 133 ms', 'B • 100 ms'], rules.brake === 40 ? 0 : 1) +
        input('seed', 'Ziarno symulacji', 'number', rules.seed, 'min="0" max="4294967295"') +
        '<p>Tryb bota dotyczy pojedynku solo. Ziarno, wyposażenie, tryb i hamowanie obowiązują od następnego meczu.</p>' +
        (!active
          ? action('graphics', 'Test grafiki • 90 s') +
            (measured
              ? '<pre id="graphicsData">' +
                esc(description(measured)) +
                '</pre>' +
                action('graphicsExport', 'Pobierz test grafiki')
              : '')
          : '') +
        (hud.samples.length
          ? '<pre>' + esc(hud.report) + '</pre>' + action('export', 'Pobierz pomiary')
          : '<p>Symulacja 60 Hz　 /　 Sieć 30 Hz<br>Włącz pomiary, aby wyświetlić czasy klatek i stan połączenia w grze.</p>') +
        action('done', 'Gotowe', true),
    )
    on('monitor', (e) => (prefs.stats = e.checked))
    on('bounds', (e) => (prefs.inspect = e.checked))
    on('profile', (e) => (rules.profile = +e.value))
    on('starter', (e) => (rules.starter = startOrder[+e.value]))
    on('brake', (e) => (rules.brake = +e.value ? 50 : 40))
    on('seed', (e) => (rules.seed = +e.value >>> 0))
    if (el('graphics')) click('graphics', () => void profileGraphics())
    if (el('graphicsExport')) click('graphicsExport', () => download(measured))
    if (el('export'))
      click('export', () =>
        download({ rules: hello?.rules, framesMs: hud.samples, slowFrames: hud.spikes, report: hud.report }),
      )
    click('done', back)
  } else if (which === 'modes') {
    const sizes = rules.terminal ? [6, 12] : [2, 3, 6]
    const canImport = !rules.terminal && !rules.course && supports(server?.mapInfo, rules.mode, rules.size)
    if (!canImport) rules.custom = false
    start(
      'Tryb rozgrywki',
      '<img src="' +
        mapPreview() +
        '" alt="' +
        (rules.terminal
          ? 'Terminal Północny'
          : rules.night && !rules.custom
            ? 'Zabudowa drukarni nocą'
            : 'Hala przemysłowa') +
        '">' +
        select(
          'mode',
          'Tryb',
          [...modes.map((m) => modeNames[m]), 'Tor przeszkód • solo'],
          rules.course ? modes.length : modes.indexOf(rules.mode),
        ) +
        (rules.course
          ? '<p>Hala 02 • 8 punktów w 90 sekund. Wspinaj się, ślizgaj i skacz. Poziom bota ustala tempo biegu. Twój najlepszy czas zostaje na tym urządzeniu.</p>'
          : rules.mode === 'duel'
            ? select(
                'expanded',
                'Rozmiar hali',
                ['Hala 01 • trening', 'Hala 02 • duża'],
                rules.expanded ? 1 : 0,
              ) + '<p>Pojedynek do pięciu punktów. Po każdej rundzie automatycznie wracasz do gry.</p>'
            : select('location', 'Mapa', ['Drukarnia', 'Terminal Północny'], rules.terminal ? 1 : 0) +
              select(
                'size',
                'Drużyny',
                sizes.map((n) => n + ' na ' + n),
                sizes.indexOf(rules.size),
              ) +
              (rules.mode === 'rescue'
                ? select(
                    'rescueSide',
                    'Start z botami',
                    ['T • Zatrzymaj ewakuację', 'CT • Prowadź eskortę'],
                    prefs.rescueCT ? 1 : 0,
                  )
                : '') +
              '<p>' +
              esc(
                rules.custom && server?.map
                  ? server.map
                  : rules.terminal
                    ? 'Terminal Północny • 312 × 255 m'
                    : 'Drukarnia',
              ) +
              ' • ' +
              (rules.mode === 'rescue'
                ? 'Doprowadź dwie osoby do wyjścia lub zatrzymaj ewakuację. ' +
                  esc(shortcut(prefs.bindings.signal)) +
                  ' zatrzymuje i przywołuje eskortę.'
                : 'Aktywuj cel albo nie dopuść do końca odliczania.') +
              ' ' +
              esc(shortcut(prefs.bindings.use)) +
              (rules.terminal ? ' uruchamia drabinę. Szyby pękają po trafieniu.' : ' służy do interakcji.') +
              ' Boty uzupełnią składy.</p>') +
        (!rules.terminal && !rules.course && server?.map
          ? canImport
            ? select(
                'custom',
                'Mapa serwera',
                [rules.mode === 'duel' ? 'Hala treningowa' : 'Drukarnia', esc(server.map)],
                rules.custom ? 1 : 0,
              )
            : '<p>Mapa ' + esc(server.map) + ' nie obsługuje tego trybu lub rozmiaru zespołu.</p>'
          : '') +
        (!rules.custom
          ? select('shift', 'Oświetlenie', ['Dzień', 'Nocna zmiana'], rules.night ? 1 : 0)
          : '') +
        (!rules.course && server?.private && !server.auth
          ? action('unlockMaps', 'Zaloguj się do map serwera')
          : '') +
        action('done', 'Wybierz', true),
    )
    if (el('unlockMaps'))
      click('unlockMaps', () => {
        unlockMaps = true
        panel('login')
      })
    on('mode', (e) => {
      rules.course = +e.value === modes.length
      rules.mode = rules.course ? 'duel' : modes[+e.value]
      if (rules.course) {
        rules.expanded = true
        rules.custom = false
      }
      rules.terminal = false
      rules.size = rules.mode === 'duel' ? 1 : 3
      panel('modes')
    })
    if (el('rescueSide'))
      on('rescueSide', (e) => {
        prefs.rescueCT = e.value === '1'
        save()
      })
    if (el('shift'))
      on('shift', (e) => {
        rules.night = !!+e.value
        panel('modes')
      })
    if (el('expanded'))
      on('expanded', (e) => {
        rules.expanded = !!+e.value
        rules.custom = false
        panel('modes')
      })
    if (el('custom'))
      on('custom', (e) => {
        rules.custom = +e.value === 1
        panel('modes')
      })
    if (el('location'))
      on('location', (e) => {
        rules.terminal = +e.value === 1
        rules.custom = false
        rules.size = rules.terminal ? 12 : 6
        panel('modes')
      })
    if (el('size'))
      on('size', (e) => {
        rules.size = sizes[+e.value]
        panel('modes')
      })
    click('done', back)
  } else if (which === 'login') {
    const playing = server?.lan && !needSolo
    start(
      unlockMaps || needSolo ? 'Dostęp do serwera' : 'Graj w LAN',
      input('nick', 'Pseudonim', 'text', prefs.name, 'maxlength="16"') +
        (server?.private && !server.auth
          ? input('password', 'Hasło', 'password', '', 'autocomplete="current-password"')
          : '') +
        '<p>' +
        (unlockMaps
          ? 'Po zalogowaniu możesz wybrać mapę serwera.'
          : needSolo
            ? 'Trening indywidualny'
            : playing
              ? 'Dołączysz do trwającej gry.'
              : server?.private
                ? 'Pierwszy gracz tworzy mecz. Przekaż pozostałym adres tej strony.'
                : 'Uruchomiono lokalnie. Otwórz ten adres w drugiej karcie, by dołączyć. Gra na osobnych komputerach wymaga serwera LAN.') +
        '</p>' +
        action(
          'join',
          unlockMaps ? 'Zaloguj' : needSolo ? 'Graj z botem' : playing ? 'Dołącz' : 'Utwórz mecz',
          true,
        ),
    )
    click('join', async () => {
      prefs.name = el<HTMLInputElement>('nick').value
      save()
      if (el('password')) {
        const pass = el<HTMLInputElement>('password')
        const res = await fetch('/api/login', { method: 'POST', body: pass.value }).catch(() => null)
        if (!res?.ok) {
          show(res?.status === 429 ? 'Spróbuj ponownie za minutę.' : 'Błędne hasło lub brak serwera.')
          return
        }
        if (server) server.auth = true
      }
      if (unlockMaps) {
        unlockMaps = false
        await status()
        panel('modes')
        return
      }
      void startGame(!needSolo)
    })
  } else if (which === 'shop') {
    const p = selfPlayer()!
    const s = pkt!.s,
      allowed =
        p.hp > 0 &&
        !p.bot &&
        (s.phase === 'ready' || (s.phase === 'live' && s.left > roundTicks(hello!.rules) - 300)) &&
        view!.level.starts[p.side].some((v) => distance(v, p) < 5 && Math.abs(p.y - v.y) < 1.1)
    start(
      'Wyposażenie　' + p.money + ' kr',
      store(p, allowed) +
        '<p>' +
        (allowed
          ? 'Zakupy do 5 s po starcie. Wybór zastępuje zajęty przedmiot z tej samej kategorii.'
          : 'Wróć do strefy startowej podczas zakupów.') +
        '</p>' +
        action('done', 'Wróć do gry', true),
    )
    for (const b of document.querySelectorAll<HTMLButtonElement>('[data-buy]'))
      b.onclick = () => {
        post({ t: 'buy', w: Number(b.dataset.buy) })
        resume()
      }
    click('done', resume)
  } else if (which === 'lobby') {
    const s = pkt!.s,
      id = hello!.id
    start(
      'Lobby　' + hello!.rules.size + ' na ' + hello!.rules.size,
      '<p>' +
        esc(view!.level.name) +
        ' · ' +
        modeNames[hello!.rules.mode] +
        (hello!.rules.night ? ' · Nocna zmiana' : '') +
        ' · Boty wypełnią wolne miejsca.</p>' +
        roster(s, id) +
        (s.host === id
          ? action('begin', 'Rozgrzewka • 15 s', true)
          : '<p>Czekamy na start rozgrzewki. Gospodarz może ją skrócić.</p>') +
        action('leave', 'Opuść lobby'),
    )
    click('leave', leave)
    if (el('begin'))
      click('begin', () => {
        post({ t: 'start' })
        resume()
      })
    for (const side of [0, 1]) click('pick' + side, () => post({ t: 'team', side }))
  } else if (which === 'team') {
    start(
      'Drużyny',
      '<p>Zmiana miejsca w zespole nastąpi przy starcie kolejnej rundy, jeżeli jest wolne miejsce.</p>' +
        action('pick0', 'T　·　Kobalt') +
        action('pick1', 'CT　·　Bursztyn'),
    )
    for (const side of [0, 1])
      click('pick' + side, () => {
        post({ t: 'team', side })
        resume()
      })
  }
}
function leave() {
  active = starting = false
  audio.level = undefined
  audio.night = false
  audio.setMenu(true)
  rosterKey = ''
  unlock()
  hideModal()
  post({ t: 'leave' })
  net = undefined
  hello = undefined
  priorFrame = pkt = undefined
  el('game').hidden = true
  el('home').hidden = false
  void status()
}
async function startGame(online: boolean) {
  if (starting || active) return
  audio.activate()
  hideModal()
  if (server?.private && !server.auth) {
    needSolo = !online
    panel('login')
    return
  }
  audio.setMenu(false)
  starting = true
  active = true
  el('home').hidden = true
  el('game').hidden = false
  panel('loading')
  canvas.focus()
  lock()
  autoFireAt = 0
  const worker = (net = new Worker(new URL('./net.worker.ts', import.meta.url), { type: 'module' }))
  hud = new Overlay()
  round = -1
  lastShot = 0
  localShots = []
  lastWeapon = 1
  release()
  try {
    const { View } = await import('./render.ts')
    if (worker !== net) return
    if (!view) view = new View(canvas)
    view.onChips = (at, speed) => audio.chips(at, speed)
    view.onPaper = (at, gain) => audio.paper(at, gain)
    view.onDrop = (pos, speed, material) => audio.setDown(pos, speed, material)
    view.onTumble = (pos, strength, material) => audio.tumble(pos, strength, material)
    view.quality = prefs.quality
    view.resize()
    if (!rules.custom && !online) view.load(levelId(rules), undefined, undefined, !!rules.night)
    const receive = (data: Frame) => {
      if (worker !== net) return
      const previous = pkt?.s.phase,
        previousHost = pkt?.s.host,
        wasStarting = starting
      const before = pkt?.s.race
      priorFrame = pkt
      pkt = data
      if (!hello || !pkt || view?.loading) return
      if (starting) {
        starting = false
        hideModal()
        if (!document.pointerLockElement && !(pkt.s.phase === 'waiting' && hello.rules.lobby)) {
          mouseFree = true
          show('PPM + ruch • obrót widoku. Kliknij środkowym przyciskiem, aby przejąć kursor.')
        }
      }
      if (pkt.s.phase === 'waiting' && hello.rules.lobby) {
        const key = JSON.stringify([pkt.s.host, pkt.s.offline, pkt.s.people.map((p) => [p.name, p.side])])
        if (rosterKey !== key || !modal) {
          rosterKey = key
          panel('lobby')
        }
      } else if (modal === 'lobby') resume()
      if (round !== pkt.s.epoch || (previous === 'over' && pkt.s.phase !== 'over')) {
        round = pkt.s.epoch ?? pkt.s.round
        beepAt = 0
        hitTick = -1
        lastShot = autoFireAt = 0
        localShots = []
        const me = pkt.s.people[hello.id]
        yaw = me.yaw
        pitch = me.pitch
        release()
        controls()
        if (modal === 'over') resume()
      }
      const race = pkt.s.race
      if (race && before && !pkt.s.paused) {
        const n = race.splits[0].length
        if (n > before.splits[0].length) {
          if (n === track.length) audio.round(true)
          else audio.ui(true)
        } else if (pkt.s.phase === 'over' && previous !== 'over') audio.round(false)
        else if (race.elapsed && !before.elapsed) audio.objective('positive')
      }
      if (pkt.s.phase === 'over' && (wasStarting || previous !== 'over' || previousHost !== pkt.s.host))
        panel('over')
      else if (modal === 'pause' && previousHost !== pkt.s.host) panel('pause')
    }
    worker.onmessage = ({ data }) => {
      if (worker !== net) return
      switch (data.t) {
        case 'error':
          leave()
          show(data.text)
          break
        case 'offline':
          release()
          show('Utracono połączenie. Łączę ponownie…')
          break
        case 'hello': {
          hello = data
          if (data.map) levels[data.level] = data.map
          if (
            view!.level?.id !== data.level ||
            data.model ||
            view!.night !== !!data.rules.night ||
            (online && starting)
          )
            view!.load(data.level, data.model, data.hash, !!data.rules.night)
          audio.night = !!data.rules.night
          audio.level = levels[data.level]
          if (data.model && view!.loading) {
            post({ t: 'pause', value: true })
            view!.loading
              .then(() => {
                if (net === worker) {
                  post({ t: 'pause', value: false })
                  if (pkt) receive(pkt)
                }
              })
              .catch((error) => {
                console.error('GLB', error)
                if (net === worker) {
                  leave()
                  show('Nie udało się odczytać modelu mapy.')
                }
              })
          }
          break
        }
        case 'frame': {
          receive(data)
          break
        }
        case 'event':
          effect(data)
          break
        case 'notice':
          show(data.text)
          break
      }
    }
    worker.onerror = () => {
      if (net === worker) {
        leave()
        show('Błąd połączenia z symulacją. Odśwież stronę.')
      }
    }
    worker.postMessage({
      t: 'join',
      version: rules.custom ? server?.mapInfo?.version : undefined,
      name: prefs.name,
      skin: prefs.skin,
      soloCT: !online && rules.mode === 'rescue' && prefs.rescueCT,
      rules: { ...rules, online },
    })
  } catch (e) {
    leave()
    show(e instanceof Error ? e.message : 'Błąd uruchamiania gry.')
    console.error(e)
  }
}
function effect(e: Action) {
  if (!hello || !view || !pkt) return
  const mine = e.id === hello.id
  view.event(e, hello.id)
  hud.event(e, hello.id, pkt.s)
  if (e.kind === 'shot') {
    if (!mine) audio.shot(e.weapon, e.pos)
    else {
      localShots = localShots.filter((t) => performance.now() - t < 280)
      if (!localShots.length) {
        view.fire(e.id)
        audio.shot(e.weapon)
      } else localShots.shift()
    }
  }
  const source = mine ? undefined : e.pos
  if (e.kind === 'hit' && mine && e.tick !== hitTick) {
    hitTick = e.tick ?? -1
    audio.hit()
  }
  if (e.kind === 'shot' && e.material && e.end) audio.impact(e.material, e.end)
  if (e.kind === 'foot')
    audio.foot(e.material ?? surface(view.level, e.pos), e.reason === 'escort' ? e.pos : source)
  if (e.kind === 'slide') audio.slide(e.material ?? surface(view.level, e.pos), source)
  if (e.kind === 'jump' || e.kind === 'grip') audio.jump(source, e.kind === 'grip' || e.reason === 'climb')
  if (e.kind === 'land') audio.land(source, e.impact, e.material)
  if (e.kind === 'action' && (e.reason === 'wait' || e.reason === 'follow')) {
    if (mine) audio.ui(e.reason === 'follow')
  } else if (e.kind === 'action') audio.objective(e.reason ?? '', source)
  if (e.kind === 'end' && e.reason === 'Cel aktywowany')
    audio.objective('exploded', pkt.s.device ?? undefined)
  if (e.kind === 'load') audio.reload(mine ? undefined : e.pos)
  if (e.kind === 'end') audio.round(e.id === selfPlayer()?.side)
  if (e.kind === 'buy' && mine) show('Kupiono • ' + gear[e.weapon!].name)
}
function choose(w: number) {
  kitMode = false
  const p = selfPlayer()
  if (!p || w < 0 || !gear[w] || p.ammo[w] < 0 || p.weapon === w) return
  lastWeapon = p.weapon
  controls(w)
}
function localShot(time: number) {
  if (pkt?.s.race) return
  const p = selfPlayer()
  if (
    !p ||
    !p.hp ||
    p.bot ||
    p.loading ||
    p.climb ||
    p.ladder ||
    !p.ammo[p.weapon] ||
    kitMode ||
    p.burst ||
    p.cool > 2 ||
    (pkt?.s.phase !== 'live' && pkt?.s.phase !== 'warmup') ||
    time < autoFireAt
  )
    return
  const g = gear[p.weapon]
  if (time - lastShot < (g.interval * 1000) / 60 - 4) return
  lastShot = time
  autoFireAt = time + (g.interval * 1000) / 60 - 1
  view?.fire(p.id)
  audio.shot(p.weapon)
  localShots.push(time)
}
function render(time: number) {
  requestAnimationFrame(render)
  if (!active || !view || !hello || !pkt || starting || view.loading || document.hidden) return
  if (prefs.cap > 0) {
    const step = 1000 / prefs.cap
    if (time - frameAt < step - 1.6) return
    frameAt = time - frameAt > 2 * step ? time : frameAt + step
  } else frameAt = time
  const p = selfPlayer()
  if (!p) return
  let focus = p.id
  if (!p.hp || p.bot) {
    const living = pkt.s.people.filter((q) => q.side === p.side && q.hp && q.id !== p.id)
    focus = living[hud.watch % living.length]?.id ?? p.id
  }
  if (!modal && buttons & keys.fire && gear[p.weapon].auto) localShot(time)
  const state = samplePose(priorFrame, pkt, performance.timeOrigin + performance.now())
  const q = state.people[focus],
    own = focus === p.id && !p.bot
  view.draw(
    state,
    focus,
    own ? yaw : q.yaw,
    own ? pitch : q.pitch,
    time,
    prefs.inspect && !pkt.s.race && !hello.rules.online && hello.rules.mode === 'duel',
    kitMode && own && pkt.s.holder === p.id,
  )
  audio.listen(q, own ? yaw : q.yaw)
  if (pkt.s.site >= 0 && pkt.s.device && pkt.s.phase === 'live' && !pkt.s.paused && pkt.s.tick >= beepAt) {
    beepAt = pkt.s.tick + (pkt.s.left > 600 ? 58 : pkt.s.left > 180 ? 28 : 12)
    audio.objective('beep', pkt.s.device)
  }
  if (pkt.s.holder !== p.id) kitMode = false
  hud.update(pkt, hello, view, time, focus, kitMode)
}
requestAnimationFrame(render)
window.addEventListener('resize', () => {
  running?.abort()
  view?.resize()
})
document.addEventListener('pointerlockchange', () => {
  requesting = false
  if (document.pointerLockElement) {
    mouseFree = false
    return
  }
  if (active && !modal && !starting) panel('pause')
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    hud.timing = 0
    running?.abort()
  }
  if (document.hidden && active && !modal) panel('pause')
})
window.addEventListener('blur', () => {
  if (active && !modal && !starting) panel('pause')
  release()
})
document.addEventListener('fullscreenchange', () => {
  html('fullscreen', icon(document.fullscreenElement ? 'shrink' : 'expand'))
  if (!document.fullscreenElement) keyLock = false
})
canvas.oncontextmenu = (e) => e.preventDefault()
canvas.addEventListener(
  'pointerdown',
  (e) => {
    if (!active || modal) return
    if (!document.pointerLockElement && e.button === 0 && !mouseFree) {
      lock()
      return
    }
    if (e.button === 1 && !document.pointerLockElement) {
      lock()
      return
    }
    if (e.button === 0 && !pkt?.s.race) {
      if (!selfPlayer()?.hp) {
        hud.watch++
        return
      }
      buttons |= keys.fire
      localShot(performance.now())
    }
    if (e.button === 2) {
      if (!kitMode && !pkt?.s.race) buttons |= keys.zoom
      drag = true
    }
    controls()
  },
  true,
)
window.addEventListener(
  'pointerup',
  (e) => {
    if (e.button === 0) buttons &= ~keys.fire
    if (e.button === 2) {
      buttons &= ~keys.zoom
      drag = false
    }
    if (active && !modal) controls()
  },
  true,
)
document.addEventListener('pointermove', (e) => {
  if (!active || modal || (!document.pointerLockElement && !(mouseFree && drag))) return
  const zoom = kitMode ? 0 : (selfPlayer()?.zoom ?? 0)
  const f = prefs.sens * 0.00004 * (zoom ? prefs.scope / 100 / 2 ** zoom : 1)
  yaw += e.movementX * f
  pitch = clamp(pitch - e.movementY * f * (prefs.invert ? -1 : 1), -1.48, 1.48)
  controls()
})
canvas.addEventListener(
  'wheel',
  (e) => {
    const p = selfPlayer()
    if (!p || modal || pkt?.s.race) return
    e.preventDefault()
    const slots = p.ammo.map((v, k) => (v >= 0 ? k : -1)).filter((k) => k >= 0)
    choose(slots[(slots.indexOf(p.weapon) + Math.sign(e.deltaY) + slots.length) % slots.length])
  },
  { passive: false },
)
document.addEventListener('keydown', (e) => {
  const code = e.code
  if (running) {
    if (code === 'Escape') running.abort()
    return
  }
  if (binding) {
    e.preventDefault()
    if (code !== 'Escape' && !/^(Meta|Alt|Enter)/.test(code)) {
      const clash = Object.keys(prefs.bindings).find((k) => prefs.bindings[k] === code)
      if (clash) prefs.bindings[clash] = prefs.bindings[binding]
      prefs.bindings[binding] = code
      save()
    }
    panel('controls')
    return
  }
  if (e.repeat) {
    if (active && !modal) e.preventDefault()
    return
  }
  if (code === 'Escape') {
    if (modal) back()
    else if (active) panel('pause')
    return
  }
  if (modal) {
    if (modal === 'over' && pkt?.s.race && code === prefs.bindings.reload) el('resume')?.click()
    if (modal === 'lobby' && code === 'Enter') el('begin')?.click()
    if (modal === 'login' && code === 'Enter') el('join').click()
    if (modal === 'shop' && code === prefs.bindings.shop) resume()
    return
  }
  if (!active) {
    if (code === 'Enter' && document.activeElement === document.body) el('solo').click()
    return
  }
  if (e.metaKey || e.altKey) return
  if (!selfPlayer()) return
  e.preventDefault()
  const b = prefs.bindings,
    p = selfPlayer()!
  if (code === 'Enter' && pkt?.s.phase === 'warmup' && pkt.s.host === hello?.id) post({ t: 'start' })
  if (code === b.shop && hello!.rules.mode !== 'duel') {
    panel('shop')
    return
  }
  if (code === b.team && hello!.rules.mode !== 'duel') {
    panel('team')
    return
  }
  if (code === b.stats) {
    prefs.stats = !prefs.stats
    save()
  }
  if (code === b.score) hud.showBoard = true
  if (pkt?.s.race) {
    if (code === b.reload) {
      if (!e.repeat) {
        release()
        hud.clearMeasurements()
        post({ t: 'again' })
      }
      return
    }
    pressed.add(code)
    controls()
    return
  }
  if (code === b.previous) choose(lastWeapon)
  const slot = [b.slot1, b.slot2, b.slot3, b.slot4, b.slot5].indexOf(code)
  if (slot >= 0) {
    const special = p.ammo.flatMap((v, k) => (v >= 0 && gear[k].category === 'effect' ? [k] : []))
    if (slot === 4) {
      kitMode = pkt?.s.holder === p.id && !kitMode
      show(
        kitMode ? 'Moduł • przytrzymaj LPM na celu' : pkt?.s.holder === p.id ? 'Wyposażenie' : 'Brak modułu',
      )
    } else
      choose(
        [
          equipped(p, 'primary'),
          p.secondary,
          5,
          special[(special.indexOf(p.weapon) + 1) % special.length] ?? -1,
        ][slot],
      )
  }
  pressed.add(code)
  controls()
})
document.addEventListener('keyup', (e) => {
  pressed.delete(e.code)
  if (e.code === prefs.bindings.score) hud.showBoard = false
  if (active && !modal) controls()
})
click('solo', () => void startGame(false))
click('local', async () => {
  if (rules.course) {
    panel('modes')
    return
  }
  needSolo = false
  await status()
  if (!server) {
    show('Nie można połączyć z serwerem.')
    return
  }
  panel('login')
})
click('audio', () => {
  prefs.mute = !prefs.mute
  save()
  refresh()
  audio.activate()
  audio.ui()
})
click('fullscreen', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    show('Pełny ekran jest niedostępny w tym oknie.')
  }
})
click('playTab', () => el('solo').focus())
for (const id of ['easier', 'harder', 'skill'])
  click(id, () => {
    rules.skill = (rules.skill + (id === 'easier' ? 2 : 1)) % 3
    save()
    refresh()
  })
document
  .querySelectorAll<HTMLButtonElement>('#home [data-panel]')
  .forEach((b) => (b.onclick = () => panel(b.dataset.panel!)))
document.addEventListener('click', (e) => {
  if ((e.target as Element).closest('button') && !active) {
    audio.activate()
    audio.ui()
  }
})
el('layer').onmousedown = (e) => {
  if (e.target === el('layer') && modal !== 'loading') back()
}
window.addEventListener('pagehide', () => post({ t: 'leave' }))
refresh()
void status()
setInterval(() => {
  if (!active && !modal) void status()
}, 12000)
