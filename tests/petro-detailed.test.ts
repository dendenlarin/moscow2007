import test,{before} from 'node:test'
import assert from 'node:assert/strict'
import {DoubleSide,Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three'
import {city,roads} from './fixture'
import {gridKey,segmentDistance2} from '../src/math'
import {east,ox,oz,south} from '../src/world/petro-rail'
import {ground} from '../src/world/relief'
import {CELL} from '../src/world/roads'
import {HOUSE} from '../src/world/tiles'
import {Batch} from '../src/render/batch'
import {building,farBuilding} from '../src/render/buildings'
import {petroBuilding} from '../src/render/petro'
import {terminus} from '../src/render/petro-square'
import {boarding} from '../src/render/petro-station'
import type {Address} from '../src/render/plates'
import {clearOfRoads,type Block,type Decor} from '../src/render/streets'

const world=city()
before(async()=>{await world.load({x:-2900,z:-9800},410)})
const decor=():Decor=>({props:[],cars:[],obstacles:[],plants:[],walks:[]})
const key=(x:number,z:number)=>gridKey(Math.floor(x/CELL),Math.floor(z/CELL))
const free=(blocks:Block[],x:number,z:number,r:number)=>blocks.every(o=>{
  const c=Math.cos(o.heading),s=Math.sin(o.heading),u=x-o.x,v=z-o.z
  return Math.abs(u*c+v*s)>=o.w/2+r||Math.abs(v*c-u*s)>=o.d/2+r
})

function model(x:number,z:number,seed:number){
  const f=world.at(x,z).find(o=>o.kind===HOUSE&&o.seed===seed&&Math.abs(o.x-x)<.1&&Math.abs(o.z-z)<.1)
  assert.ok(f?.house,String(seed))
  const b=new Batch(),far=new Batch(),plates:Address[]=[]
  building(b,f,roads,plates,world)
  farBuilding(far,f,world)
  for(const g of [b,far]){
    assert.ok(g.size&&g.pos.every(Number.isFinite)&&g.normal.every(Number.isFinite)&&g.uv.every(Number.isFinite))
    assert.ok(g.level===null&&!g.profile)
  }
  assert.ok(far.size<b.size&&far.index.length/3<150,[seed,far.index.length/3].join(' '))
  assert.equal(petroBuilding(new Batch(),{...f,x:x+2}),false)
  if(f.house.no)assert.equal(petroBuilding(new Batch(),{...f,house:{...f.house,no:'99'}}),false)
  return {f,b,plates}
}

function probe(b:Batch){
  const mesh=new Mesh(b.geometry(),new MeshBasicMaterial({side:DoubleSide}))
  const ray=new Raycaster()
  return {
    hit(x:number,z:number,y:number,direction=new Vector3(0,-1,0),range=12){
      ray.set(new Vector3(x,y,z),direction)
      ray.far=range
      return ray.intersectObject(mesh,false)[0]
    },
    dispose(){mesh.geometry.dispose();mesh.material.dispose()}
  }
}

test('Локомотивный, 3 и 5. Семь крылец выходят к дворовой дороге, полосы мощения лежат на земле',()=>{
  for(const [x,z,seed,count] of [[-2756.8,-9863.85,21770,4],[-2688.2,-9925.8,21771,3]]){
    const {b,plates,f}=model(x,z,seed)
    assert.equal(f.house?.levels,5)
    assert.ok(plates.some(p=>p.name==='Локомотивный проезд|'+(seed===21770?'3':'5')))
    const doors=plates.filter(p=>p.name.includes('ПОДЪЕЗД'))
    assert.equal(doors.length,count)
    const ray=probe(b)
    try{
      for(const p of doors){
        const road=roads.nearest(p,10)
        assert.ok(road&&road.id>=149873&&road.id<=149876)
        assert.ok(Math.abs(p.y-ground(p.x,p.z)-2.127)<.05)
        const end=road.distance-roads.width[road.id]/2-.65
        assert.ok(end>1.3)
        for(const t of [1.1,end])for(const side of [-.61,0,.61]){
          const u=p.x-p.uz*t+p.ux*side,v=p.z+p.ux*t+p.uz*side,y=ground(u,v)
          assert.ok(!world.blocked(u,v,.3)&&clearOfRoads(roads,u,v,.31))
          const hit=ray.hit(u,v,y+.52)
          assert.ok(hit&&Math.abs(hit.point.y-y+.018)<.005)
        }
      }
    }finally{ray.dispose()}
  }
})

test('Детские сады. За калиткой 7А есть проход до крыльца, у Линейного 8А подход выходит на проезд',()=>{
  const d=decor(),gate=new Batch(),signs:Address[]=[]
  terminus(gate,key(-2702.72,-10001.18),{decor:d,plates:signs})
  assert.equal(d.obstacles.length,4)
  assert.ok(signs.some(p=>p.name.includes('№ 2195')))
  for(const o of d.obstacles)for(const k of [-.5,0,.5]){
    const x=o.x+k*o.w*Math.cos(o.heading),z=o.z+k*o.w*Math.sin(o.heading)
    assert.ok(!world.blocked(x,z,.35)&&!world.onPath(x,z,.35)&&clearOfRoads(roads,x,z,.45))
  }
  for(const [x,z,seed,no] of [[-2732.05,-9988.35,55764,2195],[-2822.75,-10145,17287,29]]){
    const {b,f,plates}=model(x,z,seed)
    assert.ok(!f.entrances&&!f.estimatedDoors)
    const p=plates.find(q=>q.name.includes('ДЕТСКИЙ САД № '+no))
    assert.ok(p)
    const ray=probe(b),end=no===2195?18:6
    try{
      for(let t=2;t<=end;t++)for(const r of [-.84,0,.84]){
        const u=p.x-p.uz*t+p.ux*r,v=p.z+p.ux*t+p.uz*r,y=ground(u,v)
        assert.ok(free(d.obstacles,u,v,.37)&&!world.blocked(u,v,.37))
        const hit=ray.hit(u,v,y+.5)
        assert.ok(hit&&Math.abs(hit.point.y-y+.028)<.005)
      }
      const u=p.x-p.uz*end,v=p.z+p.ux*end
      if(no===29)assert.ok(world.onPath(u,v,0,true))
      else{
        const road=roads.nearest({x:u,z:v},4)
        assert.ok(road&&road.id===149878&&road.distance-roads.width[road.id]/2<1.04)
        assert.ok(ground(p.x,p.z)-ground(u,v)>.55)
      }
    }finally{ray.dispose()}
  }
})

test('Дмитровское, 24А с1 и 24 с6. Окна киосков и козырьки не заходят на дорожку 56707',()=>{
  const path=[[-2858.6,-9543.4],[-2886.6,-9516],[-2893.4,-9499.8],[-2920.8,-9458],[-2948.2,-9416.3]]
  for(const [x,z,seed] of [[-2907.25,-9461.05,31978],[-2854,-9512.35,31979]]){
    const {b,plates}=model(x,z,seed)
    const shop=plates.filter(p=>p.name.includes(seed===31978?'ПРОДУКТЫ':'УНИВЕРСАМ'))
    assert.equal(shop.length,seed===31978?2:1)
    assert.ok(plates.some(p=>p.name.includes(seed===31978?'ПРЕССА':'ОВОЩИ')))
    for(const p of shop)assert.ok(Math.abs(p.y-ground(p.x,p.z)-2.88)<.06)
    if(shop.length===2)assert.ok(Math.abs(shop[0].y-shop[1].y)>.7)
    for(let i=0;i<b.pos.length;i+=3){
      const u=b.pos[i],v=b.pos[i+2]
      if(b.pos[i+1]<ground(u,v)+.08)continue
      for(let j=1;j<path.length;j++){
        const [ax,az]=path[j-1],[bx,bz]=path[j]
        assert.ok(segmentDistance2(u,v,ax,az,bx,bz)>1.075**2,[seed,u,v].join(' '))
      }
    }
  }
})

const at=(x:number,t:number)=>({x:ox+x*south+t*east,z:oz-x*east+t*south})
test('У касс окна выходят на улицу, название станции обращено к путям',()=>{
  for(const [x,z,seed] of [[-3189.5,-9978.8,19442],[-3222.85,-9960.2,19443],[-3199.5,-10002.5,61045]]){
    const {plates}=model(x,z,seed)
    const cash=plates.find(p=>p.name.includes('ПРИГОРОДНЫЕ КАССЫ'))
    assert.ok(cash)
    if(seed===61045)continue
    const name=plates.find(p=>p.name.includes('ПЕТРОВСКО-РАЗУМОВСКОЕ'))
    assert.ok(name)
    const front=(p:Address)=>(-p.uz*south-p.ux*east)*(seed===19442?1:-1)
    assert.ok(front(cash)>.97&&front(name)<-.97)
  }
})

test('Переход у станции. Пять проёмов в перилах, два свободных подхода, три платформы',()=>{
  const d=decor(),b=new Batch(),far=new Batch(),plates:Address[]=[]
  const keys=new Set([-746.5,-663.5,-580.5].map(t=>{const p=at(0,t);return key(p.x,p.z)}))
  for(const k of keys){boarding(b,k,d,plates);boarding(far,k)}
  assert.equal(d.obstacles.length,11)
  assert.equal(plates.filter(p=>p.name.includes('ПЕТРОВСКО-РАЗУМОВСКОЕ')).length,8)
  assert.ok(far.index.length/3<1900&&far.size*3<b.size,String(far.index.length/3))
  const center=at(0,-727),top=ground(center.x,center.z)+8.53
  for(const g of [b,far]){
    assert.ok(g.level===null&&g.pos.every(Number.isFinite)&&g.normal.every(Number.isFinite))
    const ray=probe(g)
    try{
      for(const side of [-31,28.7,-8.26,4.3,11.71]){
        const s=Math.abs(side)>25?-1:1,dir=new Vector3(s*east,0,s*south)
        for(const offset of [-1.6,-.87,0,.87,1.6]){
          const p=at(side+offset,-727)
          assert.equal(!!ray.hit(p.x,p.z,top+1.16,dir,2.4),Math.abs(offset)>1.2)
        }
        const p=at(side,-727+s*(s<0?17.96:16.12)),foot=ray.hit(p.x,p.z,top+1)
        assert.ok(foot&&Math.abs(foot.point.y-ground(p.x,p.z)-(s<0?.04:1.134))<.21)
      }
      if(g===far)continue
      for(const [x,t] of [[-35,-752],[-35,-727],[-30,-695.5],[28.7,-747.35],[36,-747.35],[36,-691.1]]){
        const p=at(x,t),y=ground(p.x,p.z)
        assert.ok(free(d.obstacles,p.x,p.z,.6)&&!world.blocked(p.x,p.z,.6)&&clearOfRoads(roads,p.x,p.z,.6))
        const hit=ray.hit(p.x,p.z,y+.45)
        assert.ok(hit&&Math.abs(hit.point.y-y)<.05)
      }
      assert.ok(world.onPath(-3207.9,-10017.3)&&free(d.obstacles,-3207.9,-10017.3,1.06))
    }finally{ray.dispose()}
  }
})
