import {ground} from '../world/relief.ts'
import type {Feature} from '../world/tiles.ts'
import {ulyanovaHome} from '../world/ulyanova.ts'
import {doorwayOffsets,eachWall,type Elevation} from './architecture.ts'
import {BARE,GRAIN,LOGGIA,METAL,WINDOWS,tint,type Batch,type P3} from './batch.ts'
import type {houseCourt} from './cheremushki-courts.ts'
import {oldBalcony,porch,services} from './housing-details.ts'
import type {Address} from './plates.ts'

type Court=NonNullable<ReturnType<typeof houseCourt>>
type Finish={face:number;stone:number;roof:number;base:number;beds:Court['beds'];benchDepth?:Court['benchDepth']}
const finishes:Record<string,Finish>={
  '12 к2':{face:0xe9d5b5,stone:0x90725e,roof:0x79847f,base:.99,
    beds:[[3,0,6.6,3],[1,.2,4.2,3.8]],benchDepth:{0:0}},
  '10/1 к2':{face:0xe3c7a2,stone:0x8c6e5f,roof:0x786f65,base:1.04,
    beds:[[2,-3.6,4.8,5],[2,3.4,4.2,4.4]],benchDepth:{1:1.19}},
  '10/1 к1':{face:0xe9d6b8,stone:0x814d44,roof:0x6d7978,base:2.17,
    beds:[[3,1.3,4.5,4.1],[4,-.1,4.2,4.3],[10,.5,5,3.55],[11,-1,3.2,3.3]],benchDepth:{2:0}},
  '18 к1':{face:0xead8bb,stone:0x80483e,roof:0x737e79,base:1.12,
    beds:[[1,-.9,4.1,4.1],[5,1.3,3.2,6.2]],benchDepth:{1:0}},
  '16 к1':{face:0xe4c49f,stone:0x886553,roof:0x747c7a,base:1.32,
    beds:[[2,0,9,3.8],[7,.2,5,3.62],[4,-1.7,6,4.4]],benchDepth:{4:0}},
  '14 к1':{face:0xe8cda3,stone:0x8e6856,roof:0x707c76,base:.92,
    beds:[[1,-2.3,4.1,3.6]],benchDepth:{1:0}},
  '12 к1':{face:0xead5a2,stone:0x92725e,roof:0x7d7770,base:.97,
    beds:[[3,.95,3.2,3.5]],benchDepth:{0:0}}
}

export function ulyanovaGarden(f:Feature):Court|undefined{
  const site=ulyanovaHome(f)
  if(!site)return
  const {beds,benchDepth}=finishes[site.no]
  return {x:f.x,z:f.z,seed:f.seed,beds,benchDepth}
}

