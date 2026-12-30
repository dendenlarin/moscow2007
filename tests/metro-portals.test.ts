import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {Euler,InstancedMesh,Mesh,Ray,Raycaster,Vector3} from 'three'
import {createMetro,trackOffset} from '../src/world/metro.ts'
import {metroTime} from '../src/world/metro-time.ts'
import {Relief} from '../src/world/relief.ts'
import {MetroView} from '../src/render/metro.ts'
import {Batch} from '../src/render/batch.ts'
import {stationPortals} from '../src/render/metro-portals.ts'
import {arch,joint,tracks} from '../src/render/metro-tube.ts'
import {bendView,mouths,platformView,point,through,type Portal} from './metro-portal-views.ts'

// Загрузка только высот без дорожной сети, WebGL, DOM и таймеров.
const read=(key:string)=>gunzipSync(readFileSync('public/map/'+key+'.bin'))
const relief=new Relief(read('relief'),JSON.parse(read('banks').toString()))
const metro=createMetro((x,z)=>relief.ground(x,z))
const time=metroTime(metro)

test('Все 100 устьев. Схема станции неизменна, нет вырожденных и повторных треугольников',()=>{
  let count=0,total=0
  for(const s of metro.stations){
    const b=new Batch(),before=JSON.stringify(s),n=mouths(s).length
    stationPortals(b,s,metro)
    assert.equal(JSON.stringify(s),before)
    assert.ok(b.pos.every(Number.isFinite)&&b.color.every(Number.isFinite))
    const seen=new Set<string>()
    for(let i=0;i<b.index.length;i+=3){
      const pts=b.index.slice(i,i+3).map(k=>new Vector3().fromArray(b.pos,k*3))
      const [a,c,d]=pts,key=pts.map(p=>p.toArray().join(',')).sort().join('/')
      assert.ok(!seen.has(key),s.id+' дубль '+key)
      seen.add(key)
      assert.ok(c.sub(a).cross(d.sub(a)).lengthSq()>1e-12,s.id+' площадь '+key)
    }
    assert.ok(seen.size>0&&seen.size<=110*n)
    count+=n;total+=seen.size
  }
  assert.equal(count,100)
  console.log(count,'порталов,',total,'треугольников оправы, откосов и торцов на всю сеть')
})

test('Стыки с перегоном совпадают в мировых координатах после записи в Float32',()=>{
  let count=0,max=0
  for(const link of metro.tunnels)for(const dir of [-1,1] as const){
    const s=dir===1?link.north:link.south,path=link.sections
    const i=dir===1?0:path.length-2,port=new Batch(),tube=new Batch()
    stationPortals(port,s,metro)
    tracks(tube,path[i],path[i+1],true,dir)
    const station=new Float32Array(port.pos),lining=new Float32Array(tube.pos)
    for(const side of [-1,1]){
      const cut=dir===1?joint(path[i],path[i+1],side):joint(path[i+1],path[i],side)
      for(const [u,h] of arch){
        const [x,y,z]=cut(u,h).map(Math.fround)
        const k=lining.findIndex((v,j)=>j%3===0&&v===x&&lining[j+1]===y&&lining[j+2]===z)
        assert.ok(k>=0&&tube.color[k]<.05,s.id+' тёмная обделка')
        let best=Infinity
        for(let j=0;j<station.length;j+=3){
          if(port.color[j]>.05)continue
          const dx=station[j]*s.tz+station[j+2]*s.tx+s.x-x
          const dz=station[j+2]*s.tz-station[j]*s.tx+s.z-z
          best=Math.min(best,dx*dx+dz*dz+(station[j+1]-y)**2)
        }
        max=Math.max(max,Math.sqrt(best))
        count++
      }
    }
  }
  assert.equal(count,840)
  assert.ok(max<.0011,'разрыв в метрах '+max)
  console.log(count,'узлов обделки, наибольшее расхождение',(max*1000).toFixed(3),'мм')
})

