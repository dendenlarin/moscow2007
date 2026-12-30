import {dubrovkaAnnex,isDubrovkaThree} from '../world/dubrovka-plan.ts'
import type {Feature} from '../world/tiles.ts'
import {doorwayOffsets,eachWall,Elevation} from './architecture.ts'
import {BARE_BRICK,BRICK_WINDOWS,GRAIN,PARAPET,SLABS,WINDOWS,tint,type Batch} from './batch.ts'
import {cornerObstacles,simonovskyCorner} from './dubrovka-corner.ts'
import {atGrade,cornice,crossFence,foldedRoof,sash} from './dubrovka-estate.ts'
import type {Address} from './plates.ts'
import {mappedDoors} from './residential.ts'
import type {Decor} from './streets.ts'

const wall=0xe6dfd6,cream=0xf5f2e9,base=0x803e35,stone=0xcfc9bf,steel=0x787f82
const first=4.03,step=3.53,band=first+3*step,cap=18.5
function roof(b:Batch,f:Feature,near:boolean){
  const y=cap+2.18
  foldedRoof(b,f,[
    [3133.3,y,2457.4],[3124.6,y,2460.5],[3120.6,y,2467.1],
    [3135.35,y,2509.9],[3141.7,y,2513.55],[3173.35,y,2507.4]
  ],[0,1,2,3,4,5,5,4,3,2,1,0],0x81929b)
  // Две высокие трубы над каждым срезом и два блока над длинной стеной.
  for(const [x,z,r,pair] of [[3123.25,2462.8,.55,1],[3137.95,2511.4,-.54,1],[3125,2480.2,.33,0],[3130.6,2496.6,.33,0]]){
    const stack=new Elevation(b,x,z,r)
    for(const t of pair?[-1.42,1.42]:[0]){
      const top=y+(pair?.79:.46),w=pair?.58:1.04
      stack.box(t,cap-.04,0,w,top-cap+.04,1.04,0xd4c7b5)
      if(near)stack.box(t,top,0,w+.1,.085,1.14,steel)
    }
  }
}

function pipe(a:Elevation,x:number){
  const low=atGrade(a,x,.26)+.2
  a.box(x,low+.18,.26,.138,cap-low-.45,.132,0x90959a)
  a.panel(x-.026,low+.18,.333,.04,cap-low-.45,0xc0c7ca)
  a.beam(x,low+.23,.26,x,low,.43,.134,steel)
  a.beam(x,cap-.27,.26,x,cap,.41,.13,steel)
}

function grille(a:Elevation,x:number,y:number,w:number,h:number){
  const n=Math.round(w/.24)
  for(let i=1;i<n;i++)a.panel(x+w*(i/n-.5),y,.151,.025,h,0x57534c)
  a.panel(x,y+h*.63,.154,w,.028,0x57534c)
}

