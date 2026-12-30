import {before,test} from 'node:test'
import assert from 'node:assert/strict'
import {bytes,city,json,places,roads} from './fixture.ts'
import {Router} from '../src/world/route.ts'
import {Motion,collidePolygon} from '../src/game/physics.ts'
import {area,gridKey} from '../src/math.ts'
import {AddressBook,approach} from '../src/world/addresses.ts'
import {HAS_HEIGHT,inFeature,type House} from '../src/world/houses.ts'
import {decodeFeature,HOUSE,YARD,type Feature} from '../src/world/tiles.ts'
import {Panorama,SIDE} from '../src/world/panorama.ts'
import {ground} from '../src/world/relief.ts'
import {Batch} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import {distantMesh} from '../src/render/panorama.ts'

const world=city(),map=world.forMap(),center={x:-3250,z:6710}
const book=new AddressBook(json('map/addresses.bin'))
const source=json('map/housing/-2_3.bin')[0]
const homes=[
  [395,'улица Кедрова 4 к2',5,16.2,2,-3471,7141],
  [399,'улица Ивана Бабушкина 11/2',5,18.5,4,-3575,7095],
  [400,'улица Ивана Бабушкина 13 к1',5,18.5,3,-3614,7159],
  [640,'проспект 60-летия Октября 12',9,27.5,1,-2854,6447],
  [688,'улица Губкина 14',14,44,2,-3293,6303]
] as const

before(async()=>{
  for(const w of [world,map])await w.load(center,640)
})

function mesh(f:Feature){
  const near=new Batch(),far=new Batch()
  building(near,f,roads,[],world)
  farBuilding(far,f,world)
  for(const b of [near,far]){
    assert.ok(b.size>0&&b.index.length>0&&b.pos.every(Number.isFinite))
    const y=b.pos.filter((_,i)=>i%3===1)
    assert.ok(Math.max(...y)>=ground(f.x,f.z)+f.height-.2)
    for(let i=0;i<f.p.length;i+=2)assert.ok(Math.min(...y)<=ground(f.p[i],f.p[i+1]))
  }
}

test('Академический. На карте и в сцене сохраняются пятна, входы и сквозной проезд',()=>{
  for(const [i,name,levels,height,doors] of homes){
    const raw=decodeFeature(source[i],-4096,6144)
    const a=book.exact(name,center)
    assert.ok(a&&a.levels===levels&&a.entranceCount===doors&&!(a.flags&HAS_HEIGHT))
    for(const w of [world,map]){
      const f:Feature|undefined=w.at(raw.x,raw.z).find(f=>f.seed===raw.seed&&f.house?.street===a.street&&f.house.no===a.no)
      assert.ok(f?.house)
      assert.deepEqual(f.p,raw.p)
      assert.deepEqual([f.house.levels,f.height,f.house.flags,f.entrances?.length],[levels,height,a.flags,2*doors])
      if(i===400)assert.ok(f.arcade?.openings.length)
      if(w===world)mesh(f)
    }
  }
  for(const w of [world,map])for(let n=0;n<=12;n++)for(const d of [-.5,0,.5]){
    const p=roads.point(280215,n/12,d*roads.width[280215])
    assert.ok(!w.has(p.x,p.z,HOUSE))
  }
})

test('Академический. Силуэты пяти домов на горизонте совпадают с высотой над местной землёй',()=>{
  const data=new Panorama(bytes('map/distant-ground.bin'),bytes('map/distant-archive.bin'),bytes('map/distant-infill.bin'))
  for(const [,,,height,,x,z] of homes){
    const g=distantMesh(data,gridKey(Math.floor(x/SIDE),Math.floor(z/SIDE)))
    const p=g.getAttribute('position'),uv=g.getAttribute('uv')
    let top=-Infinity
    for(let i=0;i<p.count;i++)if(uv.getX(i)===x&&uv.getY(i)===z)top=Math.max(top,p.getY(i))
    g.dispose()
    assert.ok(Math.abs(top-ground(x,z)-height)<.001)
  }
})

