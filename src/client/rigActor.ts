import { Bone } from '@babylonjs/core/Bones/bone'
import { Skeleton } from '@babylonjs/core/Bones/skeleton'
import { Matrix, Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector'
import { BoundingInfo } from '@babylonjs/core/Culling/boundingInfo'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Scene } from '@babylonjs/core/scene'
import { clamp, type Level } from '../shared/level.ts'
import { climbPhase } from '../shared/climb.ts'
import { slideWeight } from '../shared/slide.ts'
import { Stride } from './stride.ts'
import { bend, slideBoot, thighLength, shinLength, ankleHeight } from './legs.ts'
import {
  raceBib,
  faceTrim,
  helmetTrim,
  stitchSleeve,
  legPocket,
  padTrim,
  walkingBoot,
  shinStraps,
} from './tailoring.ts'
import { puppet } from './puppet.ts'
import type { Push } from './fall.ts'
import { Spring } from './camera.ts'
import { Art } from './art.ts'
import { gear, speed, type Player } from '../shared/rules.ts'
import { Shape, type Paint, type P } from './rigGeometry.ts'
import { PassMotion } from './passMotion.ts'
import { clasp, credential, workJacket, workGlove } from './workJacket.ts'
import { blink, lidOrigin, printWorker, workerHat } from './workerHead.ts'
import { prepareStaff, surface as s } from './rigSurface.ts'
import { buildItem, buildCell, sidearm, utility } from './rigEquipment.ts'

const nylon: Paint = ['#494b43', s.web],
  black: Paint = ['#343a39', s.polymer],
  metal: Paint = ['#818780', s.alloy]
const pad: Paint = ['#555950', s.polymer],
  thread: Paint = ['#a39c81', s.seam],
  glove: Paint = ['#625f50', s.leather]
const skinTones = ['#cf9e7e', '#a97d63', '#ce9672', '#b58c70', '#9d735d']
const uniforms = [
  ['#526d7c', '#6d7980', '#536c71', '#637786', '#526570'],
  ['#98826a', '#9a7958', '#997963', '#84785f', '#937a5f'],
]
const heldMeshes = new WeakMap<Scene, Map<number, Mesh>>()
const bodyTemplates = new WeakMap<Scene, Map<string, Mesh>>()

export function remoteItem(a: Art, w: number, parent: TransformNode, detailed = false) {
  let map = heldMeshes.get(a.scene)
  if (!map) {
    map = new Map()
    heldMeshes.set(a.scene, map)
  }
  const key = detailed ? w + 100 : w
  let source = map.get(key)
  if (!source) {
    const g = new Shape()
    g.lod = !detailed
    buildItem(g, w)
    buildCell(g, w)
    source = g.mesh('equipment source ' + w, a.scene, parent)
    source.parent = null
    source.setEnabled(false)
    map.set(key, source)
  }
  const mesh = source.clone('held ' + w, parent, true)
  mesh.setEnabled(true)
  mesh.position.set(-0.002, 0.087, 0.007)
  return mesh
}

type Joint = { index: number; pos: P; node: TransformNode; bone: Bone }

