import * as THREE from 'three'
import type { PedestrianImpact } from '../game/pedestrian-impact.ts'
import { Geometry, paint } from './street/geometry.ts'
import { signage } from './street/atlas.ts'
import { kiosk, flowers } from './street/shops.ts'
import { garage, stop } from './street/shelter.ts'
import { barrier, bench, billboard, bin, busSign, lamp, metro, parking, phone, signal } from './street/furniture.ts'

const builders = { kiosk, flowers, stop, lamp, signal, bench, bin, phone, billboard, metro, parking, barrier, garage, busSign }
export type PropKind = keyof typeof builders

/** Габарит всей модели по X и Z в метрах, включая козырьки и вынос фонаря. */
export const PROP_SIZE: Record<PropKind, { width: number, depth: number }> = {
  kiosk:     { width: 3.68, depth: 2.89 },
  flowers:   { width: 3.66, depth: 3.27 },
  stop:      { width: 4.72, depth: 2.39 },
  lamp:      { width: 0.51, depth: 2.98 },
  signal:    { width: 0.47, depth: 0.66 },
  bench:     { width: 1.90, depth: 0.71 },
  bin:       { width: 0.61, depth: 0.48 },
  phone:     { width: 0.90, depth: 0.84 },
  billboard: { width: 6.23, depth: 1.53 },
  metro:     { width: 2.06, depth: 0.57 },
  parking:   { width: 0.72, depth: 0.34 },
  barrier:   { width: 2.40, depth: 0.20 },
  garage:    { width: 3.19, depth: 5.66 },
  busSign:   { width: 0.60, depth: 0.38 },
}

const templates = new Map<PropKind, THREE.Group>()

/**
 * +Z — фасад. Опора фонаря стоит в начале координат, остальные объекты
 * центрированы по габариту. Буферы и материалы разделяются всеми экземплярами.
 */
export function makeProp(kind: PropKind): THREE.Group {
  const cached = templates.get(kind)
  if (cached) return cached.clone()

  const body = new Geometry(), decals = new Geometry()
  builders[kind](body, decals)
  const model = new THREE.Group()
  model.name = kind
  const solid = new THREE.Mesh(body.build(), paint)
  solid.name = kind + '.body'
  model.add(solid)
  if (!decals.empty) {
    const signs = new THREE.Mesh(decals.build(), signage())
    signs.name = kind + '.signs'
    model.add(signs)
  }
  if (kind !== 'lamp') {
    const center = new THREE.Box3().setFromObject(model).getCenter(new THREE.Vector3())
    for (const mesh of model.children as THREE.Mesh[]) mesh.geometry.translate(-center.x, 0, -center.z)
  }
  templates.set(kind, model)
  return model.clone()
}

// Общая нейтральная поза для пешеходов и игрока, лицо направлено к −Z.
// Размеры заданы для роста 1,82 м. Вариант меняет и крой, и силуэт.
const looks = [
  //                 верх      отделка   брюки     волосы    кожа      обувь
  { scale: 1.00, coat: 0x292c33, trim: 0x555862, jeans: 0x395679, hair: 0x35241e, skin: 0xe6a57b, shoes: 0x28272a }, // кожанка
  { scale: 0.99, coat: 0x214793, trim: 0xe4eff7, jeans: 0x192f63, hair: 0x392c25, skin: 0xcf8863, shoes: 0xf0f0dc }, // спортивный костюм
  { scale: 0.94, coat: 0xb42748, trim: 0xffddb4, jeans: 0x283b59, hair: 0xe7a857, skin: 0xf3bc99, shoes: 0x5c3329 }, // куртка и шарф
  { scale: 0.97, coat: 0x93633e, trim: 0xceaa71, jeans: 0x565446, hair: 0x897260, skin: 0xe2a276, shoes: 0x4a372d }, // кепка и дублёнка
  { scale: 0.98, coat: 0x217773, trim: 0x85c7b1, jeans: 0x495d75, hair: 0x552f1f, skin: 0xf2bb91, shoes: 0xd15936 }, // студент в наушниках
  { scale: 1.02, coat: 0xec6b20, trim: 0xe4efba, jeans: 0x334567, hair: 0x2d211b, skin: 0xbf7a55, shoes: 0x393639 }, // дорожный рабочий
  { scale: 0.95, coat: 0xd8b38b, trim: 0x198783, jeans: 0x42343a, hair: 0x7d3523, skin: 0xf7bf97, shoes: 0x3f2925 }, // плащ и сапоги
  { scale: 1.01, coat: 0x364359, trim: 0x59687e, jeans: 0x303d50, hair: 0x2e2527, skin: 0xdb9977, shoes: 0x302525 }, // костюм и галстук
]

