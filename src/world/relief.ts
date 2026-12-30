import {bridgeHead,bridgeMid,byTower,spanHeight} from './fortress.ts'
import {Entrances} from './portals.ts'
import {CELL} from './roads.ts'
import {refineAcademic} from './academic-relief.ts'
import {clamp,gridKey,inside} from '../math.ts'

/** Метры над геоидом EGM2008. У рендера локальный ноль около средней
 * отметки центра, у дорожного графа y — превышение полотна над рельефом. */
export const DATUM=150
export const FACET=16
type Header={version:number;x:number;z:number;step:number;rows:number;cols:number;levels:[number,number][];rail?:number[][];land?:number[][];abutments?:number[]}
export type Shore=[i:number,j:number,level:number,land:number[][],edges:number[],styles?:number[]]

/** Единая сетка для машины, карты, тротуаров и дальнего плана.
 * Между 32-метровыми отсчётами восстанавливаем поверхность B-сплайном.
 * Вблизи камеры кэшируются только узлы её 16-метровой триангуляции. */
export class Relief {
  readonly meta:Header
  readonly samples:Int16Array
  readonly banks=new Map<number,Shore>()
  readonly cuts=new Entrances(CELL)
  /** Квадраты 128 м, для которых сетки 16 м недостаточно даже на базовом грунте. */
  readonly refinedTiles=new Set<number>()
  private fine=new Map<number,{heights:Int16Array;rail:boolean}>()
  private keys=new Int32Array(65536).fill(-1)
  private values=new Float32Array(65536)

  constructor(data:Uint8Array,banks:Shore[]=[]){
    const header=data.length>=4?new DataView(data.buffer,data.byteOffset).getUint32(0,true)+4:0
    if(header<6||header>=data.length)throw Error('Повреждена карта высот')
    this.meta=JSON.parse(new TextDecoder().decode(data.subarray(4,header)))
    const {cols,rows,version,step}=this.meta,n=cols*rows
    if(version!==1||step!==FACET*2||cols<5||rows<5||data.length!==header+2*n)
      throw Error('Несовместимая карта высот')
    const h=this.samples=new Int16Array(n)
    for(let i=0;i<n;i+=cols){
      let sum=0
      for(let j=i;j<i+cols;j++){
        const d=data[header+j]+(data[header+n+j]<<8)
        sum+=(d>>>1)^-(d&1)
        h[j]=sum+(i?h[j-cols]:0)
      }
    }
    refineAcademic(h,this.meta)
    for(const rail of [true,false]){
      for(const [x,z,...values] of (rail?this.meta.rail:this.meta.land)??[]){
        const key=x*16384+z
        if(values.length!==25||this.fine.has(key))throw Error('Повреждён местный профиль высот')
        this.fine.set(key,{heights:new Int16Array(values),rail})
        this.refinedTiles.add(gridKey(Math.floor(x*FACET/CELL),Math.floor(z*FACET/CELL)))
      }
    }
    delete this.meta.rail
    delete this.meta.land
    for(const entry of banks)this.banks.set(gridKey(entry[0],entry[1]),entry)
  }
  water(x:number,z:number){
    const i=Math.floor(x/CELL),j=Math.floor(z/CELL)
    const bank=this.banks.get(gridKey(i,j))
    if(!bank)return
    const u=(x-i*CELL)*10,v=(z-j*CELL)*10
    for(const ring of bank[3])if(inside(u,v,ring))return
    return bank[2]*.1
  }
  vertex(i:number,j:number) {
    const key=(i+4096)*8192+j+4096,slot=(i&255)+((j&255)<<8)
    if(this.keys[slot]===key)return this.values[slot]
    const {x,z,rows,cols}=this.meta
    const a=clamp(i-x/FACET,2,2*cols-5),b=clamp(j-z/FACET,2,2*rows-5)
    let k=(b>>1)*cols+(a>>1)-cols-1
    // Кубические базисные функции в узле [8,32,8,0] / 48 и в
    // середине интервала [1,23,23,1] / 48. Высота хранится в дм.
    const u=a&1?1:8,v=a&1?23:32,w=a&1?23:8,t=a&1
    const h=this.samples
    const p=h[k]*u+h[k+1]*v+h[k+2]*w+h[k+3]*t
    k+=cols
    const q=h[k]*u+h[k+1]*v+h[k+2]*w+h[k+3]*t
    k+=cols
    const r=h[k]*u+h[k+1]*v+h[k+2]*w+h[k+3]*t
    k+=cols
    const sum=b&1?p+23*(q+r)+h[k]*u+h[k+1]*v+h[k+2]*w+h[k+3]*t:8*(p+4*q+r)
    this.keys[slot]=key
    this.values[slot]=sum/23040-DATUM
    return this.values[slot]
  }
  refined(i:number,j:number){return this.fine.has(i*16384+j)}
  /** Глубина местной выемки. Грунт под мостом и абсолютная высота
   * дорожного полотна считаются раздельно. */
  bed(x:number,z:number){
    const i=Math.floor(x/FACET),j=Math.floor(z/FACET)
    const cell=this.fine.get(i*16384+j)
    return cell?.rail?this.delta(x,z,i,j,cell.heights):0
  }
  private delta(x:number,z:number,i:number,j:number,heights:Int16Array){
    const a=Math.floor(x/4),b=Math.floor(z/4),u=x/4-a,v=z/4-b
    const k=(b-4*j)*5+a-4*i
    return ((1-Math.max(u,v))*heights[k]+Math.min(u,v)*heights[k+6]+Math.abs(u-v)*heights[k+(u>v?1:5)])*.01
  }
  ground(x:number,z:number){return this.sample(x,z,true)}
  surface(x:number,z:number){return this.sample(x,z,false)}
  private sample(x:number,z:number,cuts:boolean){
    const i=Math.floor(x/FACET),j=Math.floor(z/FACET),u=x/FACET-i,v=z/FACET-j
    const a=this.vertex(i,j),b=this.vertex(i+1,j+1)
    const h=u>=v?(1-u)*a+(u-v)*this.vertex(i+1,j)+v*b:(1-v)*a+(v-u)*this.vertex(i,j+1)+u*b
    // Координаты в метрах и одна диагональ для покрытия, колёс и карты.
    // Местные холмы учитываем и под полотном, выемки только под путями.
    const cell=this.fine.get(i*16384+j)
    if(!cell||cell.rail&&!cuts)return h
    const d=this.delta(x,z,i,j,cell.heights)
    return cell.rail?h-d:h+d
  }
}

export let relief:Relief|undefined
export function setRelief(data?:Relief){relief=data}
export const ground=(x:number,z:number)=>relief?relief.ground(x,z):0
export const elevation=(x:number,z:number)=>DATUM+ground(x,z)

export function gardenDeck(s:number){
  const a=ground(bridgeHead.x,bridgeHead.z)
  const b=ground(byTower.trinity.x,byTower.trinity.z)
  return a+spanHeight(s,b-a,ground(bridgeMid.x,bridgeMid.z)-a)
}
