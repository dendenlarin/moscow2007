import test from 'node:test'
import assert from 'node:assert/strict'
import {Batch} from '../src/render/batch'
import {roadSegment} from '../src/render/streets'
import {curbOverlaps} from '../src/world/curbs'
import {roadClass,TUNNEL} from '../src/world/roads'
import {city,places,roads as g} from './fixture'

const curb=[0xaa,0xa7,0x9c]
// Вершины светлого бордюра, лежащие глубже полуметра на чужом асфальте.
function strays(id:number,world:ReturnType<typeof city>){
  const plain=new Batch(),d={props:[],cars:[],obstacles:[],plants:[],walks:[]}
  plain.level=null
  const beams:number[][]=[],beam=plain.beam.bind(plain)
  plain.beam=((a:number[],b:number[],size:number,color:number,...rest:[])=>{
    if(color===(curb[0]<<16|curb[1]<<8|curb[2]))beams.push([a[0],a[2],b[0],b[2]])
    return beam(a as never,b as never,size,color,...rest)
  }) as typeof plain.beam
  roadSegment(plain,d,g,world,id)
  let count=0
  const a=g.a[id],b=g.b[id]
  for(const [x0,z0,x1,z1] of beams)for(let k=0;k<=20;k++){
    const x=x0+(x1-x0)*k/20,z=z0+(z1-z0)*k/20
    let hit=false
    g.nearby(x,z,20,j=>{
      const c=g.a[j],e=g.b[j]
      if(j===id||roadClass(g.attr[j])>7||g.attr[j]&TUNNEL||g.raised(j)||g.len[j]<.08)return
      if((c===a||e===a)&&g.degree(a)===2||(c===b||e===b)&&g.degree(b)===2)return
      const u=(g.x[e]-g.x[c])/g.len[j],v=(g.z[e]-g.z[c])/g.len[j]
      if(Math.abs(Math.sin(g.heading(j)-g.heading(id)))<.105)return
      const t=(x-g.x[c])*u+(z-g.z[c])*v,r=(z-g.z[c])*u-(x-g.x[c])*v
      if(t>0&&t<g.len[j]&&Math.abs(r)<g.width[j]*.5-.5)hit=true
    })
    if(hit)count++
  }
  return {count,beams:beams.length}
}

test('Бордюр не лежит поперёк соседней проезжей части у острых примыканий',async()=>{
  for(const id of ['kolomenskoe','sadovaya','moskvoretsky','taganMetro'] as const){
    const world=city(),p=places[id].target
    await world.load(p,90)
    let beams=0
    const bad:string[]=[]
    const ids:number[]=[]
    g.nearby(p.x,p.z,60,i=>{ids.push(i)})
    for(const i of ids){
      if(roadClass(g.attr[i])>6||g.courts?.paint.has(i)||g.raised(i))continue
      const r=strays(i,world)
      beams+=r.beams
      if(r.count)bad.push(i+': '+r.count)
    }
    assert.deepEqual(bad,[],id)
    assert.ok(beams>10,id+' '+beams)
  }
})

test('На изломе одной улицы кромка остаётся непрерывной',()=>{
  // Большая улица у Коломенского. Поворот около 30 градусов без перекрёстка.
  for(const id of [109843,109844])assert.deepEqual(curbOverlaps(g,id),[])
})
