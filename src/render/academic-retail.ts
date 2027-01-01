import {clamp} from '../math.ts'
import {ground} from '../world/relief.ts'
import type {Feature} from '../world/tiles.ts'
import {eachWall,Elevation,shell} from './architecture.ts'
import {Batch,ADVERT,BARE_BRICK,BRICK_WINDOWS,GRAIN,LIT,METAL,MASONRY,SLABS,tint} from './batch.ts'
import {pressPavilion} from './details-academy.ts'
import type {Address} from './plates.ts'

type Goods='pharmacy'|'photo'|'flowers'|'press'|'phones'|'ice'|'food'
const outlets=new Map<number,[string,number,string,Goods]>([
  [8468,['АПТЕКА',0x2d7957,'#1c704c','pharmacy']],
  [16871,['АПТЕЧНЫЙ ПУНКТ',0x32725b,'#226850','pharmacy']],
  [8470,['ФОТО   ЗА   ЧАС',0xc7902d,'#b47914','photo']],
  [8472,['ЦВЕТЫ',0x387053,'#2c6944','flowers']],
  [8473,['ГАЗЕТЫ  •  ЖУРНАЛЫ',0x245d88,'#174071','press']],
  [8474,['СВЯЗЬ',0x27657f,'#235b72','phones']],
  [16705,['МОРОЖЕНОЕ',0x3f828e,'#356d82','ice']],
  [16708,['СОЮЗПЕЧАТЬ',0x1b5286,'#17467a','press']],
  [24387,['ПРОДУКТЫ',0x39774d,'#256442','food']],
  [32809,['ФОТО',0xa47143,'#a16a38','photo']]
])

const enamel=0xe6e5d7
const inks=[0xd44136,0x228497,0xe39c30,0x3c7b4e,0xb73363,0x326197]

// Цифры с жёлтой плашки «10×15» в ADVERT. Не расходуем места указателей на ценники.
function price(a:Elevation,x:number,y:number,right:boolean){
  a.panel(x,y,.147,.112,.066,0xffffff,ADVERT,.081,.072,right?.156:.052,.65)
}

function rack(a:Elevation,x:number,y:number,w:number,h:number,press:boolean){
  const n=Math.max(3,Math.min(press?7:9,Math.floor(w/(press?.25:.2)))),pitch=w/n
  const gap=Math.min(.32,(h-.08)/4),slot=Math.min(.73,w*.64)
  for(let j=0;j<4;j++){
    const v=y+.024+j*gap
    a.panel(x,v,.122,w,.032,0xbfbdab)
    for(let i=0;i<n;i++){
      const dx=(i-(n-1)/2)*pitch
      if((j===1||j===2)&&Math.abs(dx)<(slot+pitch)*.5)continue
      const u=x+dx,k=(i*5+j*3+(x<0?2:0))%inks.length
      if(press){
        // Светлая газетная бумага, цветная шапка, снимок и боковая колонка.
        a.panel(u,v+.031,.098,pitch-.019,gap-.049,k%3?inks[k]:0xede6cb,GRAIN)
        a.panel(u,v+gap*.72,.113,pitch-.032,gap*.205,0xffffff,ADVERT,.68,.102,.3,(k%3===0?3:6+k%2)*.125+.011)
        a.display(u-pitch*.117,v+gap*.18,.113,pitch*(k%2?.62:.53),gap*.47,4,.045+k*.114,.06,.18,.16)
        if(k%2===0)a.panel(u+pitch*.291,v+gap*.22,.113,pitch*.15,gap*.37,k%3?0xffe6b1:0x89857d,METAL)
      }else{
        const height=gap*(.38+.08*(k%4))
        a.panel(u,v+.032,.1,pitch-.017,height,k%2?0xf6f2e7:0xd9e7e5)
        a.panel(u,v+.046,.114,pitch-.018,height*.29,inks[k])
      }
      if((i+j)%3===0)price(a,u,v-.015,k%2===0)
    }
  }
  const sill=y+gap
  a.panel(x,sill,.157,slot+.1,2*gap+.07,enamel)
  a.panel(x,sill+.04,.17,slot,2*gap-.02,0x1b292e)
  a.glass(x,sill+.18,.18,slot-.044,2*gap-.19,1,1,0x779297)
  a.panel(x,sill+.157,.19,slot,.032,0xa3ada9)
  a.ledge(x,sill-.022,.21,slot+.16,.064,.29,0xbfc6bf)
  for(const s of [-1,1])price(a,x+s*slot*.33,sill+2*gap+.087,s>0)
}

