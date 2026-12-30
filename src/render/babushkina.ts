import {ground} from '../world/relief.ts'
import type {Roads} from '../world/roads.ts'
import {HOUSE,PATH,PITCH,type CityData,type Feature} from '../world/tiles.ts'
import {doorwayOffsets,eachWall,Elevation} from './architecture.ts'
import {BARE,BARE_BRICK,BRICK_WINDOWS,FELT,GRAIN,LIT,LOGGIA,METAL,SLABS,WINDOWS,
  tint,type Batch,type P3} from './batch.ts'
import {frontGarden} from './cheremushki-courts.ts'
import {oldBalcony,porch} from './housing-details.ts'
import type {Address} from './plates.ts'
import {clearOfRoads,type Decor} from './streets.ts'

type Home={
  way:number;no:string;x:number;z:number;points:number[];doors:number[]
  face:number;trim:number;beds:Parameters<typeof frontGarden>[2]['beds']
}

// Ивана Бабушкина, 12. У кирпичных башен II-18 лестницы с противоположных
// сторон. Вдоль трёх подъездов II-05 идёт проезд, палисадники у торца и с тыла.
const homes:Home[]=[
  {way:39129841,no:'12 к1',x:-3620.2,z:7040,doors:[4,136],
    points:[-3621.1,7055,-3633.4,7047.2,-3619.2,7025,-3607,7032.8,-3614.7,7044.9],
    face:0xe6d6b3,trim:0xa06448,beds:[[0,5.1,3.8,2.77],[3,1.8,6.45,3.5],[2,-5,6.5,2.85]]},
  {way:39129842,no:'12 к2',x:-3678.65,z:7004.5,doors:[2,136],
    points:[-3679.5,7019.9,-3691.8,7012.5,-3684.4,7000.2,-3677.8,6989.1,-3665.5,6996.5],
    face:0xd9caaa,trim:0x935e48,beds:[[2,-6.5,6.6,3.7],[2,6.4,6.8,3.66]]},
  {way:30350531,no:'12 к3',x:-3735.15,z:7083.25,doors:[5,8,6,8,6,238],
    points:[-3751.1,7120.4,-3762.5,7113.1,-3719.2,7046.1,-3707.8,7053.5,
      -3718.2,7069.5,-3731.2,7089.5,-3744.5,7110.2],
    face:0xe2c895,trim:0xf8e8c9,beds:[[1,0,6.5,2.56],[2,-18.7,6.35,3.51],[2,3,7.15,3.23]]}
]

function home(f:Feature){
  if(f.house?.street!=='улица Ивана Бабушкина'||f.kind!==HOUSE||
      f.arcade||f.volumes||f.holes||f.estimatedDoors)return
  const h=homes.find(o=>o.no===f.house!.no),d=f.entrances
  if(!h||!d||f.seed!==(h.way&65535)||Math.hypot(f.x-h.x,f.z-h.z)>.05)return
  const tower=h.no!=='12 к3'
  if(f.house.levels===(tower?9:5)&&Math.abs(f.height-(tower?27.5:16.2))<.05&&
     f.p.length===h.points.length&&h.points.every((v,i)=>Math.abs(f.p[i]-v)<.05)&&
     d.length===h.doors.length&&h.doors.every((v,i)=>d[i]===v))return h
}

// Объединяем только прямые участки. Сначала восстанавливаем координаты
// входов по исходным звеньям и дециметрам, затем проецируем на весь фасад.
function walls(b:Batch,f:Feature,h:Home,draw:(a:Elevation,w:number,i:number,doors:number[])=>void){
  const p=f.p,ring=h.no==='12 к2'?[...p.subarray(0,4),...p.subarray(6)]:p.subarray(0,8)
  const doors=doorwayOffsets(b,f)
  eachWall(b,ring,(a,w,i)=>draw(a,w,i/2,doors(a,w).sort((l,r)=>l-r)))
}

const cream=0xf5ebd6,iron=0x5a605d

