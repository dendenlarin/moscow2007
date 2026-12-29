import {existsSync,readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {AddressBook,evidence} from '../src/world/addresses.ts'
import {patchHouses,type Housing} from '../src/world/houses.ts'
import {CHUNK,HOUSE,decodeFeature} from '../src/world/tiles.ts'

const load=(key:string)=>{
  const path='public/map/'+key+'.bin'
  if(!existsSync(path))return []
  return JSON.parse(gunzipSync(readFileSync(path)).toString())
}

const query=process.argv.slice(2).join(' ').trim()
if(!query){
  console.error('Укажи адрес, например npm run house -- "Большая Черёмушкинская 2 к4"')
  process.exit(1)
}
const book=new AddressBook(load('addresses'))
const near={x:0,z:0}
const hit=book.exact(query,near)
if(!hit){
  console.log('Нужны точные улица, номер и корпус. Ближайшие совпадения')
  for(const a of book.search(query,near,8))console.log('  '+a.street+', '+a.no)
  process.exit(1)
}

const name=hit.street+', '+hit.no
const url='/?address='+encodeURIComponent(name)
console.log(name)
const info=evidence(hit)
console.log(info.facts+'\n'+info.note)
console.log('В игре      https://moscow2007.dendenlarin.online'+url)
console.log('Локально    http://127.0.0.1:5173'+url)

// Сверяем адрес с контуром в готовых данных. Порядок слоёв как в CityData.
const x=Math.floor(hit.x/CHUNK),z=Math.floor(hit.z/CHUNK)
let matches=0
for(let i=x-1;i<=x+1;i++)for(let j=z-1;j<=z+1;j++){
  const tile=i+'_'+j
  const data:Housing=load('housing/'+tile)
  if(!data.length)continue
  const ids=data[1].filter(r=>r.length>3&&r[12]===hit.street&&r[13]===hit.no)
  if(!ids.length)continue
  const layers=[load('archive/'+tile),load('infill/'+tile),data[0]]
    .map(rows=>rows.map((row:number[])=>decodeFeature(row,i*CHUNK,j*CHUNK)))
  patchHouses(data,layers,i*CHUNK,j*CHUNK)
  for(const [layer,index,seed] of ids){
    const f=layers[layer][index]
    if(f.kind!==HOUSE||f.seed!==seed)continue
    matches++
    console.log('\nКонтур',JSON.stringify({tile,layer,index,seed}))
    console.log('Центр X, Z',f.x.toFixed(1),f.z.toFixed(1),'м. Высота',f.height.toFixed(1),'м')
    console.log('Входов по карте',(f.entrances?.length??0)/2,'· расчётных',(f.estimatedDoors?.length??0)/2)
    if(process.env.MSK_WALLS==='1'){
      const p=f.p
      for(let k=0,prev=p.length-2;k<p.length;prev=k,k+=2){
        const w=Math.hypot(p[k]-p[prev],p[k+1]-p[prev+1])
        console.log('Стена',k/2,'· начало',p[prev].toFixed(1),p[prev+1].toFixed(1),'· конец',p[k].toFixed(1),p[k+1].toFixed(1),'·',w.toFixed(2),'м')
      }
    }
  }
}
if(!matches)console.log('Профиль дома не найден. Проверь контур и специальные модели отдельно.')
if(matches>1)console.log('У адреса несколько контуров. Сопоставь центры с картой.')