function showcase(a:Elevation,x:number,y:number,w:number,h:number,kind:Goods,featured:boolean){
  if(kind==='flowers'&&!featured){
    a.display(x,y,.083,w,h,15,.28,.032,.69,.75)
    return
  }
  if(kind==='flowers'||kind==='food'){
    a.display(x,y,.083,w,h,kind==='flowers'?15:14)
    if(kind==='food'&&featured){
      // Узкий холодильник. Из продуктовой витрины берём полки с бутылками.
      const width=Math.min(.74,w*.57),u=x+(w-width)*.5
      a.panel(u,y,.1,width,h,enamel)
      a.display(u,y+.19,.119,width-.086,h-.38,14,.025,.55,.43,.38)
      a.panel(u,y+h-.155,.128,width-.07,.109,0xb5e0e8,LIT)
      a.box(u-width*.38,y+h*.38,.148,.037,.38,.065,0xc3c6c1)
      for(let j=0;j<3;j++)a.panel(u,y+.043+j*.037,.119,width-.17,.018,0x59717b)
    }
    return
  }
  if(!featured&&(kind==='phones'||kind==='photo')){
    // Правый стеллаж кадра 13 — фотоаппараты, без витрины мониторов.
    if(kind==='photo')a.display(x,y,.099,w,h,13,.7,.276,.29,.43)
    else a.display(x,y,.083,w,h,13)
    return
  }
  a.glass(x,y,.083,w,h,1,1,0x788b91)
  if(kind==='press'||kind==='pharmacy'){
    if(featured)rack(a,x,y,w,h,kind==='press')
    else{
      // В боковых окнах только выкладка. Из книжного кадра берём низ со стопками.
      for(let j=0;j<3;j++){
        const v=y+.06+j*.39
        a.panel(x,v,.115,w,.033,enamel)
        if(kind==='press'){
          a.display(x,v+.035,.1,w,.34,4,.032+j*.091,.093,.59,.16)
          a.panel(x,v+.29,.113,w-.04,.075,0xffffff,ADVERT,Math.round(w/.6),.12,0,(j===2?3:6+j)*.125+.0025)
        }else{
          a.panel(x,v+.04,.099,w-.08,.215,0xe9efe3,METAL,w*.32,.16)
          a.panel(x,v+.077,.109,w-.08,.057,inks[1+j],METAL,w*.32,.16)
        }
        price(a,x+w*(j%2?.27:-.28),v-.017,j===1)
      }
    }
  }else if(kind==='ice'){
    if(!featured){
      const size=Math.min(.35,w*.24,h*.247),v=y+h*.47
      a.panel(x,y+.06,.099,w-.12,h-.12,0x459baa,GRAIN)
      a.b.triangle(a.pt(x,v-size*1.76,.11),a.pt(x+size,v,.11),a.pt(x-size,v,.11),0xefbb6a)
      a.disk(x,v+size*.28,.12,size,0xeb997c,size*.79,10)
      a.disk(x-size*.17,v+size*.92,.13,size*.81,0xffe5b7,size*.74,9)
      return
    }
    const width=Math.min(w-.08,1.64)
    a.panel(x,y,.104,width,.54,0x57abbc)
    a.panel(x,y+.415,.12,width,.1,enamel)
    a.box(x,y+.53,.128,width+.035,.067,.16,0xa9dce3,enamel)
    a.panel(x,y+.6,.117,width-.05,.217,0x87bec6)
    a.panel(x,y+.64,.128,width-.12,.136,0x4d7b87)
    for(let i=0;i<4;i++)a.panel(x-width*.36,y+.106+i*.052,.13,.202,.024,0x49717e)
    a.b.triangle(a.pt(x,y+.043,.135),a.pt(x+.108,y+.264,.135),a.pt(x-.108,y+.264,.135),0xf5bd63)
    a.disk(x,y+.314,.14,.12,0xf9dfac,.104,9)
    price(a,x+.31,y+.45,true)
  }else{
    const photo=kind==='photo'
    if(photo)a.display(x+w*.29,y+.04,.099,w*.4,h-.09,13,.709,.215,.27,.54)
    const span=photo?w*.57:w,u=photo?x-w*.208:x
    const width=Math.min(span-.04,1.5)
    a.panel(u,y+h-.31,.119,width,width*.133,0xffffff,ADVERT,.996,.12,.002,(photo?5:4)*.125+.0025)
    const v=y+Math.min(.57,h-1)
    a.panel(u,y,.098,span,v-y,photo?0xac682b:0x345f78,METAL)
    a.panel(u,v,.131,span,.047,enamel)
    for(const s of [-1,1])a.panel(u+s*(span*.5-.026),v,.121,.046,y+h-v-.34,0xc0c7c2)
    if(photo){
      // Кассеты в жёлто-зелёной упаковке и перфорированная полоса негатива.
      a.panel(u,v+.32,.1,width,.244,0x292321)
      for(let i=0;i<4;i++){
        const k=u+width*(i-1.5)/4
        a.display(k,v+.363,.113,width*.21,.156,13,.724+i*.044,.298+i*.101,.087,.102,0xcdac88)
        for(const dy of [.337,.527])a.panel(k,v+dy,.113,.048,.022,enamel)
        a.panel(k,v+.048,.104,width*.18,.144,i===2?0x398059:0xffbc2c)
        a.panel(k,v+.076,.117,width*.18,.036,i===2?enamel:0xc24221)
      }
    }else{
      a.panel(u,v+.396,.119,span,.04,enamel)
      a.display(u,v+.437,.105,span-.1,.247,13,.081,.759,.57,.11)
      for(let i=0;i<5;i++){
        const k=u+width*(i-2)/5
        a.panel(k,v+.046,.098,.125,.237,i%2?0xd4d3c7:0x151f2d)
        a.panel(k,v+.158,.11,.096,.102,i%2?0x295577:0x87b7c8)
        for(let j=0;j<3;j++)a.panel(k,v+.066+j*.026,.11,.079,.014,i%2?0x36434b:0xc7c8b9)
        price(a,k,v-.018,i%2===0)
      }
    }
  }
}

