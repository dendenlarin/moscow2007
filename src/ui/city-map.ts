import type {Player} from '../game/player.ts'
import {TAU,type Vec} from '../math.ts'
import {bitAway,bitFoot,bitMetro,bitTransit,type CityPlayer} from '../net/protocol.ts'
import {font,gold,type Atlas} from './cartography.ts'
import {cityEntries,playerPins,playersView,type CityEntry,type Pin} from './city-players.ts'
import {fillPlayers} from './city-roster.ts'
import {$,label,show} from './icon.ts'

type Context=CanvasRenderingContext2D
type PlaceLabel={p:Vec;width:number}
type Box={x:number;z:number;w:number;h:number}
const ink='#10171b'
const overlaps=(a:Box,b:Box)=>a.x<b.x+b.w+2&&b.x<a.x+a.w+2&&a.z<b.z+b.h+2&&b.z<a.z+a.h+2

function marker(ctx:Context,pin:Pin,focus?:number){
  const {x,z,anchor,players}=pin,p=players[0],group=players.length>1
  if(x!==anchor.x){
    ctx.beginPath();ctx.moveTo(anchor.x,anchor.z);ctx.lineTo(x,z)
    ctx.strokeStyle=p.color;ctx.lineWidth=2;ctx.stroke()
  }
  ctx.save()
  ctx.translate(x,z)
  ctx.strokeStyle=ink;ctx.lineWidth=3
  ctx.fillStyle=group?ink:p.color
  ctx.beginPath();ctx.arc(0,0,10,0,TAU);ctx.fill();ctx.stroke()
  if(group||focus===p.id){
    ctx.beginPath();ctx.arc(0,0,10,0,TAU)
    ctx.strokeStyle=focus===p.id?gold:p.color;ctx.lineWidth=2;ctx.stroke()
  }
  ctx.fillStyle=group?'#fff':ink
  ctx.textAlign='center';ctx.font='800 11px '+font
  ctx.fillText(String(group?players.length:p.slot+1),0,.5,16)
  if(!group&&!p.driver&&!(p.f&(bitAway|bitFoot|bitMetro|bitTransit))){
    ctx.rotate(p.h)
    ctx.beginPath();ctx.moveTo(0,-16);ctx.lineTo(-4,-9);ctx.lineTo(4,-9);ctx.closePath()
    ctx.strokeStyle=ink;ctx.lineWidth=2;ctx.stroke();ctx.fillStyle=p.color;ctx.fill()
  }
  ctx.restore()
}

// Имена уступают другим игрокам и стрелке. Если место занято подписью
// улицы или остановки, пробуем остальные стороны, затем тёмную подложку.
function caption(ctx:Context,pin:Pin,w:number,h:number,taken:Box[],places:Box[]){
  const {x,z,players}=pin
  const lines=players.slice(0,players.length>4?2:4)
  const names=lines.map((p,i)=>(players.length>1?p.slot+1+' · ':'')+p.name+
    (i===lines.length-1&&players.length>lines.length?'  +'+(players.length-lines.length):''))
  const width=Math.min(188,Math.ceil(Math.max(...names.map(s=>ctx.measureText(s).width)))+16)
  const height=names.length*17+5
  const options=[[x+16,z-height/2],[x-16-width,z-height/2],[x-width/2,z-height-17],[x-width/2,z+17]]
    .map(([x,z])=>({x,z,w:width,h:height}))
    .filter(b=>b.x>=-w/2+3&&b.x+width<=w/2-3&&b.z>=-h/2+3&&b.z+height<=h/2-3&&!taken.some(a=>overlaps(a,b)))
  const box=options.find(b=>!places.some(a=>overlaps(a,b)))??options[0]
  if(!box)return
  taken.push(box)
  ctx.beginPath();ctx.roundRect(box.x,box.z,width,height,5)
  ctx.fillStyle='#0e151af2';ctx.fill()
  names.forEach((name,i)=>{
    ctx.fillStyle=lines[i].color
    ctx.fillText(name,box.x+8,box.z+11+i*17,width-16)
  })
}

export class CityMap {
  private source?:readonly CityPlayer[]
  private entries:CityEntry[]=[]
  private focus?:number
  constructor(private atlas:Atlas,private hero:Player){}
  close(){
    show('map-roster',false)
    $('map-people').setAttribute('aria-expanded','false')
  }
  private list(){
    const list=$('map-roster')
    fillPlayers(list,this.atlas,this.entries,true)
    for(const row of list.children){
      if(Number(row.getAttribute('data-i'))===this.focus)row.setAttribute('aria-current','true')
      else row.removeAttribute('aria-current')
    }
  }
  private sync(){
    const net=this.atlas.net
    const source=net.connected?net.cityPlayers:undefined
    if(this.source===source)return
    this.source=source
    this.entries=cityEntries(net,this.hero.motion)
    const others=this.entries.some(p=>!p.self)
    show('map-people',others)
    if(!others){
      this.close()
      $('map-roster').replaceChildren()
      this.focus=undefined
      return
    }
    label('map-player-count',String(this.entries.length))
    if(!$('map-roster').hidden)this.list()
  }
  toggle(w:number,h:number){
    this.sync()
    if(!$('map-roster').hidden||$('map-people').hidden){this.close();return}
    this.focus=undefined
    this.list()
    show('map-roster',true)
    $('map-roster').scrollTop=0
    $('map-people').setAttribute('aria-expanded','true')
    return playersView(this.entries,this.hero.motion,w,h)
  }
  select(id:number){
    this.sync()
    const p=this.entries.find(p=>p.id===id)
    if(!p)return
    this.focus=id
    this.list()
    const {x,z}=p.self?this.hero.motion:p
    return {x,z}
  }
  draw(ctx:Context,from:(p:Vec)=>Vec,me:Vec,w:number,h:number,labels:PlaceLabel[],dest?:Vec){
    this.sync()
    if(!this.entries.length)return
    const pins=playerPins(this.entries,from,me,w,h,this.focus)
    if(!pins.length)return
    const taken:Box[]=pins.map(p=>({x:p.x-12,z:p.z-12,w:24,h:24}))
    taken.push({x:me.x-18,z:me.z-18,w:36,h:36})
    if(dest)taken.push({x:dest.x-16,z:dest.z-40,w:32,h:42})
    const places=labels.map(({p,width})=>({x:p.x-7,z:p.z-10,w:width+14,h:20}))
    ctx.save()
    ctx.textBaseline='middle';ctx.textAlign='left';ctx.font='800 12px '+font
    for(const pin of pins)marker(ctx,pin,this.focus)
    for(const pin of pins)caption(ctx,pin,w,h,taken,places)
    ctx.restore()
  }
}
