import test from 'node:test'
import assert from 'node:assert/strict'
import {Traffic,TRAFFIC_SNAPSHOT,TRAFFIC_VIEW,type Driver,type Focus} from '../src/game/traffic.ts'
import {CAR_SIZE,type CarKind} from '../src/models/cars/spec.ts'
import {distance} from '../src/math.ts'
import {ONE,QUIET,Roads} from '../src/world/roads.ts'
import {drivingOffset} from '../src/world/route.ts'
import {onRails,platforms} from '../src/world/tram-route.ts'

type Node=[number,number,number?]
type Link=[number,number,number?]
const single=ONE|16|3

// Небольшой настоящий граф Roads в памяти. Одинаковые координаты
// с разными номерами узлов позволяют пересекать пути без поворота.
function graph(nodes:Node[],links:Link[]){
  const n=nodes.length,m=links.length
  const meta=JSON.stringify({version:1,nodes:n,edges:m,ways:1,names:[''],bounds:[],km:{}})
  const start=4+Math.ceil(meta.length/4)*4,offset=start+10*n+2*(n%2)
  const data=new Uint8Array(offset+12*m)
  new DataView(data.buffer).setUint32(0,start-4,true)
  data.set(new TextEncoder().encode(meta.padEnd(start-4)),4)
  const coords=new Int32Array(data.buffer,start,2*n),flags=new Uint8Array(data.buffer,start+8*n,2*n)
  nodes.forEach(([x,z,y=0],i)=>{
    coords[2*i]=Math.round(x*10);coords[2*i+1]=Math.round(z*10)
    flags[2*i+1]=Math.round(y*10)
  })
  const edges=new Uint32Array(data.buffer,offset,3*m)
  links.forEach(([a,b,f=single],i)=>edges.set([a,b,f<<16],3*i))
  return new Roads(data)
}

const view=(x=0,z=0):Focus=>({x,z,y:30,heading:Math.PI*.5,speed:0})
function driver(g:Roads,id:number,edge:number,done:number,kind:CarKind='sedan',speed=12,lane=0,reverse=false):Driver{
  const t=done/g.len[edge],d=drivingOffset(g,edge,lane,t)
  const p=g.point(edge,reverse?1-t:t,reverse?-d:d)
  return {x:p.x,z:p.z,y:p.y+.089,heading:p.heading+(reverse?Math.PI:0),
    id,edge,from:reverse?g.b[edge]:g.a[edge],done,lane,kind,speed,color:0,cruise:1,
    steer:0,stop:0,phase:0,brake:false,active:true,patrol:false}
}
function scene(g:Roads,...cars:Driver[]){
  const t=new Traffic(g)
  t.density=0
  t.cars.push(...cars)
  return t
}

// Независимая проверка габаритов по проекциям углов модели.
function corners(c:Driver){
  const u=Math.sin(c.heading),v=-Math.cos(c.heading),size=CAR_SIZE[c.kind]
  return [-.5,.5].flatMap(a=>[-.5,.5].map(b=>({
    x:c.x+u*a*size.length-v*b*size.width,z:c.z+v*a*size.length+u*b*size.width
  })))
}
function apart(a:Driver,b:Driver){
  if(Math.abs(a.y-b.y)>2.5)return
  const p=corners(a),q=corners(b)
  for(const c of [a,b])for(const h of [c.heading,c.heading+Math.PI*.5]){
    const project=({x,z}:{x:number;z:number})=>x*Math.sin(h)-z*Math.cos(h)
    const left=p.map(project),right=q.map(project)
    if(Math.max(...left)<=Math.min(...right)||Math.max(...right)<=Math.min(...left))return
  }
  assert.fail('Пересечение кузовов '+a.id+' и '+b.id+' в точке '+a.x+', '+a.z)
}

function avenues(centers=[0]){
  const nodes:Node[]=[],links:Link[]=[]
  for(const cx of centers)for(let z=-120;z<=120;z+=40){
    const first=nodes.length
    for(let x=-400;x<=400;x+=50){
      const i=nodes.push([cx+x,z])-1
      if(i>first)links.push([i-1,i,64|2])
    }
  }
  return graph(nodes,links)
}