// Над светлым первым этажом пять осей, пара сближенных окон и ещё пять.
// У пятого этажа вместо широкого окна — два узких в общей обвязке.
function street(a:Elevation,w:number,plates?:Address[]){
  const pitch=w/12
  if(!plates){
    a.panel(0,.35,0,w,band-.35,tint(wall,.78),BRICK_WINDOWS,12,4,12,3,wall)
    a.panel(0,band,0,w,cap-band,cream,WINDOWS,24,1,5,1)
  }else{
    a.panel(0,first,0,w,band-first,wall,BARE_BRICK,w/3.1,3)
    a.panel(0,band,0,w,cap-band,cream,GRAIN,w/4,1)
    a.masonry(0,.35,0,w,first-.35,wall)
    for(let i=0;i<12;i++){
      const mid=i===5||i===6,x=(i-5.5)*pitch*(mid?.68:1)
      if(!mid){
        sash(a,x,1.13,1.96,1.92,cream,true)
        grille(a,x,1.13,1.96,1.92)
        const y=atGrade(a,x,.21)
        if(y<-.22){
          const h=Math.min(.91,.18-y)
          a.panel(x,.21-h,.045,2.1,h,0x413731)
          grille(a,x,.21-h,2.1,h)
          a.box(x,.12-h,.135,2.26,.105,.29,base)
        }
      }
      for(let j=0;j<3;j++){
        const bottom=first+.89+step*j
        sash(a,x,bottom,mid?1.56:2.2,1.91,cream)
        if(!mid)a.panel(x,bottom-.29,.055,2.67,.074,stone)
      }
      for(const s of [-1,1])sash(a,x+s*(mid?.56:.78),band+.96,mid?.81:.97,1.93,cream)
    }
    for(const i of [1,2,3,4,5,7,8,9,10,11]){
      const x=(i-6)*pitch
      a.panel(x,first,.032,.64,band-first,0xeee9e2)
      a.panel(x-.32,first,.055,.056,band-first,tint(stone,.83))
    }
    for(const x of [-.49,-.164,.164,.49])pipe(a,w*x)
    a.panel(0,first-.26,.118,w,.052,0xc59144)
    // На северной половине фасада 11.07.2009 видны наружные блоки
    // под первым окном и на двух верхних простенках.
    for(const [x,y] of [[-5.8*pitch,first+.29],[-5.7*pitch,band+.32],[-3.83*pitch,band+.33]]){
      a.box(x,y,.278,.78,.52,.45,0xbcbab1,stone)
      a.disk(x-.096,y+.26,.508,.213,0x55575a,.21,10)
      a.disk(x-.096,y+.26,.518,.097,0x75797c,.097,8)
    }
    a.sign(plates,-w/2+.92,first-.81,.19,.414,.43,'3','#194379','#f1f0eb')
    // Угловой домовой знак и вход с площадкой у оси фасада.
    a.tag(plates,w/2-1.6,first-.68,.158,'1-я Дубровская улица|3',2.92,.48)
    const y=atGrade(a,0,1)
    a.box(0,y-.18,.81,4.7,.84,1.75,base,stone)
    a.panel(0,y+.66,.19,2.48,2.46,0x453e39)
    a.glass(0,y+.73,.22,2.21,2.33,2,1,0x606768)
    a.ledge(0,y+3.1,.76,4.57,.77,1.67,0xd8d4cd)
    for(const s of [-1,1]){
      a.box(s*2.15,y+.66,1.55,.085,2.44,.085,0x535252)
      a.beam(s*2.15,y+1.53,.1,s*2.15,y+1.53,1.55,.063,steel)
    }
    // Фронтальная ограда площадки. Обе боковые стороны остаются открыты.
    a.box(0,y+1.49,1.59,4.32,.068,.071,steel)
    for(let i=-1;i<=1;i++)a.box(i*1.03,y+.66,1.59,.05,.85,.05,steel)
    for(const x of [-.316,-.116,.116,.316]){
      a.box(w*x,cap-.12,-1.15,1.28,1.14,1.33,0x514b44)
      a.box(w*x,cap+1.02,-1.15,1.45,.12,1.48,steel)
    }
  }
}