test('Оба направления и повороты. Габарит в проёме, часы, двери и доступ к посадке',()=>{
  const gap=[1,1]
  let doors=0
  for(const t of metro.trains){
    const start=time.start(t),run=time.at(t.from,t.side,start)!
    assert.ok(run.boarding&&run.train===t&&run.doors===1)
    assert.equal(time.board(t,start),-run.delta)
    for(const r of metro.platformDoors(t.from.id).filter(r=>r.train===t)){
      assert.equal(metro.board(r.departure.x,r.departure.z),r)
      assert.equal(metro.floor(r.arrival.x,r.arrival.z)?.station,r.to)
      doors++
    }
    for(const s of [t.from,t.to]){
      const dir=t.from===s?-t.side:t.side
      const p=mouths(s).find(q=>q.dir===dir&&Math.abs(q.axis-t.side*trackOffset(s))<.001)!
      const origin=point(p,0,0,.32),across=new Vector3(s.tz,0,-s.tx),along=new Vector3(s.tx,0,s.tz)
      const r=s.plan?1.65:1.86,index=s.plan?1:0
      const middle=t.from===s?s.halfLength:t.tunnel.length-s.halfLength
      // Сечение жёсткого вагона плоскостью наименьшего просвета.
      // Контрольный контур охватывает фонарь кабины, скосы и крышные короба.
      for(let i=-54;i<=54;i++){
        const car=t.at(middle+i*.2),rot=new Euler(-car.pitch,Math.PI-car.heading,0,'YXZ')
        const dz=new Vector3(0,0,1).applyEuler(rot)
        for(const [x,y] of [[1.35,-.224],[1.412,1.48],[1.37,2.185],[1.31,2.34],[1.27,2.56],[.92,2.52]])
          for(const k of [-1,1]){
            const v=new Vector3(x*k,y,0).applyEuler(rot).add(car).sub(origin)
            const z=-v.dot(along)/dz.dot(along)
            if(Math.abs(z)>9.4)continue
            v.addScaledVector(dz,z)
            // Апофема даёт нижнюю оценку для всех двенадцати граней.
            const d=r*Math.cos(Math.PI/24)-Math.hypot(v.dot(across),Math.max(0,v.y-3.38+r))
            gap[index]=Math.min(gap[index],d)
          }
      }
    }
  }
  assert.equal(doors,42*32)
  assert.ok(gap[0]>.12&&gap[1]>.08,JSON.stringify(gap))
  console.log(doors,'точек посадки, зазор от контрольного контура, мм',gap.map(x=>Math.floor(1000*x)))
})

// Оставляем треугольники, которые пересекают область контрольных лучей.
// Так каждый луч не перебирает все ступени, кассы и соседний путь.
function portalRays(parts:Mesh[],p:Portal){
  const {s}=p,base=point(p,0,0,0),v=new Vector3()
  const faces:Vector3[]=[]
  for(const mesh of parts){
    const g=mesh.geometry,pos=g.getAttribute('position'),index=g.index!.array
    const code=new Uint8Array(pos.count)
    const vertex=(i:number)=>v.fromBufferAttribute(pos,i).applyMatrix4(mesh.matrixWorld)
    for(let i=0;i<pos.count;i++){
      vertex(i).sub(base)
      const x=v.x*s.tz-v.z*s.tx,z=p.dir*(v.x*s.tx+v.z*s.tz)
      code[i]=(x< -3?1:x>3?2:0)|(v.y< -1.5?4:v.y>4?8:0)|(z< -17?16:0)
    }
    for(let i=0;i<index.length;i+=3){
      const a=index[i],b=index[i+1],c=index[i+2]
      if(code[a]&code[b]&code[c])continue
      faces.push(vertex(a).clone(),vertex(b).clone(),vertex(c).clone())
    }
  }
  return (eye:Vector3,direction:Vector3,far:number)=>{
    const ray=new Ray(eye,direction.normalize()),hits:number[]=[]
    for(let i=0;i<faces.length;i+=3){
      if(!ray.intersectTriangle(faces[i],faces[i+1],faces[i+2],false,v))continue
      const d=v.distanceTo(eye)
      if(d<far)hits.push(d)
    }
    return hits
  }
}

