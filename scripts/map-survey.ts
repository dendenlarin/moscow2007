import {mkdirSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {catalog,city,model,roads} from '../tests/fixture.ts'
import {gridKey} from '../src/math.ts'
import {createMetro} from '../src/world/metro.ts'
import {registerMouths} from '../src/world/metro-south.ts'
import {registerDeepMouths} from '../src/world/metro-deep-doors.ts'
import {CELL} from '../src/world/roads.ts'
import {CHUNK,HOUSE,type Feature} from '../src/world/tiles.ts'
import {GARAGE,HAS_HEIGHT,INDUSTRIAL,SKYBRIDGE,STUDY,TOWER,WORKSITE} from '../src/world/houses.ts'
import {surveyStreets,type Hit} from './survey-streets.ts'

export const areas={
  academic:[-4000,6000,-1150,8150],
  proletarskaya:[2500,1900,3980,4750]
}
const bounds:number[]=catalog.bounds
const xy=(x:number,z:number)=>x.toFixed(1)+','+z.toFixed(1)
let prepared=false

// Приоритет для проверки по источникам. Эвристика не устанавливает число этажей.
export function heightCandidate(f:Feature):Hit|undefined{
  const h=f.house
  if(f.kind!==HOUSE||f.height<22||h?.levels||f.underpass||f.volumes?.length||
    (h?.flags??0)&(HAS_HEIGHT|GARAGE|INDUSTRIAL|SKYBRIDGE|STUDY|TOWER|WORKSITE))return
  const address=[h?.street,h?.no].filter(Boolean).join(' ')
  return {kind:'height-review',x:f.x,z:f.z,street:h?.street||undefined,
    key:'height-review:'+f.seed+'@'+xy(f.x,f.z)+'/'+xy(f.p[0],f.p[1]),
    detail:(address||'без адреса')+' · '+f.height.toFixed(1)+' м в игре · '+(h?'нет этажности':'нет профиля'),
    score:Math.min(70,Math.floor(f.height))}
}

export async function survey(box:number[]){
  const [x0,z0,x1,z1]=box
  if(box.length!==4||!box.every(Number.isFinite)||x0>=x1||z0>=z1||
    x0<bounds[0]||z0<bounds[1]||x1>bounds[2]||z1>bounds[3])throw Error('Нужны границы внутри карты '+bounds.join(','))
  const world=city(),rows=new Map<string,Hit>()
  if(!prepared){
    const stations=createMetro().stations
    registerMouths(model,stations)
    registerDeepMouths(model,stations)
    prepared=true
  }
  const inside=(x:number,z:number)=>x>=x0&&x<x1&&z>=z0&&z<z1
  const emit=(h:Hit)=>{
    if(!inside(h.x,h.z))return
    const prev=rows.get(h.key)
    if(!prev||h.score>prev.score||h.score===prev.score&&h.detail<prev.detail)rows.set(h.key,h)
  }
  let regions=0,buildings=0
  const xs:number[]=[]
  for(let i=Math.floor(x0/CHUNK);i<Math.ceil(x1/CHUNK);i++)xs.push(i)
  for(let j=Math.floor(z0/CHUNK);j<Math.ceil(z1/CHUNK);j++){
    for(const i of xs){
      // Загружаем соседей по обе стороны шва. В CityData остаётся девять регионов.
      await world.load({x:(i+.5)*CHUNK,z:(j+.5)*CHUNK},CHUNK/2+40)
      regions++
      surveyStreets(world,roads,i,j,emit)
      const n=CHUNK/CELL
      for(let u=0;u<n;u++)for(let v=0;v<n;v++)
        for(const f of world.owned(gridKey(i*n+u,j*n+v))){
          if(f.kind!==HOUSE||!inside(f.x,f.z))continue
          buildings++
          const hit=heightCandidate(f)
          if(hit)emit(hit)
        }
    }
    xs.reverse()
  }
  const hits=[...rows.values()].sort((a,b)=>b.score-a.score||(a.key<b.key?-1:1))
  const counts:Record<string,number>={}
  for(const h of hits)counts[h.kind]=(counts[h.kind]??0)+1
  return {box,regions,buildings,counts,hits}
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const [flag,arg,extra]=process.argv.slice(2)
  const preset=arg==='academic'||arg==='proletarskaya'?arg:undefined
  const box=flag==='--preset'&&preset?areas[preset]:flag==='--all'&&!arg?bounds:
    flag==='--box'&&arg&&arg.split(',').every(t=>t.trim())?arg.split(',').map(Number):undefined
  if(!box||extra!==undefined)throw Error('npm run survey -- --preset academic | --preset proletarskaya | --box x0,z0,x1,z1 | --all')
  const result=await survey(box)
  const file='.cache/map-survey-'+(preset??flag.slice(2))+'.json'
  mkdirSync('.cache',{recursive:true})
  writeFileSync(file,JSON.stringify(result,null,2)+'\n')
  console.log(file,{regions:result.regions,buildings:result.buildings,counts:result.counts})
}
