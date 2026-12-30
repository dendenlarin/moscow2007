import {kedrovaBlock,kedrovaArch} from './kedrova.ts'
import {rinkBuilding} from './rink-blocks.ts'
import {ground} from '../world/relief.ts'
import type {Feature} from '../world/tiles.ts'
import {betweenCorners,doorwayOffsets,eachWall,Elevation,shell} from './architecture.ts'
import {Batch,BARE_BRICK,GRAIN,LIT,LOGGIA,METAL,WINDOWS,BRICK_WINDOWS,tint} from './batch.ts'
import {slopeRoof,wallTone} from './residential.ts'
import {october} from './october.ts'
import {hotel} from './academic-hotel.ts'
import {cornerHouse} from './academic-corner.ts'
import {dormitories} from './dormitories.ts'
import {industrialYard} from './academic-industry.ts'
import {estate} from './estate.ts'
import {lowWing,pyramid} from './pyramid.ts'
import {cinema,salut,shop} from './academic-retail.ts'
import type {Address} from './plates.ts'

const pale=0xf6ede1,brick=0xb36a48,iron=0x5b5750
const quarter=new Set([17474,7778,7777,18128,7770,7769,7771,7772,7765,7764,7763,18094,7790])
const towers=new Set([24166,24164,48943])
const paints=[0xe9dbc2,0xeccba1,0xd5c4a4,0xe7d2af,0xe8c596,0xd3c6b7]
// Три точки на Профсоюзной с плана 2009 года. Входы и вывески
// совмещены с ближайшими пролётами аркады дома № 24.
const arcades=[
  {x:-2930.7,z:7000.8,title:'ПРОДУКТЫ',bg:'#863321'},
  {x:-2956.4,z:7042.4,title:'АПТЕКА № 153  •  24 ч',bg:'#1c643d'},
  {x:-2972.3,z:7068.2,title:'КАФЕ',bg:'#733528'}
]
const shops=[
  ['ПРОДУКТЫ','#8b2f26'],['ОПТИКА','#244169'],['КНИГИ','#743f36'],['ОБУВЬ','#552e27'],
  ['АПТЕКА','#1c643d'],['ГАСТРОНОМ','#9b3332'],['ТКАНИ','#684453'],['КОНДИТЕРСКАЯ','#795843']
]

/** Секция с тонкой плитой балкона. Часть балконов к двухтысячным уже застеклили. */
function balcony(a:Elevation,x:number,y:number,w:number,h:number,id:number,thin=false){
  const reach=thin?.76:1.04
  a.ledge(x,y,reach*.48,w+.12,.137,reach+.14,0xa39e92)
  const open=id%5<2
  if(open){
    a.rail(x,y+.13,reach,w,.91,iron,.258)
    for(const s of [-1,1])a.beam(x+s*w/2,y+1.06,0,x+s*w/2,y+1.06,reach,.062,iron)
    if(id%3===0)a.box(x+.11,y+.817,reach+.079,w*.63,.26,.18,0x844a33,0x607139)
  }else{
    const c=[0xc9c0ad,0xdedbc8,0x97a59b,0x8e7c6a,0xd4cabc][id%5]
    a.panel(x,y+.13,reach,w,h-.17,c,LOGGIA,1,1,id%77,0)
    for(const s of [-1,1])
      a.at(x+s*w/2,reach/2,s*Math.PI/2).panel(0,y+.13,0,reach,h-.17,tint(c,.73),LOGGIA,1,1,id%71,0)
    a.box(x,y+h-.11,reach*.48,w+.096,.126,reach+.22,pale)
  }
}

