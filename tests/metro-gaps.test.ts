import test from 'node:test'
import assert from 'node:assert/strict'
import {DoubleSide,Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three'
import {model} from './fixture.ts'
import {dir,gridKey} from '../src/math.ts'
import {edgeZ,lanes,stairPoint} from '../src/metro/layout.ts'
import {lobby} from '../src/metro/lobby.ts'
import {Model} from '../src/metro/model.ts'
import {academicSquare} from '../src/render/academic-square.ts'
import {Batch,type P3} from '../src/render/batch.ts'
import {metroGeometry,MetroView} from '../src/render/metro.ts'
import {southMouth} from '../src/render/metro-south.ts'
import {portals} from '../src/world/academic.ts'
import {createMetro,metroPoint} from '../src/world/metro.ts'
import {registerMouths} from '../src/world/metro-south.ts'
import {hallNorth,hallSouth,islandHalf,transverse} from '../src/world/metro-tretyakov.ts'
import {CELL} from '../src/world/roads.ts'

const metro=createMetro(),sides=[-1,1]

test('Оба торца и входы каждой станции. Обшивка замкнута, из зала и с лестницы видно проход',()=>{
  const view=new MetroView(metro)
  assert.equal(metro.stations.length,23)
  try{
    for(const low of [false,true])for(const s of metro.stations){
      // Собираем только станцию. Закрытая копия маршей нужна без уличной сцены.
      view.update(s.x,s.z,low,undefined,0,true)
      const root=view.scene.getObjectByName(s.name)!
      const surface=root.getObjectByName('Уличные лестницы')
      if(surface)surface.visible=true
      root.updateWorldMatrix(true,true)
      const point=([x,h,z]:P3)=>{
        const p=metroPoint(s,x,z)
        return new Vector3(p.x,s.y+h,p.z)
      }
      const check=(a:P3,b:P3,solid=true)=>{
        const eye=point(a),v=point(b).sub(eye),length=v.length()
        const hits=new Raycaster(eye,v.normalize(),.001,length).intersectObject(root,true)
        assert.equal(hits.length>0,solid,s.id+' '+(low?'низкая':'обычная')+' '+a+' → '+b)
      }
      const l=s.plan,tr=s.id==='tretyakovskaya'||s.id==='kitaygorod'
      for(const c of tr?[hallNorth,hallSouth]:[0])for(const k of sides)for(const d of sides){
        const x=c+k*((tr?islandHalf:s.halfWidth)-.7),z=l?edgeZ:s.halfLength
        check([x,1.67,d*(z-1.11)],[x,1.67,d*(z+.28)])
      }
      for(const r of s.rooms){
        const {a,b}=r
        if(r.zone==='stairs'&&a.y===s.y){
          const k=Math.sign(b.z-a.z),h=(b.y-a.y)*1.3/Math.abs(b.z-a.z)
          for(const x of l?lanes:[a.x]){
            const p:P3=[x,1.57,a.z-k*1.1],q:P3=[x,1.57+h,a.z+k*1.3]
            check(p,q,false)
            check(q,p,false)
          }
        }
        if(s.id==='akademicheskaya'&&r.zone==='passage'&&a.x!==b.x){
          const x=(a.x+b.x)/2+Math.sign(b.x-a.x)*r.half,z=a.z+.87*(b.z-a.z),h=a.y-s.y
          check([x,h+.35,z],[x,h-.28,z])
        }
        if(s.id==='vladykino'&&r.zone==='stairs'){
          const h=b.y-s.y+3.75
          check([0,h,b.z-.3],[0,h,b.z+.3])
        }
        if(s.id==='bibirevo'&&transverse(r)){
          const h=a.y-s.y+3.31,z=a.z>50?a.z:b.z
          check([37,h,z-.3],[37,h,z+.3])
          if(z<50)check([34.6,a.y-s.y+.25,z-.3],[34.6,a.y-s.y+.25,z+.3])
        }
        if(s.id==='tretyakovskaya'&&transverse(r)&&a.z>0){
          const q=r.profile.at(-1)!,h=q.y-s.y+3.14
          check([q.x-1,h,q.z],[q.x-.4,h,q.z])
        }
      }
      if(!l)continue
      const {bottom,top}=l.station
      check([0,l.concourse+.44,top-.2],[0,l.concourse+.44,top+.2])
      const step=bottom-6.3,rail=l.height(-.9,step)+.915
      check([-.77,rail,step],[.77,rail,step])
      for(const k of sides){
        for(const [x,y] of [[3.93,.74],[3.82,1.9],[3.46,3.21]])
          check([x*k,y,bottom-.18],[x*k,y,bottom+.18])
        check([3.58*k,l.concourse+3.045,top-.12],[3.58*k,l.concourse+3.045,top+.12])
        check([3.45*k,l.concourse+3.09,top-.12],[3.45*k,l.concourse+3.09,top+.12])
        if(s.id==='timir')check([3.23*k,5.42,-81.74],[4.15*k,5.42,-81.74])
        else check([2.7*k,3.54,bottom-2.6],[3.57*k,3.54,bottom-2.6],false)
        for(const {gate,drop} of l.stairs){
          const p=stairPoint(gate,4.52),q=stairPoint(gate,4.52,2.24*k),y=l.concourse+drop+2
          check([p.x,y,p.z],[q.x,y,q.z])
        }
      }
    }
  }finally{view.dispose()}
})

test('У эскалаторов обе стороны указателей обращены к своему потоку',()=>{
  for(const s of metro.stations)if(s.plan){
    const l=s.plan,labels:{z:number,yaw:number,text:string}[]=[]
    lobby(new Model({put(x,_y,z,yaw,w,_h,text){
      if(x===0&&w>5)labels.push({z,yaw,text})
    }},true),l)
    if(s.id==='mendeleevskaya'){
      assert.equal(labels.length,0)
      continue
    }
    for(const z of [l.station.bottom,l.station.top]){
      const faces=labels.filter(p=>Math.abs(p.z-z)<.2)
      assert.ok(faces.some(p=>p.z<z&&p.yaw===Math.PI&&p.text.includes(s.name.toUpperCase())),s.id)
      assert.ok(faces.some(p=>p.z>z&&p.yaw===0&&p.text.includes('ВЫХОД В ГОРОД')),s.id)
    }
  }
})

test('Уличные марши. Просвет над потолком закрыт, под ним можно пройти',()=>{
  const mouths=registerMouths(model,metro.stations),mat=new MeshBasicMaterial({side:DoubleSide})
  const b=new Batch(),decor={props:[],cars:[],obstacles:[],plants:[],walks:[]}
  const keys=new Set(portals.map(p=>gridKey(Math.floor(p.x/CELL),Math.floor(p.z/CELL))))
  for(const key of keys)academicSquare(b,key,{decor,plates:[]})
  for(const p of mouths.values())if(p.e.station!=='akademicheskaya')southMouth(b,p,decor)
  const mesh=new Mesh(metroGeometry(b),mat)
  try{
    assert.equal(mouths.size,98)
    for(const {e,top,bottom} of mouths.values()){
      const u=dir(e.inside.heading),axis=new Vector3(u.x,0,u.z)
      const h=e.station==='tretyakovskaya'?3.05:e.station==='bibirevo'?3.34:3.28
      const eye=(dy:number)=>new Vector3(bottom.x,bottom.y+dy,bottom.z).addScaledVector(axis,-1.6)
      const hits=(dy:number)=>new Raycaster(eye(dy),axis,0,2.94).intersectObject(mesh)
      assert.equal(hits(1.57).length,0,e.id)
      if(top.y>bottom.y+h+.08)assert.ok(hits(h+.025).length,e.id)
    }
  }finally{mesh.geometry.dispose();mat.dispose()}
})
