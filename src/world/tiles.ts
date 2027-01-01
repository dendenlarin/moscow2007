import {leninskySite} from './leninsky.ts'
import {kanatchikovoStore} from './kanatchikovo.ts'
import {kozhukhovskyPlan} from './kozhukhovsky-plan.ts'
import {kotlovkaEast} from './kotlovka-east.ts'
import {profQuarterWalks} from './prof-quarter.ts'
import {novoQuarter} from './cheryomushki-south-03.ts'
import {raiseRedOffice} from './red-office.ts'
import {raiseServiceCentre} from './novocheryomushkinskaya-23k5.ts'
import {cheryomushkiSouth} from './cheryomushki-south.ts'
import {dubrovkaPlan} from './dubrovka-plan.ts'
import {shvernikaGable} from './shvernika-11.ts'
import {academicEast} from './academic-east.ts'
import {loopDoors} from './cheryomushki-loop.ts'
import {southeastHouses} from './academic-southeast.ts'
import {shvernikaWalk} from './shvernika-15.ts'
import {templeOutline} from './hram-troitsy.ts'
import {academicNorth} from './academic-north.ts'
import {raiseSteklov} from './gubkina-8.ts'
import {simonovskyHouses} from './simonovsky-val.ts'
import {gagarinWalks} from './gagarin-block.ts'
import {moskvaStoreProfile} from './moskva-store.ts'
import {vavilovaCorner} from './vavilova-48.ts'
import {raiseDiet} from './cheryomushkinskaya-11.ts'
import {raiseGarage} from './vavilova-21.ts'
import {singleTrack} from './tramways.ts'
import {raiseNovye} from './profsoyuznaya-58.ts'
import {siteBases} from './site-bases.ts'
import {isFillingStation,stationBases} from './academic-fuel.ts'
import {raiseOcean} from './okeanologii.ts'
import {profSquareBases} from './prof-square.ts'
import {academicBases} from './academic.ts'
import {raiseKosygina} from './kosygina-8.ts'
import {railBanks,lowerTracks,upperTracks} from './petro-rail.ts'
import {alignPetroNorth} from './petro-north.ts'
import {petroPaths} from './petro-paths.ts'
import {raiseZelinsky} from './leninsky-47.ts'
import {railBases,excavation,pavelSite,kurskSteps} from './railways.ts'
import {bridgeWay,luzhnikiRail} from './river-crossings.ts'
import {fortressBases,wallSeed} from './fortress.ts'
import {bases} from './landmarks.ts'
import {relief} from './relief.ts'
import {portico,piers} from './portico.ts'
import { readData } from '../assets.ts'
import { gridKey, segmentDistance2, type Vec } from '../math.ts'
import { inFeature, patchHouses, SKYBRIDGE, type House, type Housing, type Volume, type Arcade } from './houses.ts'
import { CELL } from './roads.ts'

// Навесы встречных лестниц и две ротонды М9 в архиве записаны как
// глухие одноэтажные дома. На улице им соответствуют проёмы с парапетами.
const metroRoofs=new Map<number,number[]>([
  [24772,[-2098.2,-16595.65]],[25115,[-2011.65,-16588.6]],
  [25118,[-2013.9,-16349.7]],[25120,[-2090.65,-16352.25]],
  [4162,[-1158.5,-14955.95]],[2929,[-928.85,-14862.6]],[2964,[-969,-14917.9]],
  [17443,[-1848.6,-10932.55]],[17840,[-1915.75,-10702.15]]
])
const supports=[excavation,pavelSite,kurskSteps,...railBanks,...railBases,...fortressBases,...academicBases,...profSquareBases,...stationBases,...siteBases,...bases,...piers.map(p=>({p,x:portico.x,z:portico.z,height:portico.spring}))]
export const CHUNK = 2048
// Коллизии поездов, арок, ограждений и памятников нужны только в своём районе.
const supportsByRegion=new Map<number,typeof supports>()
for(const base of supports){
  const key=gridKey(Math.floor(base.x/CHUNK),Math.floor(base.z/CHUNK))
  const list=supportsByRegion.get(key)??[]
  list.push(base)
  supportsByRegion.set(key,list)
}
export const HOUSE=0, PARK=1, WATER=2, GRASS=3, WORKS=4, PAVING=5, RAIL=6, TRAMLINE=7,
  PATH=8, WALL=9, PITCH=10, LOT=11, TREE=12, STOP=13, METRO=14, KIOSK=15, YARD=16
