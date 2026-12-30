import assert from 'node:assert/strict'
import test from 'node:test'
import {gridKey} from '../src/math'
import {Batch} from '../src/render/batch'
import {deck,masts,stationMasts} from '../src/render/kanatchikovo-masts'
import {clearOfRoads,type Decor} from '../src/render/streets'
import {CELL} from '../src/world/roads'
import {city,roads} from './fixture'

test('Мачты у станции Канатчиково стоят в стороне от путей, домов и проезда',async()=>{
  const w=city()
  await w.load(masts[0],150)
  for(const p of masts){
    assert.ok(clearOfRoads(roads,p.x,p.z,1)&&!w.onTrack(p.x,p.z,1)&&!w.blocked(p.x,p.z,.4))
    const b=new Batch(),key=gridKey(Math.floor(p.x/CELL),Math.floor(p.z/CELL))
    const decor={plants:[{x:p.x+1,z:p.z,r:1,seed:1}],obstacles:[]} as unknown as Decor
    stationMasts(b,key,{decor})
    assert.ok(b.size&&b.pos.every(Number.isFinite)&&b.normal.every(Number.isFinite))
    assert.equal(decor.plants.length,0)
    assert.equal(decor.obstacles.filter(o=>o.x===p.x&&o.z===p.z).length,1)
    // Высота одна на обеих, громоотвод на 2,5 м выше площадки.
    let top=-Infinity
    for(let i=1;i<b.pos.length;i+=3)top=Math.max(top,b.pos[i])
    assert.ok(Math.abs(top-deck-2.5)<.1,String(top))
  }
  const b=new Batch(),decor={plants:[],obstacles:[]} as unknown as Decor
  stationMasts(b,0,{decor})
  assert.equal(b.size+decor.obstacles.length,0)
})
