import test from 'node:test'
import assert from 'node:assert/strict'
import {fixture,model,roads as g} from './fixture'
import {parapet,IRON,OPEN,ROSE} from '../src/world/quays'
import {BRIDGE,roadClass,TUNNEL} from '../src/world/roads'
import {drivingOffset} from '../src/world/route'
import {Batch} from '../src/render/batch'
import {embankment} from '../src/render/quays'
import {idle} from '../src/game/physics'
import {distance} from '../src/math'
import {probeHeight} from '../src/ui/topography'
import {WATER} from '../src/world/tiles'

const empty={parked:[],obstacles:[]}

test('Внешние полосы набережных и проезды под низкими ограждениями свободны',()=>{
  let n=0
  for(let i=0;i<g.a.length;i++){
    const attr=g.attr[i]
    if(roadClass(attr)>7||attr&TUNNEL||Math.hypot(g.x[g.a[i]],g.z[g.a[i]])>9200||
      !(attr&BRIDGE)&&!g.name(i).includes('набережная'))continue
    for(const dir of [1,-1]){
      const amount=drivingOffset(g,i)
      if(!amount&&dir<0)continue
      const length=Math.ceil(g.len[i]/2)
      for(let k=0;k<=length;k++){
        const p=g.point(i,k/length,amount*dir)
        if(Math.abs(p.y)>1.94)continue
        const hit=parapet(p.x,p.z,.97)
        if(hit)assert.fail(JSON.stringify([i,g.name(i),p,hit]))
        n++
      }
    }
  }
  assert.ok(n>40000)
})

test('Удар о серую, чугунную и розовую ограду не переносит машину или пешехода в реку',()=>{
  const {world,hero}=fixture()
  for(const style of [1,ROSE,IRON]){
    const b=new Batch()
    let hit=false
    for(const [i,j,level,,edges,types] of model.banks.values()){
      if(!types||hit)continue
      for(let k=0;k<types.length;k++){
        if(types[k]!==style)continue
        const ax=i*128+.1*edges[k*4],az=j*128+.1*edges[k*4+1]
        const bx=i*128+.1*edges[k*4+2],bz=j*128+.1*edges[k*4+3]
        const l=Math.hypot(bx-ax,bz-az)
        if(l<19)continue
        const x=(ax+bx)/2,z=(az+bz)/2,u=(az-bz)/l,v=(bx-ax)/l
        const pt={x:x-6*u,z:z-6*v}
        const p=g.nearest(pt,25)
        if(!p||g.raised(p.id)||g.attr[p.id]&BRIDGE)continue
        if(!world.has(x+u,z+v,WATER)||world.has(x-u,z-v,WATER))continue
        assert.ok(Math.abs(probeHeight(x+u,z+v)-120.2)<.01)
        assert.ok(probeHeight(x-u,z-v)>122)
        for(const walking of [false,true]){
          hero.teleport(p)
          const m=hero.motion,dir=Math.atan2(u,-v)
          hero.walking=walking
          m.snap({...pt,heading:dir,y:.09})
          m.vx=u*29;m.vz=v*29
          let impulse=0
          for(let t=0;t<165;t++){
            hero.update(1/120,{...idle,gas:1},dir,.73,empty,[])
            impulse=Math.max(m.lastImpact,impulse)
          }
          assert.ok(!world.has(m.x,m.z,WATER))
          assert.equal(hero.walking,walking)
          assert.ok(impulse>(walking?.2:10),style+' '+walking+' '+JSON.stringify([pt,m,impulse]))
          assert.ok(distance(m,{x,z})<6)
        }
        for(const close of [false,true]){
          embankment(b,ax,az,bx,bz,level*.1-150,style,close)
          assert.equal(b.level,null)
          assert.ok(b.pos.every(Number.isFinite)&&b.pos.length>80)
        }
        hit=true
        break
      }
    }
    assert.ok(hit,'Профиль '+style)
  }
})

test('Шов береговой ячейки держит игрока, низкий пролёт открыт с обоих торцов',()=>{
  let verified=0,open=0
  for(const [i,j,,,edges,types] of model.banks.values())if(types){
    for(let k=0;k<types.length;k++){
      if(types[k]===OPEN){open++;continue}
      if(!types[k])continue
      const x=edges[4*k],z=edges[4*k+1]
      if(x%1280&&z%1280)continue
      for(const s of [-1,1])assert.ok(parapet(x*.1+i*128+s*.21,z*.1+j*128+s*.21,.31))
      verified++
    }
  }
  assert.ok(verified>320&&open>6)
  const {hero}=fixture()
  for(const id of [115858,115859,115860,115861,115862,115863]){
    hero.teleport(g.point(id,.5))
    const start={x:hero.motion.x,z:hero.motion.z}
    for(let t=0;t<12;t++)hero.update(1/120,idle,hero.motion.heading,0,empty,[])
    assert.ok(distance(start,hero.motion)<.04)
  }
})
