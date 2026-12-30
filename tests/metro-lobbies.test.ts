import test from 'node:test'
import assert from 'node:assert/strict'
import {createMetro,metroPoint,type MetroStation} from '../src/world/metro.ts'
import {Batch,LIT,PLAIN} from '../src/render/batch.ts'
import {lobbyFurniture,lobbyRoom,lobbyWall} from '../src/render/metro-lobbies.ts'

const ids=['tretyakovskaya','oktyabrskaya','shabolovskaya','leninsky','akademicheskaya','profsoyuznaya',
  'cheryomushki','kaluzhskaya','belyaevo','konkovo','teplystan','yasenevo','novoyasenevskaya']
const metro=createMetro((x,z)=>12+.0007*x+.0015*z)
const stations=ids.map(id=>metro.stations.find(s=>s.id===id)!)
type Sign=Parameters<Parameters<typeof lobbyRoom>[1]['put']>
const quiet={put(){}}
const eps=1e-6
const inside=(v:number,a:number,d:number)=>v>=Math.min(a,d)-eps&&v<=Math.max(a,d)+eps

function check(b:Batch){
  assert.ok(b.size>0&&b.pos.length===3*b.size)
  assert.ok(b.pos.every(Number.isFinite)&&b.color.every(Number.isFinite))
  assert.ok(b.tile.every(t=>t===PLAIN||t===LIT))
  assert.ok(b.index.every(i=>i>=0&&i<b.size))
  for(let i=0;i<b.normal.length;i+=3)
    assert.ok(Math.hypot(b.normal[i],b.normal[i+1],b.normal[i+2])>.99)
}

test('22 кассы и 132 тумбы с обеих сторон линии остаются в габаритах блоков',()=>{
  let gates=0,tickets=0
  for(const s of stations)for(const o of s.blocks){
    const {x,y,z,w,d}=o
    if(o.kind==='gate')gates++
    if(o.kind==='ticket')tickets++
    for(const low of [false,true]){
      const b=new Batch(),labels:Sign[]=[]
      lobbyFurniture(b,{put(...args){labels.push(args)}},s,o,low)
      if(o.kind==='bench'||o.kind==='column'){
        assert.equal(b.size,0)
        continue
      }
      check(b)
      for(let i=0;i<b.pos.length;i+=3){
        assert.ok(inside(b.pos[i],x-w/2,x+w/2)&&inside(b.pos[i+2],z-d/2,z+d/2),s.name)
        assert.ok(inside(b.pos[i+1],y,y+(o.kind==='gate'?1.04:2.86)),s.name)
      }
      if(o.kind==='gate'){
        assert.ok(b.size<=180&&b.tile.includes(LIT))
        assert.equal(labels.length,0)
      }else{
        assert.equal(labels.length,3)
        for(const [u,v,t,a,width,h,text] of labels){
          assert.equal(text,'КАССА')
          assert.ok(v>y+2.3&&v+h<y+2.8)
          assert.ok(Math.abs(u-x)+Math.abs(Math.cos(a))*width/2<=w/2+eps)
          assert.ok(Math.abs(t-z)+Math.abs(Math.sin(a))*width/2<=d/2+eps)
        }
        assert.ok(Math.cos(labels[0][3])*z<0)
      }
    }
  }
  assert.deepEqual([tickets,gates],[22,132])
})

test('У облицовки есть непрозрачная опора, у сквозных выходов и лестниц нет новых плоскостей',()=>{
  for(const s of stations)for(const low of [false,true]){
    const before=JSON.stringify(s)
    let halls=0,panels=0,vertices=0
    for(const w of s.walls){
      const b=new Batch(),ok=lobbyWall(b,s,w,low)
      if(!ok){assert.equal(b.size,0);continue}
      const {a,b:d}=w
      assert.ok(!w.glass&&a.y===d.y&&s.rooms.some(q=>q.zone==='lobby'&&q.a.y===a.y))
      check(b)
      vertices+=b.size
      if(!low&&b.tile.includes(LIT)&&b.pos.some((v,i)=>i%3===1&&Math.abs(v-a.y-1.445)<eps))panels++
      for(let i=0;i<b.pos.length;i+=3){
        const x=b.pos[i],y=b.pos[i+1],z=b.pos[i+2]
        assert.ok(inside(y,a.y,a.y+w.height))
        if(a.z===d.z)assert.ok(inside(x,a.x,d.x)&&Math.abs(z-a.z)<.11,s.name)
        else assert.ok(inside(z,a.z,d.z)&&Math.abs(x-a.x)<.11,s.name)
      }
    }
    for(const r of s.rooms){
      const b=new Batch(),ok=lobbyRoom(b,quiet,s,r,low)
      if(r.zone==='lobby'){halls++;assert.ok(ok,s.name)}
      if(r.zone==='stairs'||r.zone==='platform'||'profile' in r||r.a.x!==r.b.x||r.a.y!==r.b.y)
        assert.equal(ok,false)
      if(!ok){assert.equal(b.size,0);continue}
      check(b)
      vertices+=b.size
      assert.ok(b.tile.includes(LIT))
      const {a,b:d,half,height}=r
      for(let i=0;i<b.pos.length;i+=3){
        const x=b.pos[i],dy=b.pos[i+1]-a.y,z=b.pos[i+2]
        assert.ok(inside(x,a.x-half,a.x+half)&&inside(z,a.z,d.z)&&inside(dy,0,height),s.name)
        // В ростовом габарите допустимы только плоские указатели у стены.
        if(dy>.02&&dy<2.32){
          assert.ok(s.walls.some(w=>!w.glass&&w.a.y===a.y&&w.a.z===w.b.z&&
            Math.abs(w.a.z-z)<.03&&inside(x,w.a.x,w.b.x)),s.name)
        }
      }
    }
    if(!low)assert.equal(panels,halls,s.name)
    assert.ok(vertices<(low?3000:7200),s.name+' '+vertices)
    assert.equal(JSON.stringify(s),before)
  }
})

