import {readData} from '../assets.ts'
import {academicEastRows,vinokurovaNumber} from './academic-east.ts'
import {southeastRows} from './academic-southeast.ts'
import {academicWestAddress} from './academic-west.ts'
import {southAddress} from './cheryomushki-south.ts'
import {dubrovkaRows} from './dubrovka-plan.ts'
import {kozhukhovskyRows} from './kozhukhovsky-plan.ts'
import {kotlovkaEastAddress} from './kotlovka-east.ts'
import {moskvaStoreAddress} from './moskva-store.ts'
import {serviceCentreAddress} from './novocheryomushkinskaya-23k5.ts'
import {dist2, type Vec} from '../math.ts'
import {northRows,northStop} from './academic-north.ts'
import {simonovskyAddress} from './simonovsky-val.ts'
import {drivable, LINK, ONE, TUNNEL, type Roads} from './roads.ts'
import {novoRows} from './cheryomushki-south-03.ts'
import {AGES_YEAR,AGES_FLOORS,APPROX,CITY_YEAR, DISPUTED, EDUCATION, HAS_HEIGHT, PLAN_2012, STUDY, WORKSITE, outlineYear,type DesignInfo} from './houses.ts'

export type AddressRow=[string,number,number,number,number,number,number,string?,number?,number?,number?]
type Source=[street:string,rows:AddressRow[]][]
export type AddressInfo=Vec&DesignInfo&{
  street:string;no:string;year:number;levels:number;flags:number;height:number
}

export const cleanName=(s:string)=>s.toLowerCase().replaceAll('ё','е').replace(/[^a-zа-я0-9]/g,'')
function shortName(s:string){
  return cleanName(s.toLowerCase().replace(/(^|[\s,])(?:ул(?:ица)?|пр-т|просп(?:ект)?|пер(?:еулок)?|шоссе|пл(?:ощадь)?|бульвар|наб(?:ережная)?|проезд)(?=[\s,.]|$)/g,' '))
}

function houseNo(input:string){
  return input.toLowerCase().replace(/корп(?:ус)?|k/g,'к').replace(/строение|стр|c/g,'с')
    .replace(/[^а-яa-z0-9/-]/g,'')
}
export function splitAddress(value:string){
  const q=value.trim().toLowerCase().replace(/^(?:г\.\s*)?москва[,\s]+/,'')
  const m=/(.+?)(?:[\s,.]+(?:д(?:ом)?\.?\s*)?|(?<=[а-я]))((?:вл\.?\s*)?\d+(?:[/-]\d+)*[а-яa-z]?(?:[\s,.]*(?:к(?:орп(?:ус)?)?|стр(?:оение)?|с|k|c)\.?\s*(?:\d+(?:-\d+)?)?(?:б\/н|[а-яa-z])?)*)$/iu.exec(q)
  return m?{street:m[1],no:houseNo(m[2])}:{street:q,no:''}
}

export class AddressBook {
  private entries:{street:string;raw:string;short:string;rows:AddressRow[]}[]
  constructor(data:Source){
    this.entries=data.map(([street,rows])=>{
      rows=novoRows(street,rows)
      rows=northRows(street,rows)
      rows=academicEastRows(street,rows)
      rows=southeastRows(street,rows)
      rows=dubrovkaRows(street,rows)
      rows=kozhukhovskyRows(street,rows)
      return {street,rows,raw:cleanName(street),short:shortName(street)}
    })
  }
  // Ссылка на корпус не должна незаметно открывать соседний дом.
  exact(query:string,near:Vec){
    const {street,no}=this.parse(query)
    if(!no||!shortName(street))return
    return this.search(query,near).find(a=>shortName(a.street)===shortName(street)&&houseNo(a.no)===no)
  }
  search(query:string,near:Vec,limit=20) {
    const {street,no}=this.parse(query)
    const raw=cleanName(street),q=shortName(street)
    if(q.length<2&&!no || !q)return []
    const hits:{score:number;address:AddressInfo}[]=[]
    for(const entry of this.entries){
      const exact=raw===entry.raw||q===entry.short
      if(!exact && (!no || !entry.short.includes(q)))continue
      for(const row of entry.rows){
        const id=houseNo(row[0])
        if(no&&!id.startsWith(no))continue
        const address={street:entry.street,no:row[0],x:row[1],z:row[2],year:row[3],
          levels:row[4],flags:row[5],height:row[6]*.1,design:row[7],designYear:row[8],entranceCount:row[9],entranceYear:row[10]}
        southAddress(address)
        kotlovkaEastAddress(address)
        simonovskyAddress(address)
        moskvaStoreAddress(address)
        serviceCentreAddress(address)
        academicWestAddress(address)
        // Точный номер важнее всего. Если нет отдельного дома «10»,
        // первый корпус или строение показываем до дворовых корпусов.
        const first=no!==''&&(id===no+'с1'||id===no+'к1')
        const score=(id===no?0:first?5:8)+(exact?0:12)+(raw===entry.raw?0:1)+
          (id.length-no.length)*.14+Math.min(1,Math.sqrt(dist2(address,near))/24000)
        hits.push({score,address})
      }
    }
    hits.sort((a,b)=>a.score-b.score)
    return hits.slice(0,limit).map(o=>o.address)
  }
  private parse(query:string){
    const a=splitAddress(query)
    if((a.no==='4а'||a.no==='4б')&&shortName(a.street)==='винокурова'){
      const rows=this.entries.find(e=>e.street==='улица Винокурова')?.rows
      if(rows&&!rows.some(r=>houseNo(r[0])===a.no))a.no=vinokurovaNumber(rows,a.no)
    }
    return a
  }
}