export {yardAsphalt} from './access.ts'
// У PATH 2 третье поле записи — ширина в дециметрах. decodeFeature
// переводит его в метры. Ноль сохраняет обычную ширину старых проездов.
export const laneWidth=(f:Feature)=>f.height||4.32
export interface Feature {
  kind: number
  style: number
  height: number
  seed: number
  x: number
  z: number
  minX: number
  minZ: number
  maxX: number
  maxZ: number
  p: Float32Array
  stopName?: string
  house?: House
  volumes?: Volume[]
  arcade?:Arcade
  minLevel?:number
  /** Для этого контура проверен объём. План не даёт мест дверей, витрин и табличек. */
  planOnly?:boolean
  underpass?:boolean
  entrances?: number[]
  estimatedDoors?: number[]
  holes?: Float32Array[]
}
export type Plan={p:number[];height:number;levels:number;source:number;ref:number;construction:boolean}
export type Plans=Record<string,Plan>
export type Catalog = {
  models?:Plans
  chunk: number; version: number; bounds: number[]
  housing?: { files:string[]; all:Record<string,number>; moscow:Record<string,number> }
  layers: Record<string,{files:string[];count:Record<string,number>}>
}
interface Region {
  key: number
  touched: number
  items: Feature[]
  keys: Set<number>
}
// У остановки в поле варианта может лежать название. После координат
// места остановки трамвая передаётся отрезок вдоль посадочной площадки.
type Row=number[]|[typeof STOP,string,number,number,number,number,...number[]]
export function decodeFeature(row: Row, originX: number, originZ: number): Feature {
  let x=originX*10,z=originZ*10
  let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity
  const p=new Float32Array(row.length-4)
  for (let n=4;n<row.length;n+=2) {
    x+=+row[n]; z+=+row[n+1]
    const px=p[n-4]=x*.1,pz=p[n-3]=z*.1
    minX=Math.min(minX,px); minZ=Math.min(minZ,pz)
    maxX=Math.max(maxX,px); maxZ=Math.max(maxZ,pz)
  }
  if(row[0]===STOP){minX=maxX=p[0];minZ=maxZ=p[1]}
  const style=row[1]
  return {kind:row[0],style:typeof style==='number'?style:0,stopName:typeof style==='string'?style:undefined,
    height:row[2]*.1,seed:row[3],x:(minX+maxX)/2,z:(minZ+maxZ)/2,
    minX,minZ,maxX,maxZ,p}
}

const keyAt = (x: number,z: number) => gridKey(Math.floor(x/CELL), Math.floor(z/CELL))
const empty: Feature[] = []

/** Каждый объект строится один раз. Для столкновений добавляем ссылки во все
 * пересечённые ячейки с небольшим запасом по габариту машины. */
export class CityData {
  private grounds:Set<string>
  private profiles:Set<string>
  private layers: [string,Set<string>][]
  private queue = new Map<number,Promise<Region>>()
  private regions = new Map<number,Region>()
  private owners = new Map<number,Feature[]>()
  private nearby = new Map<number,Feature[]>()
  private serial = 0
  private lastX = Infinity
  private lastZ = Infinity
  private retry=0
  private attempts=0
  private sequence=0
  onError: ((e: unknown)=>void) | null = null
  onRegion: (()=>void) | null = null