export function operator(
  a: Art,
  side: number,
  skin: number,
  civil = false,
  level?: Level,
  quality = 2,
  local = false,
  runner = false,
) {
  skin = Math.max(0, Math.min(4, Math.trunc(skin) || 0))
  const root = a.group(),
    skeleton = new Skeleton('printworks figure', '', a.scene)
  const joint = (name: string, parent: Joint | null, point: P): Joint => {
    const node = a.group(parent?.node ?? root, ...point)
    node.name = name
    const index = skeleton.bones.length
    const bone = new Bone(name, skeleton, parent?.bone ?? null, Matrix.Translation(...point))
    bone.linkTransformNode(node)
    return { node, bone, index, pos: point.map((v, i) => v + (parent?.pos[i] ?? 0)) as P }
  }
  const hips = joint('pelvis', null, [0, 0.868, 0]),
    chest = joint('chest', hips, [0, 0.11, 0])
  const head = joint('head', chest, [0, 0.506, 0.012]),
    helmet = joint('protective shell', head, [0, 0.2, -0.001])
  const carrier = joint('protective vest', chest, [0, 0.27, 0])
  const limbs = [-1, 1].map((sign) => {
    const hip = joint('thigh ' + sign, hips, [sign * 0.108, -0.004, 0])
    const knee = joint('knee ' + sign, hip, [0, -thighLength, 0])
    const cap = joint('knee pad ' + sign, hip, [0, -thighLength, 0])
    const foot = joint('ankle ' + sign, knee, [0, -shinLength, 0])
    const upper = joint('shoulder ' + sign, chest, [sign * 0.198, 0.413, 0])
    const elbowP: P =
      civil || runner
        ? [sign * 0.048, -0.247, 0.018]
        : sign === 1
          ? [0.053, -0.213, 0.052]
          : [0.024, -0.191, 0.12]
    const wristP: P =
      civil || runner
        ? [-sign * 0.016, -0.228, 0.044]
        : sign === 1
          ? [-0.147, 0.091, 0.133]
          : [0.22, 0.056, 0.234]
    const lower = joint('elbow ' + sign, upper, elbowP),
      hand = joint('wrist ' + sign, lower, wristP)
    return { sign, hip, knee, cap, foot, upper, lower, hand, elbowP, wristP }
  })
  const lids = civil ? joint('eyelids', head, lidOrigin) : undefined
  const pass = civil ? joint('staff pass', chest, clasp) : undefined
  const pendulum = civil ? new PassMotion() : undefined
  if (civil) prepareStaff(a.scene)
  const cloth: Paint = [civil ? (skin ? '#486171' : '#af793c') : uniforms[Number(!!side)][skin], s.twill]
  const vest: Paint = [civil ? '#e7be68' : side ? '#706852' : '#495d65', s.twill]
  const trousers: Paint = [civil ? '#687477' : side ? '#756c59' : '#4c6069', s.twill]
  const accent: Paint = [civil ? (skin ? '#f68e32' : '#efe178') : side ? '#dc8c49' : '#7ec0d0', s.tape]
  const face: Paint = civil ? [skinTones[skin], s.polymer] : ['#31373b', s.knit]
  const hood = !runner && ((!side && skin === 2) || (!!side && skin === 1))
  const scarf = (!side && skin === 3) || (!!side && skin === 0)
  const headphones = (!side && skin === 0) || (!!side && skin === 3)
  const cap = (!side && skin === 1) || (!!side && skin === 4) || civil
  const backpack = !runner && ((!side && skin === 4) || (!!side && skin === 2))
  function bodyGeometry(lod: boolean) {
    const g = new Shape()
    g.skinned = true
    g.lod = lod
    const bind = (j: Joint) => g.bind(j.index, j.pos)
    bind(hips)
    g.sweep(
      [
        [0, -0.125, -0.018, 0.132, 0.096],
        [0, -0.091, -0.019, 0.172, 0.12],
        [0, -0.013, -0.009, 0.176, 0.126],
        [0, 0.076, 0, 0.151, 0.113],
      ],
      trousers,
      18,
      [1, 0, 0],
      0.85,
    )
    g.sweep(
      [
        [0, 0.018, -0.003, 0.175, 0.128],
        [0, 0.06, -0.002, 0.169, 0.125],
      ],
      nylon,
      18,
      [1, 0, 0],
      0.73,
    )
    g.block([0, 0.039, 0.127], 0.072, 0.043, 0.018, metal)
    // The camera is at eye height. Only the trousers and boots belong in
    // this pass. A complete low-detail mesh casts the same animated shadow.
    if (local && !lod) {
      // Continue the waist up to the lower edge of the view. The camera
      // can look down the front without intersecting the head and arms.
      g.sweep(
        [
          [0, 0.041, 0, 0.149, 0.104],
          [0, 0.078, -0.01, 0.174, 0.119],
          [0, 0.124, -0.036, 0.159, 0.123],
          [0, 0.216, -0.085, 0.178, 0.136],
          [0, 0.36, -0.16, 0.192, 0.144],
          [0, 0.465, -0.199, 0.225, 0.126],
        ],
        vest,
        22,
        [1, 0, 0],
        0.81,
      )
      return finish(g, lod)
    }
    bind(chest)
    g.sweep(
      [
        [0, -0.066, -0.009, 0.151, 0.109],
        [0, 0.018, -0.006, 0.163, 0.119],
        [0, 0.12, -0.008, 0.166, 0.13],
        [0, 0.225, -0.012, 0.194, 0.143],
        [0, 0.33, -0.011, 0.209, 0.144],
        [0, 0.393, -0.01, 0.213, 0.129],
        [0, 0.453, -0.009, 0.159, 0.103],
        [0, 0.494, -0.012, 0.099, 0.085],
      ],
      cloth,
      20,
      [1, 0, 0],
      0.87,
    )
    g.sweep(
      [
        [0, 0.424, -0.004, 0.146, 0.1],
        [0, 0.463, -0.006, 0.122, 0.11],
        [0, 0.49, -0.007, 0.102, 0.093],
      ],
      civil ? ['#363d40', s.knit] : scarf || hood ? vest : nylon,
      16,
    )
    if (civil) {
      workJacket(g, skin, cloth, accent)
      if (!lod && pass) {
        bind(pass)
        credential(g)
        bind(chest)
      }
    } else {
      if (!lod) {
        g.sweep(
          [
            [0, 0.054, 0.009, 0.176, 0.136],
            [0, 0.089, 0.009, 0.181, 0.142],
            [0, 0.212, 0.009, 0.203, 0.151],
            [0, 0.323, 0.012, 0.196, 0.146],
            [0, 0.383, 0.01, 0.144, 0.123],
          ],
          vest,
          20,
          [1, 0, 0],
          0.65,
        )
        for (let row = 0; row < 4; row++) g.block([0, 0.112 + row * 0.046, 0.16], 0.284, 0.026, 0.008, nylon)
        for (const sign of [-1, 1]) {
          g.block([sign * 0.128, 0.268, 0.147], 0.052, 0.137, 0.018, black)
          g.block([sign * 0.128, 0.275, 0.16], 0.037, 0.134, 0.019, vest)
          g.block([sign * 0.128, 0.294, 0.168], 0.041, 0.024, 0.016, metal)
          g.block([sign * 0.128, 0.298, 0.181], 0.027, 0.01, 0.01, nylon)
          g.block([sign * 0.14, 0.069, 0.096], 0.074, 0.12, 0.099, black)
          g.block([sign * 0.14, 0.074, 0.11], 0.069, 0.107, 0.099, vest)
          g.block([sign * 0.14, 0.115, 0.149], 0.075, 0.034, 0.028, nylon)
        }
        g.block([-0.016, 0.304, 0.16], 0.119, 0.057, 0.015, ['#decab2', s.stamp])
        g.block([0.081, 0.323, 0.153], 0.045, 0.019, 0.016, accent)
      }
      // The service harness and unit patches remain visible without purchased armor.
      for (const sign of [-1, 1]) {
        g.sweep(
          [
            [sign * 0.119, 0.047, 0.085, 0.023, 0.032],
            [sign * 0.128, 0.22, 0.102, 0.024, 0.036],
            [sign * 0.138, 0.387, 0.081, 0.027, 0.039],
            [sign * 0.125, 0.438, 0.002, 0.025, 0.042],
            [sign * 0.133, 0.392, -0.085, 0.024, 0.035],
            [sign * 0.12, 0.063, -0.09, 0.025, 0.032],
          ],
          nylon,
          10,
        )
        g.block([sign * 0.145, 0.276, 0.127], 0.05, 0.049, 0.016, metal)
      }
      g.block([0.082, 0.284, 0.138], 0.079, 0.044, 0.014, ['#dbd5b9', s.stamp])
      if (backpack)
        g.sweep(
          [
            [0, 0.031, -0.108, 0.109, 0.068],
            [0, 0.064, -0.137, 0.145, 0.081],
            [0, 0.311, -0.145, 0.136, 0.084],
            [0, 0.385, -0.107, 0.11, 0.058],
          ],
          vest,
          14,
          [1, 0, 0],
          0.69,
        )
      if (scarf)
        g.sweep(
          [
            [0, 0.348, 0.005, 0.151, 0.133],
            [0, 0.4, 0.009, 0.155, 0.132],
            [0, 0.458, 0, 0.13, 0.115],
            [0, 0.509, 0.007, 0.095, 0.105],
          ],
          vest,
          16,
        )
      if (headphones) {
        g.block([-0.132, 0.283, -0.117], 0.061, 0.14, 0.059, black)
        g.line([-0.149, 0.337, -0.133], [-0.153, 0.498, -0.141], 0.006, black)
      }
    }
    if (!civil) {
      if (cap) {
        // Sling bag hanging against one hip, with a strap crossing the jacket.
        g.sweep(
          [
            [-0.144, 0.422, 0.045, 0.02, 0.025],
            [-0.077, 0.324, 0.129, 0.026, 0.014],
            [0.031, 0.221, 0.143, 0.025, 0.013],
            [0.126, 0.12, 0.099, 0.025, 0.022],
            [0.177, 0.023, 0.052, 0.023, 0.03],
          ],
          nylon,
          9,
        )
        g.sweep(
          [
            [0.153, -0.088, 0.041, 0.046, 0.069],
            [0.169, -0.062, 0.046, 0.059, 0.079],
            [0.178, 0.029, 0.045, 0.057, 0.082],
            [0.168, 0.059, 0.04, 0.05, 0.077],
          ],
          vest,
          12,
          [1, 0, 0],
          0.6,
        )
      }
      if (hood) {
        // A gathered shell folds over the carrier and drapes onto the upper back.
        g.sweep(
          [
            [0, 0.172, -0.113, 0.113, 0.048],
            [0, 0.24, -0.116, 0.152, 0.069],
            [0, 0.333, -0.091, 0.184, 0.073],
            [0, 0.424, -0.061, 0.144, 0.082],
          ],
          cloth,
          16,
        )
        g.sweep(
          [
            [-0.102, 0.425, 0.016, 0.018, 0.022],
            [-0.091, 0.39, 0.082, 0.022, 0.021],
            [-0.062, 0.36, 0.115, 0.023, 0.016],
            [0.012, 0.345, 0.136, 0.022, 0.013],
            [0.094, 0.364, 0.099, 0.02, 0.018],
          ],
          vest,
          12,
        )
      }
      if (backpack) {
        g.sweep(
          [
            [-0.139, 0.28, -0.158, 0.048, 0.045],
            [-0.111, 0.29, -0.166, 0.053, 0.052],
            [0.115, 0.29, -0.166, 0.052, 0.052],
            [0.147, 0.282, -0.156, 0.042, 0.043],
          ],
          cloth,
          12,
          [0, 1, 0],
        )
        for (const sig of [-1, 1])
          g.line([sig * 0.081, 0.245, -0.192], [sig * 0.083, 0.33, -0.184], 0.009, nylon)
      }
    }
    if (!civil && !lod) {
      for (const sig of [-1, 1]) {
        g.ell([sig * 0.064, 0.394, 0.071], 0.052, 0.064, 0.043, nylon)
        g.line([sig * 0.101, 0.355, 0.143], [sig * 0.107, 0.45, 0.089], 0.016, vest, 0.014, 9)
      }
    }
    if (runner) raceBib(g)
    bind(carrier)
    g.sweep(
      [
        [0, -0.18, 0.002, 0.156, 0.121],
        [0, -0.155, 0.003, 0.18, 0.145],
        [0, 0.049, 0, 0.197, 0.159],
        [0, 0.104, 0, 0.173, 0.147],
        [0, 0.144, -0.005, 0.12, 0.128],
      ],
      vest,
      16,
      [1, 0, 0],
      0.72,
    )
    for (const sig of [-1, 1])
      g.sweep(
        [
          [sig * 0.134, 0.064, 0, 0.028, 0.138],
          [sig * 0.138, 0.144, -0.005, 0.026, 0.13],
          [sig * 0.129, 0.166, -0.012, 0.024, 0.078],
        ],
        nylon,
        12,
      )
    if (!lod) for (let j = 0; j < 3; j++) g.block([0, -0.061 + j * 0.031, 0.157], 0.29, 0.014, 0.009, nylon)
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * 0.088
      g.sweep(
        [
          [x, -0.187, 0.125, 0.037, 0.034],
          [x, -0.176, 0.134, 0.043, 0.039],
          [x, -0.07, 0.139, 0.043, 0.04],
          [x, -0.052, 0.137, 0.039, 0.04],
        ],
        vest,
        10,
        [1, 0, 0],
        0.62,
      )
      g.block([x, -0.075, 0.18], 0.077, 0.036, 0.009, nylon)
    }
    g.block([-0.024, 0.04, 0.157], 0.122, 0.046, 0.008, ['#d5d4bd', s.stamp])
    g.block([0.09, 0.056, 0.149], 0.055, 0.019, 0.009, accent)
    bind(head)
    g.sweep(
      [
        [0, -0.034, -0.009, 0.077, 0.077],
        [0, 0.001, -0.004, civil ? 0.064 : 0.079, civil ? 0.063 : 0.077],
        [0, 0.085, 0, civil ? 0.059 : 0.073, civil ? 0.063 : 0.075],
      ],
      scarf ? nylon : face,
      16,
    )
    if (civil) {
      printWorker(g, skin, lids!.index)
      workerHat(g, skin, cloth, accent)
    } else {
      // Jaw, cheekbone, brow and temples have different cross sections.
      g.sweep(
        [
          [0, 0.035, 0.021, 0.065, 0.069],
          [0, 0.059, 0.022, 0.087, 0.09],
          [0, 0.103, 0.015, 0.099, 0.11],
          [0, 0.148, 0.014, 0.11, 0.116],
          [0, 0.203, 0.005, 0.112, 0.112],
          [0, 0.244, -0.006, 0.108, 0.107],
          [0, 0.272, -0.013, 0.09, 0.089],
          [0, 0.292, -0.014, 0.055, 0.064],
        ],
        face,
        22,
        [1, 0, 0],
        0.91,
      )
      for (const sig of [-1, 1]) {
        g.ell([sig * 0.106, 0.148, -0.004], 0.017, 0.037, 0.023, face)
      }
      g.sweep(
        [
          [0, 0.039, 0.02, 0.069, 0.073],
          [0, 0.057, 0.024, 0.092, 0.093],
          [0, 0.104, 0.024, 0.103, 0.114],
          [0, 0.123, 0.016, 0.105, 0.113],
        ],
        scarf ? vest : nylon,
        18,
      )
    }
    if (!civil && hood) {
      g.sweep(
        [
          [0, 0.03, -0.038, 0.106, 0.083],
          [0, 0.095, -0.043, 0.125, 0.103],
          [0, 0.18, -0.045, 0.13, 0.103],
          [0, 0.238, -0.043, 0.117, 0.099],
          [0, 0.28, -0.036, 0.103, 0.093],
          [0, 0.296, -0.03, 0.065, 0.069],
        ],
        cloth,
        18,
      )
    } else if (!civil) {
      g.sweep(
        [
          [0, 0.202, 0.001, 0.117, 0.131],
          [0, 0.221, 0.001, 0.121, 0.129],
          [0, 0.263, -0.015, 0.108, 0.107],
          [0, 0.284, -0.014, 0.086, 0.084],
          [0, 0.298, -0.016, 0.036, 0.036],
        ],
        cap ? cloth : nylon,
        18,
      )
      if (cap)
        g.sweep(
          [
            [0, 0.217, 0.045, 0.089, 0.009],
            [0, 0.213, 0.115, 0.1, 0.009],
            [0, 0.204, 0.155, 0.076, 0.007],
            [0, 0.201, 0.172, 0.041, 0.005],
          ],
          cloth,
          16,
        )
      if (scarf)
        g.sweep(
          [
            [0, 0.201, -0.01, 0.114, 0.117],
            [0, 0.225, -0.008, 0.118, 0.121],
          ],
          accent,
          18,
        )
    }
    if (!civil && (headphones || backpack)) {
      for (const sig of [-1, 1]) {
        g.ell([sig * 0.115, 0.148, -0.012], 0.03, 0.051, 0.038, pad)
        if (!lod) g.line([sig * 0.119, 0.16, -0.02], [sig * 0.104, 0.247, -0.033], 0.009, metal)
      }
      if (headphones)
        g.sweep(
          [
            [-0.123, 0.133, 0, 0.004, 0.004],
            [-0.127, 0.116, 0.061, 0.005, 0.005],
            [-0.058, 0.114, 0.106, 0.006, 0.006],
          ],
          black,
          7,
        )
    }
    if (!civil) {
      const gasket: Paint = ['#212623', s.polymer],
        tint: Paint = [side ? '#fe9c3d' : '#77b3ce', s.lens]
      // Printed face cover wraps over the nose and under the front gasket.
      g.sweep(
        [
          [0, 0.028, 0.018, 0.077, 0.085],
          [0, 0.054, 0.03, 0.095, 0.102],
          [0, 0.098, 0.026, 0.107, 0.116],
          [0, 0.122, 0.021, 0.111, 0.139],
          [0, 0.15, 0.017, 0.108, 0.13],
          [0, 0.159, 0.012, 0.097, 0.118],
        ],
        ['#303839', s.knit],
        20,
      )
      for (const sig of [-1, 1]) {
        g.sweep(
          [
            [sig * 0.012, 0.17, 0.138, 0.032, 0.015],
            [sig * 0.048, 0.171, 0.128, 0.043, 0.025],
            [sig * 0.086, 0.174, 0.104, 0.04, 0.021],
            [sig * 0.113, 0.175, 0.064, 0.03, 0.014],
            [sig * 0.119, 0.176, 0.022, 0.023, 0.009],
          ],
          gasket,
          12,
          [0, 1, 0],
          0.74,
        )
        g.sweep(
          [
            [sig * 0.013, 0.172, 0.149, 0.026, 0.012],
            [sig * 0.048, 0.174, 0.141, 0.035, 0.019],
            [sig * 0.087, 0.175, 0.119, 0.03, 0.014],
            [sig * 0.103, 0.176, 0.093, 0.02, 0.008],
          ],
          tint,
          16,
          [0, 1, 0],
          0.7,
        )
        g.line([sig * 0.115, 0.178, 0.065], [sig * 0.113, 0.183, -0.052], 0.016, nylon, 0.014, 9)
        if (!lod) {
          g.line(
            [sig * 0.019, 0.188, 0.161],
            [sig * 0.06, 0.195, 0.154],
            0.0034,
            ['#ece7c7', s.lens],
            0.0013,
            6,
          )
          g.line(
            [sig * 0.064, 0.196, 0.14],
            [sig * 0.09, 0.194, 0.118],
            0.0019,
            ['#afc4cc', s.lens],
            0.0011,
            6,
          )
          g.line([sig * 0.079, 0.124, 0.109], [sig * 0.059, 0.066, 0.116], 0.0026, nylon, 0.002, 5)
          for (let index = 0; index < 4; index++) {
            const offset = 0.012 + index * 0.009
            g.line(
              [sig * offset, 0.107, 0.146 - index * 0.002],
              [sig * (offset + 0.004), 0.091, 0.143 - index * 0.002],
              0.002,
              gasket,
              0.002,
              6,
            )
          }
        }
      }
      g.block([0, 0.181, 0.15], 0.026, 0.03, 0.009, gasket)
      if (!lod) {
        g.line([-0.054, 0.117, 0.144], [0.054, 0.117, 0.144], 0.0032, nylon)
        g.line([-0.041, 0.099, 0.141], [0.041, 0.099, 0.141], 0.002, nylon)
        // Textile side covers keep the band contiguous for every silhouette.
        for (const sig of [-1, 1]) {
          g.ell([sig * 0.111, 0.127, -0.003], 0.025, 0.05, 0.043, black)
          g.ell([sig * 0.128, 0.131, -0.005], 0.014, 0.042, 0.034, vest)
          g.block([sig * 0.14, 0.131, -0.005], 0.008, 0.023, 0.047, nylon)
          g.line([sig * 0.126, 0.14, 0.015], [sig * 0.117, 0.204, 0.014], 0.006, metal)
          g.line([sig * 0.103, 0.114, 0.052], [sig * 0.071, 0.058, 0.094], 0.009, nylon)
        }
      }
      g.sweep(
        [
          [0, 0.001, -0.014, 0.109, 0.103],
          [0, 0.042, -0.015, 0.116, 0.106],
          [0, 0.071, -0.011, 0.111, 0.107],
        ],
        nylon,
        16,
      )
    }
    if (!civil && !lod) faceTrim(g, accent)
    if (runner) {
      g.sweep(
        [
          [0, 0.193, -0.006, 0.12, 0.124],
          [0, 0.212, -0.01, 0.122, 0.125],
          [0, 0.247, -0.016, 0.112, 0.12],
          [0, 0.283, -0.018, 0.092, 0.096],
          [0, 0.309, -0.016, 0.041, 0.046],
          [0, 0.313, -0.014, 0.016, 0.018],
        ],
        nylon,
        22,
      )
      g.sweep(
        [
          [0, 0.194, -0.008, 0.123, 0.127],
          [0, 0.206, -0.009, 0.124, 0.128],
        ],
        accent,
        22,
      )
      g.ell([0, 0.314, -0.016], 0.015, 0.008, 0.015, nylon)
    }
    bind(helmet)
    if (!civil && !lod) helmetTrim(g, accent)
    g.sweep(
      [
        [0, -0.008, -0.012, 0.123, 0.131],
        [0, 0.017, -0.014, 0.127, 0.135],
        [0, 0.061, -0.017, 0.116, 0.118],
        [0, 0.089, -0.018, 0.092, 0.096],
        [0, 0.104, -0.018, 0.055, 0.062],
        [0, 0.109, -0.017, 0.024, 0.035],
      ],
      side ? vest : pad,
      18,
      [1, 0, 0],
      0.86,
    )
    g.sweep(
      [
        [0, -0.011, -0.01, 0.123, 0.133],
        [0, 0.001, -0.011, 0.127, 0.136],
      ],
      black,
      18,
    )
    for (const sig of [-1, 1]) g.block([sig * 0.122, 0.016, -0.018], 0.014, 0.027, 0.1, nylon)
    g.block([0, 0.017, 0.117], 0.046, 0.043, 0.013, metal)
    if (hood) {
      g.sweep(
        [
          [0, -0.071, -0.068, 0.121, 0.07],
          [0, -0.032, -0.049, 0.135, 0.099],
          [0, 0.034, -0.037, 0.123, 0.114],
          [0, 0.07, -0.03, 0.099, 0.097],
        ],
        cloth,
        16,
      )
    } else if (cap) {
      g.sweep(
        [
          [0, 0.003, 0.065, 0.09, 0.009],
          [0, -0.003, 0.128, 0.116, 0.01],
          [0, -0.01, 0.167, 0.089, 0.009],
          [0, -0.012, 0.177, 0.034, 0.005],
        ],
        pad,
        14,
      )
    } else if (backpack) {
      for (const sig of [-1, 1])
        g.sweep(
          [
            [sig * 0.098, -0.081, -0.047, 0.031, 0.053],
            [sig * 0.107, -0.045, -0.035, 0.037, 0.066],
            [sig * 0.106, 0.013, -0.024, 0.033, 0.071],
          ],
          vest,
          12,
        )
    } else if (headphones) {
      g.block([-0.107, 0.031, 0.038], 0.053, 0.052, 0.082, pad)
      g.line([-0.112, 0.031, 0.072], [-0.112, 0.031, 0.093], 0.017, ['#aebcb1', s.lens], 0.017, 12)
    } else {
      g.sweep(
        [
          [0, -0.018, 0.032, 0.123, 0.083],
          [0, 0.001, 0.038, 0.127, 0.092],
          [0, 0.016, 0.026, 0.123, 0.092],
        ],
        nylon,
        16,
      )
      g.block([0.106, -0.008, 0.076], 0.044, 0.03, 0.04, metal)
    }
    for (const l of limbs) {
      const { sign, elbowP: e, wristP: w } = l
      bind(l.upper)
      g.sweep(
        [
          [0, civil ? 0.038 : 0.021, -0.006, civil ? 0.034 : 0.068, civil ? 0.053 : 0.084],
          [
            sign * (civil ? 0.006 : 0.018),
            civil ? 0.014 : 0.008,
            0,
            civil ? 0.061 : 0.084,
            civil ? 0.074 : 0.093,
          ],
          [
            sign * (civil ? 0.018 : 0.039),
            -0.055,
            civil ? 0.008 : 0.023,
            civil ? 0.073 : 0.085,
            civil ? 0.079 : 0.089,
          ],
          [e[0] * 0.78, e[1] * 0.6, e[2] * 0.63, 0.068, 0.072],
          [e[0], e[1] + 0.027, e[2], 0.062, 0.066],
          [...e, 0.056, 0.056],
        ],
        cloth,
        16,
      )
      g.sweep(
        [
          [e[0] * 0.69, e[1] * 0.44, e[2] * 0.5, 0.077, 0.08],
          [e[0] * 0.78, e[1] * 0.58, e[2] * 0.63, 0.071, 0.074],
        ],
        accent,
        14,
      )
      if (!civil && (backpack || headphones)) g.ell([sign * 0.054, -0.027, -0.004], 0.051, 0.077, 0.085, vest)
      if (!civil && !lod) {
        stitchSleeve(g, sign, e, cloth)
        g.block([sign * 0.116, -0.061, 0.026], 0.014, 0.07, 0.092, nylon)
        g.block([sign * 0.124, -0.058, 0.026], 0.006, 0.052, 0.075, ['#f2e3bf', s.stamp])
        g.line([sign * 0.089, -0.002, 0.073], [sign * 0.103, -0.063, 0.089], 0.0042, thread, 0.0031, 6)
        g.block([sign * 0.041, -0.076, 0.105], 0.081, 0.028, 0.012, accent)
      }
      bind(l.lower)
      g.sweep(
        [
          [0, 0.011, -0.01, 0.056, 0.058],
          [w[0] * 0.1, w[1] * 0.1, w[2] * 0.1, 0.064, 0.069],
          [w[0] * 0.36, w[1] * 0.36, w[2] * 0.36, 0.063, 0.071],
          [w[0] * 0.67, w[1] * 0.67, w[2] * 0.67, 0.054, 0.058],
          [w[0] * 0.72, w[1] * 0.72, w[2] * 0.72, 0.058, 0.06],
          [w[0] * 0.92, w[1] * 0.92, w[2] * 0.92, 0.044, 0.046],
          [...w, 0.041, 0.043],
        ],
        cloth,
        16,
        [0, 1, 0],
      )
      g.sweep(
        [
          [w[0] * 0.84, w[1] * 0.84, w[2] * 0.84, 0.049, 0.051],
          [w[0] * 0.97, w[1] * 0.97, w[2] * 0.97, 0.044, 0.046],
        ],
        nylon,
        12,
        [0, 1, 0],
      )
      bind(l.hand)
      if (civil) workGlove(g, sign, cloth)
      else g.ell([0, -0.003, 0.021], 0.047, 0.048, 0.062, glove)
      if (!lod && !civil)
        for (let i = 0; i < 4; i++)
          g.ell([-sign * 0.018, -0.037 + i * 0.017, 0.053], 0.031, 0.011, 0.029, pad, 8)
    }
    return finish(g, lod)
  }
  function finish(g: Shape, lod: boolean) {
    const bind = (j: Joint) => g.bind(j.index, j.pos)
    for (const l of limbs) {
      const { sign } = l
      bind(l.hip)
      g.sweep(
        [
          [0, 0.031, 0, 0.098, 0.113],
          [sign * 0.005, -0.033, 0.001, 0.109, 0.124],
          [sign * 0.008, -0.108, -0.009, 0.105, 0.118],
          [0, -0.233, 0.002, 0.083, 0.096],
          [0, -0.276, 0.004, 0.087, 0.098],
          [0, -0.337, -0.002, 0.073, 0.081],
          [0, -0.395, 0.004, 0.072, 0.077],
        ],
        trousers,
        16,
      )
      g.sweep(
        [
          [sign * 0.073, -0.123, 0.001, 0.039, 0.059],
          [sign * 0.079, -0.139, 0, 0.04, 0.066],
          [sign * 0.067, -0.237, 0, 0.034, 0.057],
        ],
        vest,
        10,
        [1, 0, 0],
        0.64,
      )
      if (!lod) g.block([sign * 0.111, -0.155, -0.002], 0.012, 0.035, 0.109, nylon)
      if (!civil && !lod) legPocket(g, sign, accent)
      bind(l.knee)
      g.sweep(
        [
          [0, 0.039, -0.002, 0.073, 0.079],
          [0, -0.012, 0.003, 0.08, 0.086],
          [0, -0.081, -0.008, 0.076, 0.077],
          [0, -0.144, -0.021, 0.078, 0.085],
          [0, -0.212, -0.023, 0.074, 0.077],
          [0, -0.274, -0.013, 0.058, 0.062],
          [0, -0.321, -0.004, 0.067, 0.067],
          [0, -0.349, 0, 0.056, 0.058],
        ],
        trousers,
        16,
      )
      if (!civil && lod)
        g.sweep(
          [
            [0, -0.074, 0.042, 0.049, 0.036],
            [0, -0.05, 0.052, 0.065, 0.041],
            [0, 0.011, 0.058, 0.066, 0.044],
            [0, 0.042, 0.045, 0.049, 0.034],
          ],
          pad,
          12,
          [1, 0, 0],
          0.77,
        )
      g.sweep(
        [
          [0, -0.301, -0.004, 0.062, 0.066],
          [0, -0.326, -0.003, 0.067, 0.067],
          [0, -0.389, 0.003, 0.061, 0.072],
          [0, -0.417, 0.003, 0.055, 0.068],
        ],
        ['#534f45', s.leather],
        14,
        [1, 0, 0],
        0.82,
      )
      if (!civil && !lod) {
        shinStraps(g)
        bind(l.cap)
        padTrim(g)
      }
      bind(l.foot)
      g.sweep(
        [
          [0, -0.09, -0.073, 0.052, 0.022],
          [0, -0.082, -0.05, 0.073, 0.034],
          [0, -0.073, 0.029, 0.076, 0.045],
          [0, -0.082, 0.12, 0.074, 0.031],
          [0, -0.087, 0.151, 0.064, 0.025],
          [0, -0.09, 0.166, 0.038, 0.019],
        ],
        black,
        14,
        [1, 0, 0],
        0.65,
      )
      g.sweep(
        [
          [0, -0.054, -0.066, 0.051, 0.032],
          [0, -0.037, -0.043, 0.066, 0.061],
          [0, -0.036, 0.009, 0.067, 0.068],
          [0, -0.045, 0.069, 0.069, 0.048],
          [0, -0.059, 0.118, 0.067, 0.031],
          [0, -0.074, 0.148, 0.048, 0.025],
        ],
        ['#655f52', s.leather],
        14,
        [1, 0, 0],
        0.8,
      )
      if (!lod) walkingBoot(g)
    }
    const source = g.mesh('uniform template', a.scene, root)
    source.parent = null
    source.setEnabled(false)
    return source
  }
  function bodyMesh(lod: boolean) {
    let templates = bodyTemplates.get(a.scene)
    if (!templates) {
      templates = new Map()
      bodyTemplates.set(a.scene, templates)
    }
    const key = [side, skin, Number(civil), Number(runner), Number(lod), Number(local && !lod)].join('-')
    let source = templates.get(key)
    if (!source) {
      source = bodyGeometry(lod)
      templates.set(key, source)
    }
    const mesh = source.clone(lod ? 'operator distance' : 'operator close', root, true)
    mesh.setEnabled(true)
    mesh.skeleton = skeleton
    mesh.numBoneInfluencers = 1
    mesh.layerMask |= 0x10000000
    mesh.setBoundingInfo(new BoundingInfo(new Vector3(-1.25, -1.18, -1.3), new Vector3(1.25, 1.86, 1.3)))
    return mesh
  }
  const near = bodyMesh(false),
    far = bodyMesh(true)
  if (local) {
    near.name = 'own legs'
    far.name = 'own shadow'
    far.layerMask = 0x20000000
  }
  far.setEnabled(local && quality > 0)
  const shadowMat = a.mat('rig-contact')
  const firstContact = !shadowMat.diffuseTexture
  if (!shadowMat.diffuseTexture) {
    const mat = a.texture('rig-contact-gradient', 64, (c, size) => {
      const gradient = c.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2 - 2)
      gradient.addColorStop(0, 'rgba(24,22,18,.42)')
      gradient.addColorStop(0.52, 'rgba(26,23,20,.23)')
      gradient.addColorStop(1, 'rgba(28,26,23,0)')
      c.fillStyle = gradient
      c.fillRect(0, 0, size, size)
    })
    mat.diffuseTexture!.hasAlpha = true
    shadowMat.diffuseTexture = mat.diffuseTexture
    shadowMat.useAlphaFromDiffuseTexture = true
    shadowMat.disableLighting = true
    shadowMat.emissiveColor.set(0.12, 0.115, 0.1)
  }
  const shadow = a.box(shadowMat, 0, 0.007, 0, 0.66, 0.001, 0.62, root)
  // A contact stamp is unlit. Its stretch during a fall needs no extra
  // inverse-transpose normal transform or additional shader variant.
  shadow.ignoreNonUniformScaling = true
  if (firstContact) shadowMat.forceCompilation(shadow)
  let current = -1,
    detailed = false,
    held: Mesh | undefined,
    last = 0,
    isFar = false
  const soleShadows = local
    ? limbs.map(() => {
        const stamp = a.box(shadowMat, 0, 0, 0, 0.267, 0.001, 0.407, root)
        stamp.name = 'sole contact'
        stamp.ignoreNonUniformScaling = true
        return stamp
      })
    : []
  const walk = new Stride()
  const body = puppet(root, hips, chest, head, limbs, shadow, level)
  const compression = new Spring()
  let previousLand = 0
  root.onDisposeObservable.addOnce(() => skeleton.dispose())
  function reset() {
    body.reset()
    compression.reset()
    previousLand = 0
    pendulum?.reset()
    walk.reset()
    last = 0
    near.visibility = far.visibility = 1
    soleShadows.forEach((stamp) => stamp.setEnabled(false))
  }
  return {
    root,
    near,
    far,
    anchors: [hips.node, head.node, ...limbs.flatMap((l) => [l.hip.node, l.knee.node, l.foot.node])],
    get held() {
      return held
    },
    feet: walk.feet,
    takeImpact: body.takeImpact,
    reset,
    shadow,
    pose(
      p: Player,
      now: number,
      flash: number,
      impact?: Push & { age: number },
      fallen = -1,
      distance = 0,
      look = 0,
    ) {
      if (fallen < 0 && (body.active || now - last > 250)) reset()
      const dt = last ? clamp((now - last) / 1000, 0, 0.125) : 0
      last = now
      function simulate() {
        held?.setEnabled(false)
        const force = impact ?? { x: -Math.sin(p.yaw), z: -Math.cos(p.yaw), weight: 0.6, zone: 1 }
        near.visibility = far.visibility = clamp((3.8 - fallen) / 0.38, 0, 1)
        return body.update(p, force, dt)
      }
      if (fallen >= 0 && body.active) return simulate()
      const v = speed(p),
        run = Math.min(1, v / 5),
        squat = clamp(p.crouch, 0, 1)
      const breath = Math.sin(now * 0.002 + p.id)
      const skid = slideWeight(p)
      const moving = walk.update(p, dt, true) * (p.ground ? 1 : 0.32) * (1 - skid),
        phase = walk.phase
      const elapsed = impact?.age ?? 1
      const hit =
        impact && elapsed < 0.44 ? Math.sin(24 * elapsed) * Math.exp(-elapsed * 9.4) * impact.weight : 0
      const hitSide = hit * ((impact?.x ?? 0) * Math.cos(p.yaw) - (impact?.z ?? 0) * Math.sin(p.yaw))
      const hitForward = hit * ((impact?.x ?? 0) * Math.sin(p.yaw) + (impact?.z ?? 0) * Math.cos(p.yaw))
      const load =
        p.loading > 0 ? Math.sin((Math.PI * p.loading) / Math.max(1, gear[p.weapon]?.load ?? 1)) : 0
      const interact = p.progress > 0 ? 1 : 0
      const farther = distance > (isFar ? 12 : 15)
      if (local) near.setEnabled(!p.zoom)
      else if (farther !== isFar) {
        isFar = farther
        near.setEnabled(!isFar)
        far.setEnabled(isFar)
      }
      root.position.set(p.x, p.y, p.z)
      root.rotation.y = p.yaw
      carrier.node.scaling.setAll(!civil && p.armor > 0 ? 1 : 0.001)
      helmet.node.scaling.setAll(!civil && p.helmet ? 1 : 0.001)
      const close = quality >= 2 && distance < (detailed ? 5 : 3.9)
      if (!local && !runner && !civil && (current !== p.weapon || close !== detailed)) {
        detailed = close
        held?.dispose()
        held = remoteItem(a, p.weapon, limbs[1].hand.node, detailed)
        held.receiveShadows = true
        current = p.weapon
      }
      if (p.land > previousLand && p.impact > 2) compression.velocity = -Math.min(4.5, p.impact * 0.63)
      previousLand = p.land
      const flex = compression.follow(0, 3.17, dt) * (1 - 0.8 * squat)
      const feet = limbs.map((_, i) => walk.target(p, i, dt, farther ? undefined : level))
      if (skid > 0) {
        for (let i = 0; i < feet.length; i++) {
          const foot = feet[i],
            target = slideBoot(level, p, limbs[i].sign, i === 0)
          foot.roll += (target.roll - foot.roll) * skid
          foot.lift += (target.lift - foot.lift) * skid
          foot.z += (target.z - foot.z) * skid
          foot.x += (target.x - foot.x) * skid
          foot.floor = target.floor
        }
      }
      const sink = Math.min(0, feet[0].lift, feet[1].lift) * 0.58
      let hipY =
        (civil ? 0.9 : 0.855) +
        flex +
        sink -
        0.527 * squat -
        0.046 * skid +
        (Math.abs(Math.cos(phase)) - 0.82) * 0.043 * moving -
        Math.abs(hit) * (impact?.zone === 2 ? 0.096 : 0.024)
      const balance = civil ? 0 : Math.sin(p.id * 4.67) * 0.045
      const sideSpeed = (p.vx * Math.cos(p.yaw) - p.vz * Math.sin(p.yaw)) * 0.2
      const twist = civil || runner ? 0 : 0.146 + balance
      hips.node.position.set(
        0.019 * Math.sin(phase) * moving,
        hipY,
        -0.085 * squat - (local ? 0.244 - 0.158 * skid - 0.095 * moving : 0),
      )
      const reach = p.climb ? Math.sin(Math.PI * climbPhase(p.climb)) : 0
      held?.setEnabled(!p.climb && !p.ladder)
      hips.node.rotation.set(0, -twist + 0.123 * Math.sin(phase) * moving, 0)
      if (local && p.ground && !skid) {
        const pelvis = hips.node.position,
          y = hips.node.rotation.y
        for (let i = 0; i < feet.length; i++) {
          const side = limbs[i].sign * 0.108
          const x = feet[i].x - pelvis.x - side * Math.cos(y),
            z = feet[i].z - pelvis.z + side * Math.sin(y)
          const limit =
            ankleHeight +
            feet[i].lift +
            0.004 +
            Math.sqrt(Math.max(0, (thighLength + shinLength - 0.002) ** 2 - x * x - z * z))
          hipY = Math.min(hipY, Math.max(pelvis.y - 0.085, limit))
        }
        pelvis.y = hipY
      }
      chest.node.rotation.set(
        0.15 * squat -
          0.314 * skid -
          0.87 * flex +
          0.042 * run -
          0.2 * p.pitch -
          0.072 * flash +
          0.23 * hitForward +
          0.12 * interact +
          0.24 * reach,
        0.14 * hitSide + twist - 0.13 * Math.sin(phase) * moving + balance * 0.27,
        -0.11 * skid - 0.24 * hitSide - 0.085 * load - 0.09 * sideSpeed + balance,
      )
      chest.node.position.y = 0.11 + 0.003 * breath - 0.009 * squat
      if (pass && pendulum) {
        pendulum.update(p, dt, chest.node.rotation.x)
        pass.node.rotation.set(-pendulum.out, 0, pendulum.side)
      }
      if (lids) {
        const open = 1 - blink(now, skin)
        lids.node.rotation.x = -1.24 * open
        lids.node.position.z = lidOrigin[2] - 0.01 * open
      }
      head.node.rotation.set(
        0.067 - 0.1 * squat - 0.39 * p.pitch + (impact?.zone === 0 ? 0.32 : 0.11) * hitForward,
        look + 0.04 * Math.sin(now * 0.0013 + p.id),
        -0.14 * hitSide,
      )
      for (let i = 0; i < 2; i++) {
        const l = limbs[i],
          sig = l.sign,
          angle = phase + (i ? Math.PI : 0)
        const stride = Math.sin(angle) * moving
        const target = feet[i]
        if (p.climb) {
          if (p.climb.carry) target.x *= 1 - 0.39 * reach
          target.lift += reach * (i ? (p.climb.carry ? 0.235 : 0.34) : 0.11)
          target.z += reach * (i ? 0.26 : 0.06)
        }
        if (p.ladder) {
          target.lift += 0.27 + sig * Math.sin((p.y * Math.PI) / 0.36) * 0.18
          target.z += 0.28
        }
        const stamp = soleShadows[i]
        if (stamp) {
          const offset = target.lift - target.floor
          stamp.setEnabled(p.ground && !p.zoom && offset < 0.121)
          stamp.position.set(target.x, target.floor + 0.006, target.z + 0.046)
          stamp.rotation.y = sig * 0.055
          stamp.scaling.setAll(clamp(1.05 - offset * 7, 0.12, 1))
        }
        const yaw = hips.node.rotation.y,
          c = Math.cos(yaw),
          s = Math.sin(yaw)
        const dx = target.x - hips.node.position.x,
          dz = target.z - hips.node.position.z
        const x = dx * c - dz * s - sig * 0.108,
          z = dz * c + dx * s
        const down = hipY - 0.004 - ankleHeight - target.lift
        const { yaw: pole, thigh, knee, roll } = bend(x, down, z, sig, yaw, squat)
        const thighQ = Quaternion.RotationYawPitchRoll(pole, 0, roll).multiply(
          Quaternion.RotationYawPitchRoll(0, thigh, 0),
        )
        l.hip.node.rotationQuaternion = thighQ
        l.knee.node.rotation.set(knee, 0, 0)
        l.cap.node.rotation.x = knee * 0.52
        const legQ = thighQ.multiply(Quaternion.RotationYawPitchRoll(0, knee, 0))
        l.foot.node.rotationQuaternion = legQ
          .conjugate()
          .multiply(Quaternion.RotationYawPitchRoll(sig * 0.055 - yaw, target.roll, 0))
        l.upper.node.rotation.set(
          flash * 0.045 + load * (sig < 0 ? 0.29 : 0.12) - interact * 0.18,
          0,
          sig * hit * 0.1 - 0.06 * hitSide,
        )
        l.lower.node.rotation.set(load * (sig < 0 ? 0.39 : 0.12) - interact * 0.35, 0, 0)
        if (civil) {
          const rest = Math.sin(now * 0.0018 + skin * 4.9 + sig)
          l.upper.node.rotation.set(
            0.075 + 0.04 * sig + stride * 0.61 + 0.09 * run,
            -sig * 0.19,
            sig * (0.059 + 0.06 * moving + 0.025 * rest),
          )
          l.lower.node.rotation.set(
            -0.22 - 0.054 * rest - 0.79 * run + 0.21 * stride,
            -sig * 0.25,
            -sig * 0.063,
          )
          l.hand.node.rotation.set(-0.08 - 0.11 * run, 0.14 * sig, 0.087 * sig)
        }
        if (runner) {
          l.upper.node.rotation.set(stride * 0.63 + 0.15 * run - 0.17 * skid, 0, sig * (0.09 + 0.18 * skid))
          l.lower.node.rotation.set(-0.26 - 0.94 * run + 0.21 * stride, -sig * 0.28, 0)
        }
        if (p.climb) {
          l.upper.node.rotation.x -= reach * (sig < 0 ? 0.89 : 1.04)
          l.upper.node.rotation.z += sig * reach * 0.19
          l.lower.node.rotation.x += reach * 0.49
        }
        if (p.ladder) {
          const swing = sig * Math.sin((p.y * Math.PI) / 0.36)
          l.upper.node.rotation.set(2.15 + 0.45 * swing, 0, sig * 0.18)
          l.lower.node.rotation.set(-0.72 - 0.33 * swing, 0, 0)
        }
        if (!civil && !runner && sig < 0)
          l.upper.node.rotation.y = sidearm(p.weapon) ? 0.46 : utility(p.weapon) ? 0.65 : 0
      }
      if (fallen >= 0) return simulate()
      shadow.setEnabled(p.ground)
    },
  }
}
