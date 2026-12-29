import * as THREE from 'three'
import { shapes, type CarKind } from './cars/spec.ts'
import { Builder } from './cars/mesh.ts'
import { bike } from './cars/bike.ts'
import { body } from './cars/body.ts'
import { cabin, windows, mirrors } from './cars/cabin.ts'
import { passengerTrim } from './cars/trim.ts'
import { transit } from './cars/transit.ts'
import { wheels } from './cars/wheels.ts'
import { optics, lampDepth } from './cars/optics.ts'

export type { CarKind } from './cars/spec.ts'

interface Point { x: number; y: number; z: number }

export { CAR_SIZE } from './cars/spec.ts'
/** Центры правой фары и правого фонаря. Для левой пары поменять знак X. */
export const CAR_LIGHTS = {} as Record<CarKind, { front: Point; rear: Point }>
for (const kind of Object.keys(shapes) as CarKind[]) {
  const { front, rear } = shapes[kind]
  const { f, b } = new Builder(kind, false)
  CAR_LIGHTS[kind] = {
    front: {x: front[0], y: front[1], z: f-lampDepth},
    rear: {x: rear[0], y: rear[1], z: b+lampDepth},
  }
}

CAR_LIGHTS.bike={front:{x:0,y:.83,z:-1.008},rear:{x:0,y:.84,z:1.018}}

const traffic = new THREE.MeshLambertMaterial({vertexColors: true})
// Цвет краски уже в вершинах. У экземпляра в красном канале храним
// долю видимых пикселей, в двух остальных — по четыре зоны урона.
// Один непрозрачный проход без новых групп по повреждениям.
traffic.onBeforeCompile=shader=>{
  shader.vertexShader='attribute vec2 panel;\n'+shader.vertexShader.replace('#include <color_vertex>',`
    #include <color_vertex>
    #ifdef USE_INSTANCING_COLOR
      vColor = vec4(color.rgb, instanceColor.r);
    #endif
  `).replace('#include <begin_vertex>',`
    #include <begin_vertex>
    #ifdef USE_INSTANCING_COLOR
      if (instanceColor.g + instanceColor.b > 0.) {
        int shift = (position.x > 0. ? 4 : 0) + (position.z > 0. ? 8 : 0);
        float endD = float((int(instanceColor.g) >> shift) & 15) / 15.;
        float sideD = float((int(instanceColor.b) >> shift) & 15) / 15.;
        transformed.x -= .17 * sideD * panel.x;
        transformed.z -= .34 * endD * panel.y;
        transformed.y += .08 * endD * abs(panel.y);
      }
    #endif
  `)
  shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',`
    #include <alphatest_fragment>
    if (vColor.a < 1.0) {
      float pattern = fract(52.982 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711, 0.00584))));
      if (pattern >= vColor.a) discard;
    }
  `)
}
const finishes = [
  [0.26, 0.27], // лак
  [0.81, 0.03], // пластик и резина
  [0.14, 0.13], // стёкла
  [0.32, 0.44], // металл
  [0.19, 0.05], // оптика
].map(([roughness,metalness]) => new THREE.MeshStandardMaterial({vertexColors:true, roughness, metalness}))

function template(kind: CarKind, detailed: boolean,riders:0|1|2) {
  const m = new Builder(kind,detailed)
  if(kind==='bike')bike(m,riders)
  else {
    body(m)
    const shell = cabin(m)
    if (m.tall) transit(m,shell)
    else passengerTrim(m,windows(m,shell))
    mirrors(m)
    optics(m)
    wheels(m)
  }
  return { tint: m.bake(), colors: new Map<number, THREE.BufferGeometry>() }
}

const cache = new Map<string, ReturnType<typeof template>>()

/**
 * +Y вверх, перед вдоль −Z, асфальт на y=0. Цвет передаётся в sRGB, например
 * 0x182338 для тёмно-синего седана. У каждой группы один Mesh без смещений.
 * Геометрии и материалы общие, их не следует изменять или удалять для одной
 * машины. Для InstancedMesh достаточно geometry и material первого потомка.
 */
export function makeCar(kind: CarKind, color: number, detailed = false, riders:0|1|2=0): THREE.Group {
  const key = (detailed ? kind+'-detail' : kind)+(kind==='bike'?'-'+riders:'')
  let entry = cache.get(key)
  if (!entry) {
    entry = template(kind,detailed,riders)
    cache.set(key,entry)
  }
  const rgb = color & 0xffffff
  let geometry = entry.colors.get(rgb)
  if (!geometry) {
    geometry = entry.tint(rgb)
    // Ограничиваем число удерживаемых окрасок при случайной палитре трафика.
    if (entry.colors.size >= 32) entry.colors.delete(entry.colors.keys().next().value!)
    entry.colors.set(rgb,geometry)
  }
  const car = new THREE.Group()
  car.name = kind
  car.add(new THREE.Mesh(geometry,detailed ? finishes : traffic))
  return car
}
