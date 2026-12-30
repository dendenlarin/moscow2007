import {mix,TAU} from '../math.ts'
import {trackOffset,type MetroBlock,type MetroRoom,type MetroSection,type MetroStation} from '../world/metro.ts'
import {east,kitayEnd,west} from '../world/metro-kitay.ts'
import {northLanes,pierInner,pierOuter} from '../world/metro-north.ts'
import {bridgeZ,bridgeHalf,islandHalf,transverse} from '../world/metro-tretyakov.ts'
import {balustrades,strip,tretyakovRoom,vault} from './metro-tretyakov.ts'
import {PLAIN,tint,type Batch,type P3} from './batch.ts'

type Signs={put(x:number,y:number,z:number,angle:number,w:number,h:number,text:string,bg?:string,ink?:string):void}
type Tracks=(b:Batch,a:MetroSection,d:MetroSection,covered:boolean)=>void
const sides=[-1,1] as const
const finish={marble:0xe6e1d8,floor:0x908e8a,inlay:0x373837,wall:0xe5e2dc,band:0xc2bcb3,base:0x505c63}
export const kitayFinish={kitaygorod:finish}

// Габариты граней ограничены тем же прямоугольником, что и обход опоры.
function column(b:Batch,p:MetroBlock,crystal:boolean){
  const {x,y,z}=p,w=p.w/2,d=p.d/2
  // Продольные рёбра несимметричных призм и складчатая облицовка второго зала.
  const shape=crystal?[[0,-1],[1,-.28],[.61,.12],[.88,.64],[0,1],[-1,.28],[-.61,-.12],[-.88,-.64]]:
    [[-.79,-1],[.79,-1],[1,-.67],[.63,-.33],[1,0],[.63,.33],[1,.67],[.79,1],
     [-.79,1],[-1,.67],[-.63,.33],[-1,0],[-.63,-.33],[-1,-.67]]
  const tone=crystal?0xe4e1d8:0xe5cfaa
  const at=(i:number,h:number):P3=>[x+shape[i][0]*w,y+h,z+shape[i][1]*d]
  for(let i=0;i<shape.length;i++){
    const j=(i+1)%shape.length,c=tint(tone,i%2?.87:1)
    b.quad(at(i,0),at(j,0),at(j,2.99),at(i,2.99),tint(c,.73),PLAIN,1,1,0,0,c)
  }
}

function hall(b:Batch,tiles:Batch,signs:Signs,s:MetroStation,c:number,bridge:MetroRoom){
  const crystal=c===west,inner=crystal?1:-1,{y,halfLength:l}=s
  const wall=islandHalf+1.47+2.55,end=kitayEnd,floor=crystal?0xad9784:finish.floor
  const low=bridgeZ-bridgeHalf,high=bridgeZ+bridgeHalf
  strip(b,c-inner*pierOuter,c+inner*.45,y,low,high,floor)
  vault(b,c,pierInner,y,2.45,-end,end,0xf1ede4,bridge,true)
  for(const k of sides){
    const z=k*end
    // Закрываем торец свода только выше входа на ленты.
    b.quad([c-2.84,y+3.28,z],[c+2.84,y+3.28,z],[c+2.84,y+5.75,z],[c-2.84,y+5.75,z],finish.marble)
    const edge=c+k*wall,x=c+k*islandHalf,pier=c+k*pierOuter,inside=c+k*pierInner
    const toward=k===inner
    strip(b,pier,x,y,-l,l,floor)
    vault(b,(edge+pier)/2,(wall-pierOuter)/2,y,1.55,-l,l,0xeae7df,toward?bridge:undefined)
    // Карниз скрывает источник света. На лестнице его прерывает вырез в своде.
    for(const [a,d] of toward?[[-end,low],[high,end]]:[[-end,end]]){
      strip(b,inside,pier,y+2.99,a,d,0x896445)
      for(const z of [a,d])b.quad([inside,y+2.99,z],[pier,y+2.99,z],[pier,y+3.3,z],[inside,y+3.3,z],0x896445)
      for(const u of [inside,pier]){
        b.quad([u,y+2.99,a],[u,y+2.99,d],[u,y+3.3,d],[u,y+3.3,a],
          0x896445,PLAIN,1,1,0,0,0xe3c598)
      }
    }
    for(const o of s.blocks)if(o.kind==='column'&&Math.abs(o.x-(inside+pier)/2)<.01)
      column(b,o,crystal)
    b.quad([x,y-1.35,-l],[x,y-1.35,l],[x,y,l],[x,y,-l],0x383537)
    strip(b,x-k*.24,x,y+.009,-l,l,0xe4e0d4)
    b.quad([edge,y-1.35,-l],[edge,y-1.35,l],[edge,y+.39,l],[edge,y+.39,-l],finish.base)
    tiles.quad([edge,y+.39,-l],[edge,y+.39,l],[edge,y+3.3,l],[edge,y+3.3,-l],
      tint(finish.wall,.75),PLAIN,2*l/1.26,3,0,0,finish.wall)
    for(const v of [-60,-30,0,30,60])
      signs.put(edge-k*.03,y+1.24,v,-k*Math.PI/2,7,.62,s.name.toUpperCase(),'#e8e2d6','#352d2b')
  }
  // Разнотонные плиты газгана и сетка тёмных полос на сером граните.
  for(const [a,d] of [[-end,low],[high,end]]){
    if(crystal){
      for(let z=a;z<d;z+=3)for(const k of sides)
        strip(b,c,c+k*pierOuter,y,z,Math.min(d,z+3),tint(floor,.95+k*.08*Math.cos(z)))
    }else{
      strip(b,c-pierOuter,c+pierOuter,y,a,d,floor)
      for(let i=-2;i<=2;i++)strip(b,c+3*i-.052,c+3*i+.052,y+.003,a,d,finish.inlay)
      for(let z=Math.ceil(a/3)*3;z<d;z+=3)
        strip(b,c-islandHalf+.25,c+islandHalf-.25,y+.005,z-.052,z+.052,finish.inlay)
    }
  }
}

