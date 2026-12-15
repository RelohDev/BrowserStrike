import { gear, owns, type Player, type Snapshot } from '../shared/rules.ts'
import { esc } from './preferences.ts'

const silhouettes = [
  'M8 13h39l6 5-2 5H34l-3 6H21l-1 6H10l5-12H8z',
  'M3 16h13l6-4h30v3h15v3h10v3H48l-4 3 3 10H36l-3-10h-5l-3 7h-7l3-10-18 6z',
  'M2 17h17l4-3h9v-3h-5V7h18l7-1v6h-8v2h9v2h26v3H51v3H40v6H29v-5l-6-1-3 7h-5v-6L2 27z',
  'M6 17h12l7-5h22v3h9v3h8v4H42v11h-8V23H24l-4 9h-8l5-11H6z',
  'M4 19h12l8-5h50v4H58v5H35l-11 1-4 5h-5l1-5-12 5z',
  'M5 22l20-4 5-8 3 5 38-7-13 12-24 2v5h-5l-1-4-21 5z',
  'M29 12h6V6h12l8 6-3 3-7-4v3l7 7-2 10H27l-2-10z',
  'M30 14h5V7h10l7 4v3l-5-2v3h2v18H30z',
  'M28 15h6V7h10l7 4-2 3-5-3v4h5v5h-3v7h3v5H28v-5h4v-7h-4z',
  'M9 10h45l6 4v7H37l-4 6H23l-2 7H10l6-14H9z',
  'M3 15h17l7-4h25v4h21v4H50l-5 5 2 7h-9l-3-8h-7l-4 8h-8l3-11-16 5z',
  'M3 18h15l8-6h5V9h16v3h8v4h23v3H55l-8 3H37v7H27v-6h-7l-4 6H3z',
  'M2 14h16l9-3h29v4h20v5H55v4h-8v10H30V23h-5l-4 8h-7l3-10-15 5z',
  'M26 7l7-3 5 7h5l5-7 6 3-2 10 5 6-5 11H28l-5-11 5-6z',
  'M23 23Q24 6 40 6t17 17H44l-5 8H28l-1-6h-4z',
]
export const iconFor = (w: number) =>
  '<svg viewBox="0 0 80 38" aria-hidden="true"><path fill="currentColor" d="' + silhouettes[w] + '"/></svg>'
export function store(p: Player, allowed: boolean) {
  return (
    '<div class="catalog">' +
    (
      [
        ['Główne', [1, 3, 4, 10, 11, 12, 2]],
        ['Boczne i ochrona', [9, 13, 14]],
        ['Efekty', [6, 7, 8]],
      ] as [string, number[]][]
    )
      .map(
        ([label, ids]) =>
          '<section><h3>' +
          label +
          '</h3>' +
          ids
            .map((w) => {
              const g = gear[w],
                have = owns(p, w)
              return (
                '<button data-buy="' +
                w +
                '" ' +
                (have || !allowed || g.cost > p.money ? 'disabled' : '') +
                '>' +
                iconFor(w) +
                '<div>' +
                g.name +
                '<small>' +
                g.description +
                (g.stock ? ' · ' + g.mag + ' / ' + g.stock : '') +
                '</small></div><b>' +
                (have ? 'Masz' : g.cost + ' kr') +
                '</b></button>'
              )
            })
            .join('') +
          '</section>',
      )
      .join('') +
    '</div>'
  )
}
export function roster(s: Snapshot, id: number) {
  return (
    '<div class="roster">' +
    [0, 1]
      .map(
        (side) =>
          '<section><h3>' +
          (side ? 'CT · Bursztyn' : 'T · Kobalt') +
          '</h3>' +
          s.people
            .filter((p) => p.side === side)
            .map(
              (p) =>
                '<div class="row">' +
                esc(p.name) +
                '<small>' +
                (s.offline?.includes(p.id)
                  ? 'Offline'
                  : p.id === s.host
                    ? 'Gospodarz'
                    : p.id === id
                      ? 'Ty'
                      : p.bot
                        ? 'Bot'
                        : 'Gotowy') +
                '</small></div>',
            )
            .join('') +
          '<button class="action secondary" id="pick' +
          side +
          '" ' +
          (s.people[id].side === side ? 'disabled>Twój zespół' : '>Dołącz') +
          '</button></section>',
      )
      .join('') +
    '</div>'
  )
}