const people = new Map<number, THREE.BufferGeometry>()
const hip = 0.929, knee = 0.505, ankle = 0.116, shoulder = 1.404, elbow = 1.127

// Номера парных костей соседние. У левой стороны смещение 0, у правой 1.
const pelvis = 0, spine = 1, head = 2, thigh = 3, shin = 5, foot = 7, arm = 9, forearm = 11

function faceAndHair(m: Geometry, style: number) {
  const { hair, skin } = looks[style]
  m.bone = head
  m.loft([[1.51, 0.129, 0.15, -0.049], [1.568, 0.203, 0.222, -0.029],
    [1.695, 0.235, 0.253, -0.015], [1.758, 0.204, 0.22, -0.012]], skin, 0.282)
  for (const s of [-1, 1]) {
    m.box(s * 0.114, 1.617, -0.004, 0.037, 0.06, 0.048, skin)
    const x = s * 0.044
    m.face([[x - 0.013, 1.628, -0.146], [x - 0.013, 1.645, -0.146],
      [x + 0.013, 1.645, -0.146], [x + 0.013, 1.628, -0.146]], 0x32232a)
    m.face([[x - 0.024, 1.652 - s * 0.003, -0.148], [x - 0.024, 1.664, -0.148],
      [x + 0.024, 1.664, -0.148], [x + 0.024, 1.652 + s * 0.003, -0.148]], hair)
  }
  m.face([[-0.021, 1.593, -0.14], [0, 1.645, -0.14], [0, 1.596, -0.173]], 0xd6936b)
  m.face([[0, 1.596, -0.173], [0, 1.645, -0.14], [0.021, 1.593, -0.14]], skin)
  m.face([[-0.021, 1.593, -0.14], [0, 1.596, -0.173], [0.021, 1.593, -0.14]], 0xb06e55)
  m.box(0, 1.565, -0.142, 0.064, 0.009, 0.008, style === 2 || style === 6 ? 0xb3454c : 0x924e40)
  if (style === 3) m.box(0, 1.578, -0.144, 0.103, 0.021, 0.017, hair)
  if (style === 0) m.loft([[1.505, 0.124, 0.142, -0.049], [1.542, 0.172, 0.191, -0.04]], 0x8c5c48, 0.24)
  if (style === 7) {
    for (const x of [-0.047, 0.047]) m.box(x, 1.634, -0.151, 0.078, 0.047, 0.016, 0x293740)
    m.box(0, 1.643, -0.155, 0.024, 0.009, 0.009, 0x262227)
  }

  m.loft([[style === 6 ? 1.46 : 1.567, 0.18, 0.117, 0.055],
    [1.691, 0.252, 0.197, 0.03], [1.742, 0.245, 0.21, 0.013]], hair, 0.255)
  if (style === 1 || style === 3 || style === 5) {
    const cap = style === 1 ? 0xe4e5e2 : style === 3 ? 0x685346 : 0x202c44
    m.loft([[1.686, 0.263, 0.282, -0.015], [1.775, 0.265, 0.28, -0.015],
      [1.832, 0.144, 0.17, -0.009]], cap, 0.32)
    if (style === 5) m.loft([[1.673, 0.283, 0.303], [1.734, 0.284, 0.303]], 0x3d4d69, 0.31)
    else m.loft([[1.686, 0.236, 0.184, -0.129], [1.708, 0.244, 0.178, -0.119]], cap, 0.31)
  } else {
    m.loft([[1.693, 0.238, 0.265, -0.012], [1.759, 0.269, 0.304, -0.019],
      [1.815, 0.174, 0.206, -0.004]], hair, 0.29)
    if (style === 0 || style === 7) {
      m.loft([[1.702, 0.171, 0.084, -0.124, 0.025], [1.768, 0.205, 0.106, -0.132, 0.012],
        [1.82, 0.115, 0.121, -0.074, -0.022]], 0x473128, 0.18)
    }
  }
  if (style === 2) {
    m.rod([0, 1.734, 0.101], [0, 1.772, 0.2], 0.051, 0x8f2840, 7)
    m.loft([[1.428, 0.081, 0.076, 0.214], [1.639, 0.128, 0.156, 0.182],
      [1.807, 0.114, 0.098, 0.156]], hair, 0.27)
  }
  if (style === 4) {
    for (const s of [-1, 1]) {
      m.rod([s * 0.104, 1.63, -0.009], [s * 0.165, 1.63, -0.009], 0.069, 0x253441, 8)
      m.rod([s * 0.163, 1.63, -0.009], [s * 0.174, 1.63, -0.009], 0.048, 0xe7a130, 8)
      m.beam([s * 0.149, 1.652, 0], [s * 0.116, 1.796, 0], 0.031, 0x303640)
    }
    m.box(0, 1.815, 0, 0.236, 0.023, 0.044, 0x343b43)
  }
  if (style === 6) {
    for (const s of [-1, 1]) m.loft([[1.472, 0.075, 0.124, -0.006, s * 0.101],
      [1.725, 0.054, 0.164, -0.026, s * 0.105]], hair)
  }
}