// Прямые и Г-образные дома. Непрерывная вальма проходит
// над нишей лестницы. Под ней зашиваем только потолок, не сам проход.
function hips(b:Batch,f:Feature,no:string,y:number,tone:number){
  const at=(i:number):P3=>[f.p[2*i],y,f.p[2*i+1]]
  const elbow=(i:number,j:number,k:number):P3=>{
    const a=at(i),c=at(j),d=at(k)
    const e:P3=[a[0]+d[0]-c[0],y,a[2]+d[2]-c[2]]
    b.quad(e,d,c,a,0xbeb39e)
    return e
  }
  // Обход в XZ с положительной площадью, начиная с торца.
  const p=no==='16 к1'?[at(0),at(1),at(2),at(3),elbow(4,5,6),at(7)]:
    no==='18 к1'?[at(9),at(8),at(7),at(6),elbow(4,3,2),at(0)]:
    no==='10/1 к1'?[at(12),at(0),at(1),at(2),elbow(5,6,8),at(11)]:
    no==='12 к2'?[at(1),at(4),at(5),at(0)]:
    no==='14 к1'?[at(3),at(2),at(1),at(0)]:[at(5),at(4),at(3),at(0)]
  const middle=(a:P3,c:P3):P3=>[(a[0]+c[0])/2,f.height,(a[2]+c[2])/2]
  const end=(a:P3,c:P3,d:P3):P3=>{
    const m=middle(a,c),dx=d[0]-a[0],dz=d[2]-a[2]
    const t=.4*Math.hypot(a[0]-c[0],a[2]-c[2])/Math.hypot(dx,dz)
    return [m[0]+dx*t,f.height,m[2]+dz*t]
  }
  const left=end(p[0],p[p.length-1],p[1])
  const right=p.length===4?end(p[1],p[2],p[0]):end(p[2],p[3],p[1])
  const bend=p.length===4?right:middle(p[1],p[4])
  const ridge=p.length===4?[left,right,right,left]:[left,bend,right,right,bend,left]
  for(let i=0,j=p.length-1;i<p.length;j=i++){
    const u=Math.hypot(p[i][0]-p[j][0],p[i][2]-p[j][2])/5
    if(ridge[i]===ridge[j])b.triangle(p[i],p[j],ridge[i],tone,METAL,u,1)
    else b.quad(p[i],p[j],ridge[j],ridge[i],tone,METAL,u,1)
  }
}

const cream=0xf5ebd6
const level=(a:Elevation,x:number)=>{
  const [u,,v]=a.pt(x,0,.7)
  return ground(u,v)-a.b.level!
}

// По поздним развёрткам сохраняем крупные окна внизу, без названий
// арендаторов. Дверь с улицы и подъезд со двора — разные входы.
function streetFloor(a:Elevation,w:number,base:number,step:number,eaves:number,face:number,near:boolean){
  const n=w>40?13:9,dx=w/n,top=base+step
  a.panel(0,base,0,w,step,face,GRAIN,w/4,1)
  a.panel(0,top-.21,.06,w,.21,cream)
  if(!near){
    a.glass(0,base,.065,w-1,step-.73,n,1,0x444742)
    return
  }
  for(const s of [-1,1]){
    const x=s*(w/2-.36),y=level(a,x)
    a.box(x,y+.51,.19,.132,eaves-y-.67,.15,0x91958d)
    a.beam(x,y+.54,.19,x,y+.25,.41,.13,0x86867c)
  }
  for(let k=0;k<n;k++){
    const x=(k-(n-1)/2)*dx,door=n===9?k===4:k===3||k===9
    const y=level(a,x),sill=door?y+.27:Math.max(base-.16,y+.65)
    const span=door?1.86:dx-.83,h=top-.73-sill
    a.panel(x,sill-.08,.035,span+.26,h+.19,0x765e49)
    a.glass(x,sill,.066,span,h,2,1,0x38413f)
    a.panel(x,sill,.086,.07,h,cream)
    a.panel(x,door?sill+2.12:top-1.11,.087,span,.06,cream)
    if(!door){
      a.box(x,sill-.11,.103,span+.32,.105,.27,cream)
      // На спуске у 10/1 к1 над тротуаром видны окна полуподвала.
      if(k%4===2&&sill-y>2.2){
        a.panel(x,y+.46,.04,1.56,.63,0x513f38)
        a.panel(x,y+.54,.054,1.41,.48,0x36393a)
        for(const s of [-1,0,1])a.panel(x+s*.36,y+.54,.071,.04,.48,0x7d7772)
      }
      continue
    }
    a.box(x,y-.15,.42,2.52,.3,.92,0x847b70,0xb4ab9b)
    a.box(x,y+.15,.29,2.31,.12,.66,0x988d81,0xd1c7b5)
    a.ledge(x,sill+2.2,.43,2.52,.13,1.07,0xd3cabc)
    for(const s of [-1,1])a.box(x+s*.18,y+1.12,.132,.04,.36,.069,0xe3d7bd)
  }
}

