import {PITCH,type CityData,type Feature} from '../world/tiles.ts'
import {TAU} from '../math.ts'
import type {Roads} from '../world/roads.ts'
import type {Elevation} from './architecture.ts'
import {GRAIN} from './batch.ts'
import {approach} from './storefronts.ts'
import {clearOfRoads,type Decor} from './streets.ts'

// Метры вдоль стены от её середины в системе eachWall. У отдельных дверей
// указан отступ лавки от стены. Ноль оставляет тротуар у крыльца свободным.
type Bed=[wall:number,u:number,width:number,depth?:number]
type Court={seed:number;x:number;z:number;beds:Bed[];benchDepth?:Record<number,number>}
const courts:Record<string,Court>={
  '2 к4':{seed:42735,x:-1353.25,z:6526.35,benchDepth:{2:1.26},
    // У внутреннего угла оставляем дерево, которое добавляет соседняя стена.
    beds:[[1,-15.4,5.4],[1,-2.2,4.4],[2,9.3,4.8],[2,-4.5,3.8,6.5]]},
  '2 к5':{seed:42543,x:-1405.05,z:6438.65,benchDepth:{2:1.26},
    beds:[[0,-20.3,4.8],[0,11.3,6.6],[0,21.6,5.4]]},
  '2 к6':{seed:42544,x:-1495.65,z:6351.85,beds:[[31,.5,7.2],[31,16,4.4],[1,5.8,4.2]]},
  '2 к1':{seed:42517,x:-1440.75,z:6559,beds:[[5,-.4,7.2]]},
  '2 к2':{seed:42522,x:-1550.6,z:6396.65,beds:[[4,1.5,5.4]]},
  '2 к3':{seed:42521,x:-1602.2,z:6326.95,beds:[[4,0,4.6]]},
  '4':{seed:42447,x:-1559.15,z:6878.25,beds:[[3,1,6]]},
  '6 к1':{seed:42539,x:-1653.65,z:6925.35,beds:[[2,-12,6],[2,8,4.8]]},
  '8 к1':{seed:42452,x:-1652.85,z:7027.2,beds:[[5,.2,6]]},
  '16':{seed:25759,x:-1887.6,z:7341.95,beds:[[3,-.6,6]]},
  '26 к1':{seed:40217,x:-2195,z:7744.45,beds:[[2,10,5.4]]},
  '36 к2':{seed:38807,x:-2418.2,z:7975.6,beds:[[1,0,6]]},
  '36 к3':{seed:38803,x:-2406.55,z:7929.3,beds:[[2,3,6]]},
  // Тротуары 50153 и 18457 проходят вплотную к крыльцам.
  '36 к1':{seed:38812,x:-2370.8,z:7986,beds:[],benchDepth:{1:.86}},
  '42 к2':{seed:38817,x:-2559.2,z:8017.85,beds:[],benchDepth:{0:0}}
}

export function houseCourt(f:Feature){
  if(f.house?.street!=='Большая Черёмушкинская улица')return
  const c=courts[f.house.no]
  if(c?.seed===f.seed&&Math.abs(f.x-c.x)<.1&&Math.abs(f.z-c.z)<.1)return c
}

// Покрышка, выкрашенная известью, с низкими бархатцами.
function tyreBed(a:Elevation,seed:number){
  const rim=(i:number,r:number,y:number)=>a.pt(r*Math.sin(i*TAU/10),y,r*Math.cos(i*TAU/10))
  for(let i=0;i<10;i++){
    const p=rim(i,.52,.13),q=rim(i+1,.52,.13)
    a.b.quad(rim(i,.5,-.11),rim(i+1,.5,-.11),q,p,0xb7b5a2)
    a.b.quad(p,q,rim(i+1,.36,.19),rim(i,.36,.19),0xe8e4d7)
    a.b.triangle(rim(i,.36,.19),rim(i+1,.36,.19),a.pt(0,.44,0),i%2?0x517432:0x728c3d)
    const petal=a.at(0,0,i*TAU/10)
    petal.disk(0,.31+i%3*.037,.25,.085,(i+seed)%3?0xf9b42b:0xdf5c28,.071,5)
  }
}

/** Низкая решётка по внешнему краю палисадника. Вдоль отмостки остаётся
 * проход. Стойки и секции повторяют уклон, кусты попадают в общий слой листвы. */
export function frontGarden(a:Elevation,wall:number,c:Court,d:Decor,g:Roads,world:CityData){
  let planted=false
  for(const [i,u,w,depth=4.8] of c.beds){
    if(i!==wall)continue
    const row=a.at(u,depth),left=-w/2,n=Math.ceil(w/2.6),step=w/n
    let clear=true
    for(let k=0;k<=2*n&&clear;k++){
      const [x,,z]=row.pt(left+k*step/2,0,-.8)
      clear=!world.onPaving(x,z,1.22)&&!world.blocked(x,z,1.25)&&!world.onTrack(x,z,1.4)&&
        !world.has(x,z,PITCH,1.3)&&!approach(x,z)&&clearOfRoads(g,x,z,1.5)
    }
    if(!clear)continue
    planted=true
    const seed=c.seed+Math.round(10*u),iron=seed%2?0x2d685c:0x32637a
    const [x,,z]=row.pt(left,0,-.96),[end,,back]=row.pt(-left,0,-.96)
    row.b.strip(x,z,end,back,-.056,-.056,1.56,0x806344,GRAIN,1,w/3)
    for(let k=0;k<=n;k++){
      const t=left+k*step
      row.box(t,-.16,0,.074,.74,.074,iron,0xffdb70)
      if(!k)continue
      row.beam(t-step,.49,0,t,.49,0,.052,seed%3?iron:0xe9c55f)
      row.beam(t-step,.11,0,t,.11,0,.045,iron)
      for(const s of [-1,1])row.beam(t-step/2,.49,0,t-step/2+s*step*.46,.11,0,.041,iron)
    }
    d.obstacles.push({x:row.x,z:row.z,w:w+.074,d:.074,heading:-row.turn})
    for(let k=0;k<n;k++){
      const t=left+(k+.5)*step
      if(!k&&seed%3===0){
        tyreBed(row.at(t,-1.03),seed)
        continue
      }
      const [x,,z]=row.pt(t,0,-1.03)
      d.plants.push({x,z,r:.74+(seed+k)%4*.095,seed:seed+k,type:8})
    }
  }
  return planted
}