test('Слабый, общий и обычный потоки разрежены, у машины игрока свободный старт',()=>{
  const g=avenues(),p=view()
  let previous=0
  for(const [density,budget,space] of [[.52,12,38],[.79,24,25],[1,36,18],[1.3,56,18]]){
    const t=new Traffic(g)
    t.density=density;t.reset(p)
    assert.ok(t.cars.length>previous&&t.cars.length<=Math.ceil(budget*.75))
    previous=t.cars.length
    assert.ok(t.cars.every(c=>distance(c,p)>=space))
    assert.ok(t.cars.filter(c=>distance(c,p)<98).length<=Math.ceil(budget*.26))
    const copy=new Traffic(g)
    copy.density=density;copy.reset(p)
    assert.deepEqual(t.cars,copy.cars)
    for(let k=0;k<40;k++){
      t.simulate([p],.05,k*.05)
      assert.ok(t.cars.length<=budget)
    }
  }
})

test('Обычная задержка таймера сохраняет один шаг, длинный такт делится на части',t=>{
  const traffic=new Traffic(avenues()),p=view()
  traffic.reset(p)
  const flow=t.mock.method(traffic['flow'],'begin')
  let time=0
  for(const [ms,count] of [[49,1],[50,1],[51,1],[55,1],[70,2],[100,2],[120,3]]){
    const calls=flow.mock.callCount()
    traffic.simulate([p],ms/1000,time)
    time+=ms/1000
    assert.equal(flow.mock.callCount()-calls,count,ms+' мс')
  }
})

test('Пополнение за радиусом снимка, видимые машины не исчезают при езде и повороте камеры',()=>{
  const t=new Traffic(avenues()),p=view()
  t.reset(p)
  assert.ok(TRAFFIC_SNAPSHOT>TRAFFIC_VIEW&&TRAFFIC_VIEW>=138)
  let added=0,removed=0
  for(let k=0;k<220;k++){
    const old=new Map(t.cars.map(c=>[c.id,{x:c.x,z:c.z,kind:c.kind}]))
    p.x+=1.05
    p.heading=k%60<30?Math.PI/2:-Math.PI/2
    p.speed=k%60<30?21:-21
    t.simulate([p],.05,k*.05,1)
    for(const c of t.cars){
      const before=old.get(c.id)
      if(!before){
        added++
        assert.ok(distance(c,p)>TRAFFIC_SNAPSHOT)
      }else assert.equal(c.kind,before.kind)
      old.delete(c.id)
    }
    for(const c of old.values()){
      removed++
      assert.ok(distance(c,p)>TRAFFIC_VIEW)
    }
    assert.ok(t.cars.length<=36)
  }
  assert.ok(added>0&&removed>0&&t.cars.some(c=>distance(c,p)<TRAFFIC_VIEW))
})

test('В комнате раздельные районы наполняются сразу, пустота не вызывает расстановку в кадре',()=>{
  const p=[view(),view(1000),view(2000),view(3000)]
  const t=new Traffic(avenues(p.map(h=>h.x)))
  t.density=.79;t.reset(p[0]);t.simulate(p,.05,0)
  for(const h of p)assert.ok(t.cars.filter(c=>distance(c,h)<TRAFFIC_VIEW).length>=2)
  assert.ok(t.cars.length<=4*24)
  t.cars.length=0
  for(let k=0;k<10;k++)t.simulate(p,.05,k*.05)
  assert.ok(t.cars.length>0)
  for(const c of t.cars)for(const h of p)assert.ok(distance(c,h)>TRAFFIC_SNAPSHOT)
  // Два игрока вместе переносятся в ранее не наблюдавшийся район.
  for(let k=0;k<10;k++)t.simulate([p[0]],.05,.5+k*.05)
  t.simulate([p[1],view(1005)],.05,1.05)
  assert.ok(t.cars.some(c=>distance(c,p[1])<TRAFFIC_VIEW))
  assert.ok(t.cars.length<=24)
})

