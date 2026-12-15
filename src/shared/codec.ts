import { encode, decode } from '@msgpack/msgpack'
import type { Output, Player, Snapshot } from './rules.ts'

// Fixed field order belongs to the protocol version. Keep numeric poses lossless for reconciliation.
const fields = [
  'x',
  'y',
  'z',
  'vx',
  'vy',
  'vz',
  'ground',
  'crouch',
  'land',
  'impact',
  'slide',
  'slideHeld',
  'slideBuffer',
  'pace',
  'jumpBuffer',
  'edgeGrace',
  'ladder',
  'useHeld',
  'climb',
  'takeoff',
  'yaw',
  'pitch',
  'jump',
  'id',
  'name',
  'side',
  'bot',
  'hp',
  'armor',
  'helmet',
  'secondary',
  'burst',
  'hits',
  'eliminator',
  'ack',
  'money',
  'weapon',
  'ammo',
  'reserve',
  'cool',
  'loading',
  'chain',
  'since',
  'zoom',
  'kills',
  'deaths',
  'assists',
  'flash',
  'progress',
  'activity',
  'skin',
  'ping',
] as const satisfies readonly (keyof Player)[]
type Absent = Exclude<keyof Player, (typeof fields)[number]>
const stateKey: Absent extends never ? 'state' : never = 'state'
export function packSnapshot(s: Snapshot) {
  return encode({ ...s, people: s.people.map((p) => fields.map((k) => p[k] ?? 0)) })
}
export function unpack(bytes: Uint8Array): Output {
  const packet = decode(bytes) as Output
  if (packet.t === stateKey) {
    packet.people = packet.people.map((tuple) => {
      const v = tuple as unknown as unknown[]
      if (v.length !== fields.length) throw Error('Niezgodna wersja protokołu')
      const p = {} as Record<string, unknown>
      fields.forEach((key, i) => (p[key] = v[i]))
      return p as Player
    })
  }
  return packet
}
