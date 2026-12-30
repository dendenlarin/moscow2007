import test from 'node:test'
import assert from 'node:assert/strict'
import {heightCandidate,survey,districtSurvey} from '../scripts/map-survey.ts'
import {academic,districts,findDistrict,locate,sectorAt} from '../scripts/districts.ts'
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

test('Граница 2009 года сохраняет анклавы Москвы, отсекает поздние расширения и делит стыки',()=>{
  assert.equal(new Set(districts.map(d=>d.id)).size,125)
  assert.equal(new Set(districts.map(d=>d.okrug)).size,10)
  assert.equal(findDistrict(' черемушки '),findDistrict('Черёмушки'))
  assert.equal(locate(-2899,6916)?.d.id,academic)
  assert.equal(locate(-1250,6650)?.d.name,'Котловка')
  assert.equal(locate(-12491,-25058)?.fringe,true)
  assert.equal(locate(-26000,-26000)?.d.okrug,'ЗелАО')
  assert.equal(locate(-31300,1200),undefined)
  assert.equal(sectorAt(-3050,6299.9),1)
  assert.equal(sectorAt(-2800.1,6300),2)
  assert.equal(sectorAt(-2800,6300),3)
  assert.equal(sectorAt(-3050.1,7220),4)
  assert.equal(sectorAt(-3050,7220),5)
})

test('Каждый дом и каждое действующее ребро Академического получает один сектор',async()=>{
  await assert.rejects(districtSurvey('Черёмушки',1),/секторы/)
  await assert.rejects(districtSurvey(academic,6),/секторы/)
  const {homes,edges,summary}=await districtSurvey('Академический')
  assert.ok(homes.length>1100&&edges.length>1800)
  assert.equal(summary[0].buildings,homes.length)
  assert.equal(summary[0].roads,edges.length)
  assert.equal(summary[0].fringe,0)
  const keys=new Set(homes.map(h=>h.key)), ids=new Set(edges.map(e=>e.id))
  assert.equal(keys.size,homes.length)
  assert.equal(ids.size,edges.length)
  for(let i=1;i<=5;i++){
    const part=await districtSurvey(academic,i)
    assert.ok(part.homes.length>100&&part.edges.length>200)
    for(const h of part.homes)assert.ok(keys.delete(h.key))
    for(const e of part.edges)assert.ok(ids.delete(e.id))
  }
  assert.equal(keys.size+ids.size,0)
})
