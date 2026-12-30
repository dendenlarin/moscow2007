import {transitMap,type MapLine} from '../world/transit-map.ts'
import type {BusService} from '../game/buses.ts'
import type {Commute} from '../game/commute.ts'
import {bitMetro} from '../net/protocol.ts'
import {paintRelief} from './topography.ts'
import type { Online } from '../net/client.ts'
import { readData } from '../assets.ts'
import { clamp, dist2, formatDistance, TAU, type Vec } from '../math.ts'
import type { AddressInfo } from '../world/addresses.ts'
import { HOUSE, PATH, type CityData, type Feature } from '../world/tiles.ts'
import { roadClass, TUNNEL, type Roads } from '../world/roads.ts'
import type { Journey } from '../game/journey.ts'
import type { Player } from '../game/player.ts'
import type { Traffic } from '../game/traffic.ts'
import type { Guidance } from '../world/route.ts'
import type { Place } from '../world/places.ts'

type Context=CanvasRenderingContext2D
const paper='#1e262b', water='#31748c', green='#354e44'
const roadColors=['#c7c7bc','#b5b7b4','#93999a','#676f71','#444d52']
const weights=[8,6,4.4,2.7,1.3]
const group=[0,0,1,1,2,2,3,3,4,4,4,4]
export const gold='#ffc448'
export const font='"Manrope Variable", Arial, sans-serif'
const thick='rgba(12,18,22,.86)'
type Area={minX:number;maxX:number;minZ:number;maxZ:number;path:Path2D;kind:number}
function polygon(p:number[]) {
  const shape:Area={minX:Infinity,minZ:Infinity,maxX:-Infinity,maxZ:-Infinity,path:new Path2D(),kind:p[0]}
  for(let i=1;i<p.length;i+=2){
    const x=p[i],z=p[i+1]
    shape.minX=Math.min(shape.minX,x)
    shape.maxX=Math.max(shape.maxX,x)
    shape.minZ=Math.min(shape.minZ,z)
    shape.maxZ=Math.max(shape.maxZ,z)
    shape.path.lineTo(x,z)
  }
  shape.path.closePath()
  return shape
}
function line(ctx:Context,color:string,width:number){
  ctx.strokeStyle=color
  ctx.lineWidth=width
  ctx.stroke()
}
function dot(ctx:Context,x:number,z:number,r:number,color:string,border=0){
  ctx.beginPath()
  ctx.arc(x,z,r,0,TAU)
  ctx.fillStyle=color
  ctx.fill()
  if(border)line(ctx,thick,border)
}
function arrow(ctx:Context,h:number,r:number) {
  ctx.save()
  ctx.rotate(h)
  ctx.beginPath()
  ctx.moveTo(0,-r*1.35);ctx.lineTo(r,r);ctx.lineTo(0,r*.58);ctx.lineTo(-r,r);ctx.closePath()
  ctx.lineJoin='round'
  line(ctx,'#12181d',6)
  ctx.fillStyle='#ffae32';ctx.fill()
  line(ctx,'#fff9e3',2)
  ctx.restore()
}