function outfit(m: Geometry, style: number) {
  const { coat, trim, jeans, skin } = looks[style]
  const slim = style === 2 || style === 6
  m.bone = pelvis
  m.loft([[0.828, 0.369, 0.213], [0.967, 0.365, 0.252]], jeans)
  m.bone = spine
  m.rod([0, 1.438, 0], [0, 1.578, -0.01], 0.089, skin, 7, 0.078, 0)
  const hem = style === 6 ? 0.799 : style === 3 ? 0.868 : 0.932
  m.loft([[hem, 0.405, 0.269], [1.098, slim ? 0.327 : 0.378, 0.25],
    [1.364, slim ? 0.4 : 0.455, 0.288, -0.014], [1.445, slim ? 0.394 : 0.453, 0.239],
    [1.481, 0.263, 0.192]], coat, 0.226)
  if (style === 0 || style === 7 || style === 3) {
    m.face([[-0.096, 1.453, -0.143], [0.095, 1.453, -0.143],
      [0.061, 1.364, -0.161], [-0.061, 1.364, -0.161]], style === 3 ? 0x40655b : 0xe0e0d7)
    m.face([[-0.061, 1.364, -0.161], [0.061, 1.364, -0.161],
      [0, 1.193, -0.156]], style === 3 ? 0x40655b : 0xe0e0d7)
    for (const s of [-1, 1]) {
      m.beam([s * 0.113, 1.451, -0.124], [s * 0.017, 1.221, -0.164], 0.04, trim)
      m.beam([s * 0.143, 1.15, -0.123], [s * 0.095, 1.043, -0.135], 0.019, trim)
    }
    if (style === 7) {
      m.face([[0, 1.183, -0.173], [-0.026, 1.368, -0.162], [0, 1.433, -0.151], [0.026, 1.368, -0.162]], 0xb52943)
    } else {
      m.beam([0, 1.236, -0.164], [0, hem + 0.007, -0.14], 0.011, 0xbfb5a1)
      m.loft([[hem - 0.009, 0.405, 0.271], [hem + 0.054, 0.407, 0.276]], style === 0 ? 0x1d2129 : trim)
    }
  }
  if (style === 0) {
    m.loft([[1.436, 0.269, 0.21], [1.515, 0.305, 0.227]], 0x1c2028, 0.245)
    for (const s of [-1, 1]) m.box(0.185 * s, 1.456, 0, 0.103, 0.026, 0.123, trim)
  }
  if (style === 1 || style === 5) {
    for (const y of [1.082, 1.321]) {
      const w = y < 1.2 ? 0.389 : 0.46
      m.loft([[y, w, 0.301, -0.009], [y + 0.052, w, 0.303, -0.009]], trim, 0.23, 0)
    }
    m.box(0, 1.205, -0.166, 0.017, 0.482, 0.014, 0x374458)
  }
  if (slim) {
    m.loft([[1.418, 0.34, 0.298, -0.016], [1.514, 0.288, 0.26, -0.014]], trim, 0.27)
    m.beam([0.088, 1.457, -0.137], [0.038, 1.193, -0.173], 0.072, trim)
    const leather = style === 2 ? 0x955b39 : 0x623b35
    m.beam([-0.195, 1.017, -0.138], [0.161, 1.449, -0.136], 0.032, leather)
    m.loft([[0.849, 0.213, 0.114, -0.126, -0.156], [1.061, 0.235, 0.129, -0.113, -0.156]], leather)
    m.box(-0.155, 0.987, -0.189, 0.041, 0.039, 0.019, 0xf4cb76)
    if (style === 6) m.loft([[1.039, 0.372, 0.277], [1.095, 0.364, 0.269]], leather)
  }
  if (style === 4) {
    m.loft([[1.306, 0.285, 0.142, 0.122], [1.493, 0.35, 0.264, 0.063]], trim)
    m.loft([[0.969, 0.292, 0.143, 0.169], [1.191, 0.35, 0.216, 0.196],
      [1.376, 0.259, 0.152, 0.164]], 0xd5922b)
    m.box(0, 1.132, 0.291, 0.26, 0.135, 0.067, 0xb2652a)
    for (const s of [-1, 1]) m.beam([s * 0.156, 1.442, -0.098], [s * 0.128, 1.171, -0.139], 0.048, 0x323742)
  }
}

