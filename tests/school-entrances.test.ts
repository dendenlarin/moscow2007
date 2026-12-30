import test from 'node:test'
import assert from 'node:assert/strict'
import {city,roads} from './fixture'
import {gridKey,inside} from '../src/math'
import {EDUCATION} from '../src/world/houses'
import {ground} from '../src/world/relief'
import {CHUNK,CityData,HOUSE,LOT,PATH,PAVING,PITCH,YARD} from '../src/world/tiles'
import {Batch,SLABS} from '../src/render/batch'
import {building,farBuilding} from '../src/render/buildings'
import type {Address} from '../src/render/plates'
import {school} from '../src/render/schools'

test('Академический — под всей шириной нижней ступени есть покрытие на рельефе',async()=>{
  const world=city()
  await world.load({x:-2600,z:6710},2250)
  let count=0,doors=0,joined=0,kotlovka=0
  for(let i=-34;i<=-9;i++)for(let j=37;j<=67;j++)for(const f of world.owned(gridKey(i,j))){
    if(f.kind!==HOUSE||!f.house||!(f.house.flags&EDUCATION))continue
    if(f.house.no==='20А'&&Math.hypot(f.x+1445.15,f.z-7545.05)<.04)kotlovka++
    else count++
    const far=new Batch()
    farBuilding(far,f,world)
    assert.ok(!far.tile.includes(SLABS))
    // Проверяем каждое крыльцо по отдельности, в том числе три
    // нанесённых на карту входа в корпус 14А.
    const n=f.entrances?.length??2
    for(let i=0;i<n;i+=2){
      const b=new Batch(),plates:Address[]=[]
      building(b,{...f,entrances:f.entrances?.slice(i,i+2)},roads,plates,world)
      assert.equal(b.level,null)
      const paving:number[][]=[]
      let touches=false
      for(let k=0;k<b.index.length;k+=3){
        if(b.tile[b.index[k]]!==SLABS)continue
        const triangle=[]
        for(const index of b.index.slice(k,k+3)){
          const [x,y,z]=b.pos.slice(index*3,index*3+3)
          const h=y-ground(x,z)
          assert.ok(h>-.063&&h<-.023&&!world.blocked(x,z)&&!world.has(x,z,PITCH),String(f.seed))
          if(world.onPath(x,z)||world.has(x,z,PAVING)||world.has(x,z,LOT))touches=true
          triangle.push(x,z)
        }
        // Дорожка шириной 1,88 м может пересечь только середину
        // ступени. Одних трёх вершин на широкой площадке недостаточно.
        if(!touches)for(let k=0;k<6;k+=2){
          const x=(triangle[k]+triangle[(k+2)%6])*.5,z=(triangle[k+1]+triangle[(k+3)%6])*.5
          if(world.onPath(x,z)||world.has(x,z,PAVING)||world.has(x,z,LOT))touches=true
        }
        paving.push(triangle)
      }
      if(touches)joined++
      for(const {x,z,ux,uz,name} of plates){
        if(!name.startsWith('@'))continue
        doors++
        // Табличка на 2 см впереди торца ступени. Берём ширину из самой модели.
        let r=0
        for(let k=0;k<b.pos.length;k+=3){
          const dx=b.pos[k]-x,dz=b.pos[k+2]-z,t=Math.abs(dx*ux+dz*uz)
          if(Math.abs(dz*ux-dx*uz+.02)<.0001&&t<2.57)r=Math.max(r,t)
        }
        assert.ok(r>.6,String(f.seed))
        for(const t of [.02-r,0,r-.02]){
          assert.ok(paving.some(p=>inside(x+t*ux,z+t*uz,p)),String(f.seed))
        }
      }
    }
  }
  // В двух поздних контурах у 22В и 36А стоял признак учебного здания.
  // Одна площадка относилась к детсаду, у малого корпуса на 22В входов не было.
  assert.equal(count,54)
  assert.equal(kotlovka,1,'Школа № 522 на Севастопольском проспекте входит в область проверки')
  assert.equal(doors,49,'Сняты входы у поздних Гримау, 11А с3 и Большой Черёмушкинской, 36А')
  assert.equal(joined,doors)
})

test('У заданного входа полоса доходит до дорожки, но не проходит через корпус, площадку или ограду',async()=>{
  for(const barrier of [undefined,HOUSE,PITCH,YARD]){
    const rows=[[HOUSE,2,100,1,400,400,200,0,0,200,-200,0],[PATH,4,0,2,300,760,400,0]]
    if(barrier!==undefined)rows.push([barrier,9,0,3,300,681,400,0,...(barrier===YARD?[]:[0,2,-400,0])])
    const world=new CityData({chunk:CHUNK,version:1,bounds:[],layers:{grounds:{files:['0_0'],count:{}}}},
      async <T>()=>rows as T)
    await world.load({x:50,z:50},20)
    const f=world.owned(gridKey(0,0))[0]
    const b=new Batch(),plates:Address[]=[]
    const level=b.level=ground(f.x,f.z)
    school(b,{...f,entrances:[3,100]},false,plates,undefined,world)
    assert.equal(b.level,level)
    assert.equal(plates[0].x,50)
    const end=Math.max(...b.tile.map((tile,i)=>tile===SLABS?b.pos[i*3+2]:0))
    assert.ok(barrier===undefined?end>75:end>63&&end<68,String(barrier))
  }
})