test('Реальные меши в двух режимах. С платформы и из кабины виден путь, у свода одна оболочка',()=>{
  const view=new MetroView(metro),max=[0,0],draws=[0,0]
  let platforms=0,cabs=0
  try{
    for(const s of metro.stations)for(const low of [true,false]){
      view.update(s.x,s.z,low)
      view.scene.updateMatrixWorld(true)
      const parts:Mesh[]=[]
      let tris=0,calls=0
      view.scene.traverseVisible(o=>{
        if(!(o instanceof Mesh))return
        calls++
        tris+=o.geometry.index!.count/3*(o instanceof InstancedMesh?o.count:1)
        if(!(o instanceof InstancedMesh))parts.push(o)
      })
      const i=low?0:1
      max[i]=Math.max(tris,max[i]);draws[i]=Math.max(calls,draws[i])
      assert.ok(tris<(low?42000:70000)&&(!low||calls<=18),s.id+' '+tris)
      // Убираем только движущиеся составы. Остаются обе стены, рельсы,
      // своды, продольные балки, тупики и действующие звенья перегона.
      for(const p of mouths(s)){
        const hits=portalRays(parts,p)
        const key=[s.id,p.dir,p.axis,low].join(' ')
        const at=(x:number,y:number,z:number)=>point(p,x,y,z)
        const out=new Vector3(p.dir*s.tx,0,p.dir*s.tz),up=new Vector3(0,1,0)
        const {eye,target}=platformView(p)
        assert.equal(metro.floor(eye.x,eye.z,s.y)?.zone,'platform',key)
        assert.equal(hits(eye,target.sub(eye),10).length,0,key+' вид с платформы')
        platforms++
        const t=metro.trains.find(t=>(t.from===s||t.to===s)&&p.dir===(t.from===s?-t.side:t.side)&&
          Math.abs(t.side*trackOffset(s)-p.axis)<.001)
        if(t){
          const frames=through(t)
          for(const f of t.from===s?frames.slice(0,3):frames.slice(5,8)){
            const aim=new Vector3(0,0,-1).applyEuler(f.rotation)
            assert.equal(hits(f.eye,aim,Math.abs(out.dot(f.eye.clone().sub(at(0,0,0))))+3).length,0,key+' кабина')
            cabs++
          }
        }
        assert.equal(hits(at(0,1.54,-1),out,t?18:155).length,0,key+' заглушка')
        assert.equal(hits(at(0,1.54,4),out.clone().negate(),13).length,0,key+' навстречу')
        for(const k of [-1,1]){
          for(const z of [-.04,.04]){
            const rail=hits(at(k*.76,-.8,z-(s.plan?.5:0)),up.clone().negate(),.33)[0]
            assert.ok(rail&&Math.abs(rail-.28)<.002,key+' стык рельса '+k+' '+z)
          }
          for(const [x,h] of [[1.4,2.15],[1.27,2.56]])
            assert.equal(hits(at(k*x,h,-1),out,2.5).length,0,key+' габарит')
          for(const [x,h] of [[1.51,2.97],[s.plan?1.72:2.06,1.41]])
            assert.ok(hits(at(k*x,h,-1),out,1.5).length,key+' щель у оправы')
          const side=new Vector3(s.tz*k*p.side,0,-s.tx*k*p.side)
          const wall=hits(at(0,1.11,.68),side,2.62)
          assert.equal(wall.length,1,key+' боковина '+k)
          assert.ok(wall[0]>1.6,key+' зазор борта')
        }
        for(const x of [-1.22,-.72,.071,.72,1.22]){
          const r=s.plan?1.65:1.86,h=3.38-r+Math.sqrt(r*r-x*x)
          const profile=hits(at(x,1.1,.325),up,2.42)
          assert.equal(profile.length,1,key+' сечение')
          assert.ok(Math.abs(profile[0]+1.1-h)<.03,key+' окружность '+x)
        }
        for(const z of [.82,2.5,9.3,...(t?[]:[66,136])]){
          const roof=hits(at(.071,1.1,z),up,2.64)
          assert.equal(roof.length,1,key+' свод '+z)
          assert.ok(roof[0]>2.09,key+' высота')
        }
      }
    }
  }finally{view.dispose()}
  assert.equal(platforms,200)
  assert.equal(cabs,42*2*3*2)
  console.log('Кадры по лучам, платформа и кабина',platforms,cabs,'максимумы сцены',max,draws)
})

test('Из кабины на повороте видна труба впереди, над поездами остаётся свод',()=>{
  const view=new MetroView(metro)
  let count=0,min=Infinity
  try{
    for(const t of metro.trains)for(const low of [true,false]){
      const f=bendView(t),ride=metro.rides.find(r=>r.train===t)!
      view.update(f.eye.x,f.eye.z,low,ride,f.elapsed)
      view.scene.updateMatrixWorld(true)
      const aim=new Vector3(0,0,-1).applyEuler(f.rotation)
      // Луч через лобовое окно учитывает сам вагон и его отделку.
      const hit=new Raycaster(f.eye,aim,0,100).intersectObject(view.scene,true)[0]
      assert.ok(hit&&hit.distance>12,t.from.id+' → '+t.to.id)
      min=Math.min(min,hit.distance)
      const roof=new Raycaster(f.eye,new Vector3(0,1,0),0,2.4)
        .intersectObject(view.scene,true).find(h=>!(h.object instanceof InstancedMesh))
      assert.ok(roof&&roof.distance>1.6,t.from.id)
      count++
    }
  }finally{view.dispose()}
  assert.equal(count,84)
  console.log(count,'проверок на поворотах, кратчайший луч вперёд',min.toFixed(2),'м')
})
