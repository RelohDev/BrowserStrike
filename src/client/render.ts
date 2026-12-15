import '@babylonjs/core/Engines/Extensions/engine.query'
import '@babylonjs/core/Engines/AbstractEngine/abstractEngine.timeQuery'
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent'
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import { FxaaPostProcess } from '@babylonjs/core/PostProcesses/fxaaPostProcess'
import { EngineInstrumentation } from '@babylonjs/core/Instrumentation/engineInstrumentation'
import { Engine } from '@babylonjs/core/Engines/engine'
import { Scene } from '@babylonjs/core/scene'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Color4 } from '@babylonjs/core/Maths/math.color'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import { rain } from './rain.ts'
import { wetFloor } from './wetFloor.ts'
import { slideWeight } from '../shared/slide.ts'
import { flight, type DropStart } from '../shared/drop.ts'
import { advanceFragment, contactNormal } from './fragments.ts'
import { fibres } from './fibres.ts'
import { proofs } from './paper.ts'
import { glazing, splinters } from './glazing.ts'
import { BodyLight } from './bodyLight.ts'
import { installLighting } from './lighting.ts'
import { scopeFov, ViewMotion, CarryMotion } from './camera.ts'
import { cloud } from './cloud.ts'
import { courseMarker } from './courseMarker.ts'
import { climbingHands } from './climbingHands.ts'
import { rigMaterial, reflectHall } from './rigSurface.ts'
import { remoteItem } from './rigActor.ts'
import { missionRecorder } from './rigModule.ts'
import { terminalArt } from './terminalArt.ts'
import { Art, rgb, arena } from './art.ts'
import { operator, firstPerson, type Actor, type Rig } from './rig.ts'
import {
  body,
  eye,
  gear,
  speed,
  smokeLength,
  type Player,
  type Snapshot,
  type Action,
} from '../shared/rules.ts'
import { levels, distance, surface, type Level, type Vec } from '../shared/level.ts'