export function kitayPlatform(b:Batch,tiles:Batch,signs:Signs,s:MetroStation,tracks:Tracks){
  if(s.id!=='kitaygorod')return false
  const {y,halfLength:l}=s,offset=trackOffset(s)
  const section=(z:number,x=0):MetroSection=>({x,y,z,offset,tx:0,tz:1,distance:z})
  for(const x of [0,-offset]){
    tracks(b,section(-l,x),section(l,x),false)
    tracks(b,section(-l-32,x),section(-l,x),true)
    // С юга колеи КРЛ переходят в перегон. М7 остаётся за порталом.
    if(x!==0)tracks(b,section(l,x),section(l+32,x),true)
  }
  const bridge=s.rooms.find(r=>transverse(r)&&r.profile[0].z===bridgeZ)!
  for(const c of [west,east])hall(b,tiles,signs,s,c,bridge)
  for(const r of s.rooms){
    const lanes=northLanes(s,r)
    if(lanes)balustrades(b,r,false,lanes)
  }
  for(const o of s.blocks)if(o.kind==='column'&&o.y>s.y)
    b.box(o.x,o.y,o.z,o.w,3.28,o.d,finish.marble)
  return true
}

function lobby(b:Batch,r:MetroRoom){
  const {a,b:d,half:w,height:h}=r,x=a.x,y=a.y+h
  strip(b,x-w,x+w,a.y,a.z,d.z,0x93908d)
  if(a.z>0){
    strip(b,x-w,x+w,y,a.z,d.z,finish.marble)
    return
  }
  // Невысокий купол северного вестибюля. У края перекрытие
  // возвращается к уровню стен, не выступая за контур комнаты.
  const n=24,z=(a.z+d.z)/2
  const at=(i:number,ring:number):P3=>{
    const u=Math.cos(TAU*i/n),v=Math.sin(TAU*i/n)
    const radius=ring===3?w/Math.max(Math.abs(u),Math.abs(v)):w*.46*ring
    return [x+radius*u,y+(ring<2?.46*(1-ring*ring/4):0),z+radius*v]
  }
  for(let i=0;i<n;i++){
    b.triangle(at(0,0),at(i,1),at(i+1,1),0xf0ede6)
    for(const k of [1,2])
      b.quad(at(i,k),at(i,k+1),at(i+1,k+1),at(i+1,k),k===1?0xe9e6df:finish.marble)
  }
}

export function kitayRoom(b:Batch,r:MetroRoom,lid:Batch){
  if(r.zone==='lobby'){
    lobby(b,r)
    return true
  }
  if(!transverse(r))return false
  const p=r.profile
  if(p[0].z===bridgeZ)return tretyakovRoom(b,r,lid,false)
  const street=r.a.y!==r.b.y
  const a=r.a.z-(street?.31:0),d=r.b.z+(street?.31:0)
  for(let i=1;i<p.length;i++){
    const l=p[i-1],u=p[i],h=r.height
    const x=street&&i===1?l.x+.7:l.x
    const target=street&&i>1?lid:b
    target.quad([x,l.y+h,a],[x,l.y+h,d],[u.x,u.y+h,d],[u.x,u.y+h,a],0xd9d3be)
    if(!street||l.y===u.y){
      target.quad([x,l.y,a],[x,l.y,d],[u.x,u.y,d],[u.x,u.y,a],street?0xb7afa4:0x777676)
      continue
    }
    // Закрытая копия поперечной лестницы Маросейки. При загруженной
    // улице эти же проступи и вырез создаёт southMouth.
    const n=Math.max(1,Math.round((u.y-l.y)/.155))
    let prev=l.y
    for(let j=0;j<=n;j++){
      const v=mix(x,u.x,j/n),y=j===n?u.y:mix(l.y,u.y,(j+.5)/n)
      target.quad([v,prev,a],[v,prev,d],[v,y,d],[v,y,a],0x72685e)
      if(j<n)strip(target,v,mix(x,u.x,(j+1)/n),y,a,d,0xd0c7b9)
      prev=y
    }
  }
  return true
}
