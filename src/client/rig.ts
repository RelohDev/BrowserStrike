import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { gaitPhase } from '../shared/pace.ts'
import { slideWeight } from '../shared/slide.ts'
import { Spring } from './camera.ts'
import { Art } from './art.ts'
import type { Player } from '../shared/rules.ts'
import { Shape } from './rigGeometry.ts'
import { buildCell, buildItem, reach, sidearm, tip, utility } from './rigEquipment.ts'
import { hands } from './rigHands.ts'
import { missionRecorder } from './rigModule.ts'
import { operator } from './rigActor.ts'

export { operator }
export type Actor = ReturnType<typeof operator>

export function firstPerson(a: Art) {
  const root = a.group(),
    item = a.group(root),
    movingCell = a.group(item)
  const left = hands(a, true),
    right = hands(a, false)
  left.root.parent = item
  right.root.parent = item
  const models = new Map<number, { body: Mesh; cell?: Mesh }>()
  let previous = -1,
    changed = -1e6,
    last = 0,
    use = 0
  const sway = new Spring(),
    lift = new Spring(),
    gait = new Spring()
  const flareGroup = a.group(item)
  const flashMat = a.mat('#ffc570', 1)
  flashMat.disableLighting = true
  const core = a.ball(flashMat, 0, 0.012, 0.028, 0.052, 0.044, 0.11, flareGroup)
  const flare = a.ball(a.mat('#ef8a44', 0.95), 0, 0.014, 0.083, 0.026, 0.023, 0.104, flareGroup)
  core.renderingGroupId = flare.renderingGroupId = 2
  flareGroup.setEnabled(false)
  flashMat.forceCompilation(core)
  flare.material?.forceCompilation(flare)
  const select = (w: number) => {
    const old = models.get(previous)
    old?.body.setEnabled(false)
    old?.cell?.setEnabled(false)
    let model = models.get(w)
    if (!model && w === 13) {
      model = { body: missionRecorder(a, item) }
      models.set(w, model)
    }
    if (!model) {
      const shape = new Shape(),
        cellShape = new Shape()
      buildItem(shape, w)
      buildCell(cellShape, w)
      const body = shape.mesh('view equipment ' + w, a.scene, item)
      const cell = cellShape.index.length ? cellShape.mesh('view cell ' + w, a.scene, movingCell) : undefined
      body.renderingGroupId = 2
      if (cell) cell.renderingGroupId = 2
      model = { body, cell }
      models.set(w, model)
    }
    model.body.setEnabled(true)
    model.cell?.setEnabled(true)
  }
  return {
    root,
    pose(
      p: Player,
      now: number,
      flash: number,
      load: number,
      walk: number,
      mission = false,
      compression = 0,
      liftAway = 0,
      remaining = 0,
      { close, turn, look } = { close: 0, turn: 0, look: 0 },
    ) {
      left.timer?.(remaining, p.hp)
      const w = p.weapon,
        dt = Math.min(0.08, Math.max(0, (now - last) / 1000))
      last = now
      close *= mission ? 0.31 : utility(w) || sidearm(w) ? 0.61 : 1
      const displayed = mission ? 13 : w
      if (previous !== displayed) {
        select(displayed)
        if (previous >= 0) changed = now
        previous = displayed
      }
      const skid = slideWeight(p)
      walk = gait.follow(p.ground && p.slide <= 0 ? Math.min(1, Math.max(0, walk)) : 0, 5, dt)
      const lean = sway.follow((p.vx * Math.cos(p.yaw) - p.vz * Math.sin(p.yaw)) * 0.003, 3.6, dt)
      const fall = lift.follow(Math.max(-0.026, Math.min(0.037, -p.vy * 0.005)), 5.4, dt) + compression * 0.69
      const phase = gaitPhase(p.pace)
      use += (Number(p.progress > 0) - use) * (1 - Math.exp(-dt * 12))
      const t = !mission && load > 0 ? Math.max(0, Math.min(1, 1 - load)) : 0
      const reload = Math.sin(Math.PI * t)
      const transfer = Math.min(1, t / 0.22, (1 - t) / 0.2)
      const stretch = Math.sin(Math.PI * Math.min(1, Math.max(0, (t - 0.15) / 0.7)))
      const draw = Math.max(0, 1 - (now - changed) / 260)
      const idle = Math.sin(now * 0.0018 + p.id)
      const kick = mission || utility(w) ? 0 : flash * flash
      const action = !mission && utility(w) ? Math.sin(flash * Math.PI * 0.73) : 0
      const y = mission ? -0.19 : sidearm(w) ? -0.215 : utility(w) ? -0.224 : -0.216
      const z = mission ? 0.46 : sidearm(w) ? 0.497 : utility(w) ? 0.487 : 0.604
      root.position.set(
        (mission ? 0.129 : sidearm(w) ? 0.188 : 0.216) -
          lean +
          Math.sin(phase) * walk * 0.012 -
          0.045 * reload +
          turn * 0.46 -
          close * 0.063,
        y +
          fall +
          idle * 0.003 +
          Math.cos(phase * 2) * walk * 0.005 -
          0.066 * reload -
          0.094 * draw -
          0.034 * skid -
          0.058 * use -
          liftAway * 1.1 -
          close * 0.065 -
          look * 0.32,
        z - kick * 0.038 - 0.042 * draw - close * 0.116,
      )
      root.rotation.set(
        -0.012 -
          fall * 1.52 -
          kick * (sidearm(w) ? 0.14 : 0.07) -
          reload * 0.18 +
          0.083 * draw +
          0.26 * use +
          0.69 * liftAway +
          0.21 * close +
          0.052 * skid +
          look,
        -0.187 + reload * 0.21 + Math.sin(phase) * walk * 0.008 + turn - close * 0.78,
        -0.037 +
          0.165 * skid -
          lean * 2.7 -
          reload * 0.49 -
          draw * 0.13 +
          idle * 0.003 -
          0.32 * close -
          turn * 0.61,
      )
      item.rotation.set(action * (w === 5 ? -0.73 : 0.36), action * (w === 5 ? -0.53 : 0.21), action * 0.14)
      // The magazine and support hand travel together during the middle beat.
      const tuck = utility(w) ? 0.14 : 0
      const cellZ = w === 10 ? -0.135 : sidearm(w) ? -0.014 : 0.109
      left.root.position.set(
        0.004 - stretch * 0.032 - use * 0.068 - tuck,
        0.027 - transfer * 0.038 - stretch * 0.111 - use * 0.021 - tuck * 0.29,
        reach(w) + (cellZ - reach(w)) * transfer - stretch * 0.074 + use * 0.142,
      )
      left.root.rotation.set(reload * 0.2 - use * 0.26, sidearm(w) ? -0.11 : 0, reload * 0.16 + use * 0.12)
      left.fingers.rotation.set(use * 0.17 + stretch * 0.095, 0, -use * 0.16)
      right.fingers.rotation.x = -kick * 0.074 + use * 0.03
      if (mission) {
        left.root.position.set(-0.035 + 0.035 * use, -0.006, -0.012 + 0.033 * use)
        left.root.rotation.set(-0.2, -0.18, 0.24)
      }
      right.root.position.set(mission ? 0.065 : 0, mission ? 0.018 : 0, mission ? 0.02 : 0)
      movingCell.position.set(-stretch * 0.034, -stretch * 0.112, -stretch * 0.074)
      movingCell.rotation.x = -stretch * 0.084
      flareGroup.setEnabled(kick > 0.38 && !utility(w))
      flareGroup.position.set(0, 0, tip(w))
      flareGroup.scaling.setAll(0.57 + 0.5 * kick)
      flareGroup.rotation.z = phase * 4
    },
  }
}
export type Rig = ReturnType<typeof firstPerson>
