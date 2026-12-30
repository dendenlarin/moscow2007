import {area} from '../math.ts'
import {decodeFeature,HOUSE,PATH,type Feature} from './tiles.ts'

// Ячейка -2_4. Отступ по стене в дм, затем точка примыкания к дорожке
// или оси проезда. Положение дверей оценено, в адресный реестр не идёт.
type Link=[dm:number,x:number,z:number]
type Site={
  use:'panel'|'hunter'|'pub'
  layer:number;index:number;way:number;street:string;no:string;levels:number
  x:number;z:number;first:[number,number];wall:0|2;links:Link[]
}
const prof='Профсоюзная улица',gari='улица Гарибальди'
const sites:Site[]=[
  {use:'panel',layer:0,index:30,way:29093451,street:prof,no:'37',levels:5,
    x:-3970.25,z:8759.35,first:[-3958.1,8725],wall:2,
    links:[[89,-3944.3,8743.6],[268,-3953.5,8759],[446,-3962.5,8774.3],[625,-3971.7,8789.7]]},
  {use:'panel',layer:0,index:31,way:29093453,street:gari,no:'25 к3',levels:5,
    x:-3942.25,z:8836.6,first:[-3930.1,8802.3],wall:0,
    links:[[89,-3973,8849.3],[268,-3963.6,8834.1],[446,-3954.2,8818.9],[625,-3944.8,8803.7]]},
  {use:'hunter',layer:1,index:9,way:82587538,street:prof,no:'39',levels:2,
    x:-4018,z:8811.6,first:[-4032.7,8818.5],wall:0,
    links:[[58,-4028.24,8800.33],[178,-4034.44,8810.61]]},
  // Узел «Кружка» 255742609 проецируется на 40,95 м стены со стороны Гарибальди.
  {use:'pub',layer:1,index:11,way:82587539,street:gari,no:'25 к1',levels:1,
    x:-4011.6,z:8843.5,first:[-4035.7,8839.3],wall:0,
    links:[[120,-4007.09,8861.55],[410,-4031.93,8846.59]]}
]

// У двух слоёв и у разных районов бывают общие младшие 16 бит.
// Привязка живёт ровно столько, сколько загруженный объект ячейки.
const selected=new WeakMap<Feature,Site>()
export const cheryomushkiSite=(f:Feature)=>selected.get(f)

function matches(f:Feature,s:Site){
  return f.kind===HOUSE&&f.seed===(s.way&65535)&&f.house?.street===s.street&&
    f.house.no===s.no&&f.house.levels===s.levels&&Math.hypot(f.x-s.x,f.z-s.z)<.08&&
    f.p.length===(s.use==='panel'?8:12)&&Math.hypot(f.p[0]-s.first[0],f.p[1]-s.first[1])<.08&&
    Math.sign(area(f.p))===(s.use==='hunter'?-1:1)&&!f.entrances&&!f.estimatedDoors&&
    !f.holes&&!f.volumes&&!f.arcade
}

// Стандартное покрытие двора. Нулевая высота в записи не задаёт
// абсолютный Y. Поверхность разбивается по треугольникам рельефа.
function walk(seed:number,...p:number[]){
  const row=[PATH,4,0,seed]
  for(let i=0;i<p.length;i++)row.push(Math.round(10*p[i])-(i<2?0:Math.round(10*p[i-2])))
  return decodeFeature(row,0,0)
}

function approach(f:Feature,wall:number,[dm,x,z]:Link){
  const p=f.p,j=2*wall,i=(j+p.length-2)%p.length
  const dx=p[j]-p[i],dz=p[j+1]-p[i+1],w=Math.hypot(dx,dz)
  const d=1.35*Math.sign(area(p))
  return walk(f.seed,p[i]+(.1*dm*dx+d*dz)/w,p[i+1]+(.1*dm*dz-d*dx)/w,x,z)
}

type Layer=(Feature|undefined)[]
export function cheryomushkiHouses(layers:Layer[]){
  const paths=layers[3]
  for(const s of sites){
    const f=layers[s.layer]?.[s.index]
    if(!f||!matches(f,s))continue
    f.estimatedDoors=s.links.flatMap(([dm])=>[s.wall,dm])
    selected.set(f,s)
    if(paths)for(const link of s.links)paths.push(approach(f,s.wall,link))
  }
  // У адресной утилиты нет покрытий. На мини-карте отсутствуют остановки.
  if(!paths)return
  const old=paths[79]
  if(!old||old.kind!==PATH||old.style!==4||old.seed!==29135||old.p.length!==4||
    Math.hypot(old.p[0]+4041,old.p[1]-8811.5,old.p[2]+4020.6,old.p[3]-8778.1)>.08)return
  // Старая прямая проходит по обоим вырезам. Сохраняем северный узел
  // 52418 / 12996, а от верхней ступени 8 идём за восточным парапетом.
  paths[79]=walk(29135,-4043.9,8812.3,-4045.1,8814.3,-4038.9,8818,
    -4021,8788.3,-4025.3,8785.7,-4020.6,8778.1)
  paths.push(
    walk(20736,-4028.3,8786.4,-4027.2,8784.6,-4025.3,8785.7),
    // Вдоль витрин и вокруг угла до проезда 4145, за остановкой 31297.
    walk(12179,-4038.9,8818,-4040.7,8832.6,-4038.8,8842.5,-3987.7,8873.3),
    // Связь 12996 с тем же проездом за торговым рядом.
    walk(61005,-3984.6,8798.1,-3970.2,8806.5,-3952.9,8816.9))
}