test('Подключение по соседству не создаёт машин в поле зрения первого игрока',()=>{
  const p=view(),q=view(180),t=new Traffic(avenues())
  t.density=.79;t.reset(p)
  const known=new Set(t.cars.map(c=>c.id))
  for(let i=0;i<30;i++){
    t.simulate([p,q],.05,i*.05)
    for(const c of t.cars)if(!known.has(c.id)){
      assert.ok(distance(p,c)>TRAFFIC_SNAPSHOT)
      if(i>0)assert.ok(distance(q,c)>TRAFFIC_SNAPSHOT)
      known.add(c.id)
    }
  }
})

test('Узкий двусторонний проезд, тихая улица и дворы не принимают транзит',()=>{
  const g=graph([[-50,0],[0,0],[50,0],[0,40],[0,-40],[40,30]],[
    [0,1],[1,2,16|6],[1,3,ONE|16|8],[1,4,32|7],[1,5,QUIET|32|4]
  ])
  const p=view(),t=new Traffic(g)
  t.reset(p)
  assert.equal(t.cars.length,0)
  const c=driver(g,1,0,29)
  t.cars.push(c)
  for(let k=0;k<100;k++)t.simulate([p],.05,k*.05)
  assert.ok(c.active&&c.edge===0&&c.x<0&&c.speed<.2&&t.cars.includes(c))
})

test('У стоящего автобуса на соседнем звене остаётся интервал, после освобождения очередь едет',()=>{
  const g=graph([[-50,0],[0,0],[50,0]],[[0,1],[1,2]])
  for(const dt of [.12,.05,1/60]){
    const follower=driver(g,1,0,23,'sedan',22),bus=driver(g,2,1,7,'bus',0)
    const t=scene(g,follower,bus),p=view()
    bus.stop=10
    for(let k=0;k<6/dt;k++){
      t.simulate([p],dt,k*dt)
      apart(follower,bus)
    }
    const gap=bus.x-follower.x-(CAR_SIZE.bus.length+CAR_SIZE.sedan.length)*.5
    assert.ok(gap>=1.2&&gap<4&&follower.brake&&follower.speed===0)
    bus.stop=0
    for(let k=0;k<2/dt;k++){
      t.simulate([p],dt,6+k*dt)
      apart(follower,bus)
    }
    assert.ok(follower.speed>1)
  }
})

test('Встречные автобусы занимают разные полосы одного выхода и не тормозят',()=>{
  const f=32|3
  const g=graph([[-60,0],[-15,0],[15,0],[60,0]],[[0,1,f],[1,2,f],[2,3,f]])
  const a=driver(g,1,0,32,'bus',14),b=driver(g,2,2,32,'bus',14,0,true)
  const t=scene(g,a,b),p=view()
  for(let k=0;k<60;k++){
    t.simulate([p],.05,k*.05)
    apart(a,b)
    assert.ok(!a.brake&&!b.brake)
  }
  assert.ok(a.x>10&&b.x< -10)
})

test('На плавном изгибе оси встречных машин пересекаются впереди, полосы остаются свободны',()=>{
  const f=32|3
  const g=graph([[-50,0],[0,0],[49,10]],[[0,1,f],[1,2,f]])
  const a=driver(g,1,0,35),b=driver(g,2,1,35,'sedan',12,0,true)
  const t=scene(g,a,b),p=view()
  for(let k=0;k<40;k++){
    t.simulate([p],.05,k*.05)
    apart(a,b)
    assert.ok(!a.brake&&!b.brake)
  }
  assert.ok(a.edge===1&&b.edge===0)
})