  constructor(private catalog: Catalog, readonly reader: <T>(path:string)=>Promise<T> = readData,
    private readonly mapOnly=false) {
    if (catalog.chunk !== CHUNK || catalog.version !== 1) throw Error('Несовместимый каталог карты')
    this.profiles=new Set(catalog.housing?.files)
    this.grounds=new Set(catalog.layers.grounds?.files)
    // У индексов в поправках фиксированный порядок слоёв.
    this.layers = ['archive','infill'].map(k=>[k,new Set(catalog.layers[k]?.files)])
  }
  /** Для плана и выбора адреса нужны только дома и пути в соседних ячейках. */
  forMap() { return new CityData(this.catalog,this.reader,true) }
  get plans(){return this.catalog.models}
  get count() { return this.regions.size }
  get pending() { return this.queue.size }
  owned(key: number) { return this.owners.get(key) ?? empty }
  at(x: number,z: number) { return this.nearby.get(keyAt(x,z)) ?? empty }
  /** Внутриквартальный асфальт и пешеходные дорожки хранятся отдельно
   * от маршрутного графа. С запасом проверяем и место под дерево. */
  onPath(x:number,z:number,padding=0,driving=false){
    return this.nearLine(x,z,padding,driving?'lane':'path')
  }
  onPaving(x:number,z:number,padding=0){
    return this.nearLine(x,z,padding,'paving')||this.has(x,z,LOT)
  }
  onTrack(x:number,z:number,padding=0,railOnly=false){
    return this.nearLine(x,z,padding,railOnly?'rail':'track')
  }
  private nearLine(x:number,z:number,padding:number,kind:'lane'|'path'|'paving'|'track'|'rail'){
    for(const f of this.at(x,z)){
      let w=padding
      if(kind==='track'||kind==='rail'){
        if(f.kind!==RAIL&&(kind==='rail'||f.kind!==TRAMLINE))continue
        if(f.kind===RAIL){
          if(lowerTracks(f.seed,f.x,f.z))w+=f.x< -3060?10.86:7.15
          else if(upperTracks(f.seed,f.x,f.z))w+=f.z> -9720&&f.z< -9160?12:5.72
          else w+=luzhnikiRail(f.seed,f.x,f.z)?5.93:2.16
        }else w+=singleTrack.has(f.seed)?1.78:3.72
      }else if(kind==='paving'&&f.kind===YARD){
        w+=1.44
      }else{
        if(f.kind!==PATH||kind==='lane'&&f.style!==2)continue
        w+=f.style===2?laneWidth(f)*.5:f.style===3?.66:f.style>=5?1.65:1.04
      }
      if(w<=0||x<f.minX-w||x>f.maxX+w||z<f.minZ-w||z>f.maxZ+w)continue
      const p=f.p
      for(let i=2;i<p.length;i+=2){
        if(segmentDistance2(x,z,p[i-2],p[i-1],p[i],p[i+1])<w*w)return true
      }
    }
    return false
  }
  blocked(x: number,z: number, padding=0) {
    if(relief?.cuts.blocked(x,z))return true
    for (const f of this.at(x,z)) {
      if (f.kind!==HOUSE && f.kind!==WATER) continue
      if (x + padding < f.minX || x - padding > f.maxX || z + padding < f.minZ || z - padding > f.maxZ) continue
      if (inFeature(f,x,z) || padding>0 && (inFeature(f,x+padding,z) || inFeature(f,x-padding,z) ||
          inFeature(f,x,z+padding) || inFeature(f,x,z-padding))) return true
    }
    return false
  }
  has(x: number,z: number, kind: number, padding=0) {
    if(kind===WATER&&relief?.banks.size)return relief.water(x,z)!==undefined
    for (const f of this.at(x,z)) {
      if(f.kind!==kind||x<f.minX-padding||x>f.maxX+padding||z<f.minZ-padding||z>f.maxZ+padding)continue
      if(inFeature(f,x,z))return true
      if(padding>0){
        const p=f.p
        for(let i=0,j=p.length-2;i<p.length;j=i,i+=2)
          if(segmentDistance2(x,z,p[j],p[j+1],p[i],p[i+1])<padding*padding)return true
      }
    }
    return false
  }

  private add(r: Region, map: Map<number,Feature[]>, key: number, obj: Feature) {
    r.keys.add(key)
    const group = map.get(key)
    if (group) group.push(obj)
    else map.set(key,[obj])
  }