// У ближнего к шлагбауму подъезда до асфальта всего 0,97 м.
// Вылет нижней ступени 70 см, край навеса в 75 см от стены.
function shallowEntry(a:Elevation,y:number,id:number){
  a.box(0,y-.16,.33,2.36,.31,.74,0x776b5e,0xb7ae9f)
  a.box(0,y+.15,.19,2.12,.14,.48,0x968a7e,0xc0b8a7)
  a.box(0,y+.29,.042,2.16,2.21,.17,cream)
  a.panel(0,y+.29,.14,1.64,2.19,0x332f29)
  a.panel(0,y+.32,.156,1.49,2.08,[0x485d58,0x5b4838,0x385566][id])
  a.panel(.24,y+.32,.172,.028,2.08,0x252525)
  a.box(.14,y+1.11,.21,.036,.34,.075,0xb1a892)
  a.panel(.42,y+1.31,.174,.19,.3,0x242628)
  a.panel(.42,y+1.47,.182,.145,.081,0x779987)
  for(const s of [-1,1])a.beam(s*.99,y+2.03,.12,s*.99,y+2.49,.65,.055,iron)
  a.ledge(0,y+2.48,.35,2.47,.17,.8,0xaaa799)
  a.panel(0,y+2.39,.19,.32,.09,0xffdb9c,LIT)
}

// Плиты и решётки нижних балконов видны с земли. Верхний ряд остекления
// и дальний силуэт набираются целой полосой на каждом выступе.
function balconies(a:Elevation,x:number,y:number,step:number,n:number,id:number,near:boolean){
  const w=n===9?2.74:2.46,first=n===9?2:1,split=near?Math.min(n,5):first
  for(let i=first;i<split;i++)oldBalcony(a,x,y+i*step,w,step,id+7*i,i===n-1,true)
  if(split===n)return
  const lo=y+step*split,hi=y+step*n,c=id%2?0xdfd7c6:0xb5b8af,d=a.at(x,0)
  d.panel(0,lo,.84,w,hi-lo,c,LOGGIA,1,n-split,id%81,split)
  for(const s of [-1,1]){
    d.at(s*w/2,.42,s*Math.PI/2).panel(0,lo,0,.84,hi-lo,tint(c,.8),LOGGIA,1,n-split,id%81,split)
  }
  if(!near)return
  const l=-w/2,r=w/2
  a.b.quad(d.pt(l,lo,0),d.pt(r,lo,0),d.pt(r,lo,.84),d.pt(l,lo,.84),0x837f74)
  a.b.quad(d.pt(l,hi,.84),d.pt(r,hi,.84),d.pt(r,hi,0),d.pt(l,hi,0),iron)
}

function towerRoof(a:Elevation,x:number,y:number,near:boolean){
  const lift=a.at(x,-6.7)
  lift.box(0,y,0,3.78,1.88,4.2,0xb9a98c)
  lift.box(0,y+1.88,0,4.1,.19,4.45,iron)
  if(!near)return
  for(const s of [-1,1])lift.box(s*6.9,y,0,1.36,.98,1.12,0x938776,iron)
  lift.panel(0,y+.67,2.11,1.41,.63,0x4b4841)
  for(let i=1;i<5;i++)lift.panel(0,y+.67+i*.11,2.14,1.42,.041,0x878679)
  // Общая телевизионная антенна.
  lift.box(.95,y+2.07,0,.057,2.24,.057,iron)
  lift.box(.95,y+4.18,0,1.93,.038,.043,iron)
  for(let j=0;j<5;j++)lift.box(.13+j*.41,y+4.2,0,.03,.035,1.13-j*.14,iron)
}

// Два ската и вальмы по четырём крайним точкам пятиэтажки.
function blockRoof(b:Batch,f:Feature,near:boolean){
  const y=f.height,h=y+2.24,tone=0x637b77
  const edge=(i:number):P3=>[f.p[i],y,f.p[i+1]]
  const [a,c,d,e]=[0,2,4,6].map(edge)
  const ridge=(t:number):P3=>[(a[0]+c[0])*(1-t)/2+(d[0]+e[0])*t/2,h,
    (a[2]+c[2])*(1-t)/2+(d[2]+e[2])*t/2]
  const l=ridge(.075),r=ridge(.925)
  b.quad(a,e,r,l,tone,METAL,8,1)
  b.quad(d,c,l,r,tone,METAL,8,1)
  b.triangle(c,a,l,tone,METAL,1.5,1)
  b.triangle(e,d,r,tone,METAL,1.5,1)
  if(near)b.beam(l,r,.12,0x939998)
}

