import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {catalog,city} from './fixture'
import {gridKey,inside,segmentDistance2} from '../src/math'
import {PITCH,YARD} from '../src/world/tiles'
import {makePerson,posePerson,poseWaitingPerson} from '../src/models/street'
import {makeYardBall,poseYardBall} from '../src/models/yard-ball'
import {Batch} from '../src/render/batch'
import {miniField} from '../src/render/minifield'
import {localWalks,Residents} from '../src/render/residents'
import type {Decor,WalkerLine} from '../src/render/streets'
import type {Stage} from '../src/render/stage'

test('Дворовые маршруты и игра с мячом внутри площадок на выгруженном рельефе',async()=>{
  const world=city()
  await world.load({x:-2600,z:6710},2250)
  const rows=[0,0,0],goals=[],games:Float32Array[]=[]
  for(let i=-37;i<-8;i++)for(let j=35;j<72;j++)for(const f of world.owned(gridKey(i,j))){
    if(f.kind===PITCH&&f.style===2){
      const b=new Batch(),d:Decor={props:[],cars:[],obstacles:[],plants:[],walks:[]}
      if(!miniField(b,f,d))continue
      assert.equal(d.obstacles.length,2)
      assert.ok(b.pos.every(Number.isFinite)&&b.index.length<4000)
      for(const post of d.obstacles){
        assert.ok(inside(post.x,post.z,f.p),String(f.seed))
        assert.ok(!world.blocked(post.x,post.z,.42))
        goals.push(post)
      }
    }
    if(f.kind!==YARD||f.style<14||f.style>16)continue
    rows[f.style-14]++
    const [x,z,u,v]=f.p,len=Math.hypot(u-x,v-z)
    const game=f.style===16
    if(game)games.push(f.p)
    assert.ok(len>=(game?4.8:7.8)&&len<=(game?10.3:46.2))
    for(let k=0;k<=8;k++){
      const a=x+(u-x)*k/8,b=z+(v-z)*k/8
      const clearance=game?.64:f.style===15?.67:.23
      assert.ok(!world.blocked(a,b,clearance),'Стена на линии '+f.seed)
      assert.ok(!world.onPath(a,b,clearance,true),'Проезд на линии '+f.seed)
      if(!game)continue
      assert.ok(!world.onPath(a,b,.12),'Дорожка на поле '+f.seed)
      for(const s of [-1,1]){
        assert.ok(world.has(a+s*.82,b,PITCH)&&world.has(a,b+s*.82,PITCH),'Граница поля '+f.seed)
      }
    }
  }
  assert.ok(rows[0]>=1350&&rows[1]>=490)
  const district=catalog.layers.grounds.academic
  assert.deepEqual(rows,[district.yard_walks,district.yard_pairs,district.yard_ball])
  assert.ok(rows[2]>=32)
  assert.equal(goals.length,34)
  for(const g of goals)for(const [x,z,u,v] of games){
    assert.ok(segmentDistance2(g.x,g.z,x,z,u,v)>2.35**2)
  }
})

test('Удар и остановка мяча на продольном и боковом уклонах. Повторный кадр совпадает',()=>{
  const pair=makeYardBall(2),copy=makeYardBall(2)
  assert.equal((pair.children[2] as T.Mesh).geometry,(copy.children[2] as T.Mesh).geometry)
  const [left,right,ball]=pair.children
  const level=(x:number,z:number)=>.12*x-.064*z+1.9
  let lo=Infinity,hi=-Infinity,previous=0
  for(let i=0;i<360;i++){
    poseYardBall(pair,i/60,4,level)
    const {x,y,z}=ball.position
    assert.ok(Math.abs(y-level(x,z)-.105)<1e-6)
    assert.ok(Math.abs(ball.rotation.z*.105+x)<1e-6)
    if(i)assert.ok(Math.abs(previous-x)<.11)
    assert.ok(left.position.x<x&&x<right.position.x)
    lo=Math.min(lo,x);hi=Math.max(hi,x);previous=x
  }
  assert.ok(lo< -3.64&&hi>3.64)
  for(const obj of [pair,copy]){
    poseYardBall(obj,1.71,4,level)
    obj.updateMatrixWorld()
  }
  const bones=(child:T.Object3D)=>(child.children[0] as T.SkinnedMesh).skeleton.bones
  for(let k=0;k<2;k++)for(const [i,b] of bones(pair.children[k]).entries()){
    assert.ok(b.matrixWorld.elements.every(Number.isFinite))
    assert.deepEqual(b.matrixWorld.elements,bones(copy.children[k])[i].matrixWorld.elements)
  }
})

