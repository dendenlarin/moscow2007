import test from 'node:test'
import assert from 'node:assert/strict'
import {RAIL,type Feature} from '../src/world/tiles.ts'
import {ownTracks,railSections} from '../src/world/rail-line.ts'
import {track} from '../src/render/railway.ts'
import {Batch} from '../src/render/batch.ts'
import type {Decor} from '../src/render/streets.ts'
import {ground} from '../src/world/relief.ts'
import {segmentDistance2} from '../src/math.ts'
import {stationsByRail} from '../src/world/railways.ts'
import {city,roads as g} from './fixture.ts'

const decor=():Decor=>({props:[],cars:[],obstacles:[],plants:[],walks:[]})
async function around(x:number,z:number,r:number){
  const world=city()
  await world.load({x,z},r)
  const lines=new Set<Feature>()
  for(let i=x-r;i<x+r;i+=32)for(let j=z-r;j<z+r;j+=32)
    for(const f of world.at(i,j))if(f.kind===RAIL&&!ownTracks(f))lines.add(f)
  return {world,lines:[...lines]}
}

test('У Загородного и Канатчикова путь без острых углов и не дальше 60 см от архивной оси',async()=>{
  for(const [x,z] of [[-1140,6530],[-1770,5400]]){
    const {world,lines}=await around(x,z,400)
    assert.ok(lines.length>30)
    for(const f of lines){
      const s=railSections(f,world,true)
      for(let i=1;i<s.length;i++){
        const a=s[i-1],b=s[i]
        if(!b.shared){
          let best=Infinity
          for(let j=2;j<f.p.length;j+=2)best=Math.min(best,segmentDistance2(b.x,b.z,f.p[j-2],f.p[j-1],f.p[j],f.p[j+1]))
          assert.ok(best<.61**2,f.seed+' '+Math.sqrt(best))
        }
        const c=s[i+1]
        if(!c)continue
        const u=b.x-a.x,v=b.z-a.z,p=c.x-b.x,q=c.z-b.z,l=Math.hypot(u,v)*Math.hypot(p,q)
        if(l>.01)assert.ok((u*p+v*q)/l>Math.cos(9*Math.PI/180),f.seed+' '+b.x+' '+b.z)
      }
    }
  }
})

test('Два звена одного пути сходятся в одном сечении вблизи и вдали',async()=>{
  const {world,lines}=await around(-1140,6530,100)
  const pick=(seed:number,x:number)=>lines.find(f=>f.seed===seed&&[f.p[0],f.p[f.p.length-2]].some(v=>Math.abs(v-x)<.01))!
  // Концы записаны в разных звеньях, раньше здесь был клин без щебня.
  const a=pick(62658,-1160.8),b=pick(44763,-1160.8)
  for(const curves of [true,false]){
    const p=railSections(a,world,curves).at(-1)!,q=railSections(b,world,curves)[0]
    for(const k of ['x','z','nx','nz'] as const)assert.ok(Math.abs(p[k]-q[k])<1e-6,k+' '+p[k]+' '+q[k])
  }
})

test('На переезде и под вокзальными путями рельс не выступает, на перегоне выше земли на 20 см',async()=>{
  const top=async(x:number,z:number,r:number)=>{
    const {world,lines}=await around(x,z,128)
    let peak=-1
    for(const f of lines){
      const b=new Batch()
      track(b,f,false,g,world,decor())
      for(let i=0;i<b.pos.length;i+=3){
        const [px,y,pz]=b.pos.slice(i,i+3)
        if((px-x)**2+(pz-z)**2<r*r)peak=Math.max(peak,y-ground(px,pz))
      }
    }
    return peak
  }
  const crossing=await top(-126.4,6889.2,5)
  assert.ok(crossing<.03,String(crossing))
  const open=await top(-1148.8,6518.9,12)
  assert.ok(open>.19&&open<.22,String(open))
  const yard=stationsByRail.find(y=>y.id==='savelRail')!,row=yard.tracks.find(t=>!t.width&&t.count>8)!
  const p=yard.samples[row.start+Math.floor(row.count/2)]
  const station=await top(p.x,p.z,2.4)
  assert.ok(station<.03,String(station))
})
