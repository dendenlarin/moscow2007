import test from 'node:test'
import assert from 'node:assert/strict'
import {city,places,roads as g} from './fixture'
import {inside,angleDiff} from '../src/math'
import {ASPHALT,Batch,DRAIN,KERB,MARKING,ROAD} from '../src/render/batch'
import {ground} from '../src/world/relief'
import {roadSegment,type Decor} from '../src/render/streets'
import {Player} from '../src/game/player'
import {idle} from '../src/game/physics'
import {Traffic} from '../src/game/traffic'
import {CAR_SIZE} from '../src/models/cars'

const paint=g.courts!.paint

test('У площади Хо Ши Мина восемь переходов на подходах и четыре въезда со стоп-линиями',()=>{
  const marked:number[]=[],stops:number[]=[]
  for(const [id,p] of paint){
    for(const n of [g.a[id],g.b[id]]){
      if(Math.hypot(g.x[n]+2926,g.z[n]-6927)>49)continue
      if(p.marks&(n===g.a[id]?1:2))marked.push(n)
      if(p.marks&(n===g.a[id]?4:8))stops.push(n)
    }
  }
  assert.deepEqual(marked.sort(),[264183,264300,264307,264310,264312,265099,265295,265538])
  assert.deepEqual(stops.sort(),[264183,265099,265295,265538])
  for(const id of [278839,279129,279140,279141]){
    const p=paint.get(id)!
    assert.ok(p.start+p.finish>=g.len[id]&&!p.marks)
  }
})

test('У поворотов краска не пересекает соседние полосы, у всех стоп-линий есть опоры вне рельсов',async()=>{
  const world=city()
  await world.load({x:-2600,z:6710},2250)
  let count=0,stops=0
  for(const [id,p] of paint){
    const b=new Batch(),d:Decor={props:[],cars:[],obstacles:[],plants:[],walks:[]}
    b.quad=(a,c,q,v,col)=>{
      if(col!==0xe6e1d4&&col!==0x474440)return
      assert.ok((c[2]-a[2])*(q[0]-a[0])>(c[0]-a[0])*(q[2]-a[2]),'Скос '+id)
      assert.ok((q[2]-a[2])*(v[0]-a[0])>(q[0]-a[0])*(v[2]-a[2]),'Скос '+id)
      for(const [x,,z] of [a,c,q,v]){
        count++
        g.nearby(x,z,24,j=>{
          const other=paint.get(j)
          if(!other||j===id)return
          const u=g.a[j],v=g.b[j]
          // При общем срезе двух участков расхождение со срезом
          // перпендикулярно оси является нормальным свойством поворота.
          if((u===g.a[id]||u===g.b[id])&&g.degree(u)===2||(v===g.a[id]||v===g.b[id])&&g.degree(v)===2)return
          const dx=x-g.x[u],dz=z-g.z[u],ax=(g.x[v]-g.x[u])/g.len[j],az=(g.z[v]-g.z[u])/g.len[j]
          const t=ax*dx+az*dz,r=dx*az-dz*ax
          if(t<.18||t>g.len[j]-.18)return
          const correction=r>0?other.inset+other.taper*t/g.len[j]:0
          assert.ok(Math.abs(r)>=g.width[j]*.5-.16-correction,id+' / '+j)
        })
      }
    }
    roadSegment(b,d,g,world,id)
    const lights=d.props.filter(o=>o.kind==='signal')
    assert.equal(lights.length,Number(!!(p.marks&4))+Number(!!(p.marks&8)),String(id))
    for(const l of lights)assert.ok(!world.onTrack(l.x,l.z,.25)&&!world.blocked(l.x,l.z,.14))
    stops+=lights.length
  }
  assert.ok(count>44000&&stops>145)
})

test('Автобус и легковая тормозят перед переходом даже через несколько коротких звеньев',()=>{
  for(const [edge,red] of [[280125,0],[280407,11],[279021,0],[279898,11]])for(const kind of ['sedan','bus'] as const){
    const traffic=new Traffic(g),start=g.point(edge,0),hero={...start,x:start.x-48,speed:0}
    traffic.density=0
    traffic.cars.push({...start,id:1,edge,from:g.a[edge],done:0,lane:0,kind,color:1,speed:13,cruise:1,
      steer:0,stop:0,phase:0,brake:false,active:true,patrol:false})
    const car=traffic.cars[0]
    for(let k=0;k<8*60;k++)traffic.simulate([hero],1/60,red+k/60)
    const gap=paint.get(car.edge)!.forward!.line-car.done-CAR_SIZE[kind].length*.5
    assert.ok(car.active&&car.speed<.04&&gap>.73&&gap<1,'Участок '+edge)
    for(let k=0;k<120;k++)traffic.simulate([hero],1/60,red+11+k/60)
    assert.ok(car.speed>4)
  }
})

