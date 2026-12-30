import test from 'node:test'
import assert from 'node:assert/strict'
import {bytes,city,json} from './fixture.ts'
import {gridKey} from '../src/math.ts'
import {AddressBook} from '../src/world/addresses.ts'
import {Panorama,X0,Z0} from '../src/world/panorama.ts'
import {HOUSE} from '../src/world/tiles.ts'
import {HAS_HEIGHT} from '../src/world/houses.ts'

test('Симоновский Вал. Четыре девятиэтажки в адресах, квартале, карте и на горизонте',async()=>{
  const world=city(),map=world.forMap(),near={x:2630,z:2790}
  const book=new AddressBook(json('map/addresses.bin'))
  const archive=bytes('map/distant-archive.bin')
  const original=Buffer.from(archive)
  const distant=new Panorama(bytes('map/distant-ground.bin'),archive)
  const rows=distant.houses.get(gridKey(5,5))![0]
  await Promise.all([world.load(near,240),map.load(near,240)])
  for(const [no,way,year] of [[8,23372124,1963],[10,23371943,1964],[12,23371929,1964],[14,23372073,1965]]){
    const a=book.exact('Симоновский Вал '+no,near)!
    assert.deepEqual([a.no,a.levels,a.year,a.height,a.flags&HAS_HEIGHT],[String(no),9,year,0,0])
    for(const w of [world,map]){
      const matches=w.at(a.x,a.z).filter(f=>f.kind===HOUSE&&f.seed===(way&65535)&&f.house?.no===a.no)
      assert.equal(matches.length,1,a.no)
      const f=matches[0]
      assert.deepEqual([f.house?.levels,f.height,f.house!.flags&HAS_HEIGHT],[9,27.5,0])
    }
    const heights=[]
    for(let i=0;i<rows.length;i+=8){
      const x=X0+rows[i]+256*rows[i+1],z=Z0+rows[i+2]+256*rows[i+3]
      if(Math.hypot(a.x-x,a.z-z)<2)heights.push(rows[i+6])
    }
    assert.deepEqual(heights,[28],a.no)
  }
  assert.ok(original.equals(archive))
})