// На южном скосе глухой низ. На северном — единственная подтверждённая
// здесь надпись салона. Положение козырька отсчитано от местного тротуара.
function corner(a:Elevation,w:number,north:boolean,plates?:Address[]){
  const width=w*.376,top=band+1.24,depth=.68
  if(!plates){
    a.panel(0,.35,0,w,cap-.35,wall,BRICK_WINDOWS,3,5,21,4,cream)
    const y=atGrade(a,0,depth)-.18
    a.box(0,y,.31,width,top-y,.74,cream,steel)
    a.panel(0,first-.32,.715,3.15,band-first-.6,wall,BRICK_WINDOWS,1,3)
    a.panel(0,y,.717,north?width:1.68,first-y-.32,north?0x4d6352:base)
    return
  }
  const side=w*.322
  a.panel(0,.35,0,w,first-.35,wall,GRAIN,w/4,1)
  a.panel(0,first,0,w,band-first,wall,BARE_BRICK,w/3.1,3)
  a.panel(0,band,0,w,cap-band,cream,GRAIN,w/4,1)
  for(const s of [-1,1]){
    const x=side*s
    for(let j=0;j<4;j++)sash(a,x,j?first+.88+(j-1)*step:1.17,1.16,1.86,cream,j===0)
    grille(a,x,1.17,1.16,1.86)
    pipe(a,s*(w/2-.23))
  }
  for(const t of [-1,0,1])for(const s of [-1,1]){
    const x=w*t*.276+s*.68
    sash(a,x,band+1.03,.96,1.81,cream)
  }
  const y=atGrade(a,0,depth),face=a.at(0,depth)
  a.box(0,y-.19,depth*.42,width,top-y+.19,depth*1.16,cream,steel)
  face.panel(0,first-.33,.033,2.26,band-first-.59,wall,BARE_BRICK,1,3)
  for(let i=0;i<3;i++)sash(face,0,first-.2+3.28*i,2.01,1.92,cream)
  sash(face,0,band-1.15,2.01,.82,cream)
  face.panel(0,y-.23,.035,north?width:1.68,first-y-.105,north?0x777c69:base)
  // Жёлтая труба обходит ризалит по обоим скосам.
  for(const s of [-1,1]){
    const x=s*(width/2+.08)
    a.beam(s*(w/2-.14),first-.26,.118,x,first-.26,.118,.049,0xc59144)
    a.beam(x,first-.26,.118,x,first-.6,depth+.111,.052,0xc59144)
  }
  face.beam(-width/2-.08,first-.6,.111,width/2+.08,first-.6,.111,.048,0xc59144)
  if(!north)return
  // Маленькая стрелка направлена к торцу. Магазин за углом не дорисовываем.
  a.panel(-w*.339,first-.9,.078,2.4,.42,0xe3ded3)
  a.sign(plates,-w*.31,first-.865,.098,1.53,.357,'РЕМОНТ КОМПЬЮТЕРОВ','#bdb8ae','#962f26')
  const marker=-w*.408
  a.b.triangle(a.pt(marker-.27,first-.69,.098),a.pt(marker+.12,first-.84,.098),
    a.pt(marker+.12,first-.54,.098),0x982e23)
  face.panel(0,y,.07,1.16,2.38,0x1b4034)
  face.panel(0,y+.06,.095,1.05,2.19,0x21643f)
  for(const x of [-.325,0,.325])face.panel(x,y+.12,.114,.021,1.67,0x143e2a)
  face.box(-.38,y+.79,.154,.038,.29,.085,0xb7af8e)
  face.ledge(0,y+2.39,.38,2.48,.13,.91,0x39463d)
  face.box(0,y+2.64,.134,3.16,1.12,.21,0x1c553d)
  face.arc(0,y+3.61,.251,1.58,.073,0x27664b,.37)
  face.sign(plates,0,y+3.29,.263,2.38,.42,'САЛОН','#1c553d','#eeeada')
  face.sign(plates,0,y+2.72,.263,3.04,.56,'КРАСОТЫ','#1c553d','#eeeada')
  for(const s of [-1,1])face.box(s*1.37,y+2.27,.18,.124,.21,.21,steel)
}

// Со двора сохраняем существующие метки плана. Створки, площадки и навесы
// остаются базовыми. Новых входов или нумерации по позднему плану здесь нет.
function inner(a:Elevation,w:number,wallId:number,doors:number[],near:boolean){
  if(wallId===8||wallId===10){
    a.panel(0,.35,0,w,cap-.35,wall,BARE_BRICK,1,5)
    return
  }
  const slots=wallId===1?4:Math.max(1,Math.round(w/3.65))
  if(!near){
    a.panel(0,.35,0,w,cap-.35,tint(wall,.89),BRICK_WINDOWS,slots,5,14,wallId,wall)
    return
  }
  a.panel(0,first,0,w,band-first,tint(wall,.89),BRICK_WINDOWS,slots,3,14,wallId,wall)
  a.panel(0,band,0,w,cap-band,cream,WINDOWS,wallId===1?slots*2:slots,1,15,wallId)
  const span=(lo:number,hi:number)=>{
    const dx=hi-lo
    if(dx<.05)return
    const windows=dx>2.42?WINDOWS:GRAIN
    const n=Math.max(1,Math.round(dx/3.65))
    const y=Math.max(.35,atGrade(a,lo)+.11,atGrade(a,hi)+.11)
    if(y>.35)a.panel((lo+hi)/2,.35,0,dx,y-.35,base,GRAIN)
    a.panel((lo+hi)/2,y,0,dx,first-y,stone,windows,n,1,14,wallId,wall)
  }
  let u=-w/2
  for(const x of doors){
    span(u,x-1.6)
    a.panel(x,.35,0,3.2,first-.35,wall,GRAIN)
    u=x+1.6
  }
  span(u,w/2)
  if(wallId===1)pipe(a,0)
}

