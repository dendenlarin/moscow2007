import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads} from './fixture.ts'
import {babushkinaCourt,babushkinaHouse} from '../src/render/babushkina.ts'
import {Batch,BRICK_WINDOWS,FELT,LIT,METAL} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import type {Address} from '../src/render/plates.ts'
import {clearOfRoads,type Decor} from '../src/render/streets.ts'
import {garden} from '../src/render/yards.ts'
import {ground} from '../src/world/relief.ts'
import {HOUSE,PATH,PITCH} from '../src/world/tiles.ts'

// Концы подходов из grounds. У к3 три разных отрезка с одним ключом.
const homes=[
  ['12 к1',39129841,-3620.2,7040,9,[[30397,-3614.4,7045.1]]],
  ['12 к2',39129842,-3678.65,7004.5,9,[[30398,-3684.7,7000]]],
  ['12 к3',30350531,-3735.15,7083.25,5,[
    [7363,-3717.5,7070.9],[7363,-3730.5,7090.9],[7363,-3742.9,7110.3]]]
] as const

test('Ивана Бабушкина, 12. Пять крылец на рельефе, выходы к своим дорожкам и крыши обоих планов',async()=>{
  const world=city()
  await world.load({x:-3670,z:7050},185)
  const d:Decor={props:[],plants:[],obstacles:[],walks:[],cars:[]}
  for(const [no,way,x,z,n,paths] of homes){
    const f=world.at(x,z).find(t=>t.kind===HOUSE&&t.house?.street==='улица Ивана Бабушкина'&&
      t.house.no===no&&t.seed===(way&65535)&&Math.hypot(t.x-x,t.z-z)<.05)
    assert.ok(f?.house&&f.entrances,no)
    assert.equal(f.house.levels,n)
    assert.equal(f.entrances.length,paths.length*2)
    assert.equal(f.estimatedDoors,undefined)
    const p=f.p,changed=p.slice()
    changed[0]+=.4
    for(const other of [{...f,seed:f.seed+1},{...f,house:{...f.house,no:'12'}},
      {...f,house:{...f.house,street:'улица Лётчика Бабушкина'}},{...f,x:x+2},
      {...f,p:changed},{...f,entrances:[...f.entrances,1,7]}]){
      const empty=new Batch()
      assert.equal(babushkinaHouse(empty,other,[]),false)
      assert.equal(babushkinaCourt(empty,d,roads,world,other),false)
      assert.equal(empty.size,0)
    }
    const near=new Batch(),far=new Batch(),yard=new Batch(),plates:Address[]=[]
    building(near,f,roads,plates,world)
    farBuilding(far,f,world)
    garden(yard,d,roads,world,f)
    assert.deepEqual(plates.map(t=>t.name),['Ивана Бабушкина|'+no])
    assert.ok(near.index.length/3<1500&&far.index.length/3<185&&yard.index.length/3<800)
    for(const b of [near,far,yard])assert.ok(b.level===null&&b.size&&b.pos.every(Number.isFinite),no)
    for(const b of [near,far]){
      assert.equal(b.tile.includes(BRICK_WINDOWS),n===9)
      const roof=b.tile.flatMap((m,i)=>m===(n===9?FELT:METAL)?[b.pos[3*i+1]]:[])
      const eaves=ground(f.x,f.z)+f.height
      assert.ok(Math.abs(Math.min(...roof)-eaves)<.01)
      assert.ok(Math.abs(Math.max(...roof)-eaves-(n===9?0:2.24))<.01)
    }
    assert.equal(near.tile.filter(m=>m===LIT).length,paths.length*4)
    assert.ok(!far.tile.includes(LIT))
    for(let i=0;i<near.pos.length;i+=3){
      const u=near.pos[i],v=near.pos[i+2]
      if(near.pos[i+1]-ground(u,v)<2.9)assert.ok(!world.onPath(u,v,.2,true),no+' у проезда')
    }
    for(const [k,[seed,px,pz]] of paths.entries()){
      const path=world.at(px,pz).find(t=>t.kind===PATH&&t.style===4&&t.seed===seed&&
        [0,t.p.length-2].some(i=>Math.hypot(t.p[i]-px,t.p[i+1]-pz)<.05))
      assert.ok(path,no+' дорожка '+seed)
      // Контроль от исходного ребра, независимо от объединения звеньев при отрисовке.
      const j=f.entrances[2*k]*2,i=(j+p.length-2)%p.length,along=f.entrances[2*k+1]/10
      const len=Math.hypot(p[j]-p[i],p[j+1]-p[i+1]),dx=(p[j]-p[i])/len,dz=(p[j+1]-p[i+1])/len
      const u=p[i]+along*dx,v=p[i+1]+along*dz,base=ground(u+.6*dz,v-.6*dx)
      const depth=(px-u)*dz-(pz-v)*dx
      assert.ok(depth>.29&&depth<1.46&&Math.abs((px-u)*dx+(pz-v)*dz)<.82,no)
      assert.ok(!world.blocked(u+1.12*dz,v-1.12*dx,.38))
      let light=false,left=false,right=false
      for(let t=0;t<near.size;t++){
        const rx=near.pos[t*3]-u,rz=near.pos[t*3+2]-v,y=near.pos[t*3+1]-base
        const side=rx*dx+rz*dz,out=rx*dz-rz*dx
        if(near.tile[t]===LIT&&Math.abs(side)<.18&&out>.13&&out<.3&&Math.abs(y-2.39)<.02)light=true
        if(Math.abs(y-.15)<.02&&Math.abs(out-(n===9?1.05:.7))<.1&&Math.abs(side)>1.1&&Math.abs(side)<1.4){
          if(side<0)left=true
          else right=true
        }
      }
      assert.ok(light&&left&&right,no+' подъезд '+(k+1))
    }
  }
  assert.equal(d.props.filter(o=>o.kind==='bench').length,4)
  assert.equal(d.obstacles.length,9)
  assert.ok(d.obstacles.some(o=>Math.hypot(o.x+3670.08,o.z-7027.06)<.05&&o.w===2.92))
  assert.ok(d.plants.length>=20)
  for(const p of d.plants)assert.ok(!world.onPaving(p.x,p.z,p.r)&&!world.blocked(p.x,p.z,p.r))
  for(const o of [...d.obstacles,...d.props.map(p=>({...p,w:1.9,d:.71}))]){
    const c=Math.cos(o.heading),s=Math.sin(o.heading)
    for(let i=0;i<=16;i++)for(const r of [-.5,.5]){
      const t=o.w*(i/16-.5),x=o.x+t*c-r*o.d*s,z=o.z+t*s+r*o.d*c
      assert.ok(!world.blocked(x,z,.45)&&!world.onPaving(x,z,.6)&&!world.has(x,z,PITCH,.6))
      assert.ok(clearOfRoads(roads,x,z,1))
    }
  }
})