// Синий шатёр на снимке площади. Привязка к конкретной секции условна.
function tent(a:Elevation,w:number,f:Feature,detail:boolean){
  const r=Math.min(w*.5-.16,2.52),y=f.height+.016
  const c=Math.cos(a.turn),s=Math.sin(a.turn)
  // Уступ в глубине ряда может попасть между углами шатра. Ограничиваем
  // глубину ближайшей стеной в полосе от -r до r, включая края прохода.
  let depth=Math.min(4.3,r*1.93)
  eachWall(a.b,f.p,(wall,width)=>{
    const dx=wall.x-a.x,dz=wall.z-a.z
    const x=dx*c-dz*s,z=-dx*s-dz*c
    const u=Math.cos(wall.turn-a.turn)*width*.5,v=Math.sin(wall.turn-a.turn)*width*.5
    if(Math.abs(x)>r+Math.abs(u))return
    for(const side of [-1,1]){
      const t=Math.abs(u)<.001?side:clamp((side*r-x)/u,-1,1)
      const d=z+t*v
      if(d>.01)depth=Math.min(depth,d-.08)
    }
  })
  if(depth<1.8)return false
  const corners=[a.pt(-r,y,-.04),a.pt(r,y,-.04),a.pt(r,y,-depth),a.pt(-r,y,-depth)]
  const peak=a.pt(0,y+Math.min(r*.72,depth*.49),-depth*.5)
  for(let i=0;i<4;i++){
    a.b.triangle(corners[i],corners[(i+1)%4],peak,i%2?0x23639c:0x287bb9,METAL,1,.35)
    if(detail)a.b.beam(corners[i],peak,.055,0x498dc1)
  }
  return true
}

