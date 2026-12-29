import test from 'node:test'
import assert from 'node:assert/strict'
import {Router,followRoute} from '../src/world/route'
import {idle} from '../src/game/physics'
import {ground} from '../src/world/relief'
import {segmentDistance2} from '../src/math'
import {grade} from '../src/world/grade'
import {tramHeight} from '../src/world/railway'
import {RAIL, TRAMLINE} from '../src/world/tiles'
import {track} from '../src/render/railway'
import {Batch} from '../src/render/batch'
import {roadSegment,type Decor} from '../src/render/streets'
import {fixture,roads as g,model} from './fixture'

const zagorod=[
  [23359,-1148.06,6500.30],[23360,-1154.65,6504.97],[23360,-1159.59,6508.47],
  [23360,-1164.10,6511.66],[23361,-1167.58,6514.13],[23361,-1172.83,6517.84]
]
const karier=[
  [30265,-1417.28,6125.50],[30265,-1422.08,6128.66],[30265,-1428.53,6132.89],
  [30266,-1438.29,6139.30],[30266,-1442.13,6141.83],[30267,-1446.12,6144.45],[30267,-1447.41,6145.29]
]
const intersections=[
  ...zagorod,...karier,
  [22800,-940.18,6754.97],[22803,-903.69,6685.53],[22803,-907.74,6693.28],
  [24944,-913.48,6680.36],[24944,-917.77,6688.27],[24947,-946.74,6741.88],
  [68790,-4117.59,-2629.07],[48339,-4519.87,-17603.62],[49366,-6067.44,-1067.02]
]
test('Выемку под железной дорогой не перекрывает ни насыпь, ни балка',()=>{
  for(const [id,x,z] of intersections){
    const p=g.nearest({x,z},1,j=>j===id)
    assert.ok(p&&p.y-1.42>5.5,[id,p?.y].join(' '))
    assert.ok(model.bed(x,z)>0)
  }
  for(const key of model.refinedTiles)assert.ok(Number.isInteger(key))
  assert.ok(model.refinedTiles.size>100)
})

test('На Малой окружной под Карьером семь линий, под Загородным шесть. Между пролётами нет горба',async()=>{
  const {world}=fixture()
  await world.load({x:-1300,z:6311},600)
  for(const rows of [zagorod,karier]){
    const tracks=new Set<number>()
    for(const [id,x,z] of rows){
      const road=g.nearest({x,z},.1,j=>j===id)
      assert.ok(road&&road.y-1.42>6.5)
      const local=world.at(x,z).filter(f=>f.kind===RAIL&&f.p.some((px,i,p)=>
        i>=2&&!(i%2)&&segmentDistance2(x,z,p[i-2],p[i-1],px,p[i+1])<.1**2))
      assert.equal(local.length,1,id+' '+x)
      tracks.add(local[0].seed)
    }
    assert.equal(tracks.size,rows.length)
  }
  // Ось главного пути между створами путепроводов проверяем по его вершинам.
  const path=[]
  for(let k=0;k<=24;k++){
    const t=k/24,x=-1417.28+262.63*t,z=6125.50+379.47*t
    for(const f of world.at(x,z)){
      if(f.kind!==RAIL||f.seed!==16572)continue
      for(let i=0;i<f.p.length;i+=2){
        const x=f.p[i],z=f.p[i+1]
        if(z>6125.5&&z<6505)path.push(ground(x,z))
      }
    }
  }
  assert.ok(path.length>0&&Math.max(...path)-Math.min(...path)<1)
})

