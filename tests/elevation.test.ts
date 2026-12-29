import test from 'node:test'
import assert from 'node:assert/strict'
import {project} from '../src/math'
import {model,roads as g,places,fixture,bytes} from './fixture'
import {Relief,DATUM,elevation,ground} from '../src/world/relief'
import {grade} from '../src/world/grade'
import {BRIDGE,TUNNEL} from '../src/world/roads'
import {Journey} from '../src/game/journey'
import {Router} from '../src/world/route'
import {profileSamples} from '../src/ui/profile'
import {Motion,idle} from '../src/game/physics'
import {Batch,SLABS} from '../src/render/batch'
import {excavate,type Point} from '../src/render/surface'
import {probeHeight} from '../src/ui/topography'
import {covered} from '../src/world/portals'

test('Высоты покрывают всю игровую область и соответствуют опорным точкам',()=>{
  const {step,x,z,rows,cols}=model.meta
  const [left,top,right,bottom]=g.meta.bounds
  assert.ok(x<left&&z<top&&x+(cols-1)*step>right&&z+(rows-1)*step>bottom)
  assert.equal(model.samples.length,rows*cols)
  assert.ok(model.samples.every(h=>h>950&&h<2950))
  const probes=[
    [55.702924,37.530852,195,206], [55.70911,37.54291,179,192],
    [55.7157,37.55388,123,128], [55.618,37.507,245,258],
    [55.991,37.207,190,219],[55.76201,37.6095,150,166]
  ]
  for(const [lat,lon,min,max] of probes){
    const p=project(lat,lon),y=elevation(p.x,p.z)
    assert.ok(y>=min&&y<=max,[lat,lon,y].join(', '))
  }
  assert.ok(model.banks.size>10000)
  const river=project(55.7486,37.62)
  assert.ok(Math.abs(probeHeight(river.x,river.z)-120.2)<.01)
  const hill=places.hills.target,quay=places.quay.target
  assert.ok(elevation(hill.x,hill.z)>elevation(quay.x,quay.z)+54)
  assert.throws(()=>new Relief(bytes('map/relief.bin').subarray(0,200000)),/карта высот/)
})
test('Каждый фрагмент дорожной разметки лежит на правильной грани, включая швы сетки',()=>{
  const b=new Batch()
  b.level=null
  const y=.079
  for(const [x,z] of [[-4772,4428],[-824,-1280],[-192,-64],[14528,-29000]]){
    b.strip(x-4.9,z-2.8,x+48,z+23,y,y,18,0xffffff,SLABS)
    b.disk(x,y,z,6,0xdddddd,SLABS)
  }
  assert.ok(b.size>100)
  for(let i=0;i<b.index.length;i+=3){
    const point=(k:number)=>b.index[i+k]*3
    const centre=(k:number)=>(b.pos[point(0)+k]+b.pos[point(1)+k]+b.pos[point(2)+k])/3
    assert.ok(Math.abs(ground(centre(0),centre(2))+y-centre(1))<.00001)
  }
  for(const a of [-2048,-128,0,4096]){
    assert.ok(Math.abs(ground(a-.0001,531)-ground(a+.0001,531))<.0002)
  }
})
test('Проезд через метромост, под ним и сквозь тоннель не переводит игрока на другой уровень',()=>{
  const {hero}=fixture()
  for(const [id,lo,hi] of [[209346,22,32],[73035,0,1],[192273,-19,-10]]){
    hero.teleport(g.point(id,.5))
    const p=hero.motion
    for(let i=0;i<80;i++)hero.update(1/120,idle,p.heading,0,{parked:[],obstacles:[]},[])
    assert.ok(p.y>=lo&&p.y<=hi,[id,p.y].join(' '))
    hero.reset()
    assert.ok(p.y>=lo&&p.y<=hi)
  }
  assert.ok(covered(g,192273))
  const entrance=g.point(192268,.5)
  assert.ok(model.cuts.blocked(entrance.x,entrance.z))
  const tunnel=g.point(192273,.5)
  assert.ok(!model.cuts.blocked(tunnel.x,tunnel.z))
  const bridge=g.point(209346,.5),road=g.nearest(bridge,30,i=>!g.raised(i))
  assert.ok(road&&Math.abs(DATUM+ground(road.x,road.z)-124)<4)
})
test('Контрольная точка над набережной не засчитывается под мостом',()=>{
  const {hero}=fixture(),j=new Journey(hero)
  const p=g.point(209346,.5)
  hero.teleport(p)
  j.mark(p,'Метромост')
  assert.ok(j.arrived)
  hero.motion.y=.09
  assert.ok(!j.arrived)
})
test('На Соколе обе трубы разделены между собой и с тоннелем под Ленинградкой',()=>{
  for(let id=192268;id<192293;id++){
    const p=g.point(id,.5)
    const other=g.nearest(p,36,i=>i>=192231&&i<=192265)
    assert.ok(other&&other.distance>g.width[id]+2,[id,other?.distance].join(' '))
  }
  const p=g.point(192285,.5)
  const q=g.nearest(p,25,i=>i>=67474&&i<=67485)
  assert.ok(q&&q.y-p.y>7&&p.y< -17)
  const {hero}=fixture()
  for(const [id,n,lo,hi] of [[192266,960,-14,-9],[146910,540,0,.2],[192287,830,-21,-17],[270906,1320,0,.2],[192259,1360,0,.2],[192231,1020,-13,-8]]){
    hero.teleport(g.point(id,.02))
    for(let i=0;i<n;i++)hero.update(1/120,{...idle,gas:1},0,0,{parked:[],obstacles:[]},[])
    assert.ok(hero.motion.y>lo&&hero.motion.y<hi,[id,hero.motion.y].join(' '))
  }
})
test('Уклоны артерий и пролётов без скачков на входе и выходе',()=>{
  let checked=0,maxMajor=0,maxRoad=0,maxBridge=0
  for(let id=0;id<g.a.length;id++){
    const flag=g.attr[id]
    if(g.raised(id)||flag&BRIDGE){
      let prev=0
      const n=Math.max(8,Math.ceil(g.len[id]/.65))
      for(let k=0;k<=n;k++){
        const p=g.point(id,k/n)
        const y=ground(p.x,p.z)+p.y
        if(k)maxBridge=Math.max(maxBridge,Math.abs(y-prev)*n/g.len[id])
        prev=y
      }
      checked++
    }else if((flag&15)<5 && !(flag&TUNNEL)){
      const a=g.a[id],b=g.b[id]
      const dx=(g.x[b]-g.x[a])/g.len[id],dz=(g.z[b]-g.z[a])/g.len[id]
      for(let k=0;k<=5;k++){
        const x=g.x[a]+dx*g.len[id]*k*.2,z=g.z[a]+dz*g.len[id]*k*.2
        const rise=Math.abs(grade(x,z,dx,dz,4))
        maxRoad=Math.max(maxRoad,rise)
        if((flag&15)<2)maxMajor=Math.max(maxMajor,rise)
      }
    }
  }
  assert.ok(checked>11000)
  assert.ok(maxMajor<.075&&maxRoad<.09&&maxBridge<.09,JSON.stringify({maxMajor,maxRoad,maxBridge}))
})
test('Гравитация меняет разгон и торможение, припаркованная машина стоит на месте',()=>{
  const v=(rise:number,gas:number)=>{
    const m=new Motion()
    for(let i=0;i<300;i++)m.drive({...idle,gas},'sedan',1/120,false,0,rise)
    return Math.abs(m.speed)
  }
  assert.ok(v(-.06,1)>v(0,1)+.9&&v(.06,1)<v(0,1)-.9)
  assert.equal(v(-.11,0),0)
})
test('Вырезка спуска сохраняет тротуар по обе стороны и координаты текстуры',()=>{
  const square:Point[]=[[0,0,8,0,8],[8,0,8,8,8],[8,0,0,8,0],[0,0,0,0,0]]
  const pieces=excavate(square,[{minX:2,minZ:-5,maxX:6,maxZ:12,ring:[2,12,6,12,6,-5,2,-5]}])
  assert.equal(pieces.length,2)
  for(const p of pieces){
    assert.ok(p.every(v=>v[0]<=2)||p.every(v=>v[0]>=6))
    assert.ok(p.every(v=>v[0]===v[3]&&v[2]===v[4]))
  }
})