test('При равном подходе к перекрёстку проезжают оба, при разных высотах нет ожидания',()=>{
  for(const y of [0,6])for(const reverse of [false,true]){
    const g=graph([[-50,0],[0,0],[50,0],[0,50,y],[0,0,y],[0,-50,y]],[
      [0,1],[1,2],[3,4],[4,5]
    ])
    const a=driver(g,1,0,31),b=driver(g,2,2,31)
    const t=scene(g,...(reverse?[b,a]:[a,b])),p=view()
    let yielded=false
    for(let k=0;k<45;k++){
      t.simulate([p],.1,k*.1)
      apart(a,b)
      if(a.x<=0&&b.brake)yielded=true
      if(y&&a.x<=0)assert.ok(!a.brake&&!b.brake)
      if(!y&&a.x<=0)assert.ok(b.z>2)
    }
    assert.equal(yielded,!y)
    assert.ok(a.x>6&&b.z< -4)
  }
})

test('Два ряда сливаются в один, при одинаковой позиции есть ведущий',()=>{
  const g=graph([[-50,0],[0,0],[50,0]],[[0,1,ONE|32|3],[1,2]])
  const a=driver(g,1,0,31),b=driver(g,2,0,31,'sedan',12,1),p=view()
  const t=scene(g,b,a)
  for(let k=0;k<100;k++){
    t.simulate([p],.05,k*.05)
    apart(a,b)
  }
  assert.ok(a.edge===1&&b.edge===1&&a.x>b.x)
})

test('На повороте водитель пропускает занятый выход и не сдвигается на остановке',()=>{
  const g=graph([[-50,0],[0,0],[0,-50]],[[0,1],[1,2]])
  const c=driver(g,1,0,24),bus=driver(g,2,1,8,'bus',0),p=view()
  const t=scene(g,c,bus)
  bus.stop=12
  for(let k=0;k<120;k++){
    t.simulate([p],.05,k*.05)
    apart(c,bus)
  }
  assert.ok(c.brake&&c.speed===0)
  const before=[c.x,c.z,c.heading,c.done]
  for(let k=0;k<20;k++)t.simulate([p],.05,6+k*.05)
  assert.deepEqual([c.x,c.z,c.heading,c.done],before)
  bus.stop=0
  for(let k=0;k<65;k++){
    const old={x:c.x,z:c.z}
    t.simulate([p],.05,7+k*.05)
    apart(c,bus)
    assert.ok(distance(c,old)<1.1)
  }
  assert.ok(c.edge===1&&c.z< -5)
})

test('Край поворачивающего автобуса не задевает стоящий сбоку седан',()=>{
  const g=graph([[0,50],[0,0],[50,0],[3.1,50],[3.1,-3],[3.1,-50]],[[0,1],[1,2],[3,4],[4,5]])
  const bus=driver(g,1,0,47,'bus',6),other=driver(g,2,2,51,'sedan',0)
  const t=scene(g,bus,other),p=view()
  other.stop=10
  for(let k=0;k<30;k++){
    t.simulate([p],.1,k*.1)
    apart(bus,other)
  }
  assert.ok(bus.brake&&bus.speed===0)
  other.active=false
  for(let k=0;k<30;k++)t.simulate([p],.1,3+k*.1)
  assert.ok(bus.edge===1&&bus.x>5)
})

test('Водитель учитывает длинный кузов героя и возобновляет ход на другом уровне',()=>{
  const g=graph([[-50,0],[0,0],[50,0]],[[0,1],[1,2]])
  const c=driver(g,1,0,18,'sedan',17),t=scene(g,c)
  const p:Focus={...view(2),kind:'bus',y:.089}
  for(let k=0;k<120;k++)t.simulate([p],.05,k*.05)
  const gap=p.x-c.x-(CAR_SIZE.bus.length+CAR_SIZE.sedan.length)*.5
  assert.ok(gap>1.3&&gap<5&&c.speed===0)
  p.y+=6
  for(let k=0;k<20;k++)t.simulate([p],.05,6+k*.05)
  assert.ok(c.speed>2)
})

test('Спокойный поток сохраняет трамвай с двумя вагонами',()=>{
  const t=new Traffic(avenues())
  const p=onRails(platforms.find(p=>p.seed===35920)!.s)
  t.density=.52
  t.reset(p)
  t.simulate([{...p,heading:0,speed:0}],.05,0)
  assert.ok(t.trams.visible.length>0&&t.trams.cars.length>=2)
})