export class Atlas {
  private shapes:Area[]=[]
  private border=new Path2D()
  readonly roads:Roads
  private world:CityData
  readonly districts:CityData
  readonly net:Online
  places:Place[]
  loaded=false
  private background?:HTMLCanvasElement
  private heights=false
  get relief(){return this.heights}
  set relief(v:boolean){this.heights=v;this.background=undefined}
  private transit?:MapLine[]
  get lines(){return this.transit??=transitMap(this.roads,this.trip.metro,this.buses.lines)}
  constructor(g:Roads,world:CityData,j:Journey,net:Online,readonly trip:Commute,private buses:BusService) {
    this.net=net
    this.world=world
    this.districts=world.forMap()
    this.roads=g
    this.places=Object.values(j.places)
  }
  async load(){
    const [shapes,rings]=await Promise.all([
      readData<number[][]>('map/terrain.bin'),readData<number[][][]>('map/border.bin')])
    this.shapes=shapes.map(polygon)
    for(const ring of rings){
      this.border.moveTo(ring[0][0],ring[0][1])
      for(const [x,z] of ring)this.border.lineTo(x,z)
    }
    this.loaded=true
  }
  private drawArea(ctx:Context,x:number,z:number,w:number,h:number,scale:number,mini:boolean,overview=false,selected?:AddressInfo){
    ctx.save()
    ctx.translate(-x*scale,-z*scale)
    ctx.scale(scale,scale)
    const l=x-w*.5,r=x+w*.5,t=z-h*.5,b=z+h*.5
    ctx.fillStyle=paper
    ctx.fillRect(l,t,w,h)
    const topo=this.heights&&!mini
    if(topo)paintRelief(ctx,l,t,r,b,scale)
    for(const s of this.shapes){
      if(s.minX>r||s.minZ>b||s.maxX<l||s.maxZ<t)continue
      ctx.fillStyle=s.kind===1?topo?'#14513740':green:topo?'#226d8b':water
      ctx.fill(s.path)
    }
    if(!mini) {
      ctx.setLineDash([6/scale,7/scale])
      ctx.strokeStyle='#bac9bf69';ctx.lineWidth=1/scale
      ctx.stroke(this.border)
      ctx.setLineDash([])
    }
    if(mini || scale>.62) {
      const survey=mini?this.world:this.districts
      const visited=new Set<Feature>()
      const mark:Feature[]=[]
      const yards=new Map<number,Path2D>(),walks=new Path2D()
      function trace(f:Feature){
        for(let k=-1;k<(f.holes?.length??0);k++){
          const p=k<0?f.p:f.holes![k]
          ctx.moveTo(p[0],p[1])
          for(let j=2;j<p.length;j+=2)ctx.lineTo(p[j],p[j+1])
          ctx.closePath()
        }
      }
      ctx.fillStyle=mini?'#333c42':topo?'#1f292f73':'#374247'
      ctx.beginPath()
      for(let i=Math.floor(l/128);i<=Math.floor(r/128);i++)for(let k=Math.floor(t/128);k<=Math.floor(b/128);k++){
        const data=survey.ready(i,k)?survey:this.world
        for(const f of data.at(i*128,k*128)) {
          if((f.kind!==HOUSE && f.kind!==PATH) || f.minX>r || f.minZ>b || f.maxX<l || f.maxZ<t || visited.has(f))continue
          visited.add(f)
          if(f.kind===PATH){
            if(f.style!==2&&(mini||scale<1.3))continue
            // Один штрих на каждую ширину. На узких участках обычный
            // условный знак 3,8 м выходит за края проезда.
            let path=walks
            if(f.style===2){
              const width=f.height||3.8
              let stroke=yards.get(width)
              if(!stroke){stroke=new Path2D();yards.set(width,stroke)}
              path=stroke
            }
            path.moveTo(f.p[0],f.p[1])
            for(let k=2;k<f.p.length;k+=2)path.lineTo(f.p[k],f.p[k+1])
            continue
          }
          if(selected&&f.house?.street===selected.street&&f.house.no===selected.no&&dist2(f,selected)<185**2)mark.push(f)
          else trace(f)
        }
      }
      ctx.lineWidth=Math.max(.78/scale,1.18)
      ctx.strokeStyle=topo?'#4b565486':'#343e42'
      ctx.stroke(walks)
      ctx.strokeStyle=mini?'#4d5458':topo?'#7580828c':'#4c575c'
      for(const [width,path] of yards){
        ctx.lineWidth=Math.max(1/scale,width)
        ctx.stroke(path)
      }
      ctx.fill('evenodd')
      if(mark.length){
        ctx.beginPath()
        for(const f of mark)trace(f)
        ctx.fillStyle='#e7a43a93'
        ctx.fill('evenodd')
        line(ctx,gold,2.4/scale)
      }
    }
    const paths=[new Path2D(),new Path2D(),new Path2D(),new Path2D(),new Path2D()]
    const g=this.roads
    const names=new Map<number,number>()
    const add=(i:number)=>{
      const level=group[roadClass(g.attr[i])]
      if(level===undefined||level>(overview?2:scale<.095?3:4))return
      const a=g.a[i],d=g.b[i],ax=g.x[a],az=g.z[a]
      if(ax<l-55||ax>r+55||az<t-55||az>b+55)return
      const p=paths[g.attr[i]&TUNNEL?Math.min(level+1,4):level]
      p.moveTo(ax,az);p.lineTo(g.x[d],g.z[d])
      if(!mini && !overview && g.title[i] && level<(scale<.15?1:scale<.4?2:scale<1?3:4) && g.len[i]>8){
        if(!names.has(g.title[i]) || (ax-x)**2+(az-z)**2 < (g.x[g.a[names.get(g.title[i])!]]-x)**2+(g.z[g.a[names.get(g.title[i])!]]-z)**2)names.set(g.title[i],i)
      }
    }
    if(overview){for(let i=0;i<g.a.length;i++)add(i)}
    else g.nearby(x,z,Math.max(w,h)/2,add)
    ctx.lineCap=ctx.lineJoin='round'
    for(let i=4;i>=0;i--){
      ctx.strokeStyle=topo?i<2?'#f0e2c1':'#c6cabd':roadColors[i]
      ctx.lineWidth=overview?[2.8,1.75,.95,.6,.4][i]/scale:Math.max(
        weights[i]*(mini?1:1.55),weights[i]*(mini?.84:clamp(scale*2.7,.35,.76))/scale)
      if(topo)ctx.globalAlpha=i<2?.65:i===2?.51:.44
      else if(!mini && i<=2)ctx.globalAlpha=.78
      ctx.stroke(paths[i])
    }
    ctx.restore()
    if(!mini && names.size) {
      const occupied:Vec[]=[]
      ctx.save()
      ctx.font='700 11px '+font
      ctx.textAlign='center'
      ctx.lineJoin='round'
      for (const i of [...names.values()].sort((a,b)=>roadClass(g.attr[a])-roadClass(g.attr[b]))){
        const p=g.point(i,.5)
        p.x=(p.x-x)*scale;p.z=(p.z-z)*scale
        if(occupied.some(o=>dist2(p,o)<170**2))continue
        const title=g.name(i)
        if(title.length>32)continue
        occupied.push(p)
        ctx.save()
        ctx.translate(p.x,p.z)
        ctx.rotate(p.heading+(p.heading>0?-Math.PI/2:Math.PI/2))
        ctx.strokeStyle='#151a1ec7';ctx.lineWidth=3.5
        ctx.strokeText(title,0,-8)
        ctx.fillStyle='#d5dad9';ctx.fillText(title,0,-8)
        ctx.restore()
      }
      ctx.restore()
    }
  }