test('У Загородного путепровода две независимые верхние дороги, свободный путь внизу',async()=>{
  const {world,hero}=fixture()
  await world.load({x:-1155,z:6506})
  const b=new Batch(),decor:Decor={props:[],cars:[],obstacles:[],plants:[],walks:[]}
  b.level=null
  for(let id=23359;id<=23362;id++)roadSegment(b,decor,g,world,id)
  const lines=world.at(-1155,6506)
  const bridge=lines.find(f=>f.kind===TRAMLINE&&f.seed===45384)
  assert.ok(bridge)
  const k=b.size
  track(b,bridge,true,g,world,decor)
  assert.ok(decor.obstacles.length>=6)
  for(const q of decor.obstacles)assert.ok(!world.onTrack(q.x,q.z,2,true))
  let heads=0
  for(let j=k;j<b.size;j++){
    const [x,y,z]=b.pos.slice(3*j,3*j+3)
    const h=y-ground(x,z)-tramHeight(x,z)
    if(Math.abs(h-.1)<.0001)heads++
  }
  assert.ok(heads>40)
  assert.equal(b.profile,undefined)
  // Без руления проезжаем прямо по обоим пролётам и под ними в обе стороны.
  const a=g.point(23359,0),c=g.point(23362,1),m=hero.motion
  for(const [x,z,u,v,side,lower] of [
    [a.x,a.z,c.x,c.z,3,0],[-1136.7,6477.3,-1206.3,6527.4,0,0],
    [-1182.2,6474.35,-1121,6542.3,0,1]
  ])for(const sign of [-1,1]){
    const len=Math.hypot(u-x,v-z),dx=(u-x)*sign/len,dz=(v-z)*sign/len
    const px=(sign>0?x:u)-dx*8-dz*side,pz=(sign>0?z:v)-dz*8+dx*side
    const start=side?g.nearest({x:px,z:pz},15)!.y:0
    m.snap({x:px,z:pz,heading:Math.atan2(dx,-dz),y:start+.09})
    let peak=0,previous=0,distance=0
    for(let i=0;i<1100&&distance<len+14;i++){
      hero.update(1/120,{...idle,gas:1},0,0,{parked:[],obstacles:decor.obstacles},[])
      distance=(m.x-px)*dx+(m.z-pz)*dz
      const y=ground(m.x,m.z)+m.y
      if(i)assert.ok(Math.abs(y-previous)<.07,[side,lower,sign,distance,y,previous].join(' '))
      previous=y
      peak=Math.max(peak,m.y)
    }
    assert.ok(distance>=len+14&&hero.damage===0)
    assert.ok(lower?peak<.1:peak>7.5)
  }
})

test('Навигатор и створы следуют настилу над выемками в обе стороны',()=>{
  const router=new Router(g)
  for(const [a,b] of [[25515,23354],[23354,25515],[68789,68791],[24943,24948]]){
    const route=router.navigate(g.point(a,.8),g.point(b,.4))
    assert.ok(route&&route.points.length>=4)
    for(const node of route.points){
      assert.ok(Math.abs(g.levelAt(node.edge,node.x,node.z)-node.y)<.001)
    }
    for(const {edge} of route.points.slice(2,-1)){
      for(const t of [.2,.45,.65,.9]){
        const position=g.point(edge,t)
        const error=followRoute(position,route,g)
        assert.ok(error<.01,[edge,t,error].join(' '))
      }
    }
  }
})

test('На спуске с трамвайного моста уклон берётся от своего настила',()=>{
  const len=Math.hypot(-69.6,50.1),ux=-69.6/len,uz=50.1/len
  for(const t of [.2,.45,.65,.82]){
    const x=-1136.7-69.6*t,z=6477.3+50.1*t
    const h=(d:number)=>ground(x+ux*d,z+uz*d)+tramHeight(x+ux*d,z+uz*d)
    const slope=grade(x,z,ux,uz,3,g,.09+tramHeight(x,z))
    assert.ok(Math.abs((h(1.5)-h(-1.5))/3-slope)<.00001)
    if(t===.65)assert.ok(Math.abs(slope)<.002,'Середина перелома профиля')
    else assert.equal(slope>0,t<.65)
  }
})

test('Съезды с путепроводов без ступенек под колёсами в обоих направлениях',()=>{
  // Обе полосы трамвая и боковые улицы, где соседняя ось ближе края настила.
  for(const [id,t,side] of [[25516,0,5.51],[145629,1,1.76],[145630,0,1.76],
      [0,0,1.67],[0,0,-1.67],[0,1,1.67],[0,1,-1.67]]){
    const h=id?g.heading(id):Math.atan2(-69.6,-50.1),ux=Math.sin(h),uz=-Math.cos(h)
    const center=id?g.point(id,t,side):{x:-1136.7-69.6*t-uz*side,z:6477.3+50.1*t+ux*side}
    for(const dir of [-1,1]){
      const {hero}=fixture(),m=hero.motion
      const x=center.x-ux*dir*10,z=center.z-uz*dir*10
      const start=id?g.nearest({x,z},20,undefined,0)!.y:tramHeight(x,z)
      m.snap({x,z,heading:h+(dir<0?Math.PI:0),y:start+.09})
      m.vx=ux*12*dir
      m.vz=uz*12*dir
      let last=0,slope=0,d=0
      for(let k=0;k<330&&d<20;k++){
        hero.update(1/120,idle,m.heading,0,{parked:[],obstacles:[]},[])
        d=((m.x-x)*ux+(m.z-z)*uz)*dir
        const height=ground(m.x,m.z)+m.y,tilt=grade(m.x,m.z,ux,uz,3,g,m.y)
        if(k>0){
          const tag=[id,t,side,dir,d].join(' ')
          assert.ok(Math.abs(height-last)<.018,'Высота '+tag)
          assert.ok(Math.abs(tilt-slope)<.013,'Уклон '+tag)
          if(id)assert.equal(hero.offRoad,false,tag)
        }
        last=height
        slope=tilt
      }
      assert.ok(d>=20)
    }
  }
})