export class View {
  engine: Engine
  instrumentation: EngineInstrumentation
  cpuMs = 0
  shaders = 0
  gpuMs = 0
  canvas: HTMLCanvasElement
  scene!: Scene
  camera!: FreeCamera
  art!: Art
  port?: ReturnType<typeof terminalArt>
  level!: Level
  rig!: Rig
  marker?: ReturnType<typeof courseMarker>
  climb!: ReturnType<typeof climbingHands>
  actors = new Map<number, Actor>()
  self?: Actor
  hostages: Actor[] = []
  shots = new Map<number, number>()
  effects = new Map<string, Mesh>()
  pickups: Mesh[] = []
  groundItems!: ReturnType<Art['group']>
  dots: Mesh[] = []
  device?: ReturnType<Art['group']>
  smoke!: ReturnType<typeof cloud>
  bursts: Mesh[] = []
  markers: Mesh[] = []
  itemTick = 0
  onChips?: (at: Vec, speed: number) => void
  private chimeAt = 0
  private chime = (at: Vec, speed: number) => {
    if (this.bodyTime < this.chimeAt) return
    this.chimeAt = this.bodyTime + 220
    this.onChips?.(at, speed)
  }
  onPaper?: (at: Vec, gain: number) => void
  onDrop?: (pos: Vec, speed: number, material: string) => void
  onTumble?: (pos: Vec, strength: number, material: string) => void
  carry = new CarryMotion()
  bodyTime = 0
  hurt = new Map<
    number,
    { time: number; source: number; zone: number; weight: number; x?: number; z?: number }
  >()
  fallen = new Map<number, number>()
  trace?: Action['trace']
  traceUntil = 0
  previous = 0
  epoch = -1
  model?: string
  hash?: string
  cursor = 0
  zoom = 0
  motion = new ViewMotion()
  stages = { handsMs: 0, effectsMs: 0, peopleMs: 0, sceneMs: 0 }
  drawCalls = 0
  triangles = 0
  quality = 1
  builtQuality = -1
  night = false
  rim?: DirectionalLight
  shadowClouds?: ReturnType<typeof installLighting>
  bodyLight?: BodyLight
  shadows?: ShadowGenerator
  sparks: { m: Mesh; at: number; v: Vec; hot: boolean; glass: boolean; asleep: boolean }[] = []
  feed?: ReturnType<typeof arena>
  fibres?: ReturnType<typeof fibres>
  paper?: ReturnType<typeof proofs>
  glass?: ReturnType<typeof glazing>
  water?: ReturnType<typeof wetFloor>
  rainfall?: ReturnType<typeof rain>
  nextSpark = 0
  nextChip = 0
  chipStart = 0
  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    this.engine = new Engine(
      canvas,
      false,
      { stencil: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' },
      false,
    )
    this.engine.onBeforeShaderCompilationObservable.add(() => this.shaders++)
    if (this.engine.webGLVersion < 2)
      throw new Error('Wymagany WebGL 2 z aktywnym przyspieszeniem sprzętowym.')
    this.instrumentation = new EngineInstrumentation(this.engine)
    if (this.engine.getCaps().timerQuery) this.instrumentation.captureGPUFrameTime = true
    this.resize()
  }
  loading?: Promise<void>
  load(id: string, model?: string, hash?: string, night = false) {
    const same = !model && !this.model && this.night === night
    this.night = night && !model
    this.model = model
    this.hash = hash
    this.epoch = -1
    this.self?.root.dispose()
    this.self = undefined
    this.hurt.clear()
    this.fallen.clear()
    if (same && this.level?.id === id && this.builtQuality === this.quality) {
      this.shots.clear()
      this.dots.forEach((m) => m.setEnabled(false))
      this.actors.forEach((v) => v.root.dispose())
      this.actors.clear()
      return
    }
    this.scene?.dispose()
    this.marker = undefined
    this.builtQuality = this.quality
    this.shadows = undefined
    this.sparks = []
    const port = id === 'terminal'
    this.port = undefined
    this.level = port ? { ...levels[id] } : levels[id]
    this.actors.clear()
    this.effects.clear()
    this.pickups = []
    this.shots.clear()
    this.hostages = []
    const s = (this.scene = new Scene(this.engine))
    s.clearColor = new Color4(0.28, 0.29, 0.31, 1)
    s.fogMode = Scene.FOGMODE_EXP2
    s.fogDensity = port ? (this.night ? 0.006 : 0.0048) : 0.0105
    s.fogColor = port ? rgb(this.night ? '#1f354d' : '#c9cfd2') : rgb(this.night ? '#284253' : '#b9b2a1')
    s.skipPointerMovePicking = true
    const cam = (this.camera = new FreeCamera('eyes', new Vector3(0, 1.64, -11), s))
    cam.minZ = 0.034
    cam.maxZ = port ? 465 : 105
    cam.fov = 1.222
    cam.inputs.clear()
    // A kick, climb or slide changes roll. Keep camera up aligned to all
    // three angles when looking around after that roll has ended.
    cam.updateUpVectorFromRotation = true
    const cinema = this.quality >= 2 && !model && !port
    const hemi = new HemisphericLight('roof', new Vector3(-0.2, 0.92, 0.16), s)
    hemi.diffuse = rgb('#d1e5ff')
    hemi.groundColor = rgb('#8f94a2')
    hemi.intensity = this.night ? (cinema ? 0.63 : 0.54) : cinema ? 0.59 : 0.76
    const sun = new DirectionalLight(
      'window',
      cinema ? new Vector3(-1, -0.595, 0.39) : new Vector3(-0.72, -0.83, 0.43),
      s,
    )
    sun.diffuse = rgb(this.night ? '#abcfff' : '#ffe4b9')
    sun.intensity = this.night ? (cinema ? 0.58 : 0.62) : cinema ? 1.02 : 1.18
    sun.position = sun.direction.scale(-1).normalize().scale(95)
    sun.shadowMinZ = 1
    sun.shadowMaxZ = 174
    sun.shadowFrustumSize = port ? 118 : 1.38 * Math.max(this.level.w, this.level.d)
    // A grazing fill for cloth and helmets. Only the existing model
    // receives it. Renders use the same depth and cloud gates as before.
    this.rim = undefined
    if (this.night) {
      const rim = (this.rim = new DirectionalLight('practical rim', new Vector3(0.86, -0.77, -0.32), s))
      rim.includeOnlyWithLayerMask = 0x10000000
      rim.diffuse = rgb('#ffe3b5')
      rim.intensity = cinema ? 1.32 : 0.78
    }
    const a = (this.art = new Art(s))
    rigMaterial(s, this.quality >= 2)
    this.loading = undefined
    this.feed = undefined
    if (model) {
      const scene = this.scene
      this.loading = import('./model.ts')
        .then((loader) => loader.append(model, scene, hash))
        .then(() => {
          if (this.scene === scene) this.loading = undefined
        })
    } else if (port) this.port = terminalArt(a, this.level, this.night, sun)
    else this.feed = arena(a, this.level, this.quality, this.night)
    if (cinema) reflectHall(s, this.level, this.quality)
    if (this.quality > 0) {
      const shadow = (this.shadows = new ShadowGenerator([0, 1024, 2048, 4096][this.quality], sun))
      shadow.usePercentageCloserFiltering = true
      shadow.filteringQuality = this.quality >= 3 ? ShadowGenerator.QUALITY_HIGH : ShadowGenerator.QUALITY_LOW
      shadow.darkness = 0.24
      shadow.normalBias = 0.021
      shadow.bias = 0.00015
      for (const m of s.meshes) if (m.name === 'caster') shadow.addShadowCaster(m, false)
    }
    this.fibres = cinema && this.quality === 3 ? fibres(s, this.level) : undefined
    this.water = port || model ? undefined : wetFloor(s, this.level, this.quality)
    this.rainfall = !port && this.night ? rain(s, this.level, this.quality) : undefined
    this.paper = cinema ? proofs(a, this.level) : undefined
    this.glass = port || model ? undefined : glazing(s, this.level, this.quality)
    if (this.paper) this.shadows?.addShadowCaster(this.paper.sheet, false)
    const fleck = a.mat('#ffc477', 0.75)
    for (let i = 0; i < [5, 12, 22, 32][this.quality]; i++) {
      const m = a.box(fleck, 0, 0, 0, 0.014, 0.014, 0.065)
      m.setEnabled(false)
      // Always a flat-shaded box. Scaling changes lengths but never the
      // direction of an axis-aligned face normal. Keep a single shader.
      m.ignoreNonUniformScaling = true
      this.sparks.push({ m, at: -999, hot: false, glass: false, asleep: false, v: { x: 0, y: 0, z: 0 } })
    }
    this.chipStart = this.sparks.length
    if (this.glass || port)
      for (const m of splinters(s, [9, 12, 16, 24][this.quality]))
        this.sparks.push({ m, at: -999, hot: false, glass: true, asleep: false, v: { x: 0, y: 0, z: 0 } })
    this.rig = firstPerson(a)
    this.climb = climbingHands(a)
    this.rig.root.parent = cam
    this.groundItems = a.group()
    this.device = a.group()
    const module = missionRecorder(a, this.device)
    module.renderingGroupId = 0
    for (const child of module.getChildMeshes()) child.renderingGroupId = 0
    this.device.scaling.setAll(1.75)
    this.smoke = cloud(s, this.quality)
    this.bursts = ['#eb8b38', '#ffffcb'].map((color) => {
      const material = a.mat(color, 0.75)
      material.backFaceCulling = false
      const source = a.ball(material, 0, 0, 0, 1, 1, 1)
      source.setEnabled(false)
      source.isPickable = false
      material.forceCompilation(source)
      return source
    })
    this.markers = Array.from({ length: 6 }, (_, k) => {
      const m = a.box(a.mat(k < 3 ? '#ffc100' : '#45ffe0', 0.72), 0, 0, 0, 1, 1, 1)
      m.material!.wireframe = true
      m.setEnabled(false)
      return m
    })
    this.device.setEnabled(false)
    const mark = a.texture('chipped paint', 128, (c, size) => {
      c.clearRect(0, 0, size, size)
      const grad = c.createRadialGradient(64, 64, 3, 64, 64, 63)
      grad.addColorStop(0, '#090a0d')
      grad.addColorStop(0.21, '#191a1c')
      grad.addColorStop(0.29, '#c9b9a2')
      grad.addColorStop(0.37, 'rgba(39,31,20,.75)')
      grad.addColorStop(1, 'rgba(25,21,19,0)')
      c.fillStyle = grad
      c.beginPath()
      for (let j = 0; j < 57; j++) {
        const r = 31 + Math.random() * 34
        c.lineTo(64 + r * Math.cos(j * 0.111), 64 + r * Math.sin(j * 0.111))
      }
      c.closePath()
      c.fill()
    })
    mark.diffuseTexture!.hasAlpha = true
    mark.useAlphaFromDiffuseTexture = true
    mark.backFaceCulling = false
    mark.zOffset = -2
    this.dots = Array.from({ length: 32 }, () => {
      const obj = CreatePlane('scuff', { size: 0.143 }, s)
      obj.material = mark
      obj.isPickable = false
      obj.setEnabled(false)
      return obj
    })
    // The first visible chip and particle would otherwise request a fresh
    // material program in the middle of the first live round.
    mark.forceCompilation(this.dots[0])
    fleck.forceCompilation(this.sparks[0].m)
    this.motion.reset()
    this.bodyLight = cinema ? new BodyLight(s, this.level, this.night) : undefined
    this.shadowClouds =
      this.quality >= 2
        ? installLighting(
            s,
            cam,
            this.quality,
            this.level,
            !!model || port,
            this.shadows!,
            this.night,
            this.bodyLight,
          )
        : undefined
    if (this.quality >= 1) new FxaaPostProcess('smoothing', 1, cam)
  }
  resize() {
    const scale = Math.min(
      this.quality === 3 ? Math.max(devicePixelRatio, 4 / 3) : devicePixelRatio,
      [1280, 1600, 1920, 2560][this.quality] / innerWidth,
      [720, 900, 1080, 1440][this.quality] / innerHeight,
    )
    this.engine.setSize(
      Math.max(1, Math.floor(innerWidth * scale)),
      Math.max(1, Math.floor(innerHeight * scale)),
    )
  }
  fire(id: number) {
    this.shots.set(id, performance.now())
  }
  event(e: Action, local: number) {
    const now = performance.now()
    if (e.kind === 'out' && e.victim !== undefined) this.fallen.set(e.victim, this.bodyTime)
    if (e.kind === 'hit' && e.victim !== undefined)
      this.hurt.set(e.victim, {
        time: this.bodyTime,
        source: e.id,
        zone: e.zone ?? 1,
        weight: Math.min(1.25, 0.51 + (e.damage ?? 20) * 0.014),
      })
    if (e.trace && e.id === local) {
      this.trace = e.trace
      this.traceUntil = now + 800
    }
    if (e.kind === 'shot') {
      if (e.id !== local) this.fire(e.id)
      if (e.material && e.end) {
        const fracture = e.material === 'szklo' && (this.port !== undefined || !!this.glass?.strike(e.end))
        const m = this.dots[this.cursor % this.dots.length]
        if (!fracture) this.cursor++
        const p = e.end
        const n = contactNormal(this.level, e.pos, p)
        const spawn = new Vector3(p.x + n.x * 0.004, p.y + n.y * 0.004, p.z + n.z * 0.004)
        if (!fracture) {
          m.position.copyFrom(spawn)
          m.rotation.set(n.y * Math.PI * 0.5, n.y ? 0 : Math.atan2(-n.x, -n.z), Math.random() * 6.28)
          m.scaling.setAll(0.73 + Math.random() * 0.61)
          m.setEnabled(true)
        }
        const hot = e.material === 'metal'
        const dust = fracture
          ? null
          : this.art.mat(hot ? '#ffc477' : e.material === 'drewno' ? '#cd9c73' : '#c3c4c0', hot ? 0.75 : 0.05)
        for (let i = 0; i < (hot ? 6 : fracture ? (this.port ? 16 : 9) : 3); i++) {
          const flake =
            this.sparks[
              fracture
                ? this.chipStart + (this.nextChip++ % (this.sparks.length - this.chipStart))
                : this.nextSpark++ % this.chipStart
            ]
          const v = flake.v
          v.x = (Math.random() - 0.5) * 3
          v.y = 0.3 + Math.random() * 1.7
          v.z = (Math.random() - 0.5) * 3
          const push = 0.4 + Math.random() * (hot ? 2.45 : 1.26) - (n.x * v.x + n.y * v.y + n.z * v.z)
          v.x += n.x * push
          v.y += n.y * push
          v.z += n.z * push
          flake.at = this.bodyTime
          flake.hot = hot
          flake.asleep = false
          flake.m.position.copyFrom(spawn)
          if (dust) flake.m.material = dust
          flake.m.lookAt(new Vector3(p.x + v.x, p.y + v.y, p.z + v.z))
          flake.m.setEnabled(true)
        }
      }
    }
  }
  actor(side: number, skin: number, civil = false, local = false, runner = false) {
    const rig = operator(this.art, side, skin, civil, this.level, this.quality, local, runner)
    const shadows = this.shadows
    for (const m of [rig.near, rig.far]) {
      m.receiveShadows = true
      if (shadows && (!local || m === rig.far)) {
        shadows.addShadowCaster(m, false)
        m.onDisposeObservable.addOnce(() => shadows.removeShadowCaster(m, false))
      }
    }
    return rig
  }
  syncEffect(s: Snapshot, me: Player, dt: number) {
    // Smooth the 30 Hz snapshots without advancing a paused game. Audio is
    // keyed to a contact crossing, so consuming several frames never repeats it.
    const before = this.itemTick
    if (!s.paused) this.itemTick = Math.min(s.tick, Math.max(s.tick - 2, this.itemTick + 60 * dt))
    const pose = (pos: Vec, start?: DropStart) => {
      if (!start) return
      const drop = flight(pos, start, this.itemTick)
      if (before < drop.contact && this.itemTick >= drop.contact && this.itemTick - drop.contact < 7) {
        this.onDrop?.(pos, drop.speed, surface(this.level, pos))
        this.water?.ripples.emit(this.level, pos, this.bodyTime * 0.001, Math.min(1, drop.speed * 0.16))
      }
      return drop
    }
    this.device!.setEnabled(!!s.device)
    if (s.device) {
      const move = pose(s.device, s.released)
      const p = move ?? s.device
      this.device!.position.set(p.x, p.y + 0.161, p.z)
      this.device!.rotation.set(0, (move?.spin ?? 0) * 2.1, (move?.spin ?? 0) * 0.62)
    }
    // Use the same shared lower-detail geometry as the equipment carried by remote players.
    for (let i = 0; i < s.loot.length; i++) {
      const item = s.loot[i]
      let model = this.pickups[i]
      if (!model || model.metadata !== item.weapon) {
        model?.dispose()
        model = this.pickups[i] = remoteItem(this.art, item.weapon, this.groundItems)
        model.metadata = item.weapon
        model.receiveShadows = true
      }
      const lift = 0.007 - model.getBoundingInfo().boundingBox.minimum.x
      const move = pose(item.pos, item.release)
      const pos = move ?? item.pos,
        spin = move?.spin ?? 0
      model.rotation.set(
        spin * 0.42,
        0.74 + item.pos.x * 0.53 + item.pos.z * 0.71 + spin * 2.7,
        Math.PI / 2 - spin * 0.97,
      )
      model.position.set(pos.x, pos.y + lift, pos.z)
    }
    while (this.pickups.length > s.loot.length) this.pickups.pop()!.dispose()
    const key = (e: Snapshot['effects'][number]) => [e.kind, e.until, e.pos.x, e.pos.z].join('-')
    for (const [id, m] of this.effects)
      if (!s.effects.some((e) => key(e) === id)) {
        m.dispose()
        this.effects.delete(id)
      }
    for (const e of s.effects)
      if (!this.effects.has(key(e))) {
        if (e.kind === 7) {
          this.effects.set(key(e), this.smoke.create(e.pos))
          continue
        }
        const m = this.bursts[e.kind === 6 ? 0 : 1].clone('burst', null, true)
        m.position.copyFromFloats(e.pos.x, e.pos.y, e.pos.z)
        m.setEnabled(true)
        this.effects.set(key(e), m)
      }
    s.hostages.forEach((h, k) => {
      const actor = (this.hostages[k] ??= this.actor(0, k, true))
      actor.root.setEnabled(
        !h.saved && smokeLength(eye(me), { ...h.pos, y: h.pos.y + 1.4 }, s.effects) < 0.42,
      )
      actor.pose(
        {
          ...me,
          ...body(h.pos, 1),
          ...h.gait,
          id: k + s.people.length,
          loading: 0,
          progress: 0,
        },
        this.bodyTime,
        0,
        undefined,
        -1,
        distance(me, h.pos),
        h.gait?.look ?? 0,
      )
    })
    this.hostages.forEach((v, id) => {
      if (!s.hostages[id]) v.root.setEnabled(false)
    })
  }
  project(v: Vec) {
    const c = this.camera
    const v2 = Vector3.Project(
      new Vector3(v.x, v.y, v.z),
      Matrix.IdentityReadOnly,
      this.scene.getTransformMatrix(),
      c.viewport.toGlobal(innerWidth, innerHeight),
    )
    return v2.z < 0 || v2.z > 1 ? null : v2
  }
  draw(s: Snapshot, id: number, yaw: number, pitch: number, time: number, inspect: boolean, mission = false) {
    const start = performance.now()
    const dt = Math.max(0.001, Math.min(0.1, (time - this.previous) * 0.001))
    this.previous = time
    if (!s.paused) this.bodyTime += dt * 1000
    if (this.epoch !== (s.epoch ?? s.round)) {
      this.motion.reset()
      this.self?.reset()
      this.carry.reset()
      this.paper?.reset()
      this.glass?.reset()
      this.chimeAt = 0
      this.water?.ripples.reset()
      this.epoch = s.epoch ?? s.round
      this.itemTick = s.tick
      this.fallen.clear()
      for (const actor of [...this.actors.values(), ...this.hostages]) actor.reset()
      this.hurt.clear()
      this.shots.clear()
      for (const f of this.sparks) f.m.setEnabled(false)
      this.trace = undefined
      this.dots.forEach((m) => m.setEnabled(false))
    }
    for (const flake of this.sparks) {
      const { m, at, v, hot, glass } = flake
      if (!m.isEnabled()) continue
      const age = Math.max(0, this.bodyTime - at) / (hot ? 560 : glass ? 1810 : 1320)
      if (age >= 1) {
        m.setEnabled(false)
        continue
      }
      if (!flake.asleep && !s.paused) {
        flake.asleep = advanceFragment(
          this.level,
          m.position,
          v,
          dt,
          hot ? 0.58 : glass ? 0.39 : 0.32,
          hot ? 0.79 : glass ? 0.73 : 0.65,
          9.81,
          glass ? this.chime : undefined,
        )
        if (hot) m.rotation.set(-Math.atan2(v.y, Math.hypot(v.x, v.z)), Math.atan2(v.x, v.z), 0)
        else {
          if (glass && flake.asleep) {
            m.rotation.x = m.rotation.z = 0
          } else {
            m.rotation.x += dt * 13
            m.rotation.z += dt * 19
          }
        }
      }
      const scale = 1 - age * age
      if (glass) m.scaling.setAll(scale * (0.54 + 0.084 * (m.uniqueId % 8)))
      else
        m.scaling.set(
          scale,
          scale,
          scale * (hot ? 0.2 + 0.75 * Math.min(1, Math.hypot(v.x, v.y, v.z) / 3) : 0.35),
        )
    }
    const p = s.people[id]
    if (!p) return
    const ownKey = p.id * 10 + p.side * 5 + p.skin + (s.race ? 1000 : 0)
    if (p.hp > 0 && this.self?.root.metadata !== ownKey) this.motion.reset()
    const seconds = this.bodyTime * 0.001
    if (!s.paused && p.hp) {
      this.paper?.update(p, dt, this.onPaper)
    }
    if (this.rim) {
      const c = Math.cos(yaw),
        f = Math.sin(yaw)
      this.rim.direction.set(0.86 * c - 0.32 * f, -0.77, -0.86 * f - 0.32 * c)
    }
    this.port?.(seconds, s.broken ?? [], p)
    this.rainfall?.(seconds, p.x, p.z)
    this.feed?.(this.bodyTime * 0.001, s.left, s.round, p)
    this.fibres?.(this.bodyTime, s.effects)
    const flash = (who: number) => Math.max(0, 1 - (time - (this.shots.get(who) ?? -999)) / 120)
    const cam = this.camera
    const a = eye(p)
    cam.position.set(a.x, this.motion.update(p, a.y, dt), a.z)
    const kick = flash(id)
    const hurt = Math.max(0, 1 - (this.bodyTime - (this.hurt.get(id)?.time ?? -999)) / 240)
    if (s.race) this.marker ??= courseMarker(this.art)
    this.marker?.(s.race, p, yaw)
    const lift = this.climb(p, s.race || p.ladder ? this.level : undefined, yaw)
    const skid = slideWeight(p)
    cam.rotation.set(
      -pitch - 0.006 * kick * kick + lift * (p.climb && p.climb.carry?.caught ? 0.23 : 0.17),
      yaw,
      0.004 * hurt + 0.0015 * kick + lift * 0.014 - skid * 0.028,
    )
    cam.fov = scopeFov(cam.fov, mission ? 0 : p.zoom, dt)
    this.rig.root.setEnabled(!s.race && !p.ladder && p.hp > 0 && lift < 0.44 && (!p.zoom || mission))
    if (!s.race)
      this.rig.pose(
        p,
        time,
        flash(id),
        p.loading / Math.max(1, gear[p.weapon].load),
        speed(p) / 5,
        mission,
        this.motion.compression.value,
        lift,
        s.left,
        this.carry.update(p.id, this.level, a, yaw, pitch, dt),
      )
    const effectsAt = performance.now()
    this.bodyLight?.reset()
    this.shadowClouds?.(s.effects)
    this.smoke.animate(this.bodyTime)
    this.syncEffect(s, p, dt)
    if (this.bodyLight) for (const h of this.hostages) this.bodyLight.add(h, a, s.effects, 1.14)
    const peopleAt = performance.now()
    if (p.hp > 0 && this.self?.root.metadata !== ownKey) {
      this.self?.root.dispose()
      this.self = this.actor(p.side, p.skin, false, true, !!s.race)
      this.self.root.metadata = ownKey
    }
    this.self?.root.setEnabled(p.hp > 0)
    this.water?.ripples.prints.follow(p.hp > 0 ? p.id : -1)
    if (p.hp > 0 && this.self) {
      const current = { ...p, yaw, pitch }
      this.self.pose(current, this.bodyTime, kick)
      this.bodyLight?.add(this.self, a, s.effects, 0, true)
      if (!s.paused) this.water?.ripples.contact(this.level, current, seconds, this.self.feet)
    }
    for (const q of s.people) {
      const actor = this.actors.get(q.id)
      const out = this.fallen.get(q.id)
      // Reliable events can precede the interpolated hp snapshot.
      if (q.hp > 0 && out !== undefined && this.bodyTime - out > 320) this.fallen.delete(q.id)
      const elapsed = q.hp ? -1 : out === undefined ? Infinity : (this.bodyTime - out) * 0.001
      if (
        q.id === id ||
        elapsed >= 3.8 ||
        (this.port && distance(p, q) > 145) ||
        smokeLength(a, eye(q), s.effects) > 0.42
      ) {
        actor?.root.setEnabled(false)
        continue
      }
      const k = q.side * 5 + q.skin + (s.race ? 10 : 0)
      if (actor && actor.root.metadata !== k) {
        actor.root.dispose()
        this.actors.delete(q.id)
      }
      if (!this.actors.has(q.id)) {
        const rig = this.actor(q.side, q.skin, false, false, !!s.race)
        rig.root.metadata = k
        this.actors.set(q.id, rig)
      }
      const rig = this.actors.get(q.id)!
      rig.root.setEnabled(true)
      const hit = this.hurt.get(q.id)
      if (hit && hit.x === undefined) {
        const source = s.people[hit.source]
        const x = source ? q.x - source.x : 0,
          z = source ? q.z - source.z : 0
        const n = Math.hypot(x, z)
        hit.x = n > 0.01 ? x / n : -Math.sin(q.yaw)
        hit.z = n > 0.01 ? z / n : -Math.cos(q.yaw)
      }
      const reaction = hit
        ? {
            x: hit.x!,
            z: hit.z!,
            weight: hit.weight,
            zone: hit.zone,
            age: (this.bodyTime - hit.time) * 0.001,
          }
        : undefined
      const center = rig.pose(q, this.bodyTime, flash(q.id), reaction, elapsed, distance(p, q))
      if (!s.paused && q.hp) this.water?.ripples.contact(this.level, q, seconds, rig.feet)
      if (center) {
        const impact = rig.takeImpact()
        if (smokeLength(a, center, s.effects) > 0.42) rig.root.setEnabled(false)
        else if (impact > 0)
          this.onTumble?.({ x: center.x, y: center.y, z: center.z }, impact, surface(this.level, center))
      }
      this.bodyLight?.add(rig, a, s.effects, center ? 0 : 1.04 - 0.51 * q.crouch)
    }
    this.water?.update(seconds)
    for (const [j, obj] of this.actors) if (!s.people[j]) obj.root.setEnabled(false)
    const q = s.people.find((q) => q.id !== id && q.hp > 0)
    const outline = (k: number, v: Vec | undefined, h: number) => {
      if (v && inspect && smokeLength(a, { ...v, y: v.y + h - 0.16 }, s.effects) > 0.42) v = undefined
      const heights = [0.36, h * 0.46, h * 0.54 - 0.36]
      let y = (v?.y ?? 0) + h
      heights.forEach((value, i) => {
        const m = this.markers[k + i]
        m.setEnabled(!!v && inspect)
        if (!v || !inspect) return
        m.position.set(v.x, y - value / 2, v.z)
        m.scaling.set([0.356, 0.6, 0.47][i], value, [0.356, 0.48, 0.42][i])
        y -= value
      })
    }
    outline(0, q, 1.8 - (q?.crouch ?? 0) * 0.56)
    outline(3, time < this.traceUntil ? this.trace?.pos : undefined, this.trace?.height ?? 1.8)
    const renderAt = performance.now()
    this.engine._drawCalls.fetchNewFrame()
    this.engine.beginFrame()
    this.scene.render()
    this.engine.endFrame()
    this.drawCalls = this.engine._drawCalls.current
    const end = performance.now()
    this.stages.handsMs = effectsAt - start
    this.stages.effectsMs = peopleAt - effectsAt
    this.stages.peopleMs = renderAt - peopleAt
    this.stages.sceneMs = end - renderAt
    this.cpuMs = end - start
    this.gpuMs = this.instrumentation.captureGPUFrameTime
      ? this.instrumentation.gpuFrameTimeCounter.current * 1e-6
      : 0
    this.triangles = Math.floor(this.scene.getActiveIndices() / 3)
  }
}