  base(ctx:Context,origin:Vec,w:number,h:number,k:number,mini:boolean,selected?:AddressInfo){
    if(k>.084||mini){
      this.drawArea(ctx,origin.x,origin.z,w/k,h/k,k,mini,false,selected)
      return
    }
    const [left,top,right,bottom]=this.roads.meta.bounds
    const scale=.042
    if(!this.background) {
      const c=this.background=document.createElement('canvas')
      c.width=Math.round((right-left)*scale)
      c.height=Math.round((bottom-top)*scale)
      const g=c.getContext('2d',{alpha:false})!
      g.translate(c.width*.5,c.height*.5)
      this.drawArea(g,(left+right)*.5,(top+bottom)*.5,right-left,bottom-top,scale,false,true)
    }
    ctx.fillStyle='#131b21'
    ctx.fillRect(-w/2,-h/2,w,h)
    ctx.drawImage(this.background,(left-origin.x)*k,(top-origin.z)*k,(right-left)*k,(bottom-top)*k)
  }
}

export function paintRoute(ctx:Context,origin:Vec,k:number,route:Guidance|null,mini=false) {
  if(!route)return
  ctx.beginPath()
  ctx.moveTo((route.nearest.x-origin.x)*k,(route.nearest.z-origin.z)*k)
  const stop=mini?Math.min(route.points.length,route.index+95):route.points.length
  for(let i=route.index+1;i<stop;i++){
    const p=route.points[i]
    ctx.lineTo((p.x-origin.x)*k,(p.z-origin.z)*k)
  }
  ctx.lineCap=ctx.lineJoin='round'
  line(ctx,'#482b13',mini?7:9)
  line(ctx,gold,mini?4.7:5.7)
}
export function flag(ctx:Context,x:number,y:number,scale=1){
  ctx.save()
  ctx.translate(x,y)
  ctx.scale(scale,scale)
  ctx.fillStyle=gold
  ctx.beginPath()
  ctx.moveTo(0,0)
  ctx.bezierCurveTo(2,-3,11,-11,11,-17)
  ctx.arc(0,-17,11,0,Math.PI,true)
  ctx.bezierCurveTo(-11,-11,-2,-3,0,0)
  line(ctx,thick,4);ctx.fill()
  dot(ctx,0,-17,4.5,'#34220b')
  ctx.restore()
}
export function pointer(ctx:Context,x:number,y:number,h:number){
  ctx.save()
  ctx.translate(x,y)
  dot(ctx,0,0,22,'#ffb53930');arrow(ctx,h,9)
  ctx.restore()
}