function arcade(a:Elevation,w:number,seed:number,plates:Address[],cornice:number,mapped:boolean){
  const count=Math.max(1,Math.round(w/4.14)),step=w/count
  for(let i=0;i<count;i++){
    const x=(i-(count-1)*.5)*step
    const [u,,v]=a.pt(x,0,.27)
    const y=ground(u,v)-a.b.level!
    const h=Math.min(cornice-y-.93,3.54),r=Math.min((step-.78)*.5,1.44)
    const arch=y+h-.7
    a.panel(x,y-.55,.094,step+.008,cornice-y+.53,pale,GRAIN,1,2)
    a.panel(x,y-.32,.139,step-.019,.84,0x776b5c)
    a.disk(x,arch,.19,r+.05,0x384043,.8,12)
    a.arc(x,arch,.207,r+.05,.158,0xe1d7c6,.82,0,Math.PI,10)
    const business=mapped?arcades.find(p=>(p.x-u)**2+(p.z-v)**2<=(step*.5)**2+.08):undefined
    const door=business||i%5===1
    const base=y+(door?.23:.58)
    a.panel(x,base-.12,.169,2*r+.12,arch-base+.164,0x3e3734)
    if(door){
      a.glass(x,base,.188,2*r-.08,arch-base,2,1,0x383c3d)
      a.box(x,y-.21,.72,step-.29,.46,1.55,0x7d7772,0xb6ada3)
      a.box(x,base+.93,.237,.17,.53,.085,0xd0b992)
    }else{
      a.display(x,base,.193,2*r-.07,arch-base,(seed+i)%16)
    }
    for(const s of [-1,1])a.panel(x+s*(r+.16),y+.48,.19,.162,arch-y-.47,0xe2d6c6)
    a.panel(x,arch-.05,.22,r*2+.23,.07,0x514b46)
    if(cornice-y-h>1.3){
      a.panel(x,y+h+1.01,.157,step-.12,cornice-y-h-1.11,0xd3c0a3,GRAIN)
      a.panel(x,y+h+1,.184,step,.126,0xb09e87)
    }
    if(business||!mapped&&i%3===1){
      const [title,bg]=business?[business.title,business.bg]:shops[(seed+Math.floor(i/3))%shops.length]
      const width=Math.min(step*2.35,7.37)
      a.box(x,y+h+.207,.208,width,.72,.24,0x77675a)
      a.sign(plates,x,y+h+.224,.346,width-.045,.67,title,bg,'#fff2da')
      a.panel(x,y+h+.19,.344,width,.042,0xffddb5,LIT)
    }
  }
}

function general(b:Batch,f:Feature,plates?:Address[]){
  const h=f.height,n=7,wall=0xdeb995
  const cornice=3.53,top=h-.85,dy=(top-cornice)/n
  shell(b,f,wall,brick,0x76685a,BARE_BRICK)
  eachWall(b,f.p,(a,w,i)=>{
    const x=a.x,z=a.z
    // Две торговые стороны обращены на Профсоюзную и Дмитрия Ульянова.
    const facing=Math.abs(a.turn-2.59)<.06&&z<7075||Math.abs(a.turn+2.123)<.06&&x< -2934
    if(w<2.1)return
    if(facing&&plates&&w>5.04)arcade(a,w,f.seed+i,plates,cornice,a.turn<0)
    else{
      a.panel(0,-.17,.053,w,cornice+.17,0xe9d7bb,GRAIN,w/4,1)
      if(w>3.32)a.panel(0,.27,.078,w,cornice-.61,0xe6d7bd,WINDOWS,Math.round(w/3.2),1)
    }
    a.box(0,cornice-.03,.042,w+.06,.291,.42,pale)
    a.box(0,top-.12,.126,w+.26,.33,.62,brick)
    if(plates){
      a.ledge(0,top+.23,.18,w+.7,.35,.94,tint(brick,.84))
      a.panel(0,top+.13,.34,w,.16,0x764b3c)
    }
    if(w<3)return
    const cols=Math.max(1,Math.round(w/3.29)),step=w/cols
    if(!plates||!facing){
      a.panel(0,cornice+.25,.07,w,top-cornice-.38,wall,BRICK_WINDOWS,cols,n,i,2)
      if(plates&&w>14){
        for(let k=1;k<cols;k+=5){
          a.panel((k-(cols-1)/2)*step,cornice+.29,.11,.21,top-cornice-.4,brick)
          const bx=(k-(cols-1)/2+.82)*step
          a.box(bx,cornice+.53,.429,2.38,top-cornice-.91,.96,0xab9d87)
          a.panel(bx,cornice+.55,.923,2.36,top-cornice-.98,pale,LOGGIA,1,n,k,i)
        }
      }
      return
    }
    a.masonry(0,cornice+.21,.024,w,top-cornice-.26,wall)
    for(const s of [-1,1]){
      a.masonry(s*(w/2-.28),cornice+.29,.066,.545,top-cornice-.41,brick)
      a.box(s*(w*.5-.623),cornice+.26,.098,.079,top-cornice-.27,.093,iron)
    }
    for(const y of [2,6])a.panel(0,cornice+dy*y,.068,w,.195,brick)
    for(let k=0;k<cols;k++){
      const x=(k-(cols-1)/2)*step
      const balconyBay=k>0&&k<cols-1&&(k%6===1||k%6===4)
      for(let j=0;j<n;j++){
        const id=f.seed+k*19+j*59+i
        const base=cornice+dy*j+.147
        const y=base+.71
        a.panel(x,y-.085,.117,1.719,2.12,0x654e41)
        a.glass(x,y,.129,1.556,1.965,1,1,0x48423b)
        a.panel(x,y-.061,.159,1.81,.128,0xe5d6c2)
        if(balconyBay&&j>=1&&j<n-1)balcony(a,x,base,2.71,dy-.11,id)
        else if(id%22===3)a.box(x+.94,y+.075,.263,.69,.45,.43,0xcac5b9)
      }
    }
    if(f.house?.street&&w>45)a.tag(plates,-w/2+2,cornice+.59,.275,f.house.street+'|'+f.house.no,3.2,.49)
    if(w>37){
      a.pediment(0,h-.3,.2,8.6,2.09,brick,wall)
      a.disk(0,h+.5,.25,.56,iron)
      a.arc(0,h+.5,.28,.56,.15,pale,.56,0,2*Math.PI)
    }
  })
}