test('Пять проходов в каждом ряду, вывеска стоит над тумбами и использует три прежние строки плюс имя с платформы',()=>{
  let paths=0
  for(const s of stations){
    const labels:Sign[]=[],signs={put(...args:Sign){labels.push(args)}}
    const b=new Batch()
    for(const o of s.blocks)lobbyFurniture(b,signs,s,o,false)
    for(const r of s.rooms)lobbyRoom(b,signs,s,r,false)
    const keys=new Set(labels.map(([,,,,,,text,bg='#193d5e',ink='#fffde9'])=>text+bg+ink))
    const color=s.id==='tretyakovskaya'?'#e8e2d6#352d2b':
      s.id==='konkovo'?'#bcbdb3#262b29':s.id==='novoyasenevskaya'?'#be9078#402c26':
      s.id==='shabolovskaya'||s.id==='oktyabrskaya'?'#263039#fffde9':'#2d363d#fffde9'
    assert.deepEqual(keys,new Set(['К ПОЕЗДАМ  ↓#193d5e#fffde9','ВЫХОД В ГОРОД  ↑#193d5e#fffde9',
      'КАССА#f3e5c4#9d2c28',s.name.toUpperCase()+color]),s.name)
    for(const r of s.rooms.filter(r=>r.zone==='lobby')){
      const row=s.blocks.filter(o=>o.kind==='gate'&&o.y===r.a.y&&inside(o.z,r.a.z,r.b.z)).sort((a,d)=>a.x-d.x)
      assert.equal(row.length,6)
      const {z,y}=row[0]
      for(const [text,dir] of [['К ПОЕЗДАМ  ↓',1],['ВЫХОД В ГОРОД  ↑',-1]] as const){
        const face=labels.find(p=>p[6]===text&&Math.abs(p[2]-z)<.1)!
        assert.ok(face&&face[1]>=y+2.35&&face[1]+face[5]<y+r.height)
        assert.ok((face[2]-z)*z*dir>0&&Math.cos(face[3])*z*dir>0)
      }
      for(let i=1;i<row.length;i++){
        const x=(row[i-1].x+row[i].x)/2
        for(const dz of [-.85,0,.85]){
          const p=metroPoint(s,x,z+dz)
          assert.equal(metro.floor(p.x,p.z,y)?.zone,'lobby',s.name)
        }
        paths++
      }
    }
  }
  assert.equal(paths,110)
})

test('У тринадцати станций разные объёмы и свет даже в одинаковом помещении без учёта цвета',()=>{
  const forms=new Set<string>()
  for(const s of stations){
    const b=new Batch(),r={zone:'lobby' as const,a:{x:0,y:8,z:86},b:{x:0,y:8,z:100},height:3.28,half:3.68}
    const model:MetroStation={...s,rooms:[r],walls:[],blocks:[{kind:'gate',x:.68,y:8,z:96,w:.33,d:1.04}]}
    assert.ok(lobbyRoom(b,quiet,model,r,false))
    forms.add(JSON.stringify(b.pos))
  }
  assert.equal(forms.size,13)
})

test('Другая линия сохраняет свои стены и комнаты и получает простую мебель',()=>{
  const s={...stations[4],id:'unknown'} as unknown as MetroStation
  const b=new Batch()
  for(const r of s.rooms)assert.equal(lobbyRoom(b,quiet,s,r,false),false)
  for(const w of s.walls)assert.equal(lobbyWall(b,s,w,false),false)
  assert.equal(b.size,0)
  for(const o of s.blocks)lobbyFurniture(b,quiet,s,o,false)
  check(b)
})