test('Потёртости, швы и решётки следуют рельефу и оставляют свободными выезды во дворы',async()=>{
  const world=city()
  await world.load({x:-2600,z:6710},2250)
  const surfaces=new Set<number>(),drains=new Set<number>()
  let count=0
  for(const [id,p] of paint){
    const b=new Batch(),d:Decor={props:[],cars:[],obstacles:[],plants:[],walks:[]}
    b.level=null
    roadSegment(b,d,g,world,id)
    const a=g.a[id],c=g.b[id],u=(g.x[c]-g.x[a])/g.len[id],v=(g.z[c]-g.z[a])/g.len[id]
    for(let i=0;i<b.size;i++){
      const mat=b.tile[i]
      if(mat!==ROAD&&mat!==DRAIN&&mat!==MARKING&&mat!==KERB)continue
      const x=b.pos[3*i],z=b.pos[3*i+2],h=b.pos[3*i+1]-ground(x,z)
      assert.ok(Number.isFinite(b.uv[2*i]+b.uv[2*i+1]+h))
      if(mat===KERB){
        assert.ok(h>=.0164&&h<=.2016)
        continue
      }
      if(mat===MARKING){assert.ok(h>.078&&h<.083);continue}
      assert.equal(p.inset,0)
      assert.ok(!p.taper)
      const dx=x-g.x[a],dz=z-g.z[a]
      const t=dx*u+dz*v,r=dz*u-dx*v
      if(mat===ROAD){
        surfaces.add(id)
        assert.ok(Math.abs(h-.067)<1e-6)
        assert.ok(Math.abs(b.uv[i*2+1]-(t-p.start)/(g.len[id]-p.start-p.finish))<.003)
        continue
      }
      drains.add(id)
      count++
      assert.ok(Math.abs(h-.077)<1e-6)
      assert.ok(!world.onTrack(x,z,.55))
      assert.ok(g.width[id]/2-Math.abs(r)>.41)
      assert.ok(t>p.start+4.5&&t<g.len[id]-p.finish-4.5)
      for(const gap of g.courts!.curbs.get(id)??[]){
        if(gap.side===Math.sign(r))assert.ok(t<gap.lo-4.5||t>gap.hi+4.5)
      }
    }
  }
  assert.ok(drains.size>95&&surfaces.size>450&&count>380,drains.size+' / '+surfaces.size+' / '+count)
})

test('У «Пирамиды» разворот покрыт асфальтом. На Профсоюзной остаётся островок между дугами',async()=>{
  const world=city()
  await world.load({x:-2490,z:7270},820)
  for(const [x,z,asphalt] of [[-1962.9,7519.9,true],[-1956.3,7510.6,true],[-3015.9,7074.7,false]] as const){
    let filled=false
    g.nearby(x,z,24,id=>{
      if(!paint.has(id))return
      const b=new Batch(),d:Decor={props:[],cars:[],obstacles:[],plants:[],walks:[]}
      roadSegment(b,d,g,world,id)
      for(let i=0;i<b.index.length;i+=3){
        const q=b.index.slice(i,i+3)
        if(b.tile[q[0]]!==ASPHALT&&b.tile[q[0]]!==ROAD)continue
        const coords=q.flatMap(j=>[b.pos[3*j],b.pos[3*j+2]])
        if(inside(x,z,coords))filled=true
      }
    })
    assert.equal(filled,asphalt,`Покрытие в точке ${x} ${z}`)
  }
})

test('Нет одиночных штрихов на коротких остатках дуг и в разрыве разделителя',async()=>{
  const world=city()
  await world.load({x:-2490,z:7270},820)
  for(const id of [280549,280550,280551,280556,279475]){
    const b=new Batch(),d:Decor={props:[],cars:[],obstacles:[],plants:[],walks:[]}
    roadSegment(b,d,g,world,id)
    assert.ok(!b.tile.includes(MARKING),'Остаток разметки '+id)
    if(id!==279475)assert.ok(!b.tile.includes(KERB),'Остаток бордюра '+id)
  }
})

test('Шверника. Стоящий на повороте седан не сдвигает игрока и трогается, когда место свободно',async()=>{
  const world=city(),start=places.shvernika.target
  await world.load(start,90)
  const street={obstacles:[],parked:[]}
  for(const hz of [20,60,120]){
    const hero=new Player(g,world,start),p=hero.motion,traffic=new Traffic(g)
    const {x,z}=p
    // Сохраняем конкретный поворот старой расстановки независимо от
    // случайной плотности потока на соседних улицах.
    traffic.density=0
    const edge=281003,from=266026,node=g.other(edge,from)
    const heading=g.heading(edge,from===g.b[edge])
    const turn=angleDiff(heading,g.heading(start.id,node===g.b[start.id]))
    traffic.cars.push({id:1,x:-1908.617,z:6555.25,y:.089,edge,from,done:12.209,lane:0,
      heading,kind:'sedan',color:8726325,speed:13.1356,cruise:1.09463,steer:0,stop:0,phase:.218,
      brake:false,active:true,patrol:false,exit:{node,edge:start.id,lane:0,turn}})
    for(let n=0;n<4*hz;n++){
      traffic.update(p,1/hz,n/hz+1,0)
      for(let k=0;k<120/hz;k++)hero.update(1/120,idle,0,0,street,traffic.cars)
    }
    const sedan=traffic.cars.find(c=>c.edge===start.id&&c.kind==='sedan'&&Math.hypot(c.x-x,c.z-z)<9)
    assert.ok(sedan&&sedan.brake&&sedan.speed===0,'Торможение на повороте при '+hz+' Гц')
    assert.ok(Math.hypot(p.x-x,p.z-z)<.001&&hero.damage===0)
    const before=[sedan.x,sedan.z,sedan.heading]
    for(let j=0;j<hz;j++)traffic.update(p,1/hz,5+j/hz,0)
    assert.deepEqual([sedan.x,sedan.z,sedan.heading],before)
    p.x-=32
    for(let j=0;j<hz;j++)traffic.update(p,1/hz,6+j/hz,0)
    assert.ok(sedan.speed>1)
  }
})