function experiment(b:Batch,f:Feature,tower:boolean,plates?:Address[]){
  const h=f.height,base=tower?1.05:1.12,n=tower?8:4
  const face=f.seed===7790?0xe3dbc9:wallTone(f,paints[f.seed%paints.length])
  const trim=tower?0xe7ddc9:f.seed===7790?0x99978c:0xc2a287
  const dy=(h-base-.47)/n
  const doorsOn=plates&&(f.entrances||f.estimatedDoors)?doorwayOffsets(b,f):undefined
  shell(b,f,face,trim,0x827669)
  const flat=!tower&&f.seed%3!==0
  if(!flat&&!tower)slopeRoof(b,f,h+.06,0x71665e)
  if(tower){
    b.box(f.x,h,f.z,6.12,1.76,5.46,0xc9bc9d,.528)
    b.box(f.x,h+1.75,f.z,6.56,.16,5.85,0x746c60,.528)
  }
  eachWall(b,f.p,(a,w,i)=>{
    if(w<1.6)return
    a.panel(0,-.31,.04,w,base+.29,0x8f8172,GRAIN,w/4,1)
    a.box(0,h-.41,.128,w+.3,.23,.49,0xeee1cd)
    a.box(0,base-.17,.04,w+.05,.171,.22,trim)
    const end=w<17&&betweenCorners(f.p,i)
    const cols=Math.max(1,end?tower?4:2:Math.round(w/(tower?3.26:3.58)))
    if(!plates){
      if(!end||tower)a.panel(0,base,.072,w,h-base-.45,face,WINDOWS,cols,n,i,0)
      return
    }
    if(!tower&&end&&f.seed%2===1){
      a.panel(0,base,.053,w*.94,h-base-.55,face,BARE_BRICK,3,n)
      a.panel(0,h-2.5,.078,w,.26,trim)
      if(f.house?.street)a.tag(plates,0,base+2.6,.096,f.house.street+'|'+f.house.no,3.46,.57)
      return
    }
    const step=w/cols
    const entries=doorsOn?.(a,w)
    for(let k=0;k<cols;k++){
      const x=step*(k-(cols-1)*.5)
      const bay=tower?end?k===1||k===2:k===1||k===cols-2:!end&&(f.seed===7790?k%4===2:k%5===1)
      if(!end&&(f.seed===7790||k%4===0))a.panel(x+step*.5,base,.048,f.seed===7790?.049:.095,h-base-.42,trim)
      for(let j=0;j<n;j++){
        const id=f.seed+i+k*173+j*13
        const floor=base+j*dy,y=floor+.66
        const w=tower?1.58:k%4===2?2.12:1.64
        if(!j&&entries?.some(u=>Math.abs(u-x)<1.32+w*.5))continue
        a.panel(x,y-.092,.071,w+.17,1.79,id%11===5?0x776558:pale)
        a.glass(x,y,.093,w,1.63,1,1,0x3f403f)
        if(f.seed===7790&&w>2)for(const s of [-1,1])a.panel(x+s*w/6,y,.133,.05,1.63,pale)
        if(bay&&j>0)balcony(a,x,floor,2.368,dy-.07,id,true)
        else if(id%58===1)a.box(x-.28,y-.46,.22,.69,.41,.42,0xd3d0c3)
      }
    }
    if(f.seed===7790||tower){
      for(let j=1;j<n;j++){
        if(tower)a.box(0,base+j*dy-.12,.054,w+.03,.146,.225,trim)
        else a.panel(0,base+j*dy-.052,.055,w,.054,trim)
      }
    }
    if(!tower&&w>22)for(const s of [-1,1])a.box(s*(w*.5-.59),.34,.138,.11,h-.55,.133,0x736d67)
  })
}

