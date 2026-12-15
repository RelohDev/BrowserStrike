import { climbCue, runningCue } from '../shared/climb.ts'
import { stopwatch, timeLimit, track, type Race } from '../shared/course.ts'
import { angle, distance, type Level } from '../shared/level.ts'
import { HZ, speed, type Player, type Snapshot } from '../shared/rules.ts'
import { el, esc, html, prefs, shortcut, text } from './preferences.ts'

const key = 'browserstrike.course.hala02.1'
function read() {
  try {
    const t: unknown = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (
      Array.isArray(t) &&
      t.length === track.length &&
      t.every((x, i) => Number.isInteger(x) && x > (t[i - 1] ?? 0) && x <= timeLimit)
    )
      return t as number[]
  } catch {
    /* use this session only */
  }
  return []
}
let best = read()
const clock = (ticks: number | undefined) => (ticks === undefined ? '—' : stopwatch(ticks))
const delta = (ticks: number) =>
  (ticks > 0 ? '+' : ticks < 0 ? '−' : '±') + (Math.abs(ticks) / HZ).toFixed(2).replace('.', ',') + ' s'
const keycap = (name: string) => '<kbd>' + esc(shortcut(prefs.bindings[name])) + '</kbd>'

function rows(r: Race) {
  const [ours, other] = r.splits
  return (
    '<table class="splits"><thead><tr><th>Punkt</th><th>Ty</th><th>Bot</th><th>Rekord</th></tr></thead><tbody>' +
    track
      .map(
        (g, i) =>
          '<tr' +
          (i === ours.length ? ' class="next"' : '') +
          '><td>' +
          (i + 1) +
          '　' +
          g.name +
          '</td><td>' +
          clock(ours[i]) +
          '</td><td>' +
          clock(other[i]) +
          '</td><td>' +
          clock(best[i]) +
          '</td></tr>',
      )
      .join('') +
    '</tbody></table>'
  )
}

export function raceResult(r: Race, over: boolean) {
  const ticks = r.splits[0][track.length - 1],
    prev = best.at(-1)
  const improved = ticks !== undefined && (!prev || ticks < prev)
  if (improved && over) {
    best = r.splits[0].slice()
    try {
      localStorage.setItem(key, JSON.stringify(best))
    } catch {
      /* a session record still works */
    }
  }
  return (
    '<div class="time-result"><strong>' +
    stopwatch(r.elapsed) +
    '</strong><span>' +
    (improved
      ? prev
        ? 'Nowy rekord • ' + delta(ticks - prev)
        : 'Pierwszy pełny bieg'
      : r.splits[0].length + ' z ' + track.length + ' punktów') +
    '</span></div>' +
    rows(r)
  )
}

function nextMove(p: Player, level: Level, index: number, d: number) {
  const g = track[index]
  if (!g) return 'Meta'
  switch (g.action) {
    case 'climb':
      if (p.climb) return p.climb.carry?.caught ? 'Chwyt w locie' : 'Podciąganie'
      if (p.takeoff) return 'Trzymaj ' + keycap('forward') + ' + ' + keycap('jump')
      if (runningCue(level, p)) return 'Przytrzymaj ' + keycap('forward') + ' + ' + keycap('jump')
      if (p.jump && p.ground) return 'Zwolnij ' + keycap('jump') + ' i ponów próbę'
      return (
        keycap('forward') +
        ' + ' +
        keycap('jump') +
        (climbCue(level, p, 1 / HZ) ? ' Teraz!' : ' Przy skrzyni')
      )
    case 'slide':
      if (p.slide > 0) return 'Ślizg'
      if (p.slide < 0 && d < 3) return 'Weź ponownie rozbieg'
      if (p.slideHeld && !p.slideBuffer) return 'Zwolnij ' + keycap('slide') + ' przed ślizgiem'
      if (speed(p) < 4.12 && d < 2.1) return 'Cofnij się i weź rozbieg'
      return keycap('forward') + ' + ' + keycap('slide') + (d < 2.5 ? ' Teraz!' : ' Ślizg w biegu')
    case 'jump':
      if (p.ground && d < 0.65) return keycap('jump') + ' Skocz w miejscu'
      return keycap('jump') + (d < 2.6 ? ' Teraz!' : ' Skok nad wodą')
    case 'finish':
      return 'Wbiegnij na metę'
    case 'turn':
      return 'Przebiegnij przez znacznik'
  }
}

export function courseHUD(s: Snapshot, p: Player, yaw: number, level: Level, table: boolean) {
  const r = s.race!,
    [us, them] = r.splits
  const i = us.length,
    g = track[i]
  const waiting = s.phase === 'ready'
  const d = g ? distance(p, g) : 0
  text('runTime', stopwatch(r.elapsed))
  text(
    'runSplit',
    !waiting && s.left <= 10 * HZ
      ? 'Zostało ' + Math.ceil(s.left / HZ) + ' s'
      : i && best.length
        ? delta(us[i - 1] - best[i - 1]) + ' do rekordu'
        : 'Rekord　' + clock(best.at(-1)),
  )
  text(
    'runBot',
    'Bot　' + (them.length === track.length ? clock(them.at(-1)) : them.length + ' / ' + track.length),
  )
  text('runCount', i + ' / ' + track.length)
  el('runBar').style.transform = 'scaleX(' + i / track.length + ')'
  el('runTime').classList.toggle('urgent', !waiting && s.left < 10 * HZ)
  el('runReady').hidden = !waiting && r.elapsed > HZ * 0.64
  text('runReady', waiting ? String(Math.ceil(s.left / HZ)) : 'Start')
  text('runName', g ? g.name + '　' + Math.round(d) + ' m' : 'Meta')
  el('runArrow').style.transform =
    'rotate(' + (g ? angle(Math.atan2(g.x - p.x, g.z - p.z) - yaw) : 0) + 'rad)'
  html('runAction', nextMove(p, level, i, d))
  html('runHelp', keycap('reload') + ' Od nowa　' + keycap('score') + ' Międzyczasy')
  el('runTable').hidden = !table
  if (table) html('runTable', rows(r))
}
