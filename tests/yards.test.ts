import test from 'node:test'
import assert from 'node:assert/strict'
import {city,json,roads,catalog,places} from './fixture'
import {AddressBook,approach,evidence} from '../src/world/addresses'
import {facadeView,wallDistance} from '../src/render/facade-view'
import {building,farBuilding} from '../src/render/buildings'
import {Batch,LOGGIA} from '../src/render/batch'
import {courtyardLane} from '../src/render/yards'
import {ground} from '../src/world/relief'
import {PATH,HOUSE} from '../src/world/tiles'
import {sights} from '../src/models/sights'
import {Box3} from 'three'

test('Камера осмотра не упирается в соседнее здание. Проекты совпадают в поиске и на карте',async()=>{
  const w=city()
  const book=new AddressBook(json('map/addresses.bin'))
  const targets=[
    ['улица Плещеева 18 к2','П44Т'],['Балаклавский проспект 2 к2','КОПЭ'],
    ['Скатертный переулок 7','1-511'],['Октябрьская 105 к1','П3-2/16'],
    ['улица Народного Ополчения 27 к1','II-49'],['Матвеевская 20 к1','1-515']
  ]
  for(const [q,design] of targets){
    const home=book.search(q,{x:0,z:0})[0]
    assert.ok(home.design?.startsWith(design),q)
    const a=approach(roads,home)!
    await w.load(a.target,371)
    const f=w.at(home.x,home.z).find(f=>f.house?.street===home.street&&f.house.no===home.no)!
    assert.equal(f.house!.design,home.design)
    assert.equal(f.house!.entranceCount,home.entranceCount)
    assert.ok(evidence(home).facts.includes(design))
    const shot=facadeView(w,a.target,home)!
    assert.ok(shot,q)
    const {x,z,cx,cz}=shot
    const l=Math.hypot(x-cx,z-cz)
    assert.ok(l>=12&&!w.blocked(cx,cz,1),q)
    const space=wallDistance(w,{x:cx,z:cz},ground(cx,cz)+2,(cx-x)/l,(cz-z)/l,l)
    assert.ok(space>l-1,q+' '+space+' / '+l)
    const near=new Batch(),far=new Batch()
    building(near,f,roads,[])
    farBuilding(far,f)
    assert.ok(near.tile.includes(LOGGIA),q)
    assert.ok(near.pos.every(Number.isFinite)&&far.pos.every(Number.isFinite))
    assert.ok(near.size>far.size&&far.size<1800&&near.size<16000,q)
  }
})

test('У дворового проезда на Октябрьской есть отдельное покрытие',async()=>{
  const w=city()
  const {objects,lengths,year}=catalog.layers.grounds
  assert.ok(year===2016&&objects.playground>3000&&lengths.access>2500000)
  const book=new AddressBook(json('map/addresses.bin'))
  const h=book.search('Октябрьская 105 к1',{x:0,z:0})[0]
  await w.load(h)
  const street=w.at(h.x,h.z).find(f=>f.kind===PATH&&f.style===2)
  assert.ok(street)
  const x=street.p[0],z=street.p[1],b=new Batch()
  assert.ok(w.onPath(x,z,0,true))
  b.level=null
  courtyardLane(b,street)
  assert.ok(b.size>=4&&b.pos.every(Number.isFinite))
  assert.ok(!roads.nearest({x:street.x,z:street.z},.15,(_,f)=>(f&15)===8))
})

test('ГУМ, Большой театр и Исторический музей совпадают с проверенными корпусами',async()=>{
  const w=city()
  for(const [key,id] of [['gum','gum'],['historic','historic'],['teatr','theatre']] as const){
    const site=places[key].view!
    const entry=sights.find(p=>p.id===id)!
    assert.ok(entry)
    await w.load(site)
    assert.ok(w.at(site.x,site.z).some(f=>f.kind===HOUSE&&f.house))
    assert.ok(w.blocked(site.x,site.z))
    const mesh=entry.build()
    const {min,max}=new Box3().setFromObject(mesh)
    assert.ok(Number.isFinite(min.y+max.y)&&max.y>site.height*.65&&max.y<site.height*1.36,id+' '+max.y)
    assert.ok(max.x-min.x>=39&&max.z-min.z>=39,id)
  }
})
