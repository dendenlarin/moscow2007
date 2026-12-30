import test from 'node:test'
import assert from 'node:assert/strict'
import {city,json,model,places,roads} from './fixture'
import type {Decor} from '../src/render/streets'
import {area,gridKey} from '../src/math'
import {HOUSE,YARD,TREE,PITCH,PATH} from '../src/world/tiles'
import {CURRENT,GARAGE,SCHOOL,NURSERY,COLLEGE,EDUCATION,RESIDENTIAL} from '../src/world/houses'
import {elevation} from '../src/world/relief'
import {Router} from '../src/world/route'
import {baseTile,terrain} from '../src/render/land'
import {BANNER,Batch,SHOPS,MEADOW} from '../src/render/batch'
import {building,farBuilding} from '../src/render/buildings'
import type {Address} from '../src/render/plates'
import {approach,frontage} from '../src/render/storefronts'

test('На школьных, дошкольных и гаражных фасадах нет магазинов, подъездов жилого дома и рекламных полотен',async()=>{
  const world=city()
  await world.load({x:-2600,z:6710},2250)
  let schools=0,kinder=0,colleges=0,garages=0,decks=0,porches=0,hedges=0,tall=0,low=0
  for(let i=-34;i<=-9;i++)for(let j=37;j<=67;j++)for(const f of world.owned(gridKey(i,j))){
    if(f.kind===TREE&&f.style===9||f.kind===YARD&&(f.style===9||f.style===10)){
      let meters=0
      for(let k=2;k<f.p.length;k+=2)meters+=Math.hypot(f.p[k]-f.p[k-2],f.p[k+1]-f.p[k-1])
      if(f.kind===TREE)hedges+=meters
      else if(f.style===9)tall+=meters
      else low+=meters
    }
    if(f.kind!==HOUSE||!f.house)continue
    const {flags,levels,street,no}=f.house
    if(!(flags&(EDUCATION|GARAGE)))continue
    const name=street+' '+no+' / '+f.seed
    assert.equal(flags&RESIDENTIAL,0,name)
    assert.equal(frontage(f),undefined,name)
    if(flags&SCHOOL)schools++
    if(flags&NURSERY)kinder++
    if(flags&COLLEGE)colleges++
    if(flags&GARAGE){
      if(levels>1){
        assert.ok(f.height>=levels*2.6,name)
        decks++
      }else garages++
    }
    const plates:Address[]=[]
    for(const near of [true,false]){
      const b=new Batch()
      if(near)building(b,f,roads,plates,world)
      else farBuilding(b,f,world)
      assert.ok(b.size>0&&b.pos.every(Number.isFinite)&&b.level===null,name)
      assert.ok(!b.tile.includes(SHOPS)&&!b.tile.includes(BANNER),name)
    }
    if(flags&EDUCATION&&plates.some(p=>/ШКОЛА|САД|КОЛЛЕДЖ|ИНСТИТУТ/.test(p.name)))porches++
  }
  assert.ok(schools>=25&&kinder>=21&&colleges>=5&&porches>=42,[schools,kinder,colleges,porches].join(' '))
  assert.ok(garages>=108&&decks>=3)
  assert.ok(tall>11500&&low>24500&&hedges>20200,[tall,low,hedges].join(" "))
})

test('Базовый газон повторяет профиль склона между узлами дороги и под тропой',()=>{
  let n=0
  for(let i=-22;i<=-20;i++)for(let j=46;j<=47;j++){
    const b=new Batch()
    baseTile(b,i,j,128,0xffffff,MEADOW,17,true)
    for(let t=0;t<b.index.length;t+=3){
      let x=0,y=0,z=0
      for(let k=t;k<t+3;k++){
        const a=3*b.index[k]
        x+=b.pos[a]/3
        y+=b.pos[a+1]/3
        z+=b.pos[a+2]/3
      }
      assert.ok(Math.abs(y+.112-model.ground(x,z))<.001,`${x}, ${z}`)
      n++
    }
  }
  assert.ok(n>900)
})

