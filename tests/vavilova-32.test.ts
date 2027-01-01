import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads} from './fixture.ts'
import {Batch} from '../src/render/batch.ts'
import {building,farBuilding} from '../src/render/buildings.ts'
import type {Address} from '../src/render/plates.ts'
import {institute,isInstitute} from '../src/render/vavilova-32.ts'
import {ground} from '../src/world/relief.ts'
import {clearOfRoads} from '../src/render/streets.ts'
import {HOUSE} from '../src/world/tiles.ts'

test('Институт с колоннадой на Вавилова, 32',async()=>{
  const world=city()
  await world.load({x:-3010,z:5720},150)
  const f=world.at(-3030,5760).find(t=>t.kind===HOUSE&&isInstitute(t))
  assert.ok(f)
  const near=new Batch(),far=new Batch(),plates:Address[]=[]
  building(near,f,roads,plates,world)
  farBuilding(far,f,world)
  for(const b of [near,far])assert.ok(b.level===null&&b.size&&b.pos.every(Number.isFinite))
  assert.ok(near.index.length<16000*3&&far.index.length<1000*3)

  // Конёк фронтона выше прежних 18,6 м, вблизи и вдали он одинаков.
  const front=[(f.p[0]+f.p[14])/2,(f.p[1]+f.p[15])/2],street=ground(front[0],front[1])
  const top=(b:Batch)=>b.pos.reduce((m,y,i)=>i%3===1?Math.max(m,y):m,-Infinity)
  assert.ok(top(near)-street>33&&top(near)-street<37)
  assert.ok(Math.abs(top(near)-top(far))<.5)

  // Крыльцо и ордер не выходят на улицу, тротуар и дорожки.
  const w=Math.hypot(f.p[14]-f.p[0],f.p[15]-f.p[1]),u=[(f.p[14]-f.p[0])/w,(f.p[15]-f.p[1])/w]
  let reach=0
  for(let i=0;i<near.pos.length;i+=3){
    const x=near.pos[i]-front[0],z=near.pos[i+2]-front[1]
    const d=x*-u[1]+z*u[0]
    assert.ok(Math.abs(x*u[0]+z*u[1])<w/2+2)
    if(d>.1){
      reach=Math.max(reach,d)
      if(i%30===0)assert.ok(clearOfRoads(roads,near.pos[i],near.pos[i+2],.5))
    }
  }
  assert.ok(reach<6)
  for(const s of [-8,0,8]){
    const x=front[0]+u[0]*s-u[1]*5,z=front[1]+u[1]*s+u[0]*5
    assert.ok(!world.onPath(x,z)&&!world.onTrack(x,z)&&!world.blocked(x,z,.3))
  }

  // Прочитанные надписи и номер. Цитаты на досках не воспроизводим.
  const words=plates.map(p=>p.name.split('|')[3])
  for(const t of ['ИНСТИТУТ','ГОРНОГО','ДЕЛА','АКАДЕМИИ','НАУК','1951','1954','ЛОМОНОСОВ','КАРПИНСКИЙ','БОКИЙ','32'])assert.ok(words.includes(t),t)
  assert.ok(plates.every(p=>p.y>street&&p.y<street+35))

  // Чужой дом с похожими данными остаётся обычным.
  const other=new Batch()
  assert.equal(institute(other,{...f,seed:21798}),false)
  assert.equal(institute(other,{...f,house:{...f.house!,no:'30'}}),false)
  assert.equal(other.size,0)
})
