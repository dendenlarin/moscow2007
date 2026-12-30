import type {AddressRow} from './addresses.ts'
import {HOUSE,type Feature} from './tiles.ts'
import {LATER,NURSERY,SCHOOL} from './houses.ts'

// Срез 30.12.2009, все три контура от 03.07.2009. Только назначение
// и номер. Обе школы получили код улицы 77000000000149400 в версии 2
// от 31.12.2009. У детсада улица неизвестна.
// https://www.openstreetmap.org/way/37191284/history/1
// https://www.openstreetmap.org/way/37191291/history/1
// https://www.openstreetmap.org/way/37191295/history/1
const street='1-й Кожуховский проезд'
const sites=[
  [60,37191284,2699.15,4726.8,2676.5,4731.3,16,'15'],
  [68,37191291,2760.55,4671.35,2766.6,4649.6,16,'17'],
  [62,37191295,2599.25,4693.6,2584,4687.3,24,'5']
] as const

export function kozhukhovskyPlan(archive:(Feature|undefined)[]){
  for(const [index,way,x,z,px,pz,len,no] of sites){
    const f=archive[index]
    if(!f||f.kind!==HOUSE||f.seed!==(way&65535)||f.p.length!==len||
      Math.hypot(f.x-x,f.z-z,f.p[0]-px,f.p[1]-pz)>.03)continue
    if(no==='15'){
      if(f.house?.street===street&&f.house.no===no&&f.house.flags===LATER)f.house.flags|=SCHOOL
    }else if(!f.house){
      f.house={street:no==='17'?street:'',no,flags:no==='17'?SCHOOL:NURSERY,levels:0,year:0,material:0,roof:0,walls:0,cover:0}
    }
  }
}

export function kozhukhovskyRows(name:string,rows:AddressRow[]):AddressRow[]{
  if(name!==street)return rows
  const i=rows.findIndex(([no,x,z])=>no==='15'&&x===2700&&z===4728)
  if(i<0)return rows
  const result=rows.slice()
  result[i]=[...rows[i]]
  result[i][5]|=SCHOOL
  if(!result.some(r=>r[0]==='17'))result.push(['17',2767,4673,0,0,SCHOOL,0])
  return result
}
