import test from 'node:test'
import assert from 'node:assert/strict'
import {angleDiff,bearing,distance,gridKey} from '../src/math.ts'
import {CAR_SIZE,shapes} from '../src/models/cars/spec.ts'
import {PROP_SIZE} from '../src/models/street.ts'
import {Batch} from '../src/render/batch.ts'
import {terrain} from '../src/render/land.ts'
import {clearOfRoads,type Decor} from '../src/render/streets.ts'
import {busLines} from '../src/world/bus-lines.ts'
import {joint} from '../src/world/portals.ts'
import {ground} from '../src/world/relief.ts'
import {CELL,drivable,laneCount,ONE,QUIET,roadClass} from '../src/world/roads.ts'
import {drivingOffset} from '../src/world/route.ts'
import {STOP} from '../src/world/tiles.ts'
import {city,roads as g} from './fixture.ts'

const lines=busLines(g)
const platforms={
  bus:[53084,53086,53081,26568,2620,2621,54950,53090,53082,53080,53087,53085],
  van:[12297,26595,10983,10982,10987,10985,26567,5612]
}

test('Оба круга замыкаются по длине пути и сохраняют курс и уровень на шве',()=>{
  assert.deepEqual(lines.map(l=>[l.kind,l.route]),[['bus','196'],['van','329м']])
  for(const l of lines){
    assert.ok(Math.abs(l.length-(l.kind==='bus'?4672:3965))<5)
    assert.deepEqual(l.at(l.length),l.at(0))
    for(const s of [-1.25,0,17,l.length-1]){
      const a=l.at(s),b=l.at(s+3*l.length)
      assert.ok(distance(a,b)<1e-7&&Math.abs(a.y-b.y)<1e-7)
      assert.ok(Math.abs(angleDiff(a.heading,b.heading))<1e-7&&Math.abs(a.pitch-b.pitch)<1e-7)
    }
    let turn=0
    for(let s=0;s<l.length;s+=.5){
      const a=l.at(s-.25),b=l.at(s+.25),p=l.at(s)
      assert.ok(Math.abs(distance(a,b)-.5)<.002)
      assert.ok(Math.abs(angleDiff(p.heading,bearing(a,b)))<.005)
      const delta=angleDiff(a.heading,b.heading)
      assert.ok(Math.abs(delta)<.07)
      turn+=delta
      assert.ok(Math.abs(p.y-ground(p.x,p.z)-.089)<1e-6)
      assert.ok(Math.abs(a.y-b.y)<.055&&Math.abs(a.pitch-b.pitch)<.01)
      const grade=Math.atan2(l.at(s+2).y-l.at(s-2).y,4)
      assert.ok(Math.abs(grade-p.pitch)<.03)
    }
    assert.ok(Math.abs(turn+2*Math.PI)<.08)
  }
})

// Как в roadSegment, скосы у обычных стыков и диск на перекрёстке.
// Диск на каждом конце ошибочно продлевает четвёртую полосу за уступ.
function pavement(i:number,x:number,z:number){
  const a=g.a[i],b=g.b[i],w=g.width[i]/2,len=g.len[i]
  const u=(g.x[b]-g.x[a])/len,v=(g.z[b]-g.z[a])/len
  const dx=x-g.x[a],dz=z-g.z[a],along=dx*u+dz*v,side=dz*u-dx*v
  if(Math.abs(side)>w||along< -w||along>len+w)return false
  return (along>=-joint(g,i,a)*side||g.degree(a)>2&&along**2+side**2<=w*w)&&
    (along<=len-joint(g,i,b)*side||g.degree(b)>2&&(along-len)**2+side**2<=w*w)
}

test('Оба борта и свесы с зеркалами остаются на проезжей части, в том числе в разворотах',()=>{
  for(const l of lines){
    const streets=l.kind==='bus'?['проспект 60-летия Октября','Профсоюзная улица']:['улица Дмитрия Ульянова']
    const {length,width}=CAR_SIZE[l.kind]
    for(let s=0;s<l.length;s+=.5){
      const p=l.at(s),sn=Math.sin(p.heading),cs=Math.cos(p.heading)
      const ids:number[]=[]
      g.nearby(p.x,p.z,14,i=>{
        const f=g.attr[i]
        if(!(f&ONE)||!drivable(i,f)||roadClass(f)>5||g.raised(i))return
        if(laneCount(f)===1||streets.includes(g.name(i)))ids.push(i)
      })
      const onRoad=(along:number,right:number)=>{
        const x=p.x+sn*along+cs*right,z=p.z-cs*along+sn*right
        return ids.some(i=>{
          if(!along&&!right&&Math.cos(p.heading-g.heading(i))<.7)return false
          return pavement(i,x,z)
        })
      }
      assert.ok(onRoad(0,0),l.route+' · встречный ход на '+s)
      for(const right of [-width/2,width/2])for(const along of [-length/2,0,length/2])
        assert.ok(onRoad(along,right),l.route+' · край полотна на '+s)
    }
  }
})

