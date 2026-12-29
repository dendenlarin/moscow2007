import * as THREE from 'three'
import { makePerson } from './street.ts'
import { paint } from './street/geometry.ts'

const { clamp, euclideanModulo, lerp, smoothstep } = THREE.MathUtils
type Level = (x: number, z: number) => number

// Кости спортивного костюма из street.ts. Лицо смотрит вдоль −Z, бьёт правая нога.
const pelvis = 0, spine = 1, head = 2, thigh = 3, shin = 5, foot = 7, arm = 9, forearm = 11
const kits = [
  // куртка, брюки, кепка, отделка, кроссовки
  [0x2454a8, 0x182d58, 0xf6f0dc, 0xe9f3ff, 0xf4f2e8],
  [0xc7392c, 0x313344, 0x273753, 0xffdfae, 0xe9e5d7],
  [0x188275, 0x21374b, 0xf2bc43, 0xe0f3db, 0xefe9d8],
  [0xe88026, 0x263e6a, 0xb52f33, 0xfff0d7, 0x315483],
  [0x993452, 0x352f48, 0xffddb5, 0xfff0db, 0xf5eddf],
  [0x397ec2, 0x202c44, 0x1d3262, 0xf5f2e6, 0xcd432f],
]
const clothes = new Map<number, THREE.BufferGeometry>()

function player(index: number, dir: number) {
  const child = makePerson(1)
  const mesh = child.children[0] as THREE.SkinnedMesh
  const big = index % 2 === 1
  let geometry = clothes.get(index)
  if (!geometry) {
    // У прохожих общие буферы. Перекрашиваем только свою копию, один раз на вариант.
    geometry = mesh.geometry.clone()
    const { color, position, normal } = geometry.attributes
    const [coat, pants, cap, trim, shoes] = kits[index]
    const palette = new Map([[0x214793, coat], [0x192f63, pants], [0xe4e5e2, cap],
      [0xe4eff7, trim], [0xf0f0dc, shoes], [0x392c25, big ? 0x482b1e : 0xaa6733]])
    const rgb = new THREE.Color()
    for (let i = 0; i < color.count; i++) {
      const source = rgb.fromBufferAttribute(color, i).getHex()
      const target = palette.get(source)
      if (target === undefined) continue
      rgb.setHex(target)
      color.setXYZ(i, rgb.r, rgb.g, rgb.b)
      if (big && source === 0xe4e5e2) {
        // У старшего козырёк назад.
        position.setXYZ(i, -position.getX(i), position.getY(i), -position.getZ(i) - 0.025)
        normal.setXYZ(i, -normal.getX(i), normal.getY(i), -normal.getZ(i))
      }
    }
    geometry.computeBoundingBox()
    geometry.computeBoundingSphere()
    clothes.set(index, geometry)
  }
  mesh.geometry = geometry
  const bones = mesh.skeleton.bones
  bones[spine].scale.set(0.96, 1.045, 0.98)
  bones[head].scale.setScalar(big ? 1.09 : 1.15)
  child.scale.setScalar((big ? 0.78 : 0.72) / mesh.userData.scale)
  child.rotation.y = -dir * Math.PI / 2
  return child
}

const radius = 0.105, stop = 0.34, cushion = 0.11, pause = 0.5, drag = 0.38

function football() {
  // Каждая грань икосаэдра делится на 9 треугольников. Три угловых
  // складываются с соседями в тёмные пятиугольники на белой обшивке.
  const geometry = new THREE.IcosahedronGeometry(radius, 2)
  const colors = []
  const dark = new THREE.Color(0x202532), light = new THREE.Color(0xfff9e6)
  for (let i = 0; i < geometry.attributes.position.count; i++) {
    const triangle = Math.floor(i / 3) % 9
    const c = triangle === 0 || triangle === 4 || triangle === 8 ? dark : light
    colors.push(c.r, c.g, c.b)
  }
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.rotateY(0.38)
  return geometry
}

let ballGeometry: THREE.BufferGeometry | undefined

export function makeYardBall(style: number): THREE.Group {
  const index = Math.abs(style | 0) % kits.length
  const group = new THREE.Group()
  group.name = 'yard-ball'
  group.userData.phase = (index * 0.38) % 2
  ballGeometry ??= football()
  group.add(player(index, 1), player(index ^ 1, -1), new THREE.Mesh(ballGeometry, paint))
  poseYardBall(group, 0, 3, () => 0)
  return group
}