test('У «Горняка» кривизна подъёма, отдельная вершина и доступ к последнему гаражному ряду',()=>{
  const c=131.7/Math.hypot(131.7,28),s=28/Math.hypot(131.7,28)
  const h=(u:number,v=0)=>elevation(-2676.6+c*u-s*v,5989.9+s*u+c*v)
  assert.ok(h(90)-h(0)>3.35&&h(90)-h(0)<4.4)
  assert.ok(h(58,47)-h(58)>2.7&&h(58,47)-h(58,89)>4)
  for(let u=0;u<150;u+=.25){
    assert.ok(Math.abs(h(u+.25)-h(u))<.029)
    assert.ok(Math.abs(h(u,1)-h(u,-1))<.11)
  }
  for(let x=-2700;x<-2490;x+=4)for(let z=5920;z<6100;z+=4){
    assert.equal(model.bed(x,z),0)
    assert.equal(model.ground(x,z),model.surface(x,z))
    for(const [a,b] of [[.0001,0],[0,.0001]])
      assert.ok(Math.abs(elevation(x+a,z+b)-elevation(x-a,z-b))<.001)
  }
  const nav=new Router(roads),station=places.academy.target
  const last=roads.courts!.nearest({x:-2550,z:5959.3},.3)
  assert.ok(last)
  for(const stop of [last,places.hill.target,places.boxes.target,places.school.target,places.lyceum.target]){
    assert.ok(nav.navigate(station,stop))
    assert.ok(nav.navigate(stop,station))
  }
  const entries=roads.courts!.entries
  assert.ok(entries.get(279932)?.some(p=>p.side===1&&Math.abs(p.at-roads.len[279932])<.3))
  assert.ok(Array.from(entries.values()).flat().length>=415)
  assert.ok(json('map/access.bin').houses.length>=650)
})

test('Въезды в паркинги, жилой дом и офис с банком различаются даже при общих адресах',async()=>{
  const w=city()
  await w.load({x:-2600,z:6710},2250)
  const find=(x:number,z:number,seed:number)=>w.at(x,z).find(o=>o.kind===HOUSE&&o.seed===seed&&
    x>=o.minX&&x<=o.maxX&&z>=o.minZ&&z<=o.maxZ)!
  for(const [x,z,id,count] of [[-2675,6222,39675,3]]){
    const f=find(x,z,id),b=new Batch(),plates:Address[]=[]
    assert.ok(f.house!.flags&GARAGE)
    building(b,f,roads,plates,w)
    const signs=plates.filter(a=>/ВЪЕЗД|ВЫЕЗД|МОНОЛИТ/.test(a.name))
    assert.equal(signs.length,count)
    for(const a of signs){
      assert.ok(w.onPath(a.x-a.uz*3,a.z+a.ux*3,1,true))
      assert.ok(!w.blocked(a.x-a.uz*3,a.z+a.ux*3,.7))
    }
  }
  assert.ok(!find(-3096,5953,58386))
  for(const [x,z,id,h] of [[-3083,5927,8907,2],[-3089,5975,20779,3],[-3131,5977,8922,2]]){
    const flat=find(x,z,id)
    assert.ok(flat.house!.flags&RESIDENTIAL)
    assert.equal(flat.house!.levels,h)
  }
  assert.equal(find(-3251,7084,15343).house!.flags&RESIDENTIAL,0)
  const bank=find(-2471,6533,57906)
  assert.equal(bank.house!.flags&EDUCATION,0)
  assert.ok(frontage(bank)?.some(s=>s.title==='ВЛАДИМИРСКИЙ ПРОМЫШЛЕННЫЙ БАНК'))
})

test('У спортивных дворов есть свои покрытия, инвентарь и беговые дорожки',async()=>{
  const w=city()
  await w.load({x:-2600,z:6710},2250)
  const counts=new Map<number,number>()
  let runs=0,workout=0
  for(let i=-34;i<=-9;i++)for(let j=37;j<=67;j++)for(const f of w.owned(gridKey(i,j))){
    if(f.kind===PATH&&f.style>=5)runs++
    else if(f.kind===PITCH&&f.style>=3)counts.set(f.style,(counts.get(f.style)??0)+1)
    else continue
    const b=new Batch(),decor={props:[],cars:[],obstacles:[],plants:[],walks:[]}
    b.level=null // Та же поверхность, что после baseTile при загрузке ячейки.
    terrain(b,decor,roads,w,f)
    assert.ok(b.size&&b.pos.every(Number.isFinite)&&b.level===null,String(f.seed))
    if(f.style===3&&decor.obstacles.length)workout++
  }
  assert.ok(runs>=5&&workout>=12,'Стадионы '+runs+', с тренажёрами '+workout)
  for(const [key,min] of [[3,14],[4,4],[5,11],[6,6],[7,2],[9,1]])
    assert.ok((counts.get(key)??0)>=min,'Площадки типа '+key)
})

