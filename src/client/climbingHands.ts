import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { clamp, mix, wallDistance, type Level } from '../shared/level.ts'
import { climbPhase } from '../shared/climb.ts'
import { slideWeight } from '../shared/slide.ts'
import { gaitPhase } from '../shared/pace.ts'
import { eye, speed, type Player } from '../shared/rules.ts'
import type { Art } from './art.ts'
import { Shape, type Paint } from './rigGeometry.ts'
import { surface as s } from './rigSurface.ts'

const guard: Paint = ['#434a47', s.polymer],
  hide: Paint = ['#756d60', s.leather],
  dark: Paint = ['#363d3a', s.knit]
const yarn: Paint = ['#a19880', s.seam],
  canvas: Paint = ['#6e7466', s.twill]

function glove(a: Art, side: number, curled = false) {
  const wrist = a.group(),
    g = new Shape(),
    arm = new Shape()
  g.sweep(
    [
      [0, 0, -0.047, 0.043, 0.032],
      [0, 0, -0.02, 0.041, 0.027],
      [0, 0, 0.02, 0.049, 0.026],
      [0, 0, 0.072, 0.052, 0.024],
      [0, -0.002, 0.097, 0.046, 0.018],
    ],
    hide,
    20,
  )
  g.sweep(
    [
      [0, 0.021, -0.012, 0.033, 0.009],
      [0, 0.022, 0.02, 0.042, 0.012],
      [0, 0.022, 0.065, 0.046, 0.011],
      [0, 0.018, 0.08, 0.043, 0.009],
    ],
    dark,
    16,
    [1, 0, 0],
    0.7,
  )
  for (const sig of [-1, 1])
    g.line([sig * 0.026, 0.03, 0.003], [sig * 0.032, 0.029, 0.062], 0.0013, yarn, 0.001, 6)
  g.sweep(
    [
      [0, 0, -0.052, 0.048, 0.037],
      [0, 0, -0.018, 0.046, 0.034],
    ],
    ['#4a514b', s.web],
    16,
  )
  g.block([side * 0.007, 0.035, -0.035], 0.049, 0.008, 0.026, ['#c8b99a', s.glove], 0.004)
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.024 * side,
      r = [0.013, 0.014, 0.013, 0.011][i],
      end = [0.181, 0.195, 0.186, 0.158][i]
    if (curled) {
      const tip = 0.111 + (end - 0.176) * 0.45
      const x1 = x * 1.04
      const tuck = [0.955, 1, 1.08, 1.17][i]
      const leather: Paint = i % 2 ? hide : ['#685e53', s.leather]
      g.sweep(
        [
          [x, 0, 0.066, r * 1.12, r * 1.1],
          [x1, 0.001, 0.091, r, r * 1.22],
          [x1, -0.005, tip, r, r * 1.23],
          [x1, -0.016, tip + 0.013, r * 1.02, r * 1.12],
          [x1, -0.034, tip + 0.012 / tuck, r * 0.98, r],
          [x1, -0.05, tip + 0.004, r * 0.96, r],
          [x1, -0.052, tip - 0.013 * tuck, r * 0.93, r * 0.9],
          [x * 0.88, -0.041, tip - 0.026 * tuck, r * 0.78, r * 0.78],
          [x * 0.86, -0.038, tip - 0.028 * tuck, r * 0.46, r * 0.51],
        ],
        leather,
        14,
      )
      g.ell([x, 0.021, 0.071], r * 0.95, r, r * 1.43, guard, 12)
      g.ell([x1, -0.009, tip + 0.02], r * 0.97, r * 0.96, 0.006, dark, 12)
      for (const row of [-0.03, -0.025])
        g.line(
          [x1 - r * 0.71, row, tip + 0.021],
          [x1 + r * 0.71, row, tip + 0.021],
          0.00082,
          yarn,
          0.00083,
          6,
        )
      continue
    }
    g.sweep(
      [
        [x, -0.001, 0.079, r * 1.14, r * 1.36],
        [x * 1.05, 0.001, 0.105, r, r * 1.23],
        [x * 1.19, 0.003, end - 0.042, r, r * 1.12],
        [x * 1.38, -0.004, end - 0.019, r * 0.9, r],
        [x * 1.47, -0.011, end - 0.006, r * 0.84, r * 0.9],
        [x * 1.49, -0.012, end, r * 0.51, r * 0.6],
      ],
      hide,
      12,
    )
    g.ell([x, 0.021, 0.071], r * 0.95, r, r * 1.43, guard, 12)
    g.ell([x * 1.13, 0.012, end - 0.049], r * 0.89, 0.009, 0.017, dark, 10)
    g.line(
      [x * 1.19 - 0.009, 0.013, end - 0.033],
      [x * 1.19 + 0.009, 0.013, end - 0.033],
      0.001,
      yarn,
      0.001,
      6,
    )
  }
  if (curled) {
    g.sweep(
      [
        [-side * 0.024, -0.006, 0.013, 0.024, 0.021],
        [-side * 0.045, -0.012, 0.037, 0.023, 0.02],
        [-side * 0.057, -0.021, 0.067, 0.017, 0.017],
        [-side * 0.057, -0.039, 0.091, 0.016, 0.014],
        [-side * 0.038, -0.057, 0.106, 0.015, 0.013],
        [-side * 0.016, -0.062, 0.108, 0.011, 0.01],
      ],
      hide,
      16,
    )
    g.line([-side * 0.068, -0.021, 0.054], [-side * 0.067, -0.036, 0.084], 0.003, dark, 0.004, 9)
    g.line([-0.035, 0.027, 0.049], [0.035, 0.027, 0.049], 0.002, yarn, 0.0018, 9)
  } else
    g.sweep(
      [
        [-side * 0.025, -0.006, 0.013, 0.024, 0.023],
        [-side * 0.046, -0.007, 0.033, 0.024, 0.021],
        [-side * 0.067, -0.01, 0.064, 0.018, 0.016],
        [-side * 0.084, -0.012, 0.085, 0.014, 0.015],
        [-side * 0.087, -0.013, 0.093, 0.009, 0.011],
      ],
      hide,
      14,
    )
  const hand = g.mesh('climbing glove', a.scene, wrist)
  arm.sweep(
    [
      [0, 0, 0.019, 0.039, 0.03],
      [0, 0, 0.058, 0.058, 0.048],
      [0, 0, 0.08, 0.058, 0.052],
      [0, 0, 0.1, 0.049, 0.048],
      [0, 0, 0.14, 0.065, 0.057],
      [0, 0, 0.19, 0.061, 0.065],
      [0, 0, 0.26, 0.074, 0.069],
      [0, 0, 0.39, 0.082, 0.081],
    ],
    canvas,
    20,
  )
  arm.sweep(
    [
      [0, 0, 0.004, 0.046, 0.032],
      [0, 0, 0.056, 0.051, 0.05],
    ],
    dark,
    14,
  )
  const sleeve = arm.mesh('climbing sleeve', a.scene, wrist)
  hand.receiveShadows = sleeve.receiveShadows = true
  const shade = CreateGround('palm contact', { width: 0.23, height: 0.23 }, a.scene)
  const contact = a.texture('hand shadow', 96, (ctx, n) => {
    const glow = ctx.createRadialGradient(n / 2, n * 0.52, 0, n / 2, n * 0.52, n / 2)
    glow.addColorStop(0, 'rgba(24,16,13,0.84)')
    glow.addColorStop(0.55, 'rgba(25,19,15,0.52)')
    glow.addColorStop(1, 'rgba(21,19,17,0)')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, n, n)
  })
  contact.diffuseTexture!.hasAlpha = true
  contact.disableLighting = true
  contact.useAlphaFromDiffuseTexture = true
  shade.material = contact
  shade.isPickable = false
  shade.setEnabled(false)
  return { wrist, sleeve, side, shade }
}