export class Mini {
  private ctx:Context
  private bed=document.createElement('canvas')
  private center={x:Infinity,z:Infinity}
  private k=0
  private stamp=-1
  private hasWater=false
  private atlas:Atlas
  constructor(canvas:HTMLCanvasElement,atlas:Atlas) {
    this.atlas=atlas
    canvas.width=canvas.height=380
    this.ctx=canvas.getContext('2d',{alpha:false})!
    this.bed.width=this.bed.height=640
  }
  metro(trip:Commute,yaw:number){
    const c=this.ctx,ride=trip.ride.metroRide,p=trip.hero.motion,s=trip.station
    c.setTransform(2,0,0,2,190,190)
    c.fillStyle='#131c22'
    c.fillRect(-95,-95,190,190)
    if(ride){
      const length=ride.train.tunnel.length,d=ride.train.state(trip.ride.elapsed).distance
      c.textAlign='center'
      c.font='800 16px '+font
      const orange=ride.train.from.line===6,ink=orange?'#ff9f3b':'#bfcad2'
      c.fillStyle=ink;c.fillText('ЛИНИЯ  '+ride.train.from.line,0,-43)
      c.fillStyle='#fff3db';c.font='800 25px '+font
      c.fillText(formatDistance(length-d),0,-5)
      c.fillStyle=orange?'#705034':'#48515a';c.fillRect(-67,23,134,6)
      c.fillStyle=ink;c.fillRect(-67,23,134*d/length,6)
      for(const x of [-67,67])dot(c,x,26,6,ink,2)
      dot(c,-67+134*d/length,26,8,'#fff5cf',2)
      c.fillStyle='#d3d9d9';c.font='700 14px '+font
      c.fillText('до станции',0,57)
      return
    }
    if(!s)return
    const scale=3.55
    c.save()
    c.rotate(-yaw)
    c.scale(scale,scale)
    c.save()
    c.translate(s.x-p.x,s.z-p.z)
    c.rotate(-Math.atan2(s.tx,s.tz))
    for(const r of s.rooms){
      const {a,b,half:w}=r
      c.fillStyle=r.zone==='stairs'?'#9b7955':'#6d7980'
      c.beginPath()
      c.moveTo(a.x-w,a.z);c.lineTo(a.x+w,a.z);c.lineTo(b.x+w,b.z);c.lineTo(b.x-w,b.z)
      c.closePath();c.fill()
    }
    for(const b of s.blocks){
      c.fillStyle=b.kind==='gate'?'#9de9ba':'#212a2f'
      c.fillRect(b.x-b.w*.5,b.z-b.d*.5,b.w,b.d)
    }
    c.restore()
    const toward=trip.toward
    for(const r of trip.metro.platformDoors(s.id)){
      if(dist2(p,r.departure)>=850)continue
      const x=r.departure.x-p.x,z=r.departure.z-p.z
      if(toward&&toward!==r.train.to)dot(c,x,z,.56,'#424e57')
      else dot(c,x,z,toward?1.12:.88,'#ffb03f',.22)
    }
    for(const e of s.entrances)dot(c,e.inside.x-p.x,e.inside.z-p.z,1.52,'#67ffb1',.46)
    for(const f of this.atlas.net.friends.values())if(f.pose.f&bitMetro)
      dot(c,f.x-p.x,f.z-p.z,1.4,f.color,.5)
    c.restore()
    arrow(c,0,8.4)
  }
  draw(hero:Player,j:Journey,traffic:Traffic,yaw:number,clock:number,force=false) {
    if(!force && clock-this.stamp<.031)return
    this.stamp=clock
    const p=hero.motion,ctx=this.ctx
    const scale=hero.walking?1.08:Math.abs(p.speed)>35?.37:.55
    if(this.k!==scale || dist2(this.center,p)*scale*scale>46**2 || this.hasWater!==this.atlas.loaded) {
      this.center={x:p.x,z:p.z}
      this.k=scale
      this.hasWater=this.atlas.loaded
      const base=this.bed.getContext('2d')!
      base.setTransform(2,0,0,2,320,320)
      this.atlas.base(base,this.center,320,320,scale,true)
      if(hero.walking)for(const d of this.atlas.trip.paths.doors)if(dist2(d,this.center)<144**2){
        // Красная точка у верхней ступени. Рисуем только при обновлении подложки.
        dot(base,(d.x-p.x)*scale,(d.z-p.z)*scale,4.2,'#ee4935',1.6)
      }
    }
    ctx.setTransform(2,0,0,2,190,190)
    ctx.save()
    ctx.rotate(-yaw)
    ctx.drawImage(this.bed,(this.center.x-p.x)*scale-160,(this.center.z-p.z)*scale-160,320,320)
    paintRoute(ctx,p,scale,j.route,true)
    for(const f of this.atlas.net.friends.values()){
      if(f.id===this.atlas.net.driver||f.pose.f&bitMetro)continue
      const x=(f.x-p.x)*scale,z=(f.z-p.z)*scale
      const length=Math.hypot(x,z)||1
      const k=clamp(length,10,87)/length
      dot(ctx,x*k,z*k,5.4,f.color,2.4)
    }
    if(hero.wanted>0){
      for(const c of traffic.cars)if(c.active && c.patrol)dot(ctx,(c.x-p.x)*scale,(c.z-p.z)*scale,4,clock%1<.5?'#ff5362':'#4aa3ff',1)
    }
    if(hero.walking)for(const car of hero.nearestParked)dot(ctx,(car.x-p.x)*scale,(car.z-p.z)*scale,3,'#77c5ee',1.8)
    ctx.restore()
    const nX=Math.sin(-yaw)*81,nZ=-Math.cos(yaw)*81
    dot(ctx,nX,nZ,9,'#171c20e0',1)
    ctx.font='bold 11px Arial';ctx.textAlign='center'
    ctx.fillStyle='#f8f6e8';ctx.fillText('С',nX,nZ+4)
    if(j.target) {
      const vx=(j.target.x-p.x)*scale,vz=(j.target.z-p.z)*scale
      const r=Math.hypot(vx,vz)
      const a=Math.atan2(vx,-vz)-yaw
      if(r<72)flag(ctx,Math.sin(a)*r,-Math.cos(a)*r,.78)
      else {
        ctx.save()
        ctx.rotate(a)
        ctx.beginPath()
        ctx.moveTo(0,-92);ctx.lineTo(7,-82);ctx.lineTo(-7,-82);ctx.closePath()
        line(ctx,thick,3);ctx.fillStyle=gold;ctx.fill();ctx.restore()
      }
    }
    arrow(ctx,p.heading-yaw,8.4)
  }
}