function cafe(b:Batch,f:Feature,plates?:Address[]){
  const wall=0xafd0bd,h=f.height
  shell(b,f,wall,pale,iron)
  slopeRoof(b,f,h+.08,0x596956)
  eachWall(b,f.p,(a,w)=>{
    if(w<2)return
    const count=Math.max(2,Math.round(w/3.48)),pitch=w/count
    a.box(0,3.79,.084,w+.21,.186,.281,pale)
    a.ledge(0,h-.38,.176,w+.44,.262,.67,pale)
    const front=a.turn>2.3
    for(let k=0;k<count;k++){
      const x=(k-(count-1)/2)*pitch
      for(const y of [.78,4.52]){
        if(front&&y<1&&Math.abs(x)<2)continue
        if(plates)a.window(x,y,.093,1.49,2.12,pale)
        else a.glass(x,y,.13,1.5,2.12)
      }
    }
    if(!front)return
    a.pediment(0,h,.276,10.38,3.95,pale,wall)
    a.window(0,h+.23,.37,1.29,1.63,pale,true)
    a.glass(0,.18,.072,3.48,2.5,2)
    a.ledge(0,2.95,1.12,5.31,.41,2.62,0x923629)
    if(!plates)return
    a.sign(plates,0,2.968,2.452,5.04,.367,'К А Ф Е','#9c3428','#fff3df')
    a.box(0,-.27,.91,4.73,.52,1.91,0x989685)
    for(const s of [-1,1]){
      a.box(s*10,h-.06,.04,3.12,1.51,2.04,wall)
      a.disk(s*10,h+1.34,1.11,1.55,pale,1.26)
      a.window(s*10,h+.02,1.169,1.26,1.53,pale,true)
      a.box(s*2.39,.16,1.9,.13,2.81,.13,0x413f39)
    }
  })
}

export function academicBuilding(b:Batch,f:Feature,plates?:Address[]){
  if(f.z<6000&&dormitories(b,f,plates))return true
  if(f.z<6520&&industrialYard(b,f,!!plates))return true
  if(f.x< -3100||f.x> -2080||f.z<6040||f.z>7930)return false
  if(f.z<6300)return f.z<6130&&october(b,f,!!plates)
  if(kedrovaArch(f)||f.seed===55554&&f.house?.street==='улица Кедрова'&&f.house.no==='14 к1'){
    kedrovaBlock(b,f,plates)
    return true
  }
  if(f.z>7470&&f.z<7500&&f.house?.street==='улица Кедрова'&&f.house.no==='14 к3'){salut(b,f,plates);return true}
  if(f.z>7570&&rinkBuilding(b,f,plates))return true
  if(f.z>7350)return f.z>7800&&estate(b,f,!!plates)
  if(f.seed===64923)pyramid(b,f,plates)
  else if(f.seed>=27840&&f.seed<=27843)lowWing(b,f,!!plates)
  else if(f.seed===33952&&f.house?.no==='20')hotel(b,f,plates)
  else if(f.seed===39522)general(b,f,plates)
  else if(f.seed===39578)cornerHouse(b,f,plates)
  else if(f.seed===18121)cinema(b,f,plates)
  else if(f.seed===30762)cafe(b,f,plates)
  else if(quarter.has(f.seed)||towers.has(f.seed))experiment(b,f,towers.has(f.seed),plates)
  else return shop(b,f,plates)
  return true
}
