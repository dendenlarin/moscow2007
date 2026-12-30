import {decodeFeature,HOUSE,type Feature} from './tiles.ts'
import type {AddressRow} from './addresses.ts'
import {RESIDENTIAL,SCHOOL,STUDY,OUTLINE_2010} from './houses.ts'

export type DubrovkaHome={
  way:number;street:string;no:string;year:number;levels:number;height:number
  x:number;z:number;outline:number[];doors:number[]
}

// Порядок вершин важен и для узлов кровли, и для отсчёта положения дверей.
export function sameDubrovkaHome(f:Feature,site:DubrovkaHome){
  const h=f.house,d=f.entrances
  return f.seed===(site.way&65535)&&f.kind===HOUSE&&h?.street===site.street&&h.no===site.no&&
    h.year===site.year&&h.levels===site.levels&&Math.abs(f.height-site.height)<.01&&
    Math.hypot(f.x-site.x,f.z-site.z)<.06&&!f.arcade&&!f.holes&&!f.volumes&&!f.estimatedDoors&&
    f.p.length===site.outline.length&&site.outline.every((v,i)=>Math.abs(f.p[i]-v)<.04)&&
    (d?.length??0)===site.doors.length&&site.doors.every((v,i)=>d?.[i]===v)
}

// Один дом вокруг двора. На снимках 19.09.2008 и 11.07.2009 два разных
// среза, а не два подъезда. У северного со стороны 1А вход в салон.
const three={
  way:27427025,street:'1-я Дубровская улица',no:'3',x:3146.05,z:2484.95,
  year:1927,levels:5,height:18.5,doors:[7,149,7,301,9,172,9,342],
  outline:[3135.7,2449.6,3119.4,2455.2,3113.1,2465.6,3130.3,2514.4,
    3140,2520.3,3179,2512.8,3176.6,2500.3,3143.4,2506.8,
    3140.4,2505.4,3128.1,2468.6,3129.8,2465.8,3140,2462.1]
}

export const isDubrovkaThree=(f:Feature)=>sameDubrovkaHome(f,three)

// На плане 2010 года отдельный малый контур к северу от дома.
// Номер «3 стр. 2» и назначение известны из более поздних документов.
// Сохраняем на карте форму без вывески и отдельного адреса эпохи.
const annexes=new WeakSet<Feature>()
export const dubrovkaAnnex=(f:Feature)=>annexes.has(f)

const dubrovskaya='1-я Дубровская улица',melnikova='улица Мельникова'
// Сверенный адрес сам по себе не даёт оснований добавлять растения во дворе.
const housingFlags=()=>RESIDENTIAL|STUDY

// У дома 6Б в марте 2010 года указан номер и код КЛАДР улицы 77000000000016600.
// У дома 12 в апреле заменён «??». В июне у обоих подтверждено жилое назначение.
// При исправлении номера оставляем те же узлы плана декабря 2009 года.
function dubrovkaNumbers(layers:(Feature|undefined)[][]){
  const archive=layers[0],six=archive?.[87],twelve=archive?.[122]
  if(six?.kind===HOUSE&&!six.house&&six.seed===(30144908&65535)&&six.p.length===12&&
    Math.hypot(six.x-2998.1,six.z-2606.35)<.05){
    six.house={street:dubrovskaya,no:'6Б',flags:housingFlags(),year:0,levels:0,roof:0,material:0,walls:0,cover:0}
  }
  if(twelve?.kind===HOUSE&&twelve.seed===(31125941&65535)&&twelve.p.length===16&&
    twelve.house?.street===dubrovskaya&&twelve.house.no==='??'&&Math.hypot(twelve.x-3211.25,twelve.z-2911.7)<.05){
    twelve.house.no='12'
    twelve.house.flags|=housingFlags()
  }
  // 30817446 попал также во второй слой со сдвигом на семь метров.
  const original=archive?.[120],copy=layers[1]?.[238]
  if(original?.kind===HOUSE&&copy?.kind===HOUSE&&original.seed===(30817446&65535)&&
    copy.seed===original.seed&&original.house?.street===melnikova&&copy.house?.street===melnikova&&
    original.house.no==='17C1'&&copy.house.no==='17 с1'&&
    Math.hypot(original.x-3113.55,original.z-2808.95)<.05&&Math.hypot(copy.x-3112.55,copy.z-2802)<.05)copy.kind=-1
}

