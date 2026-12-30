import {streetEntrance,type MetroEntrance} from './metro.ts'
import {HOUSE,type CityData,type Feature} from './tiles.ts'

// infill/-1_1, строки 338 и 399. Грань задана слева направо для
// наблюдателя с улицы. Индексы в p считаются по парам XZ.
const sh={id:'shabolovskaya',x:-753.65,z:3473.65,n:6,left:4,right:3,
  ax:-743.1,az:3492.2,bx:-735.9,bz:3462.2,node:34508,u:-739.6,v:3479.1} as const
const ok={id:'oktyabrskaya',x:-444.65,z:2087.45,n:9,left:0,right:8,
  ax:-460.2,az:2073.2,bx:-460.4,bz:2101.7,node:2511,u:-447.9,v:2091} as const

/** У Октябрьской в housing оба адресных поля пусты. Архивная точка
 * лежит за стеной и служит только ключом для поиска рабочего выхода. */
export function pavilionPlan(f:Feature){
  const site=f.seed===34641?sh:f.seed===16678?ok:undefined
  if(!site||f.kind!==HOUSE||f.arcade||f.holes?.length||f.volumes?.length||f.p.length!==site.n*2||
    Math.abs(f.x-site.x)>.1||Math.abs(f.z-site.z)>.1)return
  if(site===sh&&f.house&&(f.house.street!=='улица Шаболовка'||f.house.no!=='30А'))return
  const p=f.p,i=2*site.left,j=2*site.right
  const x=p[i],z=p[i+1],dx=p[j]-x,dz=p[j+1]-z
  if(Math.hypot(x-site.ax,z-site.az)>.1||Math.hypot(p[j]-site.bx,p[j+1]-site.bz)>.1)return
  const entry=streetEntrance(site.u,site.v,site.node)
  if(entry?.station!==site.id)return
  const width=Math.hypot(dx,dz),ux=dx/width,uz=dz/width
  const vx=entry.outside.x-x,vz=entry.outside.z-z
  const along=vx*ux+vz*uz,gap=vz*ux-vx*uz
  if(gap<.65||gap>4||along<3||along>width-3)return
  // Начало координат — проекция порога на стену. Высоту возвращённой
  // streetEntrance позы не используем, этот справочник строится при Y=0.
  return {entry,x:x+ux*along,z:z+uz*along,turn:Math.atan2(-uz,ux),
    left:-along,right:width-along,gap}
}

// Общий знак должен остаться, если слой infill не загружен или контур
// изменился. Оба порога входят в 9-метровый запас индекса CityData.at.
export function pavilionAt(city:CityData,entry:MetroEntrance){
  if(entry.station!==sh.id&&entry.station!==ok.id)return false
  const {x,z}=entry.outside
  return city.at(x,z).some(f=>pavilionPlan(f)?.entry.id===entry.id)
}