// t = 0 в момент удара этого игрока. До него — приём и замах, после — проводка и возврат.
function posePlayer(child: THREE.Object3D, dir: number, r: number, level: Level, t: number,
  trap: number, swing: number, ballX: number, seconds: number) {
  const mesh = child.children[0] as THREE.SkinnedMesh
  const bones = mesh.skeleton.bones
  const s = child.scale.x * mesh.userData.scale
  const receive = -pause - trap
  const ready = smoothstep(t, receive - 0.32, receive) - smoothstep(t, 0.11, 0.46)
  const give = clamp((-pause - t) / trap, 0, 1)
  const wind = smoothstep(t, -pause + 0.035, -swing)
  const kick = smoothstep(t, -swing, swing)
  const back = wind * (1 - smoothstep(t, -swing, 0))
  const follow = smoothstep(t, 0, swing) * ready
  const drive = follow - back
  const idle = Math.sin(seconds * (3 + dir * 0.28) + dir)
  const shift = 0.01 * idle - 0.064 * ready
  const hipY = s * (0.905 - 0.023 * ready + 0.02 * drive + 0.006 * idle)
  const hipForward = 0.012 + 0.037 * drive + 0.005 * idle
  bones[pelvis].position.set(shift * s, hipY, -hipForward).divideScalar(child.scale.x)

  const near = 1 - smoothstep(Math.abs(ballX + dir * r), 0.4, 2.4)
  bones[spine].rotation.set(-0.09 - 0.13 * ready, -0.22 * drive, 0.08 * ready)
  bones[head].rotation.set(0.045 - 0.26 * near, 0.17 * drive - 0.17 * near, -0.05 * ready)

  // Носок встречает мяч в середине маха, когда скорость стопы ещё велика.
  const contact = stop - radius - 0.217 * s
  const sweep = 0.6 * (kick - 0.5 * wind)
  const strike = lerp(-0.04, contact + cushion * give * give + sweep, ready)

  // На уклоне высоту таза ограничивает нижняя стопа, иначе колено распрямляется до упора.
  const plant = 0.015, plantX = dir * (plant - r), plantZ = -dir * 0.3 * s
  const strikeX = dir * (strike - r), heel = dir * 0.098 * s, toe = dir * 0.219 * s
  const heel0 = level(plantX - heel, plantZ), toe0 = level(plantX + toe, plantZ)
  const heel1 = level(strikeX - heel, 0), toe1 = level(strikeX + toe, 0)
  const ground0 = lerp(heel0, toe0, 0.098 / 0.317), ground1 = lerp(heel1, toe1, 0.098 / 0.317)
  // Поперечный уклон из тех же четырёх проб, за вычетом шага вперёд.
  const grade = ((toe0 - heel0) + (toe1 - heel1)) / (2 * 0.317 * s)
  const bank = clamp(Math.atan2(ground1 - ground0 - (strike - plant) * grade,
    0.3 * s * Math.hypot(1, grade)), -0.2, 0.2)
  child.position.set(-dir * r, Math.min(ground0, ground1), plantZ / 2)
  for (let i = 0; i < 2; i++) {
    const side = i ? 1 : -1
    const forward = i ? strike : plant
    const ground = i ? ground1 : ground0
    const slope = Math.atan2(i ? toe1 - heel1 : toe0 - heel0, 0.317 * s)
    const pitch = i ? 0.11 * ready - 0.57 * back + 0.18 * follow : 0
    const lift = i ? 0.013 * ready + 0.047 * back + 0.075 * follow : 0
    const sole = 0.116 * Math.cos(pitch) + (pitch > 0 ? 0.098 : -0.219) * Math.sin(pitch)
    const ankleY = ground + s * sole / (Math.cos(slope) * Math.cos(bank)) + lift

    // Обратная кинематика в плоскости бедро–стопа. Перенос веса не сдвигает подошву.
    const down = child.position.y + hipY - ankleY
    const across = s * (side * 0.051 - shift)
    const ahead = forward - hipForward
    const tilt = Math.atan2(across, down)
    const vertical = Math.hypot(down, across)
    const a = 0.424 * s, b = 0.389 * s
    const bend = Math.acos(clamp((vertical ** 2 + ahead ** 2 - a * a - b * b) / (2 * a * b), -1, 1))
    const upper = Math.atan2(ahead, vertical) + Math.atan2(b * Math.sin(bend), a + b * Math.cos(bend))
    bones[thigh + i].rotation.set(upper, 0, tilt, 'ZXY')
    bones[shin + i].rotation.x = -bend
    bones[foot + i].rotation.set(bend - upper, 0, -tilt)
    bones[foot + i].rotateX(slope + pitch).rotateZ(bank)
    bones[arm + i].rotation.set(-0.15 - side * (0.44 * drive + 0.05 * idle), 0, side * (0.13 + 0.32 * ready))
    bones[forearm + i].rotation.x = 0.45 + 0.24 * ready + 0.05 * idle
  }
}

/** Абсолютное время в секундах. Высота и координаты проб — локальные для group, в метрах. */
export function poseYardBall(group: THREE.Group, seconds: number, r: number, level: Level): void {
  const [left, right, ball] = group.children
  const distance = 2 * (r - stop) - cushion
  const speed = 2.25 + 0.22 * distance
  const roll = distance / speed
  const trap = 2 * cushion / ((1 - drag) * speed)
  const swing = 0.55 / ((1 + drag) * speed)
  const turn = roll + trap + pause
  const phase = euclideanModulo(seconds / turn + group.userData.phase, 2)
  const dir = phase < 1 ? 1 : -1
  const t = (phase % 1) * turn
  // Постоянное замедление накатом. Последние 11 см стопа гасит скорость до нуля.
  const u = Math.min(t / roll, 1)
  const caught = Math.max(0, 1 - (t - roll) / trap)
  const x = dir * (t < roll ? stop - r + distance * u * (1 + drag * (1 - u))
    : r - stop - cushion * caught * caught)
  ball.position.set(x, level(x, 0) + radius, 0)
  ball.rotation.z = -x / radius
  posePlayer(left, 1, r, level, dir === 1 ? t : t - turn, trap, swing, x, seconds)
  posePlayer(right, -1, r, level, dir === -1 ? t : t - turn, trap, swing, x, seconds)
}
