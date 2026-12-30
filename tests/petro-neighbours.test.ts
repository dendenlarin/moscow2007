import test,{before} from 'node:test'
import assert from 'node:assert/strict'
import {DoubleSide,Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three'
import {city,roads} from './fixture'
import {area,gridKey,segmentDistance2} from '../src/math'
import {petroPaths} from '../src/world/petro-paths'
import {ground} from '../src/world/relief'
import {CELL} from '../src/world/roads'
import {HOUSE,PATH} from '../src/world/tiles'
import {Batch,DRAIN,METAL} from '../src/render/batch'
import {building,farBuilding} from '../src/render/buildings'
import {petroBuilding} from '../src/render/petro'
import {terminus} from '../src/render/petro-square'
import type {Address} from '../src/render/plates'
import {clearOfRoads,type Decor} from '../src/render/streets'
import {courtyardLane,garden} from '../src/render/yards'

const world=city(),map=world.forMap()
const cell=(x:number,z:number)=>gridKey(Math.floor(x/CELL),Math.floor(z/CELL))
const decor=():Decor=>({props:[],cars:[],obstacles:[],plants:[],walks:[]})
const front=(p:Address,d:number,u=0)=>({x:p.x-p.uz*d+p.ux*u,z:p.z+p.ux*d+p.uz*u})
const open=(x:number,z:number,r=.35)=>!world.blocked(x,z,r)&&!world.onTrack(x,z,r)&&clearOfRoads(roads,x,z,r)
before(async()=>{
  for(const w of [world,map])await w.load({x:-2960,z:-9670},465)
})

function model(x:number,z:number,seed:number,limit:number){
  const f=world.at(x,z).find(o=>o.kind===HOUSE&&o.seed===seed&&Math.abs(o.x-x)<.1&&Math.abs(o.z-z)<.1)
  assert.ok(f?.house,String(seed))
  const b=new Batch(),far=new Batch(),plates:Address[]=[],doors=f.entrances?.slice()
  building(b,f,roads,plates,world)
  farBuilding(far,f,world)
  assert.deepEqual(f.entrances,doors)
  assert.equal(petroBuilding(new Batch(),{...f,z:z+3}),false)
  assert.equal(petroBuilding(new Batch(),{...f,house:{...f.house,no:'99'}}),false)
  for(const g of [b,far]){
    assert.ok(g.level===null&&!g.profile)
    assert.ok(g.size&&g.pos.every(Number.isFinite)&&g.normal.every(Number.isFinite)&&g.uv.every(Number.isFinite))
  }
  assert.ok(far.size<b.size&&far.index.length/3<=limit,[seed,far.index.length/3].join(' '))
  return {f,b,far,plates}
}

test('Пять пешеходных участков и три дворовых проезда зарегистрированы один раз, в том числе у границ ячеек',()=>{
  const lanes=petroPaths(PATH)
  assert.equal(lanes.filter(t=>t.style===4).length,5)
  assert.equal(lanes.filter(t=>t.style===2).length,3)
  for(const f of lanes){
    const [x,z,u,v]=f.p,drive=f.style===2,w=drive?1.77:.73
    const n=Math.hypot(u-x,v-z),steps=Math.ceil(n)
    const registered=world.owned(cell(f.x,f.z)).filter(o=>o.kind===PATH&&o.seed===f.seed&&
      o.style===f.style&&Math.hypot(o.x-f.x,o.z-f.z)<.05)
    assert.equal(registered.length,1,String(f.seed))
    for(let i=0;i<=steps;i++){
      const a=x+(u-x)*i/steps,c=z+(v-z)*i/steps
      for(const m of [world,map])assert.ok(m.onPath(a,c,0,drive))
      for(const s of [-w,0,w]){
        const px=a-s*(v-z)/n,pz=c+s*(u-x)/n
        assert.ok(open(px,pz,.25),[f.seed,px,pz].join(' '))
      }
    }
    if(!drive){
      assert.ok(!world.onPath(f.x,f.z,0,true))
      const b=new Batch()
      b.level=null
      courtyardLane(b,registered[0])
      assert.ok(b.size>=4)
      for(let j=0;j<b.pos.length;j+=3)
        assert.ok(Math.abs(b.pos[j+1]-ground(b.pos[j],b.pos[j+2])+.023)<.005)
    }
  }
  assert.ok(!world.onPath(-3044.91,-9574.51))
  for(const [x,z] of [[-3045.9,-9577.3],[-3043.9,-9571.7]]){
    const near=roads.nearest({x,z},4)
    assert.ok(near&&near.id===94300&&near.distance-roads.width[near.id]/2<1.04)
  }
})

test('Лиственничная аллея. Наружные скаты покрывают три П-образных корпуса, у каждого одна адресная дверь',()=>{
  for(const [x,z,seed,no,id] of [[-3340.5,-9518.1,21664,14,2],[-3221.25,-9561.05,21663,16,3],[-3103.1,-9603.75,21594,18,13]]){
    const {b,far,f,plates}=model(x,z,seed,126)
    assert.equal(f.house?.levels,4)
    assert.equal(f.entrances?.length??0,no===18?0:2)
    const tags=plates.filter(p=>p.name==='Лиственничная аллея|'+no)
    assert.equal(tags.length,1)
    assert.ok(Math.abs(tags[0].y-ground(tags[0].x,tags[0].z)-2.86)<.08)
    const sign=plates.find(p=>p.name.includes('ОБЩЕЖИТИЕ № '+id))
    assert.ok(sign)
    const p=front(sign,no===14?2:no===16?4.88:15.7)
    assert.ok(world.onPath(p.x,p.z,0,true)&&open(p.x,p.z))
    for(const g of [b,far]){
      let total=0
      for(let i=0;i<g.index.length;i+=3){
        if(g.tile[g.index[i]]!==METAL)continue
        const a=g.index[i]*3,u=g.index[i+1]*3,v=g.index[i+2]*3,t=g.pos
        const twice=(t[u+2]-t[a+2])*(t[v]-t[a])-(t[u]-t[a])*(t[v+2]-t[a+2])
        assert.ok(twice>0)
        total+=twice/2
      }
      assert.ok(Math.abs(total-Math.abs(area(f.p)))<.02,String(seed))
    }
  }
})

test('Дмитровское, 47. Выходы всех корпусов попадают на дорожки, дворовая мебель оставляет проход',()=>{
  for(const [x,z,seed,year,reach] of [[-3110.1,-9506.85,23290,1977,3.37],
    [-3037.75,-9485.9,23291,1975,10.43],[-3067.05,-9521.75,23301,1978,6.22]]){
    const {plates,f}=model(x,z,seed,72)
    assert.equal(f.house?.year,year)
    assert.ok(plates.some(p=>p.name==='Дмитровское шоссе|'+f.house?.no))
    const sign=plates.find(p=>p.name.includes('|ОБЩЕЖИТИЕ|'))
    assert.ok(sign)
    const p=front(sign,reach-1.59)
    assert.ok(world.onPath(p.x,p.z)&&open(p.x,p.z))
    if(seed===23291){
      const other=front(sign,9.52-1.59,-17.84)
      assert.ok(world.onPath(other.x,other.z)&&open(other.x,other.z))
    }
  }
  const d=decor()
  for(const key of [cell(-3069.8,-9529.8),cell(-3070.35,-9644.55)])terminus(new Batch(),key,{decor:d,plates:[]})
  assert.equal(d.props.filter(p=>p.kind==='bench').length,2)
  const walks=d.walks.filter(o=>o.kind==='walk')
  assert.equal(walks.length,2)
  for(const {a,b} of walks){
    for(const p of d.props){
      assert.ok(open(p.x,p.z,.6)&&!world.onPath(p.x,p.z,.45))
      assert.ok(segmentDistance2(p.x,p.z,a.x,a.z,b.x,b.z)>1.45**2)
    }
    for(let j=0;j<=16;j++){
      const x=a.x+(b.x-a.x)*j/16,z=a.z+(b.z-a.z)*j/16
      assert.ok(open(x,z,.56)&&world.onPath(x,z))
    }
  }
})

test('Комдива Орлова, 3. Оси двух ворот лежат во въездах, приёмка обращена на тротуар',()=>{
  const {b,far,plates}=model(-2546.55,-9568.85,29430,52)
  assert.ok(b.tile.includes(DRAIN)&&!far.tile.includes(DRAIN))
  const gates=plates.filter(p=>-p.uz>.95&&/\|(АВТОМОЙКА|АВТОСЕРВИС)\|/.test(p.name))
  assert.equal(gates.length,2)
  for(const p of gates){
    for(const d of [2.4,5,9])for(const offset of [-1.32,0,1.32]){
      const {x,z}=front(p,d,offset)
      assert.ok(open(x,z,.45)&&world.onPath(x,z,0,true))
    }
  }
  const reception=plates.find(p=>p.name.includes('ПРИЁМКА'))
  assert.ok(reception&&reception.uz>.95)
  for(const t of [-20,-5,0,5,20]){
    const p=front(reception,1.95,t)
    assert.ok(open(p.x,p.z,.8))
  }
})

test('АЗС на узле 303385589. Четыре проезда открыты под навесом, оба островка и касса за тротуарами',()=>{
  const key=cell(-2937.5,-9770.6),d=decor(),plates:Address[]=[],b=new Batch(),far=new Batch()
  terminus(b,key,{decor:d,plates})
  terminus(far,key)
  assert.equal(d.obstacles.length,3)
  assert.equal(plates.filter(p=>p.name.includes('А З С')).length,2)
  assert.ok(plates.some(p=>p.name.includes('К А С С А')))
  assert.ok(far.size*3<b.size&&far.index.length/3<=80)
  for(const p of d.obstacles){
    const c=Math.cos(p.heading),s=Math.sin(p.heading)
    for(const i of [-.5,0,.5])for(const j of [-.5,0,.5]){
      const x=p.x+c*i*p.w-s*j*p.d,z=p.z+s*i*p.w+c*j*p.d
      assert.ok(open(x,z,1.05)&&!world.onPath(x,z,.38))
    }
  }
  for(const g of [b,far]){
    assert.ok(g.level===null&&g.pos.every(Number.isFinite))
    const mesh=new Mesh(g.geometry(),new MeshBasicMaterial({side:DoubleSide}))
    const ray=new Raycaster(),up=new Vector3(0,1,0)
    try{
      for(const id of [102288,102289,102290,102291]){
        let probes=0
        for(let i=0;i<=24;i++){
          const {x,z}=roads.point(id,i/24)
          if(Math.hypot(x+2937.5,z+9770.6)>6.4)continue
          const y=ground(x,z)
          ray.set(new Vector3(x,y+.27,z),up)
          const roof=ray.intersectObject(mesh,false)[0]
          assert.ok(roof&&roof.point.y-y>4.35&&roof.point.y-y<5.35)
          probes++
        }
        assert.ok(probes>=3)
      }
    }finally{mesh.geometry.dispose();mesh.material.dispose()}
  }
})

test('От Дмитровского, 28/1, к Локомотивному. Четыре двери каждого дома связаны мощением вдоль двора',()=>{
  for(const [x,z,seed,depth] of [[-2827.95,-9806.55,21769,3.54],[-2756.8,-9863.85,21770,2.41],[-2688.2,-9925.8,21771,1.8]]){
    const {b,plates}=model(x,z,seed,85)
    const doors=plates.filter(p=>p.name.includes('ПОДЪЕЗД'))
    assert.equal(doors.length,4)
    if(seed===21769){
      const next=world.at(-2891.25,-9840.85).find(f=>f.seed===21768&&f.house?.no==='30к1')
      assert.ok(next)
      garden(b,decor(),roads,world,next)
    }
    const mesh=new Mesh(b.geometry(),new MeshBasicMaterial({side:DoubleSide}))
    const ray=new Raycaster()
    const walk=(x:number,z:number)=>{
      assert.ok(open(x,z))
      const y=ground(x,z)
      ray.set(new Vector3(x,y+.51,z),new Vector3(0,-1,0))
      const hit=ray.intersectObject(mesh,false)[0]
      assert.ok(hit&&Math.abs(hit.point.y-y)<.054,[seed,x,z].join(' '))
    }
    try{
      for(const s of [-.42,0,.42]){
        const a=front(doors[0],depth-.334+s),c=front(doors[3],depth-.334+s)
        for(let i=0;i<=40;i++)walk(a.x+(c.x-a.x)*i/40,a.z+(c.z-a.z)*i/40)
      }
      if(seed===21769){
        for(let t=2;t<=24.75;t+=.25){
          const p=front(doors[3],t-.334)
          walk(p.x,p.z)
        }
        // Угол к размеченному входу 30к1. Последний метр уже на отмостке дома.
        for(const x of [.46,.8,1.21,1.55]){
          const p=front(doors[3],24.75-.334,x)
          walk(p.x,p.z)
        }
      }
    }finally{mesh.geometry.dispose();mesh.material.dispose()}
  }
})
