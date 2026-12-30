import {before,test} from 'node:test'
import assert from 'node:assert/strict'
import {city,json,roads} from './fixture.ts'
import {gagarinHome,gagarinWalks} from '../src/world/gagarin-block.ts'
import {streetEntrance} from '../src/world/metro.ts'
import {ground} from '../src/world/relief.ts'
import {decodeFeature,HOUSE,PATH,PITCH,type CityData,type Feature} from '../src/world/tiles.ts'
import {Batch,LIT,LOGGIA,METAL,PARAPET} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import {garden,playground} from '../src/render/yards.ts'
import type {Address} from '../src/render/plates.ts'
import type {Decor} from '../src/render/streets.ts'

const world=city(),map=world.forMap()
const homes=[
  [26,32565694,'8',-2152.9,4881.8,[3,28]],
  [55,32565696,'10',-2204.55,4947.1,[3,85,3,255,3,425]],
  [56,32565698,'12',-2250.9,4992.65,[3,86,3,256,3,427]]
] as const
before(async()=>{
  for(const w of [world,map])await w.load({x:-2200,z:4920},130)
})
function house(w:CityData,x:number,z:number){
  const found=w.at(x,z).filter(f=>f.kind===HOUSE&&Math.hypot(f.x-x,f.z-z)<.1)
  assert.equal(found.length,1)
  return found[0]
}

test('Вавилова. Семь входов на двух представлениях одного квартала',()=>{
  const housing=json('map/housing/-2_2.bin')
  for(const [index,way,no,x,z,entries] of homes){
    assert.equal(housing[0][index][3],way&65535)
    for(const w of [map,world]){
      const f=house(w,x,z)
      assert.equal(gagarinHome(f)?.way,way)
      assert.equal(f.house?.no,no)
      assert.deepEqual(f.entrances,entries)
      assert.equal(f.estimatedDoors,undefined)
      const moved=f.p.slice()
      moved[4]+=.5
      for(const other of [{...f,x:x+1},{...f,seed:f.seed+1},{...f,entrances:undefined},{...f,p:moved},
        {...f,house:{...f.house!,no:no+' к1'}},{...f,p:new Float32Array([...f.p.slice(2),...f.p.slice(0,2)])}])
        assert.equal(gagarinHome(other),undefined)
    }
  }
})

test('Повторная привязка не добавляет покрытие поверх дорожек',()=>{
  const read=(key:string):Feature[]=>json('map/'+key+'/-2_2.bin').map((r:number[])=>decodeFeature(r,-4096,4096))
  const grounds=read('grounds'),houses:Feature[]=[]
  for(const [index,,,x,z] of homes)houses[index]=house(world,x,z)
  const layers=[[],read('infill'),houses,grounds],n=grounds.length
  gagarinWalks(layers)
  assert.equal(grounds.length,n+9)
  assert.ok(grounds.slice(n).every(f=>f.kind===PATH&&f.style===4))
  gagarinWalks(layers)
  assert.equal(grounds.length,n+9)
  const missing=grounds.slice(0,n).filter(f=>f.seed!==14793)
  const old=missing.length
  gagarinWalks([[],layers[1],houses,missing])
  assert.equal(missing.length,old+5)
  assert.ok(missing.slice(old).every(f=>f.seed!==59842&&f.seed!==28137))
})

function walk(w:CityData,points:number[][]){
  for(let i=1;i<points.length;i++){
    const [x,z]=points[i-1],[u,v]=points[i]
    const n=Math.ceil(Math.hypot(u-x,v-z)*2)
    for(let k=0;k<=n;k++){
      const a=x+(u-x)*k/n,b=z+(v-z)*k/n
      assert.ok(w.onPath(a,b)&&!w.blocked(a,b,.38),[a,b].join())
    }
  }
}