export function dubrovkaThree(b:Batch,f:Feature,plates?:Address[]){
  if(dubrovkaAnnex(f)){
    b.walls(f.p,-.075,f.height+.075,0xbcb2a4,GRAIN,5,1,0xd3cfc6)
    b.plane(f.p,f.height,0x848682,GRAIN,6)
    return true
  }
  if(!isDubrovkaThree(f))return false
  const offsets=doorwayOffsets(b,f),front:{a:Elevation;w:number}[]=[]
  eachWall(b,f.p,(a,w,i)=>{
    const id=i/2,streetSide=id>=1&&id<=5
    // Общий фундамент доходит до низшей точки под стеной. Накладка
    // цоколя утоплена в землю и закрывает серый бетон на уклоне.
    const bottom=Math.min(-.16,atGrade(a,-w/2),atGrade(a,w/2),atGrade(a))-.23
    a.panel(0,bottom,.019,w,.35-bottom,base,GRAIN,w/4,.5)
    if(id===3)street(a,w,plates)
    else if(id===2||id===4)corner(a,w,id===2,plates)
    else inner(a,w,id,offsets(a,w).sort((l,r)=>l-r),!!plates)
    if(plates&&streetSide)front.push({a,w})
    for(const y of [first,band,cap-.18]){
      const depth=y===cap-.18?.38:.19
      if(plates&&streetSide){
        a.panel(0,y-.19,depth*.69,w,.061,0xa69e90)
      }else if(plates||streetSide&&y!==first)a.panel(0,y-.12,.078,w,.17,cream)
    }
    if(plates&&streetSide)a.panel(0,cap,.013,w,.53,0x535756,PARAPET,Math.round(w/.4),1,0,1)
  })
  if(plates)for(const y of [first,band,cap-.18])cornice(front,y-.12,.185,y===cap-.18?.38:.19,cream)
  roof(b,f,!!plates)
  // У поздних меток сохраняем только исходную форму, без приборов и табличек.
  if(plates){
    mappedDoors(b,f,null)
    simonovskyCorner(b,plates)
  }
  return true
}

export function dubrovkaThreeYard(b:Batch,d:Decor,f:Feature){
  if(!isDubrovkaThree(f))return false
  b.level=null
  cornerObstacles(d)
  // Тротуар у салона, осевого крыльца и поворота на Большой Симоновский.
  // Внешний край заходит под существующий тротуар, вдали от проезжей части.
  b.plane([3135.7,2449.6,3119.4,2455.2,3113.1,2465.6,3130.3,2514.4,
    3140,2520.3,3142.8,2519.76,3143.6,2523.25,3135.9,2524.75,
    3137.75,2531,3129.6,2533.4,3125.4,2520,3105,2460.5,3103.5,2455,3134.4,2444.9],
    -.027,0xe1dbd1,SLABS,10.8)
  // У обоих срезов учитываем вынос глухого цоколя и портала.
  eachWall(b,f.p,(a,w,i)=>{
    if(i===4||i===8){
      const p=a.at(0,.34)
      d.obstacles.push({x:p.x,z:p.z,w:w*.376,d:.68,heading:-a.turn})
    }
    if(i===6){
      const p=a.at(0,1.59)
      d.obstacles.push({x:p.x,z:p.z,w:4.32,d:.08,heading:-a.turn})
    }
  })
  // 19.09.2008 и 23.05.2010, низкий бортик у деревьев за поворотом.
  const rail=new Elevation(b,3136.35,2525.24,.19)
  crossFence(rail,d,12.6,6)
  crossFence(rail.at(0,.085,-Math.PI/2),d,4.35,2)
  crossFence(rail.at(.085,4.44),d,12.6,6)
  for(const [x,z,r] of [[3138.5,2527,3.25],[3143.1,2526.1,3.9],[3147.7,2525.4,3.38]]){
    d.plants.push({x,z,r,seed:Math.round(x*10)})
  }
  return true
}