test('Пешеходы обходят припаркованную машину. Ограничения видимости и повторное использование моделей',()=>{
  const line=(i:number,kind:WalkerLine['kind']):WalkerLine=>({a:{x:1,z:i},b:{x:11,z:i},phase:.58,style:3,kind})
  const lines=[line(3,'pair'),line(7,'walk'),line(16,'game'),line(164,'walk')]
  const at={x:0,z:0}
  localWalks(lines,at,[{x:3,z:3,key:'1',color:0,heading:0,kind:'classic',y:0}],[],[])
  assert.deepEqual(lines.map(f=>f.kind),['walk','game'])
  const walkers=Array.from({length:24},(_,i)=>line(i,'pair'))
  walkers.push(line(42,'game'),line(46,'game'))
  const s={city:{walkers},night:0,rain:0,playtime:true,lowDetail:true,scene:new T.Scene()}
  const pool=new Residents()
  const run=()=>{
    pool.update(s as unknown as Stage,at,2.1,{add(){}})
    const active=s.scene.children.filter(c=>c.visible)
    return [active.filter(g=>g.name!=='yard-ball').length,active.filter(g=>g.name==='yard-ball').length]
  }
  assert.deepEqual(run(),[17,1])
  s.lowDetail=false
  assert.deepEqual(run(),[31,2])
  const total=s.scene.children.length
  s.playtime=false
  assert.deepEqual(run(),[31,0])
  s.night=1
  assert.deepEqual(run(),[0,0])
  s.night=0;s.playtime=true
  assert.deepEqual(run(),[31,2])
  assert.equal(s.scene.children.length,total)
})

test('Пассажиры на остановке стоят на месте, смотрят по сторонам и возвращаются к обычной походке',()=>{
  const rig=(body:T.Group)=>(body.children[0] as T.SkinnedMesh).skeleton.bones
  const pose=(body:T.Group)=>{
    body.updateMatrixWorld(true)
    return rig(body).map(j=>j.matrixWorld.toArray())
  }
  for(const style of [1,2,4,7]){
    const body=makePerson(style),fresh=makePerson(style)
    const phase=.137*style
    poseWaitingPerson(body,0,phase)
    const start=pose(body)
    let turn=0,glance=0
    for(let i=1;i<=35*12;i++){
      poseWaitingPerson(body,i/12,phase)
      body.updateMatrixWorld(true)
      const bones=rig(body)
      turn=Math.max(turn,Math.abs(bones[2].rotation.y))
      glance=Math.max(glance,bones[11].rotation.x)
      for(const foot of [7,8]){
        const m=bones[foot].matrixWorld.elements
        for(let k=0;k<16;k++)assert.ok(Math.abs(m[k]-start[foot][k])<1e-6)
      }
    }
    assert.ok(turn>.48&&glance>1.3)
    poseWaitingPerson(body,2.5,0)
    posePerson(body,1.77,1.28)
    posePerson(fresh,1.77,1.28)
    assert.deepEqual(pose(body),pose(fresh))
    poseWaitingPerson(body,2.5,.2)
    poseWaitingPerson(fresh,2.5,.57)
    assert.notDeepEqual(pose(body)[2],pose(fresh)[2])
  }
})