  private async create(i: number,j: number,key: number) {
    const file=i+'_'+j
    const [raw,housing,grounds] = await Promise.all([
      Promise.all(this.layers.map(([folder,files])=>
        files.has(file) ? this.reader<Row[]>('map/'+folder+'/'+file+'.bin') : [])),
      this.profiles.has(file)?this.reader<Housing>('map/housing/'+file+'.bin'):null,
      this.grounds.has(file)?this.reader<number[][]>('map/grounds/'+file+'.bin'):null
    ])
    if(housing)raw.push(housing[0])
    if(grounds)raw.push(grounds)
    // Поправки домов ссылаются на исходные номера строк. Не сдвигаем их фильтрацией.
    const layers=raw.map(rows=>rows.map(row=>
      this.mapOnly&&row[0]!==HOUSE&&row[0]!==PATH ? undefined : decodeFeature(row,i*CHUNK,j*CHUNK)))
    if(housing)patchHouses(housing,layers,i*CHUNK,j*CHUNK)
    if(file==='-2_2')for(const layer of layers)layer.forEach(raiseZelinsky)
    if(file==='-1_2')layers.push([kanatchikovoStore(HOUSE)])
    if(file==='-2_2'||file==='-1_2'||file==='-2_3')academicNorth(file,layers)
    if(file==='-2_3'||file==='-1_3')academicEast(layers,i*CHUNK)
    if(file==='-2_3')loopDoors(layers)
    if(file==='-2_3')southeastHouses(layers)
    if(file==='-2_3')shvernikaWalk(layers)
    if(file==='-1_3')templeOutline(layers)
    if(file==='-1_3')kotlovkaEast(layers)
    if(file==='1_2')kozhukhovskyPlan(layers[0])
    if(file==='-1_3')shvernikaGable(layers)
    if(file==='1_1'){
      simonovskyHouses(layers[0])
      dubrovkaPlan(layers)
    }
    if(file==='-2_2'){
      moskvaStoreProfile(layers[0]?.[24])
      gagarinWalks(layers)
      for(const layer of layers)layer.forEach(raiseKosygina)
    }
    if(file==='-2_4'){
      cheryomushkiSouth(layers)
      novoQuarter(layers)
      layers.push(profQuarterWalks(layers))
    }
    if(file==='-2_3')for(const layer of layers)layer.forEach(vavilovaCorner)
    if(file==='-2_-5'){
      alignPetroNorth(layers)
      layers.push(petroPaths(PATH))
    }
    if(file==='-1_3')for(const layer of layers)layer.forEach(raiseDiet)
    if(file==='-2_3')for(const layer of layers)layer.forEach(raiseOcean)
    // Старый сплошной прямоугольник арки перекрывал центральный пролёт.
    // Два каменных устоя и выступы колонн зарегистрированы ниже.
    if(file==='-4_0')for(const layer of layers)for(const obj of layer){
      if(obj?.kind===HOUSE&&obj.seed===6560&&Math.hypot(obj.x+6280,obj.z-1467)<6)obj.kind=-1
    }
    if(file==='-2_2')for(const layer of layers)layer.forEach(raiseGarage)
    const region: Region = {key,touched:this.serial,items:[],keys:new Set()}
    const register=(o:Feature,visible=true)=>{
      region.items.push(o)
      if(visible&&!this.mapOnly)this.add(region,this.owners,keyAt(o.x,o.z),o)
      // Навес АЗС и надземные галереи не перекрывают проезд внизу.
      if(o.kind===HOUSE&&(isFillingStation(o)||(o.house?.flags??0)&SKYBRIDGE))return
      if(o.kind>=TREE&&!(o.kind===YARD&&(o.style===5||o.style===6)))return
      const x0=Math.floor((o.minX-9)/CELL), x1=Math.floor((o.maxX+9)/CELL)
      const z0=Math.floor((o.minZ-9)/CELL), z1=Math.floor((o.maxZ+9)/CELL)
      for (let a=x0;a<=x1;a++) for (let b=z0;b<=z1;b++) this.add(region,this.nearby,gridKey(a,b),o)
    }
    for(const layer of layers)for(const o of layer){
      if(!o||o.kind<0)continue
      if(o.kind===HOUSE)raiseNovye(o)
      // Плоские линии заменены объёмными пролётами и настилом для трамвая.
      if((o.kind===RAIL||o.kind===TRAMLINE||o.kind===PATH)&&bridgeWay(o.seed,o.x,o.z))continue
      // Архивная линия Кремля уже развёрнута в прясла с проходами.
      if(o.kind===WALL&&o.seed===wallSeed&&Math.abs(o.x)<600&&Math.abs(o.z)<600)continue
      if(o.kind===HOUSE&&o.z< -10600&&!this.mapOnly){
        const roof=metroRoofs.get(o.seed)
        if(roof&&Math.abs(o.x-roof[0])<.2&&Math.abs(o.z-roof[1])<.2)continue
      }
      if(o.kind===HOUSE)raiseSteklov(o)
      if(o.kind===HOUSE&&leninskySite(o))o.height=6.9
      if(o.kind===HOUSE)raiseRedOffice(o)
      if(o.kind===HOUSE)raiseServiceCentre(o)
      register(o)
    }
    // Свод и малые формы рисуются вместе с моделью. Основания нужны
    // отдельно для физики, размещения уличного оборудования и камеры.
    for(const support of supportsByRegion.get(key)??[]){
      const {p,height}=support
      let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity
      for(let n=0;n<p.length;n+=2){
        minX=Math.min(minX,p[n]);maxX=Math.max(maxX,p[n])
        minZ=Math.min(minZ,p[n+1]);maxZ=Math.max(maxZ,p[n+1])
      }
      register({kind:HOUSE,style:1,seed:0,x:(minX+maxX)/2,z:(minZ+maxZ)/2,
        minX,minZ,maxX,maxZ,p,height,underpass:'underpass'in support&&support.underpass===true},false)
    }
    this.regions.set(key,region)
    this.onRegion?.()
    return region
  }
  private request(i: number,j: number) {
    const key=gridKey(i,j)
    const cache=this.regions.get(key)
    if (cache) { cache.touched=this.serial; return Promise.resolve(cache) }
    const job=this.queue.get(key)
    if (job) return job
    const promise=this.create(i,j,key).finally(()=>this.queue.delete(key))
    this.queue.set(key,promise)
    return promise
  }
  ready(i: number, j: number) {
    return this.regions.has(gridKey(Math.floor(i*CELL/CHUNK),Math.floor(j*CELL/CHUNK)))
  }