test('От фактического выхода у 39Б до подъезда башни и обоих проездов',()=>{
  const exit=streetEntrance(-2200.2,4812.1,6969)!.outside
  for(const w of [world,map]){
    const fork=[-2192.1,4848.7]
    walk(w,[[exit.x,exit.z],[-2198.8,4826.5],[-2205.7,4835.2],fork])
    walk(w,[fork,[-2168.5,4873],[-2145,4848.3],[-2142,4851.7],[-2118.4,4878.5],
      [-2124.2,4882.9],[-2122,4885.1],[-2138.3,4899.3],[-2143,4895.1],[-2147.5,4890.9]])
    walk(w,[fork,[-2190.6,4850.3],[-2190.4,4860.5],[-2192,4867],[-2210.9,4889],[-2214.5,4918.3],
      [-2243.1,4946.5],[-2265.7,4968.8],[-2273.9,5021.4]])
    walk(w,[[-2214.5,4918.3],[-2225.9,4977.6]])
  }
})

test('Козырьки над точками карты, высоты от земли, вдалеке остаются только фасады и крыши',()=>{
  for(const [,,,x,z,entries] of homes){
    const f=house(world,x,z),near=new Batch(),far=new Batch(),plates:Address[]=[]
    building(near,f,roads,plates,world)
    farBuilding(far,f,world)
    assert.ok(near.pos.every(Number.isFinite)&&far.pos.every(Number.isFinite))
    assert.equal(near.tile.filter(k=>k===LIT).length,2*entries.length)
    assert.ok(!far.tile.includes(LIT)&&!far.tile.includes(PARAPET))
    assert.ok(far.index.length>0&&far.index.length/3<=90)
    assert.ok(entries.length===2?far.tile.includes(LOGGIA):far.tile.includes(METAL)&&near.tile.includes(PARAPET))
    assert.equal(plates.filter(p=>p.name==='улица Вавилова|'+f.house!.no).length,1)
    const labels=plates.filter(p=>p.name.includes('ПОДЪЕЗД'))
    assert.equal(labels.length,entries.length/2)
    const p=f.p,dx=p[6]-p[4],dz=p[7]-p[5],len=Math.hypot(dx,dz)
    for(const [i,label] of labels.entries()){
      const d=entries[i*2+1]/10
      const at=(s:number)=>[p[4]+(dx*d+dz*s)/len,p[5]+(dz*d-dx*s)/len]
      const [u,v]=at(1.51),[a,b]=at(.7)
      assert.ok(label.name.includes('ПОДЪЕЗД '+(labels.length-i)+'|'))
      assert.ok(Math.hypot(label.x-u,label.z-v)<.01)
      assert.ok(Math.abs(label.y-ground(a,b)-2.42)<.01)
      if(entries.length===2)continue
      const lane=world.at(u,v).find(o=>o.kind===PATH&&o.seed===(f.house!.no==='10'?5224:14793))!
      const [l,r,s,t]=lane.p
      const k=((u-l)*(s-l)+(v-r)*(t-r))/((s-l)**2+(t-r)**2)
      for(const w of [map,world])walk(w,[[u,v],[l+k*(s-l),r+k*(t-r)]])
    }
  }
})

test('По два палисадника между подъездами и один комплект на площадке 193363718',()=>{
  const decor=():Decor=>({obstacles:[],plants:[],props:[],cars:[],walks:[]})
  for(const [,,,x,z] of homes.slice(1)){
    const d=decor()
    garden(new Batch(),d,roads,world,house(world,x,z))
    assert.equal(d.obstacles.length,2)
    assert.ok(d.obstacles.every(o=>!world.onPath(o.x,o.z,.55)))
  }
  const pitch=world.at(-2238.3,4929.85).find(o=>o.kind===PITCH&&o.seed===32518)!
  const d=decor()
  playground(new Batch(),d,roads,world,pitch)
  assert.equal(d.obstacles.length,3)
  assert.equal(d.props.filter(p=>p.kind==='bench').length,2)
})
