import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {bytes,city,json} from './fixture.ts'
import {gridKey} from '../src/math.ts'
import {AddressBook,evidence} from '../src/world/addresses.ts'
import {HOUSE} from '../src/world/tiles.ts'
import {HAS_HEIGHT,PLAN_2012,outlineYear,type Housing} from '../src/world/houses.ts'
import {Panorama,SIDE,X0,Z0} from '../src/world/panorama.ts'

test('Этажи двух планов совпадают по полному номеру OSM и исходному контуру',()=>{
  const ways=new Map<number,number>()
  for(const row of readFileSync('scripts/levels-2012.csv','utf8').trim().split('\n').slice(1)){
    const [way,v09,day09,old,v12,day12,levels]=row.split(',')
    assert.ok(+way>0&&!ways.has(+way)&&+v12>+v09&&+v09>0,row)
    assert.ok(day09<='2009-12-30'&&day09<=day12&&day12<='2012-12-31',row)
    assert.ok(+levels>0&&+levels<125&&(!old||old===levels),row)
    ways.set(+way,+levels)
  }
  const sources:Record<string,number[][]>=json('map/house-sources.bin')
  for(const [file,refs] of Object.entries(sources)){
    const chosen=refs.filter(([layer,,way])=>layer===0&&ways.has(way))
    if(!chosen.length)continue
    const archive=json('map/archive/'+file+'.bin')
    const data:Housing=json('map/housing/'+file+'.bin')
    for(const [,index,way] of chosen){
      const f=data[1].find(([layer,i])=>!layer&&i===index)
      assert.ok(f&&f.length!==3,String(way))
      assert.equal(archive[index][0],HOUSE)
      assert.equal(archive[index][3],way&65535)
      assert.equal(f[2],way&65535)
      assert.equal(f[5],ways.get(way))
      assert.equal(outlineYear(f[7]),2009)
      assert.equal(f[7]&(PLAN_2012|HAS_HEIGHT),PLAN_2012)
      ways.delete(way)
    }
  }
  assert.deepEqual([...ways.keys()],[])
})

test('У Боровского шоссе дома 32, 34 и 36 видны в поиске, квартале и на горизонте как семнадцатиэтажные',async()=>{
  const world=city(),map=world.forMap(),near={x:-16735,z:12190}
  const book=new AddressBook(json('map/addresses.bin'))
  const far=new Panorama(bytes('map/distant-ground.bin'),bytes('map/distant-archive.bin'))
  await Promise.all([world.load(near,240),map.load(near,240)])
  for(const no of [32,34,36]){
    const a=book.exact('Боровское шоссе '+no,near)!
    assert.equal(a.levels,17)
    assert.equal(a.height,0)
    assert.match(evidence(a).note,/Этажность по карте 2012/)
    for(const w of [world,map]){
      const f=w.at(a.x,a.z).find(f=>f.kind===HOUSE&&f.house?.street===a.street&&f.house.no===a.no)!
      assert.equal(f.house!.levels,a.levels)
      assert.ok(Math.abs(f.height-51.2)<.01)
      const block=far.houses.get(gridKey(Math.floor(f.x/SIDE),Math.floor(f.z/SIDE)))![0]
      const heights=[]
      for(let i=0;i<block.length;i+=8){
        const x=X0+block[i]+256*block[i+1],z=Z0+block[i+2]+256*block[i+3]
        if(Math.hypot(f.x-x,f.z-z)<3)heights.push(block[i+6])
      }
      assert.deepEqual(heights,[Math.round(f.height)])
    }
  }
})