test('Профсоюзная, музей и Черёмушкинский проезд. Поиск ведёт к основному зданию',()=>{
  for(const [id,name] of [[107572769,'Профсоюзная улица 8 к2'],[35575165,'улица Вавилова 57 с2'],
    [35604077,'Черёмушкинский проезд 5']] as const){
    const a=book.exact(name,center)
    assert.ok(a)
    for(const w of [world,map]){
      const f:Feature|undefined=w.at(a.x,a.z).find(f=>f.seed===(id&65535)&&inFeature(f,a.x,a.z))
      assert.ok(f?.house)
      const h:House=f.house
      assert.deepEqual([a.street,a.no,a.year,a.levels,a.flags,a.height],[h.street,h.no,h.year,h.levels,h.flags,0])
    }
    const p=approach(roads,a)?.target
    assert.ok(p&&!world.blocked(p.x,p.z))
  }
})

test('Черёмушкинский проезд. Три контура OSM 20.03.2010 заняты в физике и свободны от троп',()=>{
  for(const [id,x,z,m2] of [[52879905,-3107.4,6409.6,230.695],[52879906,-3022.8,6419.65,221.32],
    [52879907,-3084.85,6417.45,144.04]]){
    for(const w of [world,map]){
      const hits=w.at(x,z).filter(f=>f.kind===HOUSE&&inFeature(f,x,z))
      assert.equal(hits.length,1)
      const f=hits[0]
      assert.equal(f.seed,id&65535)
      assert.ok(f.house&&!f.house.levels&&!f.house.year&&!f.house.no&&!(f.house.flags&HAS_HEIGHT))
      assert.ok(Math.abs(Math.abs(area(f.p))-m2)<.03&&f.height<6.4)
      assert.ok(w.blocked(x,z))
      const car=new Motion()
      car.x=x
      car.z=z
      collidePolygon(car,x,z,.95,f.p)
      assert.ok(!w.has(car.x,car.z,HOUSE,.94))
      for(let i=0,j=f.p.length-2;i<f.p.length;j=i,i+=2)for(let k=0;k<=100;k++){
        const t=k/100
        assert.ok(!w.onPath(f.p[j]*(1-t)+f.p[i]*t,f.p[j+1]*(1-t)+f.p[i+1]*t))
      }
      if(w===world)mesh(f)
    }
  }
  const walker=world.owned(gridKey(-25,50)).find(f=>f.kind===YARD&&f.style===14&&f.seed===32741)
  assert.ok(walker)
  const [a,b,u,v]=walker.p
  for(let i=0;i<=40;i++){
    const x=a+(u-a)*i/40,z=b+(v-b)*i/40
    assert.ok(world.onPath(x,z)&&!world.blocked(x,z,.48))
  }
  for(const w of [world,map])for(const [x,z] of [[-3117.7,6433.9],[-3098.5,6427.4],[-3115.4,6417.8],[-3030,6434.2]]){
    assert.ok(w.onPath(x,z)&&!w.blocked(x,z))
  }
})

test('Черёмушкинский проезд. Ось 2010 года до тупика, развилка и подъезд к дому 5',()=>{
  const junction={x:-2957,z:6430.5},end={x:-3065.6,z:6469.4}
  for(const [a,b] of [[{x:-2926.7,z:6420.9},junction],[junction,end],[junction,{x:-2953.9,z:6443.3}]]){
    for(let i=0;i<=120;i++){
      const x=a.x+(b.x-a.x)*i/120,z=a.z+(b.z-a.z)*i/120
      assert.ok(roads.courts!.nearest({x,z},.12))
      for(const w of [world,map])assert.ok(w.onPath(x,z,.1,true)&&!w.blocked(x,z,1.3))
    }
  }
  const stop=approach(roads,book.exact('Черёмушкинский проезд 5',center)!)!.target
  assert.ok(Math.hypot(stop.x+2980.8,stop.z-6461.1)<.15)
  const router=new Router(roads)
  for(const p of [stop,end]){
    const there=router.navigate(places.academy.target,p)
    const back=router.navigate(p,places.academy.target)
    assert.ok(there?.points.some(q=>q.court)&&back?.points.some(q=>q.court))
  }
})
