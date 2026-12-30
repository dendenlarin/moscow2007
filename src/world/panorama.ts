import {academicEastHorizon} from './academic-east.ts'
import {unpack} from '../assets.ts'
import {gridKey} from '../math.ts'
import {northHorizon} from './academic-north.ts'
import {simonovskyHorizon} from './simonovsky-val.ts'

/** Объём на горизонте занимает 8 байт. В памяти живут срезы исходного
 * буфера, разворачиваем размеры лишь при построении нужного квадрата. */
export const SIDE=512
export const STEP=32
export const X0=-32768,Z0=-32768,WIDTH=1728,ROWS=1920
export class Panorama {
  houses=new Map<number,Uint8Array[]>()
  count=0
  constructor(readonly cover:Uint8Array,...sources:Uint8Array[]){
    if(cover.length!==WIDTH*ROWS)throw Error('Размер дальней карты не совпадает с рельефом')
    for(const arr of sources)for(let i=0;i<arr.length;){
      const key=gridKey(arr[i]-128,arr[i+1]-128)
      const n=arr[i+2]+256*arr[i+3]
      i+=4
      if(!n||i+8*n>arr.length)throw Error('Обрыв данных дальней карты')
      const bins=this.houses.get(key)??[]
      const records=arr.subarray(i,i+8*n)
      bins.push(arr===sources[0]&&key===gridKey(5,5)?simonovskyHorizon(records):
        arr===sources[1]&&key===gridKey(-5,12)?northHorizon(records):records)
      this.houses.set(key,bins)
      this.count+=n
      i+=8*n
    }
    const east=this.houses.get(gridKey(-5,13))
    if(east)for(const [i,rows] of east.entries()){
      east[i]=academicEastHorizon(rows)
      this.count-=(rows.length-east[i].length)/8
    }
  }
  static async load(){
    const a=await Promise.all(['ground','archive','infill'].map(name=>unpack('map/distant-'+name+'.bin')))
    return new Panorama(a[0],a[1],a[2])
  }
  zone(x:number,z:number){
    const i=(x-X0)/STEP,j=(z-Z0)/STEP
    return i<0||i>=WIDTH||j<0||j>=ROWS?0:this.cover[i+j*WIDTH]
  }
}