function limbs(m: Geometry, style: number, i: number) {
  const { coat, trim, jeans, shoes, skin } = looks[style]
  const s = i ? 1 : -1, x = s * 0.099
  m.bone = thigh + i
  m.loft([[0.101, 0.145, 0.163, 0, x], [0.427, 0.137, 0.149, 0, x],
    [knee, 0.144, 0.171, -0.015, x], [0.587, 0.157, 0.166, 0, x],
    [0.923, 0.187, 0.218, 0, x]], jeans, 0.209)
  if (style === 1) {
    // Лампас повторяет кольца штанины и сгибается вместе с коленом.
    const edge = [[0.109, 0.173], [0.427, 0.169], [knee, 0.173], [0.587, 0.18], [0.918, 0.194]]
    for (let j = 1; j < edge.length; j++) {
      const [y0, x0] = edge[j - 1], [y1, x1] = edge[j]
      m.face([[x0 * s, y0, 0.014 * s], [x0 * s, y0, -0.014 * s],
        [x1 * s, y1, -0.014 * s], [x1 * s, y1, 0.014 * s]], trim)
    }
  }
  if (style === 6 || style === 5) {
    m.loft([[0.092, 0.157, 0.172, 0, x], [style === 6 ? 0.415 : 0.233, 0.168, 0.185, 0, x]], shoes)
  }
  m.bone = foot + i
  m.loft([[0, 0.151, 0.316, -0.06, x], [0.036, 0.155, 0.318, -0.06, x]],
    style < 3 || style === 4 ? 0xd4cdc0 : 0x242125, 0.23, 1)
  m.loft([[0.035, 0.154, 0.315, -0.06, x], [0.085, 0.15, 0.293, -0.052, x],
    [0.148, 0.133, 0.166, 0, x]], shoes, 0.23, 2)

  m.bone = arm + i
  const sleeve = style === 5 ? jeans : coat
  m.loft([[0.892, 0.105, 0.12, -0.045, s * 0.286],
    [1.046, 0.128, 0.14, -0.009, s * 0.281], [elbow, 0.134, 0.144, 0, s * 0.279],
    [1.214, 0.147, 0.16, 0, s * 0.267], [1.395, 0.158, 0.186, 0, s * 0.237],
    [1.451, 0.1, 0.124, 0, s * 0.232]], sleeve, 0.224)
  if (style === 1 || style === 5) m.box(s * 0.325, 1.322, 0, 0.024, 0.079, 0.131, trim)
  m.bone = forearm + i
  m.loft([[0.882, 0.102, 0.116, -0.049, s * 0.285], [0.937, 0.119, 0.137, -0.036, s * 0.287]],
    style === 0 || style === 5 ? 0x1d242f : trim, 0.2, 0)
  m.loft([[0.764, 0.071, 0.09, -0.074, s * 0.279], [0.839, 0.093, 0.113, -0.064, s * 0.283],
    [0.903, 0.08, 0.083, -0.044, s * 0.286]], style === 5 ? 0x554b3c : skin, 0.253, 1)
}

