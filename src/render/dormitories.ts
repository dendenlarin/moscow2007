import {clamp} from '../math.ts'
import {CURRENT} from '../world/houses.ts'
import {ground} from '../world/relief.ts'
import type {Feature} from '../world/tiles.ts'
import {eachWall,type Elevation} from './architecture.ts'
import {BARE,type Batch,FELT,LOGGIA,WINDOWS,tint} from './batch.ts'
import type {Address} from './plates.ts'

// Стены в порядке eachWall, начиная с замыкающей. Число задаёт оси комнат.
// Узлы входов делят прямые стены 15-го и 11-го домов на два отрезка.
const gornyak1={no:'15',wall:0xd4d3cd,lobby:3,core:4, // 46620297
  faces:['торец',6,'лестница','глухая',10,'торец',11,'лестница',5]} as const
const gornyak2={no:'11',wall:0xc7cccb,lobby:10,core:3, // 46620298
  faces:['балконы',5,'лестница',13,'глухая','глухая','балконы',7,3,'лестница',4,4,'глухая','глухая']} as const
const kosygin={no:'13',wall:0xd9d3c4,lobby:2,core:3, // 46620302
  faces:['торец',6,'лестница',10,'торец',12,'лестница',5]} as const
const base=3.65,granite=0x938f89,steel=0x53595b

// «Горняцкая смена», июнь 2008, с. 2. Расположение витрин и оформление условны.
// Верх привязан к перекрытию, подоконник — к более высокой стороне склона.
function sill(a:Elevation,x:number,w:number){
  const edge=(u:number)=>{
    const [px,,pz]=a.pt(u,0,.25)
    return ground(px,pz)-a.b.level!
  }
  return clamp(Math.max(edge(x-w/2),edge(x+w/2))+.58,.38,2)
}

// № 15. Последняя пара окон с проспекта заворачивает на торец у подъёма.
function cornerWindows(a:Elevation,x:number,w:number,slot:number){
  const y=sill(a,x,w)
  a.panel(x,y-.09,.082,w,2.75-y,0xe1d6be)
  for(let i=0;i<2;i++)a.display(x+(i-.5)*w/2,y,.112,w/2-.13,2.56-y,slot+i)
  a.ledge(x,y-.14,.14,w+.08,.14,.38,steel)
}

function cornerShop(a:Elevation,w:number,corner:boolean,plates:Address[]){
  if(corner){
    const bay=(w-1.84)/3
    a.panel(0,.54,.055,w-1.6,2.13,0x726079)
    a.glass(bay/2,.65,.09,2*bay,1.9,4)
    cornerWindows(a,-bay,bay,9)
    a.panel(0,3.21,.12,w,.079,0xd4a23d)
    // Скошенный козырёк виден с проспекта и с поворота на горку.
    const cornerFace=a.at(-w/2,0,-Math.PI/4)
    cornerFace.ledge(0,2.74,-.38,4.2,.65,3.64,0x85352e)
    cornerFace.sign(plates,0,2.79,1.47,4.08,.55,'ПРОДУКТЫ','#94372b','#fff1c8')
  }else{
    const span=(w-2.2)/2,bay=(span-.84)/3
    for(const s of [-1,1]){
      const x=s*(span/2+1.1)
      if(s<0)a.glass(x,.53,.065,span-.84,2.13,6)
      else{
        a.glass(x-bay/2,.53,.065,2*bay,2.13,4)
        cornerWindows(a,x+bay+.15,bay-.3,8)
        a.panel(x+bay,3.21,.12,bay,.079,0xd4a23d)
      }
      for(const offset of [-1,1])a.panel(x+offset*span/6,.45,.092,.29,2.29,granite)
    }
    a.box(0,-.12,.14,2.21,base+.12,.42,0xaaa9a5)
  }
}

// № 11. В простенке под глухим торцом — светлые переплёты с фрамугой.
function avenueShop(a:Elevation,plates:Address[]){
  // На высокой стороне склона отдаём место фрамуги самой витрине.
  const y=sill(a,0,6.1),transom=y<1.14,h=(transom?2.14:2.54)-y
  a.panel(0,y-.09,.06,6.1,2.73-y,0xe0e0ce)
  a.glass(-2,y,.09,1.87,h,2)
  a.display(0,y,.09,1.87,h,8)
  a.display(2,y,.09,1.87,h,9)
  if(transom)a.glass(0,2.24,.09,5.87,.3,6)
  a.ledge(0,y-.13,.15,6.2,.13,.4,steel)
  a.box(0,2.73,.1,4.74,.65,.27,0x355548)
  a.sign(plates,0,2.78,.26,4.6,.55,'ПРОДУКТЫ','#efe5bf','#215441')
}