export function babushkinaHouse(b:Batch,f:Feature,plates?:Address[]){
  const h=home(f)
  if(!h)return false
  const n=f.house!.levels,tower=n===9,near=!!plates,y=tower?.9:1.12
  const top=f.height-(tower?.64:.52),step=(top-y)/n
  const tile=tower?BRICK_WINDOWS:WINDOWS,bare=tower?BARE_BRICK:BARE
  b.walls(f.p,-.075,y+.075,0x74675b,GRAIN,4,.27,0xa39683)
  if(tower)b.plane(f.p,f.height,0x74706b,FELT,9)
  else blockRoof(b,f,near)
  walls(b,f,h,(a,w,wall,doors)=>{
    const end=wall%2===1,key=f.seed%123+wall*37
    // Подъезд отделён от квартирных пролётов на всех уровнях детализации.
    const span=(l:number,r:number)=>{
      const width=r-l,x=(l+r)/2,cols=end?4:tower?(doors.length?4:8):Math.round(width/3.3)
      const dx=width/cols
      a.panel(x,y,0,width,top-y,tint(h.face,.74),tile,cols,n,key+Math.round(l),0,h.face)
      const stacks=tower?(doors.length?[x<0?1:2]:[1,cols-2]):end?[]:
        doors.length?[Math.floor(cols/2)]:[1,5,9,14,18,22]
      for(const col of stacks)balconies(a,l+(col+.5)*dx,y,step,n,key+col+Math.round(l)+40,near)
      // Пояс закрывает разницу до 8 см между стеной и цоколем по полному
      // контуру. Разрываем его на всю ширину лестницы перед дверью.
      if(near)a.ledge(x,y-.128,.018,width,.128,.26,cream)
      else a.panel(x,y-.128,.032,width,.128,cream)
      if(!near)return
      for(let j=0;j<cols;j++){
        const u=l+(j+.5)*dx,p=a.at(u,.14)
        const sill=step*.292+y
        a.panel(u,sill-.067,.062,dx*.64,.098,cream)
        if(j%3===1&&ground(p.x,p.z)-b.level!<y-.68){
          a.panel(u,y-.62,.124,.74,.278,0x4b443d)
          a.panel(u,y-.56,.14,.62,.158,0x292a28)
        }
      }
    }
    let from=-w/2
    for(const [i,x] of doors.entries()){
      const stair=a.at(x,0),half=tower?1.75:1.88
      span(from,x-half)
      from=x+half
      stair.panel(0,y,0,2*half,top-y,tint(h.trim,.72),bare,1,n,key,0,h.trim)
      stair.panel(0,y+step*.67,.035,2.45,step*(n-1),cream,WINDOWS,1,n-1,key+7,1)
      if(tower)towerRoof(a,x,f.height,near)
      else stair.box(0,f.height+1.43,-5.1,1.39,1.14,1.07,0xb59a74,iron)
      if(!plates)continue
      const foot=stair.at(0,.6),level=ground(foot.x,foot.z)-b.level!
      if(tower)porch(stair,0,level,2.68,f.seed,cream)
      else shallowEntry(stair,level,i)
      if(i===doors.length-1)stair.tag(plates,0,level+2.88,.18,'Ивана Бабушкина|'+h.no,2.38,.39)
    }
    span(from,w/2)
    a.panel(0,top,0,w,f.height-top,h.trim)
    if(!near)return
    a.ledge(0,f.height-.17,.073,w+.12,.17,.39,cream)
    a.panel(0,top+.085,.036,w,.079,0x776657)
    if(!tower&&end)for(const s of [-1,1]){
      const u=s*(w/2-.44),p=a.at(u,.15),lo=ground(p.x,p.z)-b.level!+.4
      a.box(u,lo,.146,.138,f.height-lo-.14,.13,0x918c7d)
      a.beam(u,lo,.146,u,lo-.18,.35,.13,iron)
    }
  })
  return true
}

function pad(a:Elevation,w:number,d:number,y:number,color:number,tile=SLABS){
  const l=a.at(0,-d/2),r=a.at(0,d/2)
  a.b.strip(l.x,l.z,r.x,r.z,y,y,w,color,tile,w/6,d/6)
}