export function ulyanovaBuilding(b:Batch,f:Feature,plates?:Address[]){
  const site=ulyanovaHome(f)
  if(!site)return false
  const {no,streetWall}=site,{face,stone,roof,base}=finishes[no],shade=tint(face,.74)
  const n=f.house!.levels,eaves=f.height-(n===3?1.23:1.5),top=eaves-.31,step=(top-base)/n
  const offsets=plates?doorwayOffsets(b,f):undefined
  const rear=no==='10/1 к2'||no==='12 к2'
  b.walls(f.p,-.075,base+.075,tint(stone,.68),GRAIN,4,.35,stone)
  b.walls(f.p,top,.31,cream)
  hips(b,f,no,eaves,roof)
  eachWall(b,f.p,(a,w,i)=>{
    const wall=i/2,street=wall===streetWall,front=street||no==='18 к1'&&wall===9
    const returnWing=no==='10/1 к1'&&wall===0
    const key=(f.seed+wall*31)%113,cols=Math.max(1,Math.round(w/3.34))
    const doors=offsets?.(a,w).sort((l,r)=>l-r)??[]
    if(front||returnWing){
      // В глубине квартала и на боковом крыле жилые окна до первого этажа.
      const first=rear||returnWing?0:1
      if(first)streetFloor(a,w,base,step,eaves,face,!!plates)
      a.panel(0,base+first*step,0,w,(n-first)*step,shade,WINDOWS,cols,n-first,key,1,face)
      const bays=returnWing?[2,6,11]:rear?[2,cols-3]:cols>12?[1,5,9,13]:[1,cols-2]
      for(const col of bays){
        const x=w*((col+.5)/cols-.5)
        if(plates){
          for(let k=1;k<n;k++)oldBalcony(a,x,base+k*step,2.43,step,key+col+13*k,k===n-1,k===1)
        }else a.panel(x,base+step,.09,2.43,(n-1)*step,0xcac6b9,LOGGIA,1,n-1,key+col,1)
      }
      if(plates&&street)a.tag(plates,-w/2+2.42,base+step-(rear?.13:.47),.18,'улица Дмитрия Ульянова|'+no,2.8,.4)
    }else if(!doors.length){
      a.panel(0,base,0,w,top-base,shade,w<4.8?BARE:WINDOWS,cols,n,key,1,face)
    }else{
      // У 12 и 18 метки на стыках звеньев. Вырез для лестницы делаем
      // на обеих стенах, само крыльцо только на стене, содержащей метку.
      let left=-w/2
      const section=(right:number,blank:boolean)=>{
        const span=right-left
        if(span>.001)a.panel((left+right)/2,base,0,span,top-base,shade,
          blank||span<2?BARE:WINDOWS,Math.max(1,Math.round(span/3.25)),n,key,1,face)
        left=right
      }
      for(const x of doors){
        // profiles.py сдвигает метку минимум на 77 см от конца звена.
        // Прямые стыки возвращаем к оси дорожки. В углу 18 оставляем
        // место под козырёк у поперечной стены.
        const corner=no==='18 к1'&&wall===2&&x>0
        const u=corner?w/2-1.22:f.entrances?Math.sign(x)*w/2:x
        section(Math.min(w/2,Math.max(left,u-1.53)),false)
        section(Math.min(w/2,Math.max(left,u+1.53)),true)
        if(Math.abs(x)>w/2)continue
        a.panel(u,base+step-.38,.061,2.12,(n-1)*step,stone,WINDOWS,1,n-1,key,1,cream)
        if(plates)porch(a,u,level(a,u),corner||w<4?2.06:2.5,f.seed+wall+Math.round(x),stone)
      }
      section(w/2,false)
    }
    if(!plates)return
    a.ledge(0,eaves-.15,.13,w+.05,.14,.42,cream)
    if((!front||rear)&&w>8)services(a,w,eaves,cols,step,key,doors,false,stone)
  })
  return true
}