export function shop(b:Batch,f:Feature,plates?:Address[]){
  if(f.seed===32810){
    pressPavilion(b,f,plates)
    return true
  }
  const entry=outlets.get(f.seed)
  if(!entry)return false
  const h=f.height,row=f.seed===8468
  const blue=!row&&(entry[3]==='press'||entry[3]==='phones')&&Math.hypot(f.x+2902,f.z-6912)<175
  let pitched=false,longest=0
  if(!row&&(plates||blue))eachWall(b,f.p,(_,w)=>{longest=Math.max(longest,w)})
  shell(b,f,0xb6bbb2,entry[1],0x64645c,METAL)
  eachWall(b,f.p,(a,w)=>{
    if(w<2.6)return
    // Составной павильон у выхода 31/18 к1 с2. Один аптечный
    // киоск напротив выхода. Соседние секции показаны условно.
    const drug=row&&a.x> -2843&&a.z<6862&&a.turn<0
    const [title,c,paint,kind]=row&&!drug?outlets.get(a.z<6868?8474:a.z<6875?8473:8472)!:entry
    const signed=(!row||a.turn< -1.6||a.turn>.06&&a.turn<.52)&&(f.seed!==16871||a.turn>0&&a.turn<1.6)
    const front=drug||signed&&(row||f.seed===16871||w>=longest*.8)
    const base=ground(a.x,a.z)-b.level!
    const top=h-.73
    if(!pitched&&!f.holes?.length&&(drug||blue&&front))pitched=tent(a,w,f,!!plates)
    a.panel(0,base-.25,.017,w,.74,0x655f59)
    a.box(0,h-.68,.075,w,.64,.26,c)
    if(!plates)return
    if(front){
      a.ledge(0,top-.08,.19,w+.1,.094,.45,enamel)
      a.panel(0,top-.066,.426,w-.09,.033,0xffe6be,LIT)
    }else a.panel(0,top-.08,.11,w,.094,enamel)
    const n=Math.max(1,Math.round((w-.35)/2.19)),step=(w-.4)/n
    const door=w>=6&&front,center=Math.floor((n-(door?2:1))/2)
    const opening=door?step+.2:0
    a.box(-opening/2,base+.43,.071,w-opening,.17,.19,c)
    for(let i=0;i<n;i++){
      const x=step*(i-(n-1)/2)
      const window=!(door&&i===n-1)
      const y=base+(window?.66:.18)
      a.panel(x,y-.05,.055,step-.04,top-y,enamel)
      a.panel(x,y,.069,step-.16,top-y-.1,0x25393d)
      if(window){
        const height=top-y-.24
        if(height<1.24||!front&&i!==center)a.glass(x,y+.06,.083,step-.26,height,2,1,0x718189)
        else showcase(a,x,y+.06,step-.26,height,kind,front&&i===center)
        a.panel(x,top-.54,.094,step-.14,.052,enamel)
      }else{
        a.glass(x,y+.07,.087,step-.36,top-y-.27,2)
        a.panel(x,y+.055,.105,.068,top-y-.2,enamel)
        a.box(x+.2,y+.68,.155,.06,.41,.094,0xd0cec7)
        a.box(x,base-.19,.122,step-.04,.37,.31,0x797470,0xaaa49c)
      }
    }
    if(signed){
      a.sign(plates,0,h-.663,.214,Math.min(w-.3,6.69),.55,title,paint,'#fff2cb')
    }
    if(drug||f.seed===16871&&signed){
      const side=w*.5-.61
      a.box(side,h-.04,.04,.11,.31,.09,0x56655e)
      a.box(side,h+.26,0,.98,1.02,.16,0x356149)
      a.panel(side,h+.31,.09,.26,.92,0x7be597,LIT)
      a.panel(side,h+.64,.1,.91,.26,0x7be597,LIT)
    }
    for(const s of [-1,1]){
      const x=s*(w*.5-.141)
      if(front)a.box(x,base-.04,.019,.19,top-base,.26,c)
      else a.panel(x,base-.04,.13,.19,top-base,c)
    }
  })
  return true
}