  readyAround(p:Vec,pad=50){
    const l=Math.floor((p.x-pad)/CHUNK),r=Math.floor((p.x+pad)/CHUNK)
    const t=Math.floor((p.z-pad)/CHUNK),b=Math.floor((p.z+pad)/CHUNK)
    for(let i=l;i<=r;i++)for(let j=t;j<=b;j++){
      if(!this.regions.has(gridKey(i,j)))return false
    }
    return true
  }

  async load(p: Vec, range=510) {
    this.serial++
    const requests: Promise<Region>[]=[]
    for(let i=Math.floor((p.x-range)/CHUNK); i<=Math.floor((p.x+range)/CHUNK); i++) {
      for(let j=Math.floor((p.z-range)/CHUNK);j<=Math.floor((p.z+range)/CHUNK);j++) {
        requests.push(this.request(i,j))
      }
    }
    await Promise.all(requests)
    if (this.regions.size>9) {
      const regions = [...this.regions.values()].sort((a,b)=>a.touched-b.touched)
      const indexes=this.mapOnly?[this.nearby]:[this.owners,this.nearby]
      for (const region of regions.slice(0,regions.length-9)) {
        const remove=new Set(region.items)
        for (const key of region.keys) {
          for (const map of indexes) {
            const items=map.get(key)
            if (!items) continue
            const fresh=items.filter(o=>!remove.has(o))
            if (fresh.length) map.set(key,fresh)
            else map.delete(key)
          }
        }
        this.regions.delete(region.key)
      }
    }
  }

  update(p: Vec,now=performance.now()) {
    if(this.retry>now)return
    if(!this.retry && Math.abs(this.lastX-p.x)<60 && Math.abs(this.lastZ-p.z)<60)return
    this.retry=0
    this.lastX=p.x; this.lastZ=p.z
    const seq=++this.sequence
    this.load(p,920).then(()=>{
      if(seq===this.sequence)this.attempts=0
    }).catch(err=>{
      if(seq!==this.sequence)return
      this.retry=now+Math.min(8000,650*2**this.attempts)
      if(!this.attempts++)this.onError?.(err)
    })
  }
}