test('За 19А склон сквера «Горняк» спускается между гаражными рядами, без крена на проездах',()=>{
  const rows=[
    [[-2563.4,6068.1],[-2570.6,6063.5],[-2592.7,6061.9],[-2626.8,6058.8],[-2650.9,6056.7],[-2656.9,6060.5],[-2660.6,6078.2]],
    [[-2660.6,6078.2],[-2653.5,6078.6],[-2585.4,6084.9],[-2575.7,6087.5],[-2571.9,6088.8]]
  ]
  for(const row of rows)for(let i=1;i<row.length;i++){
    const [x,z]=row[i-1],[u,v]=row[i]
    const len=Math.hypot(u-x,v-z),dx=(u-x)/len,dz=(v-z)/len
    const h=(s:number,side:number)=>elevation(x+dx*s-dz*side,z+dz*s+dx*side)
    for(let d=0;d<len;d+=.25){
      assert.ok(Math.abs(h(d,-1)-h(d,1))<.11,`Крен у ${x},${z} через ${d} м`)
      assert.ok(Math.abs(h(d+.25,0)-h(d,0))<.026,`Подъём у ${x},${z} через ${d} м`)
    }
  }
  const ridge=elevation(-2629.6,6047.9),upper=elevation(-2626.8,6058.8),lower=elevation(-2627,6081)
  assert.ok(ridge>168&&ridge<168.6)
  assert.ok(ridge-upper>2.6&&upper-lower>.9)
})

test('Расчётные подъезды ведут к дорожкам и не попадают в справку о доме',async()=>{
  const world=city()
  await world.load({x:-2600,z:6710},2250)
  let count=0,houses=0,marked=0
  for(let i=-34;i<=-9;i++)for(let j=37;j<=67;j++)for(const f of world.owned(gridKey(i,j))){
    if(f.kind!==HOUSE||!(f.house?.flags&&f.house.flags&CURRENT))continue
    marked+=(f.entrances?.length??0)/2
    const entries=f.estimatedDoors
    if(!entries)continue
    houses++
    assert.ok(f.house.flags&RESIDENTIAL)
    assert.ok(!f.entrances&&!f.house.entranceYear&&!f.house.entranceCount)
    const p=f.p,side=area(p)>0?1:-1
    for(let k=0;k<entries.length;k+=2){
      const j=entries[k]*2,i=(j+p.length-2)%p.length,offset=entries[k+1]/10
      const u=p[j]-p[i],v=p[j+1]-p[i+1],w=Math.hypot(u,v)
      assert.ok(offset>1&&offset<w-1)
      const x=p[i]+(offset*u+side*1.35*v)/w,z=p[i+1]+(offset*v-side*1.35*u)/w
      const where=f.house.street+' '+f.house.no+' / '+f.seed
      assert.ok(!world.blocked(x,z,.4)&&!approach(x,z),where+' дверь занята')
      assert.ok(world.onPath(x,z,.65),where+' выход на газон')
      count++
    }
  }
  // В исходном плане 765 точек. Две относятся к поздним зданиям Гримау, 11А с3 и Кржижановского, 22В с1.
  assert.equal(marked,763)
  assert.ok(houses>=160&&count>=350,[houses,count].join(' / '))
})

test('Оба подхода к коробке у Большой Черёмушкинской совпадают с проёмами в бортах',async()=>{
  const world=city()
  await world.load({x:-1538,z:6497},170)
  const f=world.at(-1538,6497).find(f=>f.kind===PITCH&&f.seed===28491)!
  const d:Decor={props:[],cars:[],obstacles:[],plants:[],walks:[]}
  terrain(new Batch(),d,roads,world,f)
  assert.ok(d.obstacles.length>=8)
  for(const [x,z] of [[-1539.5,6486.8],[-1532,6503.8]]){
    assert.ok(world.onPath(x,z))
    for(const o of d.obstacles){
      const u=x-o.x,v=z-o.z,c=Math.cos(o.heading),s=Math.sin(o.heading)
      assert.ok(Math.abs(u*c+v*s)>o.w/2+.56||Math.abs(v*c-u*s)>o.d/2+.56)
    }
  }
})