test('Триумфальная площадь проходит по перекрытию обеих труб Садового кольца',()=>{
  for(const id of [39028,39047]){
    assert.ok(covered(g,id))
    for(const n of [g.a[id],g.b[id]])assert.ok(g.y[n]<-5.8)
  }
  for(const id of [20432,20433])for(let i=0;i<=40;i++){
    const p=g.point(id,i/40)
    assert.equal(p.y,0)
    for(const side of [-1,0,1]){
      const x=p.x+side*Math.cos(p.heading)*3.3,z=p.z+side*Math.sin(p.heading)*3.3
      assert.equal(model.cuts.blocked(x,z),false,id+' '+i)
    }
  }
})

test('Перепады Академического района передаются колёсам при проезде в обе стороны',()=>{
  // Диапазоны по двум съёмкам с запасом на шум и проектирование улиц.
  // Последние звенья проверяют сами стыки, в том числе в области и на МКАД.
  for(const [id,t,other,w,lo,hi] of [
    [279884,1,279853,.91,-8,-4.8],  // Шверника
    [77761,0,77764,1,-9,-5],      // Дмитрия Ульянова
    [21260,0,21264,1,10,14],      // Загородное шоссе
    [267946,0,267949,1,11,16],     // Профсоюзная
    [184997,0,184997,1,2.4,4.4],[231501,0,231501,1,.4,.9],
    [13909,0,13909,1,-1.7,-.5],[91867,0,91867,1,.6,1.7]
  ]){
    const a=g.point(id,t),b=g.point(other,w),len=Math.hypot(a.x-b.x,a.z-b.z)
    const delta=elevation(b.x,b.z)+b.y-elevation(a.x,a.z)-a.y
    assert.ok(delta>=lo&&delta<=hi,[id,delta].join(' '))
    const speeds=[]
    for(const dir of [1,-1]){
      const {hero}=fixture(),m=hero.motion
      const u=(b.x-a.x)*dir/len,v=(b.z-a.z)*dir/len,start=dir===1?a:b
      m.snap({...start,y:start.y+.09,heading:Math.atan2(u,-v)})
      let d=0,last=elevation(m.x,m.z)+m.y,prev=grade(m.x,m.z,u,v,3,g,m.y)
      for(let i=0;i<2200&&d<len-.3;i++){
        hero.update(1/120,{...idle,gas:1},0,0,{parked:[],obstacles:[]},[])
        d=u*(m.x-start.x)+v*(m.z-start.z)
        const height=elevation(m.x,m.z)+m.y
        const rise=grade(m.x,m.z,u,v,3,g,m.y)
        assert.ok(Math.abs(height-last)<.035&&Math.abs(rise-prev)<.02,[id,dir,d,rise,prev].join(' '))
        last=height;prev=rise
      }
      assert.ok(d>=len-.3&&!hero.offRoad&&hero.damage===0)
      assert.ok(Math.abs(last-elevation(start.x,start.z)-start.y-.09-dir*delta)<.05)
      speeds.push(m.speed)
    }
    if(len>120)assert.ok((speeds[1]-speeds[0])*Math.sign(delta)>1)
  }
})

test('Высоты на графике поездки над путями относятся к полотну и совпадают в обоих направлениях',()=>{
  const a=g.point(25515,.8),b=g.point(23354,.4)
  const router=new Router(g)
  const line=profileSamples(g,router.navigate(a,b)!)
  const back=profileSamples(g,router.navigate(b,a)!).reverse()
  assert.equal(line.length,back.length)
  assert.ok(line.some(p=>p.height-elevation(p.x,p.z)>7.6))
  for(let i=0;i<line.length;i++)assert.ok(Math.abs(back[i].height-line[i].height)<.01)
})