const cream=0xf5ebd7
function poster(a:Elevation,x:number,y:number,d:number,second:boolean,plates:Address[]){
  const tone=second?0x273953:0x9a3a29
  a.box(x,y,d,6.98,3.54,.12,cream)
  a.panel(x,y+.093,d+.071,6.79,3.36,tone)
  a.disk(x+(second?1.5:-1.6),y+2,d+.096,1.12,second?0xe7d8ac:0xe9a652)
  for(let i=0;i<20;i++){
    const h=.31+Math.sin(i*12+1)**2*(second?1.18:.57)
    a.panel(x+(i-9.5)*.331,y+.19,d+.122,.332,h,0x302a2b)
  }
  if(second){
    a.panel(x+.72,y+.2,d+.134,.42,2,0x242631)
    a.beam(x+.72,y+2.2,d+.14,x+.72,y+2.95,d+.14,.079,0x201e26)
  }else{
    a.beam(x+.88,y+2.01,d+.172,x+2.85,y+3.06,d+.172,.24,0xf5d9bb)
    a.beam(x+.88,y+2.01,d+.172,x+2.85,y+2.68,d+.172,.07,0xf8c161)
  }
  a.sign(plates,x,y+.235,d+.181,6.42,.619,second?'ОГНИ  БУЛЬВАРА':'АВГУСТ   В   ГОРОДЕ','#312d2f','#ffe4ac','bold 26px Georgia')
}

const strokes:Record<string,number[][]>={
  'У':[[0,1,.5,.49],[1,1,.26,0],[.26,0,0,.02]],
  'Л':[[0,0,.22,.21],[.22,.21,.35,1],[.35,1,1,1],[1,1,1,0]],
  'А':[[0,0,.5,1],[.5,1,1,0],[.24,.39,.76,.39]],
  'Н':[[0,0,0,1],[1,0,1,1],[0,.49,1,.49]],
  '-':[[0,.46,1,.46]],
  'Б':[[0,0,0,1],[0,1,1,1],[0,.54,.79,.54],[.79,.54,1,.4],[1,.4,1,.14],[1,.14,.8,0],[.8,0,0,0]],
  'Т':[[0,1,1,1],[.5,1,.5,0]],
  'О':[[.2,0,0,.18],[0,.18,0,.82],[0,.82,.2,1],[.2,1,.8,1],[.8,1,1,.82],[1,.82,1,.18],[1,.18,.8,0],[.8,0,.2,0]],
  'Р':[[0,0,0,1],[0,1,.81,1],[.81,1,1,.87],[1,.87,1,.61],[1,.61,.8,.46],[.8,.46,0,.46]]
}

