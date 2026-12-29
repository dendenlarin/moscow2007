import test from 'node:test'
import assert from 'node:assert/strict'
import {CHUNK, HOUSE, decodeFeature} from '../src/world/tiles'
import {patchHouses,inFeature,CURRENT,STUDY,DISPUTED,HAS_HEIGHT,AGES,AGES_YEAR,AGES_FLOORS,APPROX,outlineYear,type Housing} from '../src/world/houses'
import {AddressBook,approach,evidence,splitAddress} from '../src/world/addresses'
import {facadeView,wallDistance} from '../src/render/facade-view'
import {Motion,collidePolygon} from '../src/game/physics'
import {catalog,json,city,roads as g,places} from './fixture'

test('Все профили принадлежат исходным контурам, итоги пересчитываются из игровых блоков',()=>{
  const keys=(kind:string)=>new Set<string>(catalog.layers[kind].files)
  const archive=keys('archive'),infill=keys('infill'),housing=new Set<string>(catalog.housing.files)
  const count={total:0,year:0,levels:0,height:0,address:0,courtyards:0,disputed:0,hoith:0,hoithYear:0,hoithLevels:0,estimate:0}
  const stats={buildings:0,entrances:0,withEntrance:0,designs:0}
  for(const name of new Set([...archive,...infill,...housing])){
    const [x,z]=name.split('_').map(n=>Number(n)*CHUNK)
    const updates:Housing=housing.has(name)?json('map/housing/'+name+'.bin'):[[],[]]
    const layers=[archive.has(name)?json('map/archive/'+name+'.bin'):[],
      infill.has(name)?json('map/infill/'+name+'.bin'):[],updates[0]]
      .map(layer=>layer.map((row:number[])=>decodeFeature(row,x,z)))
    patchHouses(updates,layers,x,z)
    for(const layer of layers)for(const f of layer) {
      if(f.kind!==HOUSE)continue
      count.total++
      assert.ok(f.height>1.8 && f.p.length>=6 && f.style>=0 && f.style<=7,name)
      const home=f.house
      if(!home)continue
      const current=!!(home.flags&CURRENT)
      if(current){
        assert.ok([2009,2016,2026].includes(outlineYear(home.flags)),name)
        assert.ok(f.x>=-4410&&f.x<=-1040&&f.z>=4720&&f.z<=8750,name)
      }
      assert.ok(home.year>=0&&home.year<=2012 && home.levels>=0 && home.levels<125,name)
      if(!current&&home.year>2009)assert.ok(['улица Гримау','улица Дмитрия Ульянова'].includes(home.street),name)
      assert.ok(outlineYear(home.flags),name)
      if(home.design||f.entrances){
        stats.buildings++
        assert.ok(!(home.flags&(STUDY|DISPUTED)),name)
        assert.ok(current||home.year||outlineYear(home.flags)===2009,name)
        if(home.design){
          stats.designs++
          assert.ok([2009,2016,2026].includes(home.designYear!))
        }
        if(f.entrances){
          stats.withEntrance++
          assert.equal(home.entranceCount,f.entrances.length/2)
          assert.ok([2009,2016,2026].includes(home.entranceYear!))
          for(let k=0;k<f.entrances.length;k+=2){
            const i=f.entrances[k]*2,j=(i+f.p.length-2)%f.p.length
            const width=Math.hypot(f.p[i]-f.p[j],f.p[i+1]-f.p[j+1])
            const offset=f.entrances[k+1]/10
            assert.ok(width>1.59&&offset>=.71&&offset<=width-.71,name+' '+i+' '+offset+' '+width)
            stats.entrances++
          }
        }
      }
      if(home.year)count.year++
      if(home.levels)count.levels++
      if(home.flags&HAS_HEIGHT)count.height++
      if(home.street && home.no)count.address++
      if(home.flags&DISPUTED)count.disputed++
      if(home.flags&AGES)count.hoith++
      if(home.flags&AGES_YEAR)count.hoithYear++
      if(home.flags&AGES_FLOORS)count.hoithLevels++
      if(home.flags&APPROX)count.estimate++
      if(f.holes){
        count.courtyards++
        assert.ok(f.holes.every(r=>r.length>=6 && r.length%2===0 && r.every(Number.isFinite)))
      }
    }
  }
  for(const [key,n] of Object.entries(count))assert.equal(n,catalog.housing.all[key],key)
  for(const [key,n] of Object.entries(stats))assert.equal(n,catalog.housing.designs[key],key)
  assert.ok(stats.entrances>38000&&stats.designs>15000&&catalog.housing.designs.outside5km>18000)
  assert.ok(count.total>250000 && count.address>125000 && count.year>73000)
})
test('Связь с исходным контуром проверяется и при удалении полигона',()=>{
  const f=decodeFeature([0,2,122,67,0,0,5,0,0,4],0,0)
  assert.throws(()=>patchHouses([[],[[0,0,22]]],[[f]],0,0),/Разные версии/)
  assert.equal(f.kind,HOUSE)
  patchHouses([[],[[0,0,67]]],[[f]],0,0)
  assert.equal(f.kind,-1)
})
test('Двор не превращается в сплошную стену, внутренняя стена отталкивает машину во двор',()=>{
  const p=new Motion()
  const outer=[0,0,20,0,20,20,0,20],holes=[[4,4,4,16,16,16,16,4]]
  p.z=p.x=10
  collidePolygon(p,p.x,p.z,.8,outer,holes)
  assert.equal(p.x,10)
  p.x=4.2
  collidePolygon(p,p.x,p.z,.8,outer,holes)
  assert.ok(Math.abs(p.x-4.8)<.001)
  p.x=3.98
  collidePolygon(p,p.x,p.z,.8,outer,holes)
  assert.ok(Math.abs(p.x-4.8)<.001)
})
test('Городской адрес распознаёт корпуса и строения, навигация приводит на нужную улицу',()=>{
  assert.equal(splitAddress('Москва, ул. Тверская, дом 8 корп. 1').no,'8к1')
  assert.equal(splitAddress('Тверская 6 стр. 1').no,'6с1')
  assert.equal(splitAddress('Новый Арбат 23/1').no,'23/1')
  const book=new AddressBook(json('map/addresses.bin'))
  const from=places.tverskaya.target
  for(const [query,no,year,levels] of [
    ['г. Москва, Тверская улица, д. 13','13',1782,5],['Тверская 15','15',1940,7],
    ['Тверская 4','4',1938,7],['Тверская 6','6 с1',1940,8],
    ['Тверская 6 строение 1','6 с1',1940,8],['Тверская 8к1','8 к1',1941,7],
    ['Тверская 10','10 с1',1909,6],['Тверская 12','12 с1',1901,5],
    ['Тверская 17','17',1940,7],['Тверская 14','14',1875,3],['Тверская 7','7',1927,0]
  ] as const){
    const address=book.search(query,from)[0]
    assert.equal(address?.street,'Тверская улица',query)
    assert.equal(address.no,no)
    assert.equal(address.year,year)
    assert.equal(address.levels,levels)
    assert.ok(address.flags&STUDY)
    assert.ok(evidence(address).facts.includes(String(year)))
    const dest=approach(g,address)!
    assert.equal(g.name(dest.target.id),address.street)
  }
})
test('У мэрии есть двор, проезд в Леонтьевский переулок свободен',async()=>{
  const w=city()
  const x=-710,z=-1252
  await w.load({x,z})
  const hall=w.at(x,z).find(f=>f.house?.street==='Тверская улица'&&f.house.no==='13')!
  assert.equal(hall.holes?.length,1)
  assert.ok(!inFeature(hall,x,z)&&!w.blocked(x,z,.85))
  const p=g.nearest({x:-752.9,z:-1369.4},9,id=>g.name(id)==='Леонтьевский переулок')!
  assert.ok(p)
  for(let d=-9;d<9;d+=.5){
    const px=p.x+Math.sin(p.heading)*d,pz=p.z-Math.cos(p.heading)*d
    assert.ok(!w.blocked(px,pz,2.4),'Въезд перекрыт на '+d+' м')
  }
})