function personGeometry(style: number) {
  const cached = people.get(style)
  if (cached) return cached
  const m = new Geometry()
  outfit(m, style)
  faceAndHair(m, style)
  limbs(m, style, 0)
  limbs(m, style, 1)
  const geometry = m.build()
  const { position, skinIndex, skinWeight } = geometry.attributes
  // Один непрерывный рукав и одна штанина. У сгиба соседние кости
  // делят вес, чтобы при беге не раскрывались щели на коленях и локтях.
  for (let i = 0; i < position.count; i++) {
    const b = skinIndex.getX(i)
    if (b !== thigh && b !== thigh + 1 && b !== arm && b !== arm + 1) continue
    const y = b < arm ? knee : elbow
    const weight = THREE.MathUtils.clamp(0.5 + (y - position.getY(i)) / 0.15, 0, 1)
    skinIndex.setY(i, b + 2)
    const normalized = Math.round(weight * 255) / 255
    skinWeight.setXY(i, 1 - normalized, normalized)
  }
  const scale = looks[style].scale
  geometry.scale(scale, scale, scale)
  people.set(style, geometry)
  return geometry
}

function styleIndex(style: number) {
  return ((style | 0) % looks.length + looks.length) % looks.length
}

/** Статичная нейтральная поза, подходит для InstancedMesh без скелета. */
export function makeBystander(style: number): THREE.Mesh {
  return new THREE.Mesh(personGeometry(styleIndex(style)), paint)
}

/** Один SkinnedMesh. Кости принадлежат конкретному персонажу. */
export function makePerson(style: number): THREE.Group {
  const index = styleIndex(style)
  const scale = looks[index].scale
  const group = new THREE.Group()
  const mesh = new THREE.SkinnedMesh(personGeometry(index), paint)
  const bones: THREE.Bone[] = []
  function joint(id: number, parent: THREE.Object3D, x: number, y: number) {
    const bone = new THREE.Bone()
    bone.position.set(x * scale, y * scale, 0)
    bones[id] = bone
    parent.add(bone)
  }
  joint(pelvis, mesh, 0, hip)
  joint(spine, bones[pelvis], 0, 0)
  joint(head, bones[spine], 0, 1.533 - hip)
  for (let i = 0; i < 2; i++) {
    const s = i ? 1 : -1
    joint(thigh + i, bones[pelvis], s * 0.099, 0)
    joint(shin + i, bones[thigh + i], 0, knee - hip)
    joint(foot + i, bones[shin + i], 0, ankle - knee)
    joint(arm + i, bones[spine], s * 0.237, shoulder - hip)
    joint(forearm + i, bones[arm + i], s * 0.042, elbow - shoulder)
  }
  mesh.bind(new THREE.Skeleton(bones))
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.91 * scale, 0), 1.32 * scale)
  mesh.userData.scale = scale
  group.add(mesh)
  return group
}

