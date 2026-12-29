/** Третий план. Оценочные размеры домов и покрытие земли для горизонта.
 * В старых и новых планах сохраняется независимый порядок и отдельные файлы. */
import {readFileSync,writeFileSync} from 'node:fs'
import {gunzipSync,gzipSync} from 'node:zlib'
import {CHUNK,HOUSE,PARK,GRASS,WATER,WORKS,PITCH,LOT,PAVING,decodeFeature,type Feature} from '../src/world/tiles'
import {patchHouses,TOWER,type Housing} from '../src/world/houses'
import {radialSights} from '../src/models/sights'
import {area,dist2,gridKey,inside,ungrid} from '../src/math'

const dir='public/map/'
const catalog=JSON.parse(readFileSync(dir+'catalog.json','utf8'))
const [x0,z0,x1,z1]=catalog.bounds
const w=(x1-x0)/32,h=(z1-z0)/32
const cover=new Uint8Array(w*h)
const classes=new Map([[WORKS,1],[PAVING,1],[LOT,1],[PITCH,2],[GRASS,2],[PARK,3],[WATER,4]])
const get=(name:string)=>JSON.parse(gunzipSync(readFileSync(dir+name+'.bin')).toString())
const geometry=[new Map<number,number[]>(),new Map<number,number[]>()]
const keys=(name:string)=>new Set<string>(catalog.layers[name].files)

function surface(f:Feature){
  const k=classes.get(f.kind)
  if(!k)return
  const i0=Math.max(0,Math.ceil((f.minX-x0)/32)),i1=Math.min(w-1,Math.floor((f.maxX-x0)/32))
  const j0=Math.max(0,Math.ceil((f.minZ-z0)/32)),j1=Math.min(h-1,Math.floor((f.maxZ-z0)/32))
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
    const n=j*w+i
    if(cover[n]<k&&inside(x0+i*32,z0+j*32,f.p))cover[n]=k
  }
}

function add(f:Feature,layer:number){
  const {p,x,z}=f
  const a=Math.abs(area(p))
  if(f.height<6.4||a<99||a*f.height<980||((f.house?.flags??0)&TOWER)||x<x0||z<z0||x>=x1||z>=z1)return
  if(radialSights.some(s=>dist2(f,s)<s.radius*s.radius))return
  // Поворачиваем вдоль самой длинной грани. Для Г- и П-образных домов
  // сужаем объём, чтобы издалека дом не перекрывал всю улицу.
  let longest=0,angle=0
  for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
    const dx=p[i]-p[j],dz=p[i+1]-p[j+1],d=dx*dx+dz*dz
    if(d>longest){angle=Math.atan2(dz,dx);longest=d}
  }
  const theta=Math.round(angle*32/Math.PI)&31
  const u=Math.cos(theta*Math.PI/32),v=Math.sin(theta*Math.PI/32)
  let min=Infinity,top=Infinity,max=-Infinity,bottom=-Infinity
  for(let i=0;i<p.length;i+=2){
    const x=p[i]*u+p[i+1]*v,z=p[i+1]*u-p[i]*v
    min=Math.min(min,x);max=Math.max(max,x);top=Math.min(top,z);bottom=Math.max(bottom,z)
  }
  const length=max-min,depth=bottom-top
  const scale=Math.min(1,Math.sqrt(a/(length*depth||1))+.1)
  const px=(min+max)*.5,pz=(top+bottom)*.5
  const X=Math.round(px*u-pz*v),Z=Math.round(px*v+pz*u)
  if(X<x0||Z<z0||X>=x1||Z>=z1)return
  const key=gridKey(Math.floor(X/512),Math.floor(Z/512))
  const tiles=geometry[layer]
  const row=tiles.get(key)??[]
  const m=(n:number)=>Math.min(255,Math.max(1,Math.round(n)))
  row.push((X-x0)&255,(X-x0)>>8,(Z-z0)&255,(Z-z0)>>8,m(length*scale),m(depth*scale),m(f.height),theta*8+f.style)
  tiles.set(key,row)
}

const archive=keys('archive'),infill=keys('infill'),homes=new Set<string>(catalog.housing.files)
for(const name of new Set([...archive,...infill,...homes])){
  const [x,z]=name.split('_').map(s=>Number(s)*CHUNK)
  const plans:Housing=homes.has(name)?get('housing/'+name):[[],[]]
  const layers=[archive.has(name)?get('archive/'+name):[],infill.has(name)?get('infill/'+name):[],plans[0]]
    .map(records=>records.map((r:number[])=>decodeFeature(r,x,z)))
  patchHouses(plans,layers,x,z)
  for(const [i,layer] of layers.entries())for(const f of layer){
    if(f.kind===HOUSE)add(f,i===0?0:1)
    else if(i===0)surface(f)
  }
}

function save(name:string,raw:Uint8Array){
  const b=gzipSync(raw,{level:8})
  writeFileSync(dir+name+'.bin',b)
  console.log(name,raw.length,b.length)
}
for(const [i,bins] of geometry.entries()){
  const arr:number[]=[]
  let total=0
  for(const key of [...bins.keys()].sort((a,b)=>a-b)){
    const [x,z]=ungrid(key)
    const b=bins.get(key)!
    const count=b.length/8
    if(count>65535||Math.abs(x)>127||Math.abs(z)>127)throw Error('Размер ячейки')
    arr.push(x+128,z+128,count&255,count>>8,...b)
    total+=count
  }
  console.log(total,'домов',bins.size,'блоков')
  save(i?'distant-infill':'distant-archive',Uint8Array.from(arr))
}
save('distant-ground',cover)