test('У каждой площадки справа доступен тротуар у всех пассажирских дверей',async()=>{
  const world=city()
  for(const [x,z] of [[-3000,6800],[-3000,5550],[-1300,6890]])await world.load({x,z},50)
  for(const l of lines){
    const bus=l.kind==='bus',seeds=platforms[l.kind]
    assert.equal(l.stops.length,seeds.length)
    for(const [i,{s,name}] of l.stops.entries()){
      assert.ok(s>=0&&s<l.length&&s-(i?l.stops[i-1].s:l.stops.at(-1)!.s-l.length)>100)
      const p=l.at(s),sn=Math.sin(p.heading),cs=Math.cos(p.heading)
      const axis=g.nearest(p,8,(i,f)=>!!(f&ONE)&&laneCount(f)>=3&&drivable(i,f))
      assert.ok(axis&&Math.abs(axis.distance-drivingOffset(g,axis.id,0,axis.t))<.25)
      assert.ok(Math.cos(axis.heading-p.heading)>.998)
      const cell=(n:number)=>Math.floor(n/CELL)
      const nearby=[]
      for(let x=cell(p.x-16);x<=cell(p.x+16);x++)for(let z=cell(p.z-16);z<=cell(p.z+16);z++)
        nearby.push(...world.owned(gridKey(x,z)))
      const f=nearby.find(f=>f.kind===STOP&&f.seed===seeds[i]&&distance(f,p)<15)
      assert.ok(f,name)
      assert.equal(f.stopName?.toLowerCase(),(name==='Техникум'?'Метро «Академическая»':name).toLowerCase())
      assert.ok((f.x-p.x)*cs+(f.z-p.z)*sn>2.5)
      const advance=f.seed===26568?2.4:0
      assert.ok(Math.abs((f.x-p.x)*sn-(f.z-p.z)*cs-(bus?.332:.133)+advance)<.12)
      const decor:Decor={props:[],cars:[],obstacles:[],plants:[],walks:[]}
      terrain(new Batch(),decor,g,world,f)
      const shelter=decor.props.find(p=>p.kind==='stop')
      assert.ok(shelter,name)
      const {width,depth}=PROP_SIZE.stop
      const u=Math.cos(shelter.heading),v=Math.sin(shelter.heading)
      for(const door of bus?[4.551,.332,-4.449]:[.133]){
        const d=door*Math.cos(p.pitch),r=.42
        // Первые две точки выхода в TransitRide доступны и для посадки.
        const free=[1,1.5].some(gap=>{
          const side=shapes[l.kind].body/2+gap,x=p.x+d*sn+side*cs,z=p.z-d*cs+side*sn
          const dx=x-shelter.x,dz=z-shelter.z
          const w=Math.abs(dx*u+dz*v)-width/2,h=Math.abs(dz*u-dx*v)-depth/2
          return Math.hypot(Math.max(0,w),Math.max(0,h))>r&&clearOfRoads(g,x,z,r)&&
            !world.blocked(x,z,r)&&!world.onTrack(x,z,r)&&!world.onPath(x,z,r,true)&&
            !g.courts?.nearest({x,z},r)&&Math.abs(ground(x,z)+.034-p.y-door*Math.sin(p.pitch))<.8
        })
        assert.ok(free,name+' · '+door)
      }
    }
  }
})

test('Обрыв улицы не заменяется хордой через квартал',()=>{
  const cut=Object.create(g) as typeof g
  cut.attr=g.attr.slice()
  const street=g.nearest({x:-2782.5,z:6411.5},.2,(_,f)=>!!(f&ONE)&&laneCount(f)===3)
  assert.ok(street)
  cut.attr[street.id]|=QUIET
  assert.deepEqual(busLines(cut).map(l=>l.kind),['van'])
})