// Hands are in the same world layer as the ledge. Keep the palm over a
// fixed spot, then peel it away as the camera travels past it.
export function climbingHands(a: Art) {
  const pair = [glove(a, -1), glove(a, 1)]
  const forward = new Vector3(0, 0, 1)
  for (const { wrist } of pair) wrist.setEnabled(false)
  type Arm = ReturnType<typeof glove>
  let relaxed: Arm[] | undefined
  const arm = new Vector3(),
    local = new Vector3()
  function alignSleeve(wrist: Arm['wrist'], sleeve: Arm['sleeve'], x: number, y: number, z: number) {
    arm.set(x, y, z).subtractInPlace(wrist.position)
    sleeve.scaling.z = arm.length() / 0.39
    arm.normalize().rotateByQuaternionToRef(Quaternion.FromEulerVector(wrist.rotation).conjugate(), local)
    Quaternion.FromUnitVectorsToRef(forward, local, (sleeve.rotationQuaternion ??= Quaternion.Identity()))
  }
  return (p: Player, course?: Level, facing = p.yaw) => {
    const climb = p.climb
    if (course && !climb && !p.ladder && p.hp) {
      const eyes = eye(p)
      const motion = clamp(speed(p) / 5, 0, 1),
        skidding = slideWeight(p)
      const phase = gaitPhase(p.pace)
      const s = Math.sin(facing),
        c = Math.cos(facing)
      for (const { wrist, shade } of pair) {
        wrist.setEnabled(false)
        shade.setEnabled(false)
      }
      relaxed ??= [glove(a, -1, true), glove(a, 1, true)]
      for (const { wrist, sleeve, side, shade } of relaxed) {
        const swing = side * Math.sin(phase) * motion * (1 - skidding)
        const aside = side * (0.244 - 0.016 * swing + 0.105 * skidding)
        const forwardOffset = 0.13 + 0.067 * motion + 0.151 * swing + 0.04 * skidding
        const height = eyes.y - 0.65 + 0.191 * motion + 0.156 * swing - 0.13 * skidding
        // Leave the fingertips outside the same level solids as the player.
        const near = wallDistance(
          course,
          { x: eyes.x + c * aside, y: height, z: eyes.z - s * aside },
          { x: s, y: 0, z: c },
          0.08,
        )
        const reach = clamp(Math.min(forwardOffset, near - 0.255), -0.062, forwardOffset)
        const retract = Math.max(0, forwardOffset - reach)
        wrist.setEnabled(true)
        shade.setEnabled(false)
        wrist.position.set(
          eyes.x + c * aside + s * reach,
          height - 0.26 * retract,
          eyes.z - s * aside + c * reach,
        )
        wrist.rotation.set(
          0.79 - 0.82 * motion - 0.36 * swing + 0.72 * skidding + retract,
          facing - side * (0.16 + 0.153 * motion),
          -side * (0.732 - 0.39 * skidding),
        )
        alignSleeve(
          wrist,
          sleeve,
          eyes.x + c * side * 0.269 + s * (reach * 0.38 - 0.155),
          eyes.y - 0.516 - 0.048 * motion,
          eyes.z - s * side * 0.269 + c * (reach * 0.38 - 0.155),
        )
      }
      return 0
    }
    if (relaxed) for (const { wrist } of relaxed) wrist.setEnabled(false)
    if (p.ladder && p.hp && course?.ladders) {
      const l = course.ladders[p.ladder.index]
      const e = eye(p)
      for (const { wrist, sleeve, side, shade } of pair) {
        // Stagger reaches by one rung. Each planted palm stays on its rung.
        const stride = (p.y + 1.22) / 0.72 + (side > 0 ? 0.5 : 0)
        const phase = stride - Math.floor(stride)
        const t = clamp((phase - 0.47) / 0.53, 0, 1)
        const step = Math.floor(stride) + t * t * (3 - 2 * t)
        const rung = 0.31 + 0.72 * (step - (side > 0 ? 0.5 : 0))
        const grip = l.dir * side
        shade.setEnabled(false)
        wrist.setEnabled(p.y < l.top - 0.08)
        wrist.position.set(
          l.x + grip * 0.255,
          Math.min(l.top + 0.69, rung),
          l.z - l.dir * (0.247 + 0.09 * Math.sin(t * Math.PI)),
        )
        wrist.rotation.set(-0.35, l.dir > 0 ? 0 : Math.PI, -side * 0.48)
        alignSleeve(wrist, sleeve, e.x + grip * 0.27, e.y - 0.47, e.z - l.dir * 0.15)
      }
      return 0
    }
    if (!climb || !p.hp) {
      for (const { wrist, shade } of pair) {
        wrist.setEnabled(false)
        shade.setEnabled(false)
      }
      return 0
    }
    const t = climbPhase(climb)
    const yaw = Math.atan2(climb.dx, climb.dz),
      s = Math.sin(yaw),
      c = Math.cos(yaw)
    const eyes = eye(p)
    for (const { wrist, sleeve, side, shade } of pair) {
      const beat = t + side * 0.016
      const grip = clamp(Math.min(beat / 0.145, (0.53 - beat) / 0.23), 0, 1)
      wrist.setEnabled(grip > 0)
      // Keep the forearms outside the leading knee on a running mount.
      const off = (climb.carry ? 0.256 : 0.185) * side
      const reach = Math.hypot(climb.dx, climb.dz) - 0.538
      const atX = climb.x + s * reach + c * off,
        atZ = climb.z + c * reach - s * off
      shade.setEnabled(grip > 0.63)
      shade.visibility = clamp((grip - 0.63) * 2.7, 0, 1)
      shade.position.set(atX + s * 0.137, climb.y + climb.rise + 0.006, atZ + c * 0.137)
      wrist.position.set(
        mix(eyes.x + s * 0.26 + c * off, atX, grip),
        mix(eyes.y - 0.76, climb.y + climb.rise + 0.03, grip) + 0.084 * Math.sin(grip * Math.PI),
        mix(eyes.z + c * 0.26 - s * off, atZ, grip),
      )
      wrist.rotation.set((1 - grip) * -0.43, yaw + side * 0.087, side * (1 - grip) * 0.21)
      alignSleeve(
        wrist,
        sleeve,
        eyes.x + c * side * (climb.carry ? 0.368 : 0.285) - s * 0.07,
        eyes.y - 0.47,
        eyes.z - s * side * (climb.carry ? 0.368 : 0.285) - c * 0.07,
      )
    }
    return Math.sin(t * Math.PI)
  }
}