// Дворовая перекладина для ковров. Рисунок с двух сторон набран в том же
// буфере, что и стойки. Заглубление опор компенсирует уклон поперёк газона.
function carpetRail(a:Elevation,d:Decor){
  const b=a.b,green=0x33665c,red=0x812d27,gold=0xd7ae70
  b.level=ground(a.x,a.z)
  for(const s of [-1,1]){
    a.box(s*1.36,-.23,0,.088,2.13,.088,green)
    a.box(s*1.36,-.21,0,.22,.33,.22,0x94897a)
    a.beam(s*1.36,1.49,0,s*.97,1.91,0,.055,green)
  }
  a.box(0,1.89,0,2.92,.088,.088,green)
  a.box(0,1.945,0,1.8,.062,.17,red)
  for(const side of [0,Math.PI]){
    const face=a.at(0,0,side),bottom=side?.82:.55
    face.panel(0,bottom,.077,1.8,1.98-bottom,red)
    face.panel(0,bottom+.062,.088,1.68,1.918-bottom,gold)
    face.panel(0,bottom+.12,.097,1.56,1.86-bottom,0x75332c)
    for(let i=0;i<3;i++){
      const u=(i-1)*.49,v=(bottom+2)/2
      for(const r of [.22,.14,.069]){
        const z=.126-.09*r
        b.quad(face.pt(u-r,v,z),face.pt(u,v-r*1.8,z),face.pt(u+r,v,z),face.pt(u,v+r*1.8,z),
          r===.14?0x354742:gold)
      }
    }
    for(let j=0;j<15;j++)face.panel((j-7)*.116,bottom-.069,.079,.06,.076,cream)
  }
  d.obstacles.push({x:a.x,z:a.z,w:2.92,d:.23,heading:-a.turn})
  b.level=null
}

export function babushkinaCourt(b:Batch,d:Decor,g:Roads,world:CityData,f:Feature){
  const h=home(f)
  if(!h)return false
  b.level=null
  const garden={seed:f.seed,x:f.x,z:f.z,beds:h.beds}
  const clear=(a:Elevation,r:number)=>!world.blocked(a.x,a.z,r)&&!world.onPaving(a.x,a.z,r)&&
    !world.has(a.x,a.z,PITCH,r)&&clearOfRoads(g,a.x,a.z,r)
  const seat=(a:Elevation,byLane=false)=>{
    if(!clear(a,.73))return
    d.props.push({x:a.x,z:a.z,y:0,heading:-a.turn,kind:'bench'})
    if(byLane)pad(a.at(0,.35),2.53,2.12,-.038,0xc3b9a6)
    else pad(a,2.53,1.42,-.038,0xc3b9a6)
  }
  walls(b,f,h,(a,w,wall,doors)=>{
    const depth=doors.length===3?.38:.68
    pad(a.at(0,depth/2),w,depth,-.052,0xab9f8d)
    frontGarden(a,wall,garden,d,g,world)
    for(const x of doors){
      // 30397 и 30398 начинаются в 75 см слева от осей дверей.
      // У к3 три коротких подхода 7363 уже упираются в асфальт.
      if(doors.length===1)pad(a.at(x-.29,1.05),3.42,1.98,-.015,0xdacdb9)
      else pad(a.at(x,.83),2.42,1.52,-.03,0xc9c1ad)
    }
    if(doors.length===1)seat(a.at(wall===0?-4.6:2.72,1.08))
  })
  if(h.no!=='12 к1')return true
  // По одну сторону аллеи остаётся ограждение площадки 7516, по другую
  // между газоном 7512 и плиткой есть свободная полоса шириной почти 4 м.
  const p=world.at(-3680.5,7024.4).find(t=>t.kind===PATH&&t.style===4&&t.seed===54003&&
    Math.hypot(t.p[0]+3680.5,t.p[1]-7024.4)<.05&&Math.hypot(t.p[2]+3641.1,t.p[3]-7048.1)<.05)?.p
  if(!p)return true
  const lane=new Elevation(b,p[0],p[1],Math.atan2(p[1]-p[3],p[2]-p[0]))
  const rail=lane.at(10.3,-3.09)
  if(clear(rail,1.57)){
    pad(rail,4.78,2.98,-.044,0xbca17d,GRAIN)
    carpetRail(rail,d)
  }
  for(const u of [22.2,35.6]){
    seat(lane.at(u,-2.14),true)
    for(const delta of [-2.26,2.26]){
      const bush=lane.at(u+delta,-2.78)
      if(clear(bush,1))d.plants.push({x:bush.x,z:bush.z,r:.95,seed:Math.round(bush.z*10),type:8})
    }
  }
  return true
}