// Март 2010. Размеры в дм, высота по fallback_height без назначения
// фактических этажей. Отсутствие улицы у 43 с3 сохраняем и в поиске.
const sosinskaya='Сосинская улица'
function marchPlan(layers:(Feature|undefined)[][]){
  function add(way:number,street:string,no:string,points:number[]){
    const apartment=way===52480657
    const f=decodeFeature([HOUSE,apartment?3:5,apartment?159:104,way&65535,...points],0,0)
    for(const rows of layers)for(const g of rows){
      if(g?.kind===HOUSE&&(g.seed===f.seed||g.house?.street===street&&g.house.no===no)&&
         g.minX<f.maxX&&g.maxX>f.minX&&g.minZ<f.maxZ&&g.maxZ>f.minZ)return
    }
    f.planOnly=true
    const flags=OUTLINE_2010|(street?STUDY:0)|(apartment?RESIDENTIAL:0)
    f.house={street,no,flags,year:0,levels:0,roof:0,material:0,walls:0,cover:0}
    layers.push([f])
  }
  // 52480657 v1, 15.03.2010. В v2 от 19.06.2010 появились apartments и код улицы.
  const annex=layers[1]?.[203]
  if(annex?.kind===HOUSE&&annex.seed===(52480660&65535)&&annex.house?.street===dubrovskaya&&
    annex.house.no==='2А с2'&&Math.hypot(annex.x-3004.6,annex.z-2440.9)<.05)
    add(52480657,dubrovskaya,'2А',[
      30360,24463,-22,-159,-76,10,-67,-496,-101,13,
      -7,-50,-324,44,12,92,-54,8,22,164,
      -54,8,23,169,-50,7,26,190,54,-7,
      10,75,154,-21,-14,-98,-101,14,-24,-171,
      47,-7,-22,-159,63,-8,-22,-156,274,-36,
      59,439,69,-9,22,157])
  // 16.03.2010. У 43 с1 код КЛАДР 77000000000031700 подтверждён v2.
  add(52502880,sosinskaya,'43 с1',[
    36687,26303,-329,-304,307,-335,42,30,20,-26,49,-23,42,2,34,12,
    24,45,137,280,38,-17,19,34,-28,17,45,95])
  add(52505157,'','43 с3',[37187,26250,403,886,-170,77,-402,-886])
}

export function dubrovkaRows(street:string,rows:AddressRow[]):AddressRow[]{
  if(street===sosinskaya&&rows.some(([no,x,z])=>no==='43 с7'&&x===3625&&z===2634)&&
      !rows.some(r=>r[0]==='43 с1'))return [...rows,['43 с1',3673,2598,0,0,STUDY|OUTLINE_2010,0]]
  if(street===melnikova&&rows.some(([no,x,z])=>no==='17C1'&&x===3114&&z===2809))
    return rows.filter(([no,x,z])=>no!=='17 с1'||x!==3113||z!==2802)
  if(street!==dubrovskaya)return rows
  const at=rows.findIndex(([no,x,z])=>no==='??'&&x===3212&&z===2913)
  const fixed=rows.filter((_,i)=>i!==at)
  if(at>=0){
    if(!fixed.some(row=>row[0]==='12'))fixed.push(['12',3212,2913,0,0,housingFlags(),0])
    if(!fixed.some(row=>row[0]==='6Б'))fixed.push(['6Б',2995,2606,0,0,housingFlags(),0])
  }
  // Центр рамки во дворе, метка внутри восточного крыла.
  if(fixed.some(([no,x,z])=>no==='2А с2'&&x===3005&&z===2441)&&!fixed.some(r=>r[0]==='2А'))
    fixed.push(['2А',3018,2408,0,0,housingFlags()|OUTLINE_2010,0])
  const i=fixed.findIndex(([no,x,z])=>no==='16'&&x===3243&&z===2965)
  if(i>=0){
    fixed[i]=[...fixed[i]]
    fixed[i][5]|=SCHOOL
  }
  return fixed
}

// Школа № 1274. Узел 335113556 v3 от 26.01.2009 находится внутри
// корпуса 30370826 v8 от 20.11.2009. Место входа и число этажей неизвестны.
const school16:DubrovkaHome={
  way:30370826,street:dubrovskaya,no:'16',x:3242.5,z:2965.9,year:1955,levels:0,height:22,doors:[],
  outline:[3236.6,2960.4,3229.6,2964.7,3223.1,2951.3,3241.4,2941,
    3261.9,2979.8,3243.2,2990.8,3237.6,2979.8,3243.8,2975.7]
}

export function dubrovkaPlan(layers:(Feature|undefined)[][]){
  dubrovkaNumbers(layers)
  marchPlan(layers)
  const school=layers[0]?.[147]
  if(school?.house&&sameDubrovkaHome(school,school16))school.house.flags|=SCHOOL
  const home=layers[2]?.[9]
  if(!home||!isDubrovkaThree(home))return
  // Размеры по четырём углам 1346861105 в дециметрах, высота условная.
  const small=decodeFeature([HOUSE,7,31,1346861105&65535,31373,24360,65,-23,21,58,-65,23],0,0)
  for(const rows of layers)for(const f of rows){
    if(f?.kind===HOUSE&&f.minX<small.maxX&&f.maxX>small.minX&&
       f.minZ<small.maxZ&&f.maxZ>small.minZ)return
  }
  annexes.add(small)
  layers.push([small])
}