/** Фаза закреплена за пассажиром, даже когда ему достаётся другая модель из пула. */
export function poseWaitingPerson(group: THREE.Group, time: number, phase: number): void {
  const mesh = group.children[0] as THREE.SkinnedMesh
  const bones = mesh.skeleton.bones
  const scale: number = mesh.userData.scale
  const bias = Math.sin(phase * 37)
  const shift = 0.024 * bias + 0.045 * Math.sin(time * (0.48 + 0.13 * bias) + phase * 51)
  const period = 24 + 10 * ((phase * 13) % 1)
  const t = (time + phase * 7 * period) % period
  // Два взгляда вдоль дороги за цикл. К рукаву взгляд опускается чуть позже руки.
  const road = 1 - THREE.MathUtils.smoothstep(Math.abs(t % (period / 2) - period * 0.34), 0.65, 1.85)
  const sleeve = 1 - THREE.MathUtils.smoothstep(Math.abs(t - 2.5), 0.44, 1.3)
  const down = 1 - THREE.MathUtils.smoothstep(Math.abs(t - 2.58), 0.32, 1.04)

  // Переносим таз по дуге вокруг щиколоток, сохраняя обе подошвы на месте.
  const reach = (hip - ankle) * scale
  bones[pelvis].position.set(-reach * Math.sin(shift), ankle * scale + reach * Math.cos(shift), 0)
  bones[pelvis].rotation.set(0, 0, 0)
  for (let i = 0; i < 2; i++) {
    bones[thigh + i].rotation.set(0, 0, shift)
    bones[shin + i].rotation.x = 0
    bones[foot + i].rotation.set(0, 0, -shift)
  }
  bones[spine].rotation.set(-0.025 - 0.09 * down, 0.07 * bias - 0.16 * road, -0.45 * shift)
  bones[head].rotation.set(-0.04 - 0.56 * down, (0.12 * bias - 0.65 * road) * (1 - down) + 0.32 * down, 0.32 * shift)
  bones[arm].rotation.set(-0.08 + 0.04 * bias + 0.59 * sleeve, -0.82 * sleeve * sleeve, 0)
  bones[forearm].rotation.x = 0.18 - 0.08 * bias + 1.32 * sleeve
  bones[arm + 1].rotation.set(-0.08 - 0.05 * bias + 0.5 * shift, 0, 0)
  bones[forearm + 1].rotation.x = 0.2 + 0.09 * bias - 0.4 * shift
}

/** Сиденье вагона высотой 48 см. Ступни опираются на пол независимо от роста. */
export function poseSeated(group:THREE.Group,time:number,phase:number){
  const mesh=group.children[0] as THREE.SkinnedMesh
  const bones=mesh.skeleton.bones,scale=mesh.userData.scale
  const sway=Math.sin(time*1.35+phase)*.018
  const lift=.48+.081*scale
  const angle=Math.acos(THREE.MathUtils.clamp((lift-knee*scale)/((hip-knee)*scale),-.75,1))
  bones[pelvis].position.set(0,lift,0)
  for(let i=0;i<2;i++){
    bones[thigh+i].rotation.x=angle
    bones[shin+i].rotation.x=-angle
    bones[arm+i].rotation.x=.16
    bones[forearm+i].rotation.x=1.28
  }
  bones[spine].rotation.set(-.04-.055*Math.cos(phase),0,sway)
  bones[head].rotation.set(-.16+.1*Math.sin(phase),.32*Math.sin(time*.49+phase),-sway)
}