/** Фойе со стороны Гримау, над ним более высокий и узкий объём кинозала. */
export function cinema(b:Batch,f:Feature,plates?:Address[]){
  const hall=0xddbb8d,h=6.27,roof=0x817566
  shell(b,{...f,height:h},hall,0xb8ab96,roof)
  const a=new Elevation(b,-2595,6739,1.005)
  a.box(0,h,-27.9,24.78,4.27,41.42,hall,roof)
  for(const s of [-1,1]){
    const face=s===1?a.at(0,-7.16):a.at(0,-48.64,Math.PI)
    b.triangle(face.pt(-12.4,10.52,0),face.pt(12.4,10.52,0),face.pt(0,11.8,0),hall,GRAIN,5,1)
    b.quad(a.pt(s*12.77,10.5,-27.9+s*20.98),a.pt(s*12.77,10.5,-27.9-s*20.98),
      a.pt(0,11.9,-27.9-s*20.98),a.pt(0,11.9,-27.9+s*20.98),roof,METAL,5.3,4)
    if(plates){
      const side=a.at(s*12.411,-27.9,s*Math.PI/2)
      side.panel(0,h,.02,41.15,4.14,hall,MASONRY,27,6.4)
      for(let i=-4;i<=4;i++)side.box(i*4.46,h,.12,.43,4.21,.31,tint(hall,.91))
      const edge=a.at(s*18.49,-15.3,s*Math.PI/2)
      edge.masonry(0,.1,.049,30.23,5.8,hall)
      edge.glass(-s*10.88,1.1,.11,7.63,3.6,4)
    }
  }
  a.panel(0,-.17,.094,36.73,1.26,0x8a796b)
  a.glass(0,.86,.113,36.57,4.24,18,1,0x384043)
  a.ledge(0,5.15,.88,37.54,.64,2.1,cream)
  for(let n=0;n<6;n++)a.box(0,-.94,.39+(5-n)*.418,27.8-n*.52,1.02+.155*n,.91,0x908477,0xc3b9ab)
  if(!plates)return
  for(let n=-9;n<=9;n++)a.box(n*2.016,.86,.16,.098,4.28,.156,0x504d43)
  a.box(0,4.17,.22,36.53,.1,.116,0x484944)
  for(let n=-3;n<=3;n++){
    const x=n*1.52
    a.box(x,.83,.26,1.57,2.93,.19,0xa9a29a)
    a.glass(x,1.09,.371,1.39,2.42,1,1,0x48453c)
    a.box(x-.56,1.69,.448,.058,.64,.108,0xe6daba)
  }
  a.sign(plates,0,3.8,.39,8.9,.85,'К И Н О Т Е А Т Р','#54352d','#fff4d7')
  for(const s of [-1,1]){
    poster(a,s*11.11,1.1,.23,s>0,plates)
    a.beam(s*7.7,.95,2.7,s*7.7,1.77,.5,.072,0x4e5053)
    a.beam(s*7.7,0,2.7,s*7.7,.95,2.7,.067,0x565052)
  }
  a.panel(0,5.29,1.96,37.36,.137,0xe6a652,LIT)
  a.rail(0,6.32,-.4,36.66,.73,0x655b4e,.97)
  for(let n=-6;n<=6;n++)a.beam(n*1.63,6.25,-2.36,n*1.63,8.4,-.54,.087,0x675a4f)
  for(const [i,letter] of [...'УЛАН-БАТОР'].entries()){
    const x=(i-4.5)*1.95-.73
    for(const [x0,y0,x1,y1] of strokes[letter])
      a.beam(x+x0*1.44,7.18+y0*1.88,-.36,x+x1*1.44,7.18+y1*1.88,-.36,.197,0xca3026)
  }
}

/** Встроенный кинотеатр на Кедрова, 14 к. 3. Силуэт белого портала
 * и лучковое окно по снимкам. Рисунки на афишах и буквы авторские. */
