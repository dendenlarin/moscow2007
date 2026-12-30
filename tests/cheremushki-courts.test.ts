import test from 'node:test'
import assert from 'node:assert/strict'
import {city,json,roads} from './fixture.ts'
import {AddressBook} from '../src/world/addresses.ts'
import {gridKey,inside,segmentDistance2} from '../src/math.ts'
import {HOUSE,LOT,PATH,PITCH,TREE,YARD,type CityData} from '../src/world/tiles.ts'
import {CELL} from '../src/world/roads.ts'
import {ground} from '../src/world/relief.ts'
import {parkingWalk} from '../src/world/cheremushki-walk.ts'
import {Batch} from '../src/render/batch.ts'
import {carPark,garden,playground} from '../src/render/yards.ts'
import {houseCourt} from '../src/render/cheremushki-courts.ts'
import {approach} from '../src/render/storefronts.ts'
import {clearOfRoads,type Block,type Decor} from '../src/render/streets.ts'

const decor=():Decor=>({props:[],cars:[],obstacles:[],plants:[],walks:[]})
const house=(w:CityData,x:number,z:number,no:string)=>w.at(x,z).find(o=>o.kind===HOUSE&&
  o.house?.street==='Большая Черёмушкинская улица'&&o.house.no===no)!

function free(o:Block,x:number,z:number,r:number){
  const c=Math.cos(o.heading),s=Math.sin(o.heading),u=x-o.x,v=z-o.z
  return Math.abs(u*c+v*s)>o.w/2+r||Math.abs(v*c-u*s)>o.d/2+r
}

test('Двор Большой Черёмушкинской, 2 к5 не переносится на Автомоторную, 2 к46 с тем же seed',async()=>{
  const w=city(),book=new AddressBook(json('map/addresses.bin'))
  const find=async(query:string,x:number,z:number)=>{
    const address=book.exact(query,{x,z})
    assert.ok(address,query)
    await w.load(address,50)
    const f=w.at(address.x,address.z).find(o=>o.kind===HOUSE&&o.house?.street===address.street&&
      o.house.no===address.no&&Math.hypot(o.x-x,o.z-z)<.1)
    assert.ok(f,query)
    return f
  }
  const target=await find('Большая Черёмушкинская 2 к5',-1405.05,6438.65)
  const other=await find('Автомоторная 2 к46',-4660.05,-10820.8)
  assert.ok(target.house&&other.house)
  assert.equal(target.seed,other.seed)
  assert.ok(houseCourt(target))
  assert.equal(houseCourt(other),undefined)
  // Проверяем каждую часть адреса отдельно, сохраняя ключ и положение.
  assert.equal(houseCourt({...target,house:{...target.house,no:other.house.no}}),undefined)
  assert.equal(houseCourt({...target,house:{...target.house,street:other.house.street}}),undefined)
})