/** Фаза в радианах, 2π = два шага. Положение и ориентацию группы задаёт игра. */
export function posePerson(group: THREE.Group, phase: number, speed: number): void {
  const mesh = group.children[0] as THREE.SkinnedMesh
  if (!mesh?.isSkinnedMesh) return
  const bones = mesh.skeleton.bones
  const scale: number = mesh.userData.scale
  const amount = THREE.MathUtils.clamp(speed / 1.55, 0, 1)
  const run = THREE.MathUtils.smoothstep(speed, 1.65, 6.7)
  const swing = Math.sin(phase) * amount, advance = Math.cos(phase)
  const lean = 0.048 * amount + 0.21 * run
  let height = 0
  for (let i = 0; i < 2; i++) {
    const s = i ? -1 : 1
    const step = swing * s
    const lift = Math.max(0, advance * s - 0.22 * step)
    const bend = amount * (0.117 + (0.754 + 0.765 * run) * lift * lift)
    const upper = (0.475 + 0.318 * run) * step + 0.48 * bend
    const lower = upper - bend
    const pitch = (0.21 + 0.155 * run) * step - 0.27 * bend
    // В пуле прохожих после ожидания также сбрасываем боковой наклон и поворот плеча.
    bones[thigh + i].rotation.set(upper, 0, 0)
    bones[shin + i].rotation.x = -bend
    bones[foot + i].rotation.set(pitch - lower, 0, 0)
    bones[arm + i].rotation.set(-step * (0.43 + 0.384 * run) - 0.329 * run, 0, 0)
    bones[forearm + i].rotation.x = amount * 0.178 + 1.047 * run + 0.111 * step
    // Держим опорную пятку или носок у земли при смене длины шага.
    const reach = (hip - knee) * Math.cos(upper) + (knee - ankle) * Math.cos(lower)
      + ankle * Math.cos(pitch) + (pitch > 0 ? 0.098 : -0.218) * Math.sin(pitch)
    height = Math.max(height, reach)
  }
  bones[pelvis].position.set(0, (height + run * 0.084 * swing * swing) * scale, 0)
  bones[pelvis].rotation.set(0, -0.115 * swing, 0)
  bones[spine].rotation.set(-lean, (0.222 + 0.098 * run) * swing, 0.025 * swing)
  bones[head].rotation.set(lean * 0.694, -(0.091 + 0.074 * run) * swing, -0.018 * swing)
}

// Промежуточный кадр для перехода от походки или ожидания к реакции и обратно.
// Один буфер на все вызовы. Положение меняется только у таза, остальные кости вращаются.
const previous = new Float64Array(3 + 13 * 3)

/** Накладываем на обычную позу взрослого прохожего. Поворот группы уже
 * направляет спину по импульсу. Зеркальный вариант меняет опорную руку. */