test('Арка Большого Гнездниковского переулка открыта для машин',async()=>{
  const w=city()
  const gate={x:-866.8,z:-1549.8}
  await w.load(gate)
  const p=g.nearest(gate,6,id=>g.name(id)==='Большой Гнездниковский переулок')!
  assert.ok(p)
  const ux=Math.sin(p.heading),uz=-Math.cos(p.heading)
  for(let d=-25;d<6;d+=.3){
    const x=p.x+ux*d,z=p.z+uz*d
    assert.ok(!w.blocked(x,z,2.4),'Въезд перекрыт на '+d+' м')
    if(d> -11&&d< -4)for(const side of [-1,1])assert.ok(w.blocked(x+5*side*uz,z-5*side*ux))
  }
})

test('Архивные тоннели на Тверской у домов 4 и 6 ведут по земле под сводом',async()=>{
  const w=city()
  const book=new AddressBook(json('map/addresses.bin'))
  for(const [id,no,wall] of [[206524,'4',6.3],[249791,'6 с1',4.1]] as const) {
    const p=g.point(id,.5)
    await w.load(p)
    const ux=Math.sin(p.heading),uz=-Math.cos(p.heading)
    assert.equal(g.raised(id),false)
    for(let d=-17;d<=17;d+=.3) {
      const x=p.x+ux*d,z=p.z+uz*d
      assert.ok(!w.blocked(x,z,2.4),'Въезд перекрыт на '+d+' м')
      if(Math.abs(d)<3)for(const side of [-1,1])assert.ok(w.blocked(x+wall*side*uz,z-wall*side*ux))
    }
    const matches=book.search('Тверская '+no,p)
    assert.equal(matches.filter(o=>o.street==='Тверская улица'&&o.no===no).length,1)
  }
})

test('Прямая ссылка выбирает точный корпус и не подменяет его похожим номером',async()=>{
  const book=new AddressBook(json('map/addresses.bin'))
  const from=places.tverskaya.target
  const h=book.exact('Москва, Большая Черемушкинская, д. 2 корп. 4',from)
  assert.ok(h)
  assert.equal(h.no,'2 к4')
  assert.equal(h.street,'Большая Черёмушкинская улица')
  const road=approach(g,h)
  assert.ok(road)
  assert.equal(road.house,h)
  const w=city()
  await w.load(h,80)
  assert.ok(w.at(h.x,h.z).some(o=>o.seed===42735&&o.house?.street===h.street&&o.house.no===h.no))
  const view=facadeView(w,road.target,h)
  assert.ok(view&&view.height<10&&Math.hypot(view.x+1355.53,view.z-6518.9)<1)
  const dx=view.x-view.cx,dz=view.z-view.cz,len=Math.hypot(dx,dz)
  assert.ok(wallDistance(w,view,view.y,dx/len,dz/len,len)>len-.1,'Подъезд виден из двора')
  assert.equal(book.exact('Тверская 6',from),undefined)
  assert.equal(book.exact('Большая Черёмушкинская 2 к498',from),undefined)
  assert.equal(book.exact('Тверская',from),undefined)
  assert.equal(book.exact('Тверская улица, 13',from)?.no,'13')
})
