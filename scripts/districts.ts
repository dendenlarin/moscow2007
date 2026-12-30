import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {inside,segmentDistance2} from '../src/math.ts'

type Area={id:string,name:string,okrug:string,rings:number[][]}
const rows:Area[]=JSON.parse(readFileSync(new URL('./districts.json',import.meta.url),'utf8'))
export const districts=rows.map(d=>{
  let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity
  for(const p of d.rings)for(let i=0;i<p.length;i+=2){
    const x=p[i]=p[i]/10,z=p[i+1]=p[i+1]/10
    x0=Math.min(x,x0);x1=Math.max(x,x1);z0=Math.min(z,z0);z1=Math.max(z,z1)
  }
  return {...d,x0,z0,x1,z1}
})
export type District=typeof districts[number]
export const academic='45293554'
export function sectorAt(x:number,z:number){
  if(z<6300)return 1
  if(z<7220)return x < -2800?2:3
  return x < -3050?4:5
}

const normalized=(t:string)=>t.trim().toLowerCase().replaceAll('ё','е')
export function findDistrict(query:string){
  const area=districts.find(d=>d.id===query||normalized(d.name)===normalized(query))
  if(!area)throw Error('Неизвестный район. Список в docs/districts.md')
  return area
}

// Граница 2009 года состоит из незамкнутых звеньев. Считаем пересечения
// луча со всеми звеньями вместе. Не соединяем концы отдельных линий.
const border:number[][][]=JSON.parse(gunzipSync(readFileSync(
  new URL('../public/map/border.bin',import.meta.url))).toString())
const bands=new Map<number,number[][]>()
for(const line of border)for(let i=1;i<line.length;i++){
  const [a,b]=line[i-1],[x,z]=line[i]
  for(let n=Math.floor(Math.min(z,b)/256);n<=Math.floor(Math.max(z,b)/256);n++){
    if(!bands.has(n))bands.set(n,[])
    bands.get(n)!.push([a,b,x,z])
  }
}
function inCity(x:number,z:number){
  let hit=false
  for(const [a,b,c,d] of bands.get(Math.floor(z/256))??[])
    if((b>z)!==(d>z)&&x<a+(c-a)*(z-b)/(d-b))hit=!hit
  return hit
}

export function inDistrict(d:District,x:number,z:number){
  if(x<d.x0||x>d.x1||z<d.z0||z>d.z1)return false
  let hit=false
  for(const p of d.rings)if(inside(x,z,p))hit=!hit
  return hit
}

// Внешняя граница сменилась. Участки старой Москвы вне всех более
// поздних контуров закрепляем за ближайшим районом и помечаем в отчёте.
export function locate(x:number,z:number){
  if(!inCity(x,z))return
  for(const d of districts)if(inDistrict(d,x,z))return {d,fringe:false}
  let best=Infinity,nearest=districts[0]
  for(const d of districts){
    if(Math.max(0,d.x0-x,x-d.x1)**2+Math.max(0,d.z0-z,z-d.z1)**2>=best)continue
    for(const p of d.rings)for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
      const dist=segmentDistance2(x,z,p[i],p[i+1],p[j],p[j+1])
      if(dist<best){best=dist;nearest=d}
    }
  }
  if(best>5000**2)throw Error('Проверь запас на краю города у '+x+', '+z)
  return {d:nearest,fringe:true}
}