export function dormitories(b:Batch,f:Feature,plates?:Address[]):boolean{
  const plan=f.seed===24201?gornyak1:f.seed===24202?gornyak2:f.seed===24206?kosygin:undefined
  if(!plan)return false
  const house=f.house
  if(!house||!(house.flags&CURRENT)||house.street!=='проспект 60-летия Октября'||
     house.no!==plan.no||plan.faces.length*2!==f.p.length)return false

  const {wall,faces}=plan
  const shade=tint(wall,.72),h=f.height,top=h-1.02,height=top-base,rows=house.levels-1
  b.plane(f.p,h,0x777878,FELT)
  b.walls(f.p,top,h-top,0xb3b2ac)
  eachWall(b,f.p,(a,w,i)=>{
    const side=i/2,face=faces[side],key=(f.seed+side*11)%97
    // У ДГТ обе стопки балконов уже выступают в плане на 2,75 и 3,26 м.
    // Панели и окна занимают соседние участки стены без второй оболочки.
    if(typeof face==='number'){
      a.panel(0,base,0,w,height,shade,WINDOWS,face,rows,key,0,wall)
    }else if(face==='глухая'){
      a.panel(0,base,0,w,height,shade,BARE,Math.round(w/3),rows,key,0,wall)
    }else if(face==='балконы'){
      a.panel(0,base,0,w,height,0x9ea5a6,LOGGIA,2,rows,key,0,0xd7d9d3)
      if(plates){
        for(const x of [-w/2+.1,0,w/2-.1])a.panel(x,base,.055,.18,height,wall)
        const step=height/rows
        for(let j=0;j<4;j++)a.ledge(0,base+j*step,.06,w,.14,.22,0xc3c3bc)
      }
    }else{
      // Широкое поле торца и более узкое остекление лестничного узла.
      const end=face==='торец',strip=end?5.8:Math.min(3.55,w*.73)
      const rest=w-strip
      a.panel(-strip/2,base,0,rest,height,shade,BARE,Math.max(1,Math.round(rest/3)),rows,key,0,wall)
      a.panel(rest/2,base,0,strip,height,end?shade:0x858d90,end?WINDOWS:LOGGIA,
        end?2:1,rows,key+4,0,end?wall:0xb8bcb9)
    }
    const retail=plan===gornyak1&&(side===4||side===5)
    const lobby=side===plan.lobby
    const hall=plan===gornyak2&&(side===10||side===11)
    const windows=typeof face==='number'&&!retail&&!hall
    a.panel(0,-.13,0,w,base+.13,granite,windows?WINDOWS:BARE,
      windows?face:Math.round(w/1.6),windows?1:2,key,rows,0xb9b8b2)

    // Машинное помещение над стыком крыльев, в пределах кровли.
    if(side===plan.core){
      const x=w/2-5.8
      a.box(x,h,-7.8,8.5,2.24,5.4,0xb2b1ab,steel)
      if(plates)a.box(x,h+2.24,-7.8,8.84,.18,5.74,steel)
    }
    if(!plates)return
    a.panel(0,base-.17,.04,w,.17,steel)
    if(retail)cornerShop(a,w,side===5,plates)
    if(plan===gornyak2&&side===4)avenueShop(a,plates)
    if(plan===gornyak2&&side===5){
      // Высокое окно с вытяжной решёткой в узком уступе у прачечной.
      a.panel(0,1.57,.055,2.36,1.07,steel)
      a.glass(-.31,1.65,.085,1.58,.91,2,1,0x829799)
      for(let j=0;j<6;j++)a.panel(.82,1.68+j*.15,.09,.51,.067,0xb6b8af)
      a.sign(plates,0,2.76,.09,1.82,.31,'ПРАЧЕЧНАЯ','#426078','#f1eee0')
    }
    if(plan===kosygin&&side===1)a.tag(plates,1.96-w/2,3.11,.095,house.street+'|13',2.45,.33)
    // У входа в Горняк-2 оставляем простенок для двери на стыке двух стен.
    if(hall)a.glass(lobby?2.54:-1.38,.68,.054,w-(lobby?6.28:3.96),2.02,lobby?3:4)
    if(!lobby)return
    if(plan===kosygin){
      // Точка входа не размечена. Остекление в уступе выше по склону.
      a.glass(0,.73,.06,w-1.18,2.28,4)
      a.ledge(0,3.04,.74,w-.45,.38,1.62,steel)
      a.sign(plates,0,3.07,1.58,3.45,.32,'РГУ им. А. Н. КОСЫГИНА','#51495b','#f4f0e2')
    }else{
      const x=plan===gornyak1?.63:-2.34
      a.sign(plates,x,1.73,.08,2.55,.43,plan===gornyak1?'МГГУ   ГОРНЯК-1':'МГГУ   ГОРНЯК-2',
        '#154675','#f3f5f6')
    }
  })
  return true
}
