/** Скоростной профиль и расписание вычисляются в игре. Здесь нужны
 * только реальные оси колей и привязка посадок к направлению движения. */
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {CHUNK,CityData,STOP,TRAMLINE,decodeFeature,type Feature} from '../src/world/tiles.ts'
import {singleTrack} from '../src/world/tramways.ts'
import {trackOffset,tramSections} from '../src/world/turnouts.ts'

const catalog=JSON.parse(readFileSync('public/map/catalog.json','utf8'))
const read=(key:string)=>gunzipSync(readFileSync('public/map/'+key+'.bin'))
const get=(key:string)=>JSON.parse(read(key).toString())

// От Университета до Калужской площади и обратно. Минус указывает
// обратный ход исходной линии, на общей оси всегда занимаем правый путь.
const course=[
  59341,39509,21198,21199,26262,27863,27847,10295,28349,10294,10292,
  27855,28176,10289,10288,-45385,-45384,-46815,-57106,-57104,-38491,-39268,-37859,22185,35684,
  -22185,37859,39268,38491,57104,57106,46815,45384,45385,10287,10290,
  28175,17725,28170,10291,10293,27856,10296,27848,27862,26263,-21199,-21198,-39509,-59341,50162
]
const stations=[
  [6810,15258,15254,39477,35921,36152,35920,35918,35924,35928,48077,48042,48235,
    3865,25923,25924,25925,25926,25927,25928,25929,24599,51944,41805,41804],
  [51947,41805,41807,41808,41809,58219,3860,39800,61911,3862,3863,25922,
    48238,48076,48084,23598,35923,35917,35919,36151,35922,6814,6813,6812,15259,6808]
]
const links=new Map<string,Feature[]>(),tracks:Feature[]=[],platforms:Feature[]=[]
for(const layer of ['archive','grounds'])for(const key of catalog.layers[layer].files){
  const [i,j]=key.split('_').map(Number)
  if(i< -3||i>0||j<1||j>4)continue
  for(const row of get(layer+'/'+key)){
    if(row[0]!==TRAMLINE&&row[0]!==STOP)continue
    const f=decodeFeature(row,i*CHUNK,j*CHUNK)
    if(f.kind===STOP){platforms.push(f);continue}
    tracks.push(f)
    for(let n=0;n<f.p.length;n+=2){
      const k=f.p[n]+' '+f.p[n+1],list=links.get(k)??[]
      if(!list.includes(f))list.push(f)
      links.set(k,list)
    }
  }
}
const world=new CityData(catalog,async()=>[])
world.at=(x,z)=>links.get(x+' '+z)??[]
type Point={x:number,z:number}
const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
function way(seed:number){
  const offset=singleTrack.has(Math.abs(seed))?0:trackOffset*Math.sign(seed)
  const parts=tracks.filter(f=>f.seed===Math.abs(seed)).map(f=>{
    const ps=tramSections(f,world).map(p=>({x:p.x+p.nx*offset,z:p.z+p.nz*offset}))
    return seed>0?ps:ps.reverse()
  })
  // Нарезка фрагментов в разных ячейках не сохраняет их порядок.
  let index=parts.findIndex(p=>parts.every(q=>p===q||dist(q.at(-1)!,p[0])>.01))
  const path:Point[]=[]
  while(parts.length){
    if(index<0)throw Error('Разрыв пути '+seed)
    const points=parts.splice(index,1)[0]
    path.push(...points.slice(path.length?1:0))
    index=parts.findIndex(p=>dist(path.at(-1)!,p[0])<.01)
  }
  // Остриё стрелки заходит на смежный участок. Проходим его один раз.
  if(seed===26262)path.pop()
  if(seed===10290)path.splice(-2)
  if(seed===27847||seed===-22185)path.splice(0,2)
  if(seed===26263)path.shift()
  return path
}

const line=course.flatMap(way).filter((p,i,a)=>!i||dist(a[i-1],p)>.1)
if(dist(line[0],line.at(-1)!)>.01)throw Error('Не замкнут круг')
let length=0
const along=line.map((p,i)=>length+=i?dist(line[i-1],p):0)
const names:string[]=[]
const stops=stations.flatMap((ids,side)=>ids.map(id=>{
  let best=4,at=0,name:string|undefined
  for(const f of platforms)if(f.seed===id)for(let i=1;i<line.length;i++){
    if((along[i]<length*.5?0:1)!==side)continue
    const a=line[i-1],b=line[i],u=b.x-a.x,v=b.z-a.z
    const t=Math.max(0,Math.min(1,((f.p[0]-a.x)*u+(f.p[1]-a.z)*v)/(u*u+v*v)))
    const d=Math.hypot(f.p[0]-a.x-t*u,f.p[1]-a.z-t*v)
    if(d<best){best=d;at=along[i-1]+dist(a,b)*t;name=f.stopName}
  }
  if(!at||!name)throw Error('Проверить путь и название остановки '+id)
  names.push(name)
  // На Загородном метка пути оказывается напротив глухой стены.
  // Доводим оба вагона до открытой стороны квартала, не меняя ось пути.
  if(id===3865)at+=49
  return [id,Math.round(at*10)]
}))
for(let i=1;i<stops.length;i++)if(stops[i][1]-stops[i-1][1]<900)
  throw Error('Проверить порядок посадок '+stops[i][0])
const path=line.map(({x,z})=>[Math.round(x*100),Math.round(z*100)])
writeFileSync('src/world/line26.json',JSON.stringify({path,stops,names})+'\n')
console.log('Линия 26',Math.round(length),'м, точек',line.length,'остановок',stops.length)