let pending:Promise<AddressBook>|undefined
export function openAddresses(){
  return pending??=readData<Source>('map/addresses.bin').then(rows=>new AddressBook(rows))
    .catch(e=>{pending=undefined;throw e})
}

/** Метка всегда на проезжей части. Сначала пробуем адресную улицу,
 * для дворов и пешеходных зон подбираем ближайший доступный подъезд. */
export function approach(g:Roads,info:AddressInfo){
  // С Тверской лучше видно арку в центре протяжённого дома № 15
  // и угловую башню телеграфа на пересечении с Газетным переулком.
  if(info.street==='Тверская улица' && (info.flags&STUDY)){
    if(info.no==='4')info={...info,x:-408.5,z:-910}
    if(info.no==='6 с1')info={...info,x:-547.5,z:-1144.3}
    if(info.no==='8 к1')info={...info,x:-686.5,z:-1376.75}
    if(info.no==='12 с1')info={...info,x:-767.6,z:-1485.45}
    if(info.no==='14')info={...info,x:-834.8,z:-1574.78}
    if(info.no==='10 с1')info={...info,x:-737.2,z:-1437.25}
    if(info.no==='17')info={...info,x:-866.8,z:-1549.8}
    if(info.no==='15')info={...info,x:-752.9,z:-1369.4}
    if(info.no==='7')info={...info,x:-535,z:-979}
  }
  const road=(i:number,flags:number)=>drivable(i,flags)&&!(flags&(LINK|TUNNEL))
  const from=info.street==='Тверская улица'&&info.no==='7'&&info.flags&STUDY?{x:-536,z:-1018}:info
  const p=g.nearest(from,150,(i,flags)=>road(i,flags)&&g.name(i)===info.street)||
    g.nearest(info,380,road)||g.nearest(info,1400,drivable)
  if(!p)return
  // У школы проход к крыльцу важнее расстояния до центра корпуса.
  // У остальных зданий сохраняем вид с улицы, если двор не ближе.
  const yard=g.courts&&(p.distance>33||info.flags&EDUCATION)?northStop(g.courts,info):null
  const target=yard&&(yard.byGate||p.distance>33&&dist2(info,yard)<(p.distance-6)**2)
    ?yard:g.point(p.id,p.t,g.attr[p.id]&ONE?0:g.width[p.id]*.24)
  return {title:info.street+', '+info.no,target,house:info}
}

export function evidence(h:AddressInfo){
  const facts=[]
  if(h.flags&WORKSITE)facts.push('Строительство в 2009 г.')
  if(h.year)facts.push((h.flags&APPROX?'ок. ':'')+h.year+' г.')
  if(h.levels)facts.push(h.flags&STUDY && h.street==='Тверская улица' && h.no==='15'?'7–9 эт.':h.levels+' эт.')
  if(h.flags&HAS_HEIGHT)facts.push(Number(h.height.toFixed(1))+' м')
  const note=['Контур '+outlineYear(h.flags)]
  if(h.flags&PLAN_2012)note.push('Этажность по карте 2012 г.')
  if(h.flags&CITY_YEAR)note.push('Год по перечню 2014 г.')
  else if(h.flags&STUDY)note.push('Сверено по адресу')
  if(h.flags&(AGES_YEAR|AGES_FLOORS))note.push('how-old-is-this.house')
  if(h.flags&DISPUTED)note.push('Источники расходятся')
  if(h.design){
    const projects=Array.from(new Set(h.design.split(';').map(d=>d.trim()))).filter(Boolean)
    const name=projects.length>2?projects.slice(0,2).join(' и ')+'…':projects.join(' и ')
    facts.push('Проект '+name)
    if(h.designYear)note.push('Проект по OSM '+h.designYear)
  }
  if(h.entranceCount)note.push('Входов на плане '+h.entranceYear+' г. — '+h.entranceCount)
  return {facts:facts.join(' · ')||'Год и этажность неизвестны',note:note.join(' · ')}
}
