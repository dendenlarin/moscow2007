import assert from 'node:assert/strict'
import {city,json,roads} from '../fixture'
import {area} from '../../src/math'
import {collideBox,collidePolygon} from '../../src/game/physics'
import {AddressBook,approach} from '../../src/world/addresses'
import {ground} from '../../src/world/relief'
import {HOUSE,type CityData,type Feature} from '../../src/world/tiles'
import {Batch,METAL} from '../../src/render/batch'
import {building,farBuilding} from '../../src/render/buildings'
import {facadeView,wallDistance} from '../../src/render/facade-view'
import type {Address} from '../../src/render/plates'
import type {Decor} from '../../src/render/streets'
import {garden} from '../../src/render/yards'

// Проверяем реальную связку поиска, уровня карты и физики. Не подменяем
// адрес найденным по короткому ключу зданием.
export async function inspectHome(no:string,street='1-я Дубровская улица'){
  const w=city(),map=w.forMap(),book=new AddressBook(json('map/addresses.bin'))
  const h=book.exact(street+', дом '+no,{x:0,z:0})
  assert.ok(h)
  const dest=approach(roads,h)
  assert.ok(dest)
  await Promise.all([w.load(h,157),map.load(h,157)])
  const find=(world:CityData)=>{
    const rows=world.at(h.x,h.z).filter(f=>f.kind===HOUSE&&f.house?.street===street&&f.house.no===no)
    assert.equal(rows.length,1)
    return rows[0]
  }
  const f=find(w),t=find(map)
  assert.deepEqual(t.p,f.p)
  assert.deepEqual(t.entrances,f.entrances)
  assert.equal(f.house!.year,h.year)
  assert.equal(f.house!.levels,h.levels)
  assert.equal(f.house!.entranceCount,h.entranceCount)
  assert.ok(!w.blocked(dest.target.x,dest.target.z,.8))
  const near=new Batch(),far=new Batch(),yard=new Batch(),plates:Address[]=[]
  const decor:Decor={props:[],obstacles:[],plants:[],walks:[],cars:[]}
  building(near,f,roads,plates,w)
  farBuilding(far,f,w)
  garden(yard,decor,roads,w,f)
  const view=facadeView(w,dest.target,h,decor.plants)
  assert.ok(view)
  const {x,z,cx,cz,y}=view,len=Math.hypot(cx-x,cz-z)
  assert.ok(len>12&&!w.blocked(cx,cz,1))
  assert.ok(wallDistance(w,{x:cx,z:cz},y,(cx-x)/len,(cz-z)/len,len)>len-.15)
  return {book,h,w,map,f,near,far,yard,plates,decor,view,dest}
}

// Полигональный контакт и препятствия декора проверяются вдоль всего пути.
// Контрольные точки не создают новую линию в сети или покрытие двора.
export function pass(w:CityData,d:Decor,r:number,route:number[][]){
  for(let k=1;k<route.length;k++){
    const [a,b]=route[k-1],[u,v]=route[k],len=Math.hypot(u-a,v-b),n=Math.ceil(len/.25)
    let last=ground(a,b)
    for(let i=0;i<=n;i++){
      const x=a+(u-a)*i/n,z=b+(v-b)*i/n,y=ground(x,z)
      const msg=x.toFixed(2)+', '+z.toFixed(2)
      const contact={push(){assert.fail('Преграда на маршруте '+msg)}}
      for(const f of w.at(x,z))if(f.kind===HOUSE)collidePolygon(contact,x,z,r,f.p,f.holes)
      for(const ob of d.obstacles)collideBox(contact,x,z,r,ob)
      for(const p of d.plants)assert.ok(Math.hypot(p.x-x,p.z-z)>r+.26,msg)
      assert.ok(!w.blocked(x,z,r)&&Math.abs(y-last)<.105*len/n,msg)
      last=y
    }
  }
}

export function intact(b:Batch,budget:number){
  assert.ok(b.size>0&&b.size<=budget,String(b.size))
  assert.ok(b.pos.every(Number.isFinite)&&b.normal.every(Number.isFinite))
  const faces=new Set<string>()
  for(let k=0;k<b.index.length;k+=3){
    const p=b.index.slice(k,k+3).map(i=>b.pos.slice(3*i,3*i+3))
    const [a,c,d]=p
    const [x,y,z]=c.map((v,i)=>v-a[i]),[u,v,w]=d.map((v,i)=>v-a[i])
    assert.ok(Math.hypot(y*w-z*v,z*u-x*w,x*v-y*u)>1e-8)
    const key=p.map(pt=>pt.map(n=>n.toFixed(5)).join()).sort().join('/')
    assert.ok(!faces.has(key),'Повтор грани '+key)
    faces.add(key)
  }
}

export function slopes(b:Batch,f:Feature){
  const mesh:number[][]=[]
  let covered=0
  for(let k=0;k<b.index.length;k+=3)if(b.tile[b.index[k]]===METAL){
    const [a,c,d]=b.index.slice(k,k+3).map(i=>b.pos.slice(3*i,3*i+3))
    const s=(c[2]-a[2])*(d[0]-a[0])-(c[0]-a[0])*(d[2]-a[2])
    assert.ok(s>0)
    covered+=s/2
    mesh.push([...a,...c,...d])
  }
  assert.ok(Math.abs(covered-Math.abs(area(f.p)))<.02)
  return mesh
}