export function poseImpactPerson(group: THREE.Group, hit: PedestrianImpact, mirror: number) {
  const mesh = group.children[0] as THREE.SkinnedMesh
  const bones = mesh.skeleton.bones
  const scale: number = mesh.userData.scale
  const { smoothstep, lerp } = THREE.MathUtils
  const weight = hit.returning ? 1 - smoothstep(hit.blend, 0, 1)
    : smoothstep(hit.flight ? hit.fall : hit.step, 0, 0.24)
  if (weight < 1) {
    bones[pelvis].position.toArray(previous)
    for (let i = 0; i < bones.length; i++) {
      const { x, y, z } = bones[i].rotation
      previous[3 + i * 3] = x
      previous[4 + i * 3] = y
      previous[5 + i * 3] = z
    }
  }
  if (hit.returning) {
    posePerson(group, hit.stride, hit.speed)
  } else if (!hit.flight) {
    const brace = Math.sin(Math.PI * hit.step)
    posePerson(group, mirror * (1.5 - 4.2 * hit.step), brace * 1.65)
    bones[spine].rotation.x += 0.24 * brace
    bones[head].rotation.x -= 0.33 * brace
    for (let i = 0; i < 2; i++) {
      bones[arm + i].rotation.z = (i ? 1 : -1) * 0.68 * brace
      bones[forearm + i].rotation.x += 0.46 * brace
    }
  } else {
    const air = Math.sin(Math.PI * hit.fall)
    const down = smoothstep(hit.fall, 0, 1)
    // Сначала поднять голову и плечи, подтянуть стопы под таз, затем распрямить ноги.
    const sit = smoothstep(hit.rise, 0, 0.53)
    const plant = smoothstep(hit.rise, 0.16, 0.63)
    const stand = smoothstep(hit.rise, 0.57, 1)
    const brace = smoothstep(hit.rise, 0.07, 0.2) - smoothstep(hit.rise, 0.2, 0.4)
    const crouch = plant - stand
    const lying = down * (1 - plant)
    const tilt = 1.49 * lying - 0.18 * crouch
    const trunk = 1.42 * down * (1 - sit) - 0.59 * (sit - stand)
    const lean = mirror * (sit - stand)
    bones[pelvis].rotation.set(tilt, 0, 0)
    bones[spine].rotation.set(trunk - tilt, 0.12 * lean, 0.13 * lean)
    bones[head].rotation.set(-0.23 * lying - 0.24 * air + 0.32 * crouch, -0.18 * mirror * lying, 0)

    // У рюкзака и хвоста волос своя толщина. Считаем опору по профилю
    // модели, пятке и носку без обхода вершин деформированной сетки.
    const back = Math.max(0.16, mesh.geometry.boundingBox!.max.z / scale - 0.01)
    let height = back
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1, sign = side * mirror
      const rest = 1.91 + 0.12 * sign
      const heel = 1.14
      const reach = back - (hip - knee) * Math.cos(rest) - ankle * Math.cos(heel) - 0.098 * Math.sin(heel)
      const shinRest = Math.acos(THREE.MathUtils.clamp(reach / (knee - ankle), -1, 1))
      const upper = rest * lying + (0.53 + 0.20 * sign) * air + 1.19 * crouch
      const lower = shinRest * lying - (0.39 - 0.16 * sign) * air - 1.04 * crouch
      const pitch = heel * lying - 0.27 * air
      // Углы сегментов выше абсолютные. Скелету нужны повороты относительно родителя.
      bones[thigh + i].rotation.set(upper - tilt, 0, 0)
      bones[shin + i].rotation.x = lower - upper
      bones[foot + i].rotation.set(pitch - lower, 0, 0)
      height = Math.max(height, (hip - knee) * Math.cos(upper) + (knee - ankle) * Math.cos(lower)
        + ankle * Math.cos(pitch) + (pitch > 0 ? 0.098 : -0.218) * Math.sin(pitch))
      const push = sit - stand
      const support = sign > 0 ? brace : 0
      const spread = 0.43 * lying + (0.74 - 0.24 * sign) * air + 0.58 * push + 0.06 * support
      bones[arm + i].rotation.set((0.58 + 0.41 * sign) * air - 0.13 * lying
        + (sign > 0 ? -0.33 : 1.23) * push - 0.65 * support, 0, side * spread)
      bones[forearm + i].rotation.x = 0.19 * lying + 0.67 * air + 0.51 * push
    }
    bones[pelvis].position.set(0, height * scale, 0)
  }
  if (weight < 1) {
    const p = bones[pelvis].position
    p.set(lerp(previous[0], p.x, weight), lerp(previous[1], p.y, weight), lerp(previous[2], p.z, weight))
    for (let i = 0; i < bones.length; i++) {
      const r = bones[i].rotation, j = 3 + i * 3
      r.set(lerp(previous[j], r.x, weight), lerp(previous[j + 1], r.y, weight), lerp(previous[j + 2], r.z, weight))
    }
  }
}
