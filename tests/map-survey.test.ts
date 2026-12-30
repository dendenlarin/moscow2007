import test from 'node:test'
import assert from 'node:assert/strict'
import {heightCandidate,survey} from '../scripts/map-survey.ts'
import {surveyStreets,type Hit} from '../scripts/survey-streets.ts'
import {HOUSE,PATH,type CityData,type Feature} from '../src/world/tiles.ts'
import {BRIDGE,TUNNEL,type Roads} from '../src/world/roads.ts'
import {HAS_HEIGHT,SKYBRIDGE} from '../src/world/houses.ts'

const ring=(x:number,z:number,w:number,d:number)=>new Float32Array([x,z,x+w,z,x+w,z+d,x,z+d])
const wall:Feature={x:0,z:128,kind:HOUSE,seed:2007,style:1,height:26,
  minX:-7,maxX:7,minZ:119,maxZ:137,p:ring(-7,119,14,18)}
const lane:Feature={...wall,kind:PATH,style:2,minX:-30,maxX:30,p:new Float32Array([-30,128,30,128])}
const house={levels:0,year:0,flags:0,material:0,roof:0,walls:0,cover:0,street:'',no:''}
function run(items:Feature[],attr?:number,i=0){
  const world={at:()=>items} as unknown as CityData
  const road={x:[-30,30],z:[128,128],attr:[attr],len:[60],a:[0],b:[1],width:[7],
    raised:()=>false,name:()=>'',degree:()=>1,
    nearby:(_x:number,_z:number,_d:number,cb:(i:number)=>void)=>{if(attr!==undefined)cb(0)}}
  const out:Hit[]=[]
  surveyStreets(world,road as unknown as Roads,i,0,h=>out.push(h))
  return out
}

test('Стык регионов. Приоритет улицы, одна находка на дом, ключи различают одинаковые seed',()=>{
  const hits=run([lane,wall,wall],6)
  assert.deepEqual(hits.map(h=>[h.kind,h.x,h.z]),[['street-wall',0,128]])
  assert.deepEqual(run([wall,lane],6,-1),[])
  assert.equal(run([wall,lane])[0].kind,'street-drive-wall')
  const second={...wall,x:17,minX:10,maxX:24,p:ring(10,119,14,18)}
  assert.equal(new Set(run([wall,second,{...lane,style:4}]).map(h=>h.key)).size,2)
})

test('У арки, моста, тоннеля и приподнятого объёма нет сквозного пересечения со стеной',()=>{
  const arcade={walls:[ring(-7,119,14,4),ring(-7,133,14,4)],openings:[]}
  assert.deepEqual(run([{...wall,arcade},lane],6),[])
  assert.deepEqual(run([{...wall,volumes:[{bottom:4,top:26,p:wall.p,holes:[]}]},lane]),[])
  for(const attr of [BRIDGE|6,TUNNEL|7])assert.deepEqual(run([wall],attr),[])
})

test('Отсутствующий профиль не прячет высокий дом. Известные этажи и измеренные высоты не переоцениваются',()=>{
  assert.equal(heightCandidate(wall)?.kind,'height-review')
  assert.ok(heightCandidate({...wall,house}))
  assert.equal(heightCandidate({...wall,house:{...house,levels:9}}),undefined)
  for(const flags of [HAS_HEIGHT,SKYBRIDGE])assert.equal(heightCandidate({...wall,house:{...house,flags}}),undefined)
  assert.equal(heightCandidate({...wall,kind:-1}),undefined)
})

test('Реальный район, оба берега шва у 1-й Дубровской. Выборка не выходит за границы',async()=>{
  const scan=await survey([2500,1900,3980,2950])
  assert.equal(scan.regions,2)
  assert.ok(scan.buildings>0)
  assert.ok(scan.hits.every(h=>h.x>=2500&&h.x<3980&&h.z>=1900&&h.z<2950))
  assert.equal(new Set(scan.hits.map(h=>h.key)).size,scan.hits.length)
  assert.ok(!scan.hits.some(h=>h.kind==='height-review'&&Math.hypot(h.x-3146.05,h.z-2484.95)<1))
  await assert.rejects(survey([0,2,1,1]),/границы/)
})