type Spot=[u:number,v:number]
export type PlayPlan={
  slide?:Spot;swing?:Spot;box?:Spot;seats:Spot[];bin?:Spot
  houses?:[u:number,v:number,turn:number][];shade?:boolean;single?:boolean
}

// Оси участков совпадают с длинной стороной исходного контура.
// Меняем места типовых снарядов, оставляя прежние покрытие и ограду.
export function playPlan(f:Feature):PlayPlan|undefined{
  // 803662634. Оставляем проход между песочницей и лестницей горки.
  if(f.seed===60202&&Math.hypot(f.x+1399.95,f.z-6523)<.1)
    return {slide:[0,0],swing:[0,3.35],box:[-4.3,-3.1],seats:[[3.5,-3.65]],bin:[1.65,-3.65],shade:true}
  // 803662633. Сквозная дорожка у к5 проходит по u ≈ −2,55.
  if(f.seed===60201&&Math.hypot(f.x+1431.95,f.z-6438)<.1)
    return {slide:[4.1,-.8],swing:[-8.4,.45],box:[9.1,-.8],seats:[[3.3,3.55],[8.3,3.55]],bin:[1.55,3.55]}
  // 1087020433. Узел 13113924846 попадает на место типовой горки.
  if(f.seed===40337&&Math.hypot(f.x+1536.25,f.z-6350.75)<.1)
    return {houses:[[-1.32,-.83,Math.PI/2]],box:[-5.7,-.85],seats:[[-6.6,2.1]],bin:[-4.61,2.4]}
  // 1280137250, двор 20 к3. По сторонам диагонали два домика и одиночные
  // качели. Правую лавку сдвигаем с отмеченного в плане тополя.
  if(f.seed===22562&&Math.hypot(f.x+2149.05,f.z-7555.85)<.1)
    return {houses:[[10.65,-.3,-.48],[-1,4.75,Math.PI-.48]],swing:[8,9.4],single:true,
      seats:[[-4,-5],[0,-5],[6.6,-5.8]],bin:[-1.65,-5]}
}

/** Крашеный грибок над песочницей. Нижнюю сторону видно ребёнку и с лавочки. */
export function sandShade(a:Elevation){
  a.box(0,.1,0,.135,2.22,.135,0x33716b)
  const rim=(i:number)=>a.pt(1.34*Math.cos(i*Math.PI/6),1.83,-1.34*Math.sin(i*Math.PI/6))
  const top=a.pt(0,2.33,0)
  for(let i=0;i<12;i++){
    const p=rim(i),q=rim(i+1)
    a.b.triangle(top,p,q,i%3?0xba4532:0xf5c354)
    a.b.triangle(top,q,p,0xe9ce9d)
  }
  a.box(0,2.28,0,.12,.15,.12,0xffdb79)
}

/** Дощатый домик с открытым входом, двумя окнами и полкой. */
export function playhouse(a:Elevation,d:Decor,alternate:boolean){
  const teal=0x256962,cream=0xffdb93,roof=alternate?0x3f6791:0xb54635,trim=alternate?0xa94432:0x3f6791
  a.box(0,-.17,0,2.06,.34,1.88,trim,0xc79962)
  for(const s of [-1,1]){
    for(const v of [-.84,.84])a.box(.94*s,.12,v,.11,1.56,.11,teal)
    for(let i=0;i<4;i++)a.box(.94*s,.18+i*.143,0,.076,.134,1.61,i%2?0xe4ac4b:cream)
    a.box(.94*s,.76,0,.23,.074,1.74,trim)
    a.box(.94*s,.82,0,.067,.78,.073,cream)
    a.box(.94*s,1.52,0,.106,.14,1.75,teal)
    a.box(0,1.55,.84*s,2.02,.12,.12,teal)
    a.b.triangle(a.pt(-s,1.67,.84*s),a.pt(s,1.67,.84*s),a.pt(0,2.28,.84*s),cream)
    a.beam(0,2.32,1.07*s,-1.19,1.59,1.07*s,.09,teal)
    a.beam(0,2.32,1.07*s,1.19,1.59,1.07*s,.09,teal)
    a.b.quad(a.pt(0,2.32,s*1.07),a.pt(s*1.19,1.59,s*1.07),
      a.pt(s*1.19,1.59,-s*1.07),a.pt(0,2.32,-s*1.07),roof)
  }
  a.box(0,.16,-.84,1.8,.66,.085,trim)
  a.box(0,.81,-.84,1.83,.08,.23,cream)
  a.box(0,2.28,0,.11,.08,2.22,0x853825)
  d.obstacles.push({x:a.x,z:a.z,w:2.06,d:1.88,heading:-a.turn})
}