export function salut(b:Batch,f:Feature,plates?:Address[]){
  const stucco=0xefe9dc,white=0xf8f2e7,granite=0x514e4c,red=0xac624a,iron=0x292d30,top=6.9
  shell(b,f,red,0xccc6b5,0x64615c,BARE_BRICK)
  // Во двор выходят два почти соосных ребра. У входа стена выступает
  // на 5 см за общую хорду, поэтому окна и штукатурка идут по самим рёбрам.
  const front:{a:Elevation,w:number,i:number}[]=[]
  eachWall(b,f.p,(a,w,i)=>{
    const bays=Math.max(1,Math.round(w/3.03))
    a.panel(0,top,.035,w,f.height-top-.35,red,BRICK_WINDOWS,bays,3)
    if(Math.cos(a.turn+.535)>.99)front.push({a,w,i})
    else a.panel(0,.35,.035,w,top-.35,red,BRICK_WINDOWS,bays,2)
  })
  if(!front.length)return
  front.sort((l,r)=>l.a.x-r.a.x)
  const left=front[0],right=front[front.length-1]
  const [ax,,az]=left.a.pt(-left.w/2,0,0),[bx,,bz]=right.a.pt(right.w/2,0,0)
  const face=new Elevation(b,(ax+bx)/2,(az+bz)/2,Math.atan2(az-bz,bx-ax))
  const width=Math.hypot(bx-ax,bz-az)

  // Та же точка и отметка, что у mappedDoors. Расстояние в дм отсчитано
  // от предыдущей вершины кольца, независимо от порядка обхода.
  const [edge,offset]=f.entrances??[]
  const entry=front.find(side=>side.i/2===edge)
  const door=entry?entry.a.at((entry.w/2-offset*.1)*(f.p[entry.i]<entry.a.x?1:-1),0):face
  const [x,,z]=door.pt(0,0,.7),y=ground(x,z)-b.level!
  const bottom=Math.min(ground(ax,az),ground(bx,bz))-b.level!-.15
  for(const {a,w} of front){
    a.panel(0,bottom,.04,w,top-bottom,stucco,GRAIN,w/5,2)
    a.panel(0,bottom,.057,w,y+.56-bottom,granite)
    a.box(0,top-.22,.12,w,.25,.35,cream)
  }
  door.box(0,y-.16,.075,11.44,top-y+.14,.37,stucco)
  door.box(0,top-.34,.21,11.98,.43,.78,white)
  for(const s of [-1,1])for(const x of [2.26,5.25]){
    const u=x*s
    door.box(u,y-.19,.28,.8,top-y-.1,.61,white)
    if(!plates)continue
    door.box(u,y-.19,.33,.92,.75,.73,granite)
    door.box(u,top-.75,.31,.98,.18,.77,white)
    for(let j=-1;j<=1;j++)door.panel(u+.17*j,y+.57,.593,.058,top-y-1.36,0xd3cfc6)
  }
  // Остекление перед типовым дверным блоком, под его козырьком.
  door.box(0,y+.19,.37,3.54,2.3,.68,iron)
  door.glass(0,y+.27,.725,3.34,2.12,4,1,0x344044)
  const arch=top-2.27
  door.disk(0,arch,.28,1.52,0x657077,1.5)
  door.arc(0,arch,.3,1.51,.19,white,1.49)
  door.panel(0,y+2.55,.32,3.43,arch-y-2.54,white)
  door.box(0,arch-.1,.36,3.62,.16,.29,white)
  door.box(0,y+2.75,.48,3.54,1.08,.56,iron)
  door.box(0,y-.24,.51,4.2,.46,1.11,granite,0xb3a99b)
  if(!plates)return
  door.ledge(0,top+.07,.23,12.27,.14,1.01,white)
  door.panel(0,arch,.314,.09,1.48,white)
  for(const s of [-1,1]){
    door.beam(0,arch,.323,s*1.04,arch+1.068,.323,.074,white)
    door.box(s*3.71,arch-.12,.33,2.22,.19,.38,white)
    door.box(s*2.26,y+2.83,.65,.25,.39,.2,0xffedcc)
    door.panel(s*2.26,y+2.87,.76,.22,.33,0xffd998,LIT)
    door.box(s*.84,y+.22,.73,.065,2.24,.08,iron)
    door.box(s*.105,y+1.01,.766,.055,.56,.11,0xdcd5bd)
    const v=s*3.71,base=y+.82,tone=s>0?0x365373:0x9b4838
    door.box(v,base,.31,1.48,2.29,.21,iron)
    door.panel(v,base+.073,.43,1.32,2.14,tone)
    door.disk(v,base+1.4,.445,.425,s>0?0xffdda5:0xbfcdda)
    door.arc(v,base+1.4,.459,.348,.077,tone,.348,-1.34,.62)
    door.panel(v,base+.5,.45,.91,.088,white)
    door.panel(v,base+.7,.45,.77,.04,cream)
    door.sign(plates,v,base+.105,.45,1.29,.28,s>0?'← ВХОД':'ВХОД →','#24282a','#fffaf0')
    for(let i=0;i<5;i++){
      const u=9.1+i*3.2
      if(u<width/2-.5)face.box(s*u,y+.56,.043,.18,top-y-.86,.14,white)
    }
  }
  door.box(0,y+.22,.73,.06,2.24,.08,iron)
  door.sign(plates,0,y+3.26,.775,3.48,.5,'МОСКИНО','#23272a','#fffaf0','bold 34px Arial')
  door.sign(plates,0,y+2.78,.775,3.48,.48,'Салют','#23272a','#fffaf0','small-caps bold 36px Arial')
  door.panel(0,y+2.71,.34,3.31,.04,0xffdfb1,LIT)
  const level=b.level
  b.level=null
  const [u,,v]=face.pt(0,0,3.49)
  b.strip(face.x,face.z,u,v,-.012,-.012,width,0xe3c7b1,SLABS,width/10,.34)
  b.level=level
}