test('Большая Черёмушкинская. Палисадники обходят подъезды, деревья, ограды и стоянки',async()=>{
  const w=city()
  await w.load({x:-2048,z:7170},960)
  let hedges=0
  for(const [x,z,no,count] of [
    [-1353,6526,'2 к4',4],[-1405,6439,'2 к5',3],[-1496,6352,'2 к6',3],
    [-1441,6559,'2 к1',1],[-1551,6397,'2 к2',1],[-1602,6327,'2 к3',1],[-1559,6878,'4',1],
    [-1654,6925,'6 к1',2],[-1653,7027,'8 к1',1],[-1888,7342,'16',1],
    [-2195,7744,'26 к1',1],[-2418,7976,'36 к2',1],[-2407,7929,'36 к3',1]
  ] as const){
    const f=house(w,x,z,no),b=new Batch(),d=decor()
    assert.ok(f&&houseCourt(f),no)
    assert.equal(houseCourt({...f,x:x+12}),undefined)
    assert.equal(houseCourt({...f,seed:f.seed+1}),undefined)
    garden(b,d,roads,w,f)
    assert.equal(d.obstacles.length,count,no)
    assert.ok(b.pos.every(Number.isFinite)&&b.level===null)
    // Углы двух крайних стоек каждой ограды стоят на локальном рельефе.
    let caps=0
    for(let i=0;i<b.pos.length;i+=3){
      if(Math.abs(b.pos[i+1]-ground(b.pos[i],b.pos[i+2])-.58)<.001)caps++
    }
    assert.ok(caps>=8*count,no+' верх стоек')
    if(no==='2 к4'||no==='2 к5'){
      const doors=f.estimatedDoors!.length/2
      for(const kind of ['bench','bin'])assert.equal(d.props.filter(p=>p.kind===kind).length,doors,no+' '+kind)
    }
    // У деревьев и секций ограды есть владелец, в at() они не попадают.
    const nearby=[]
    for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
      const key=gridKey(Math.floor(x/CELL)+i,Math.floor(z/CELL)+j)
      for(const o of w.owned(key))if(o.kind===TREE||o.kind===YARD&&[7,9,10,11].includes(o.style))nearby.push(o)
    }
    for(const o of d.obstacles){
      assert.ok(free(o,-1375,6537,1.2))
      for(let k=0;k<=20;k++){
        const t=o.w*(k/20-.5),u=o.x+t*Math.cos(o.heading),v=o.z+t*Math.sin(o.heading)
        assert.ok(!w.onPaving(u,v,.6)&&!w.onTrack(u,v,1)&&!w.blocked(u,v,.6),no+' проход')
        assert.ok(!approach(u,v)&&clearOfRoads(roads,u,v,1),no+' витрина или улица')
        for(const a of nearby){
          if(u<a.minX-.6||u>a.maxX+.6||v<a.minZ-.6||v>a.maxZ+.6)continue
          const p=a.p
          if(p.length===2)assert.ok(Math.hypot(u-a.x,v-a.z)>.6,no+' дерево '+a.seed)
          for(let j=2;j<p.length;j+=2)assert.ok(segmentDistance2(u,v,p[j-2],p[j-1],p[j],p[j+1])>.6**2,
            no+' ограда или кусты '+a.seed)
        }
      }
    }
    for(const p of d.plants)if(p.type===8){
      hedges++
      assert.ok(!w.onPaving(p.x,p.z,p.r)&&!approach(p.x,p.z))
    }
  }
  assert.equal(hedges,48)
})

test('Площадки на Большой Черёмушкинской. Инвентарь стоит внутри контура, дорожки свободны',async()=>{
  const w=city()
  await w.load({x:-1800,z:6960},700)
  for(const [x,z,seed,solids,seats] of [
    [-1400,6523,60202,3,1],[-1432,6438,60201,3,2],[-1536,6351,40337,2,1],[-2149,7556,22562,3,3]
  ]){
    const f=w.at(x,z).find(o=>o.kind===PITCH&&o.style===1&&o.seed===seed)
    assert.ok(f)
    const b=new Batch(),d=decor()
    b.level=null
    playground(b,d,roads,w,f)
    assert.ok(b.level===null&&b.pos.every(Number.isFinite))
    assert.equal(d.obstacles.length,solids)
    assert.equal(d.props.filter(o=>o.kind==='bench').length,seats)
    assert.equal(d.props.filter(o=>o.kind==='bin').length,1)
    if(seed===60202){
      const box=d.obstacles.find(o=>Math.abs(o.w-2.63)<.01)!
      const top=ground(box.x,box.z)+2.33
      assert.ok(b.pos.some((x,i)=>i%3===0&&Math.hypot(x-box.x,b.pos[i+2]-box.z)<.01&&
        Math.abs(b.pos[i+1]-top)<.01),'Грибок над центром песочницы к4')
      assert.ok(d.obstacles.every(o=>free(o,-1397.09,6522.18,.43)),'Проход к лестнице горки')
    }
    if(seed===40337)assert.ok(d.obstacles.some(o=>Math.hypot(o.x+1536.1,o.z-6352.3)<.05))
    if(seed===22562)for(const [x,z,r] of [[-2163.2,7559.1,2.5],[-2155.2,7566.4,1.7],[-2151.9,7553.2,1.1]]){
      assert.ok(d.obstacles.some(o=>Math.hypot(o.x-x,o.z-z)<r))
    }
    for(const o of d.obstacles){
      for(const i of [-.5,0,.5])for(const j of [-.5,0,.5]){
        const u=o.x+o.w*i*Math.cos(o.heading)-o.d*j*Math.sin(o.heading)
        const v=o.z+o.w*i*Math.sin(o.heading)+o.d*j*Math.cos(o.heading)
        assert.ok(inside(u,v,f.p)&&!w.onPaving(u,v,.55)&&!w.blocked(u,v,.55),String(seed))
      }
    }
    for(const p of d.props){
      const radius=p.kind==='bench'?1.05:.45
      assert.ok(inside(p.x,p.z,f.p)&&!w.onPaving(p.x,p.z,radius))
      assert.ok(d.obstacles.every(o=>free(o,p.x,p.z,radius)))
    }
    if(seed===60201)for(let k=0;k<=32;k++){
      const x=-1427.2-11.9*k/32,z=6432.2+7.1*k/32
      assert.ok(w.onPath(x,z)&&d.obstacles.every(o=>free(o,x,z,1.05)))
    }
  }
})

test('26 к4. От первого подъезда можно пройти к проезду мимо стоянки',async()=>{
  const w=city()
  await w.load({x:-2284,z:7635},80)
  const f=house(w,-2256,7634,'26 к4')
  assert.deepEqual(f.entrances,[5,8,5,265,6,236])
  const here=w.at(-2282.6,7640.1)
  const ways=here.filter(o=>o.kind===PATH&&o.style===4&&o.seed===f.seed&&
    Math.hypot(o.p[0]+2282.6,o.p[1]-7640.1)<.05)
  assert.equal(ways.length,1)
  const [x,z,u,v]=ways[0].p
  assert.ok(w.onPath(u,v,0,true))
  const lot=here.find(o=>o.kind===LOT&&o.seed===46688)
  assert.ok(lot)
  const b=new Batch(),d=decor()
  b.level=null
  carPark(b,d,roads,w,lot)
  for(let k=0;k<=24;k++){
    const a=x+(u-x)*k/24,c=z+(v-z)*k/24
    assert.ok(w.onPath(a,c)&&!w.blocked(a,c,.65))
    for(const car of d.cars)assert.ok(free({...car,w:2,d:4.82},a,c,.95))
  }
  const lane=here.find(o=>o.kind===PATH&&o.style===2&&o.seed===46027)
  assert.ok(lane)
  const subset=[undefined,lane]
  parkingWalk({...f,seed:f.seed+1},subset)
  assert.equal(subset.length,2)
  parkingWalk(f,subset)
  parkingWalk(f,subset)
  assert.equal(subset.length,3,'Разреженный слой без повторной дорожки')
})

test('У 36 к1 и 42 к2 лавочки не выступают на тротуар',async()=>{
  const w=city()
  await w.load({x:-2465,z:8000},155)
  for(const [x,z,no,count] of [[-2371,7986,'36 к1',2],[-2559,8018,'42 к2',1]] as const){
    const f=house(w,x,z,no),d=decor()
    garden(new Batch(),d,roads,w,f)
    assert.equal(d.props.filter(p=>p.kind==='bench').length,count)
    for(const p of d.props){
      for(const delta of p.kind==='bench'?[-.95,0,.95]:[0]){
        assert.ok(!w.onPath(p.x+delta*Math.cos(p.heading),p.z+delta*Math.sin(p.heading),
          p.kind==='bench'?.36:.25),no)
      }
    }
  }
})
