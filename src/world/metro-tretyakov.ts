import {clamp,mix,type Vec} from '../math.ts'
import {metroPoint,station,trackOffset,tunnel,walls,
  type MetroPoint,type MetroRoom,type MetroStation} from './metro.ts'
import {pierInner,pierOuter} from './metro-north.ts'

// Ось станции проходит между путями 6, а не между серединами островов.
// Локальная +Z смотрит на запад к Октябрьской, +X почти на юг.
export const hallNorth=-30.9,hallSouth=10.3,islandHalf=8.83,hallEnd=46.4
export const bridgeZ=-14.4,bridgeHalf=1.95
const threshold={seed:317,x:353.85,z:1027.44}
const entryHalf=3.1,run=9.36,drop=4.5
type Height=(x:number,z:number)=>number

// Архивный 317 — условный знак в 19,5 м от верхней ступени. Для E и для
// разреза улицы используем одну реальную точку. Соседний 21319 не наш.
export function tretyakovStreet(x:number,z:number,seed:number){
  if(seed===threshold.seed&&Math.abs(x-357.3)<.15&&Math.abs(z-1046.6)<.15)
    return [{ref:2,seed,x:threshold.x,z:threshold.z}]
}

// Профиль поперёк комнаты. У перехода между залами два марша и верхняя
// площадка, у улицы один марш. Те же переломы использует рендер.
type Cross=MetroRoom & {profile:MetroPoint[]}
export const transverse=(r:MetroRoom):r is Cross=>'profile' in r
export function transverseLevel(r:MetroRoom,x:number){
  if(!transverse(r))return
  for(let i=1;i<r.profile.length;i++){
    const a=r.profile[i-1],b=r.profile[i]
    if(x<=b.x)return mix(a.y,b.y,clamp((x-a.x)/(b.x-a.x),0,1))
  }
  return r.profile.at(-1)!.y
}

export function crossing(s:MetroStation,z:number,half:number,points:number[][]){
  const profile=points.map(([x,y])=>({x,y,z}))
  const l=profile[0],r=profile.at(-1)!,x=(l.x+r.x)/2
  // С торцов есть запас под радиус ног. Боковые стены находятся в плане
  // вдоль X, поэтому зазор у них задаём по Z здесь.
  const room:Cross={zone:'passage',profile,half:(r.x-l.x)/2,height:3.05,
    a:{x,y:l.y,z:z-half+.31},b:{x,y:r.y,z:z+half-.31}}
  s.rooms.push(room)
  // На мостике борта задаются границей прохода и вырезом в острове.
  // Сплошная поперечная стена перекрыла бы посадку этажом ниже.
  if(z===bridgeZ)return
  for(let i=1;i<profile.length;i++)for(const edge of [z-half,z+half]){
    s.walls.push({a:{...profile[i-1],z:edge},b:{...profile[i],z:edge},height:room.height,glass:false})
  }
}

function island(s:MetroStation,c:number){
  const north=c===hallNorth,dir=north?1:-1,y=s.y,l=s.halfLength
  const platform=(x0:number,x1:number,a:number,b:number,h=5.75)=>{
    const x=(x0+x1)/2
    s.rooms.push({zone:'platform',a:{x,y,z:a},b:{x,y,z:b},half:(x1-x0)/2,height:h})
  }
  const left=c-islandHalf,right=c+islandHalf
  const start=bridgeZ-bridgeHalf,end=bridgeZ+bridgeHalf
  platform(left,right,-hallEnd,start)
  platform(left,right,end,hallEnd)
  // Без пола непосредственно под первыми ступенями. Под высокой частью
  // остаётся боковой зал на уровне платформы, в том числе у всех дверей.
  // Вдоль зала оставляем 41 см после вычета отступа 43 см от края.
  // Ходьба продолжается на плоской части площадки до первой ступени.
  platform(left,c+(north?.84:-pierOuter),start,end)
  platform(c+(north?pierOuter:-.84),right,start,end)
  for(const side of [-1,1]){
    const x=c+side*(islandHalf+pierOuter)/2,w=(islandHalf-pierOuter)/2
    for(const [a,b] of [[-l,-hallEnd],[hallEnd,l]]){
      platform(x-w,x+w,a,b,4.85)
      const u=c+side*pierOuter
      s.walls.push({a:{x:u,y,z:a},b:{x:u,y,z:b},height:3.3,glass:false})
    }
    // Проём на -14,4 м со стороны соседнего острова занят лестницей.
    const xp=c+side*(pierInner+pierOuter)/2,half=north?1.55:1.94
    for(let i=-5;i<=5;i++){
      const z=bridgeZ+4+(i+1)*8
      s.blocks.push({kind:'column',x:xp,y,z,w:pierOuter-pierInner,d:2*half})
    }
    if(side===dir){
      // Под вторым пролётом проход по посадочной площадке открыт.
      const x=c+dir*pierOuter
      s.walls.push({a:{x,y,z:start},b:{x,y,z:end},height:2.7,glass:false})
    }
  }
}

export function tretyakovStation(height:Height){
  // Контуры 387456472, 387456473 и оси путей 106111149, 106111154.
  const s=station('tretyakovskaya','Третьяковская',46,
    {x:537.8,z:996.15},{x:379.2,z:1007.05},19.13,height)
  s.rooms.length=s.blocks.length=0
  island(s,hallNorth)
  island(s,hallSouth)
  const {x,z,seed}=threshold,street=height(x,z),y=street-drop
  const u=(x-s.x)*s.tz-(z-s.z)*s.tx,v=(x-s.x)*s.tx+(z-s.z)*s.tz
  const heading=Math.atan2(s.tz,s.tx)
  s.entrances.push({id:s.id+'-'+seed,station:s.id,name:s.name,x,z,seed,
    inside:{x,y:street,z,heading},outside:{x,y:street,z,heading:heading-Math.PI}})
  const passage=(l:number,r:number,a:number,b:number,lobby=false)=>{
    const x=(l+r)/2
    s.rooms.push({zone:lobby?'lobby':'passage',a:{x,y,z:a},b:{x,y,z:b},half:(r-l)/2,height:3.28})
  }
  // Эскалаторы прямые. У северного излом оси вынесен на верхнюю
  // площадку, чтобы на движущейся ленте не требовалось подруливать.
  for(const x of [hallNorth,hallSouth]){
    const a={x,y:s.y,z:hallEnd},b={x,y,z:118.6}
    s.rooms.push({zone:'stairs',a,b,half:2.84,height:3.28},
      {zone:'passage',a:b,b:{x:x===hallNorth?-22.6:x,y,z:127},half:2.84,height:3.28})
  }
  passage(-26.5,14.2,127,133)
  passage(-3.68,3.68,133,139,true)
  for(const x of [-3.4,-2.04,-.68,.68,2.04,3.4])
    s.blocks.push({kind:'gate',x,y,z:136,w:.33,d:1.04})
  s.blocks.push({kind:'ticket',x:-5,y,z:144.15,w:2.3,d:1.52})
  passage(-7,38.5,139,145)
  passage(32.3,38.5,v+entryHalf,139)
  const join=u+run+1.5
  passage(join,38.5,v-entryHalf,v+entryHalf)
  walls(s)
  // У площадки после уличной лестницы оставляем боковой проём.
  s.walls=s.walls.filter(w=>!(Math.abs(w.a.x-join)<.001&&Math.abs(w.b.x-join)<.001))
  crossing(s,v,entryHalf,[[u-1,street],[u,street],[u+run,y],[join+.7,y]])
  s.walls.push({a:{x:u-1,y:street,z:v-entryHalf},b:{x:u-1,y:street,z:v+entryHalf},height:3.05,glass:true})
  const high=s.y+5.4
  crossing(s,bridgeZ,bridgeHalf,[[hallNorth-.7,s.y],[hallNorth+.45,s.y],
    [hallNorth+10.3,high],[hallSouth-10.3,high],[hallSouth-.45,s.y],[hallSouth+.7,s.y]])
  return s
}

/** Формат southMouth и registerMouths. Внутри выреза правая сторона ребра. */
export function tretyakovPortals(s:MetroStation){
  if(s.id!=='tretyakovskaya')return []
  const [e]=s.entrances,{x,y,z}=e.inside,half=entryHalf
  const at=(d:number,q:number)=>[x+d*s.tz+q*s.tx,z-d*s.tx+q*s.tz]
  const w=half+.12,ring=[...at(.15,-w),...at(.15,w),...at(run,w),...at(run,-w)]
  const [a,b]=at(run,0)
  return [{e,top:{x,y,z},bottom:{x:a,y:y-drop,z:b},half,ring}]
}

// На обеих двухзальных станциях путь на юг лежит у кромки +X
// западного (на Третьяковской северного) острова.
export function tretyakovDeparture(s:MetroStation,side:number,z:number,arrival=false){
  if((s.id==='tretyakovskaya'||s.id==='kitaygorod')&&side===-1)
    return {...metroPoint(s,-trackOffset(s)-2.34,z),y:s.y,heading:Math.atan2(s.tz,s.tx)+(arrival?Math.PI:0)}
}

export function tretyakovHint(s:MetroStation|undefined,p:Vec,zone:MetroRoom['zone']){
  if(!s||zone==='stairs'||s.id!=='tretyakovskaya'&&s.id!=='kitaygorod')return
  const dx=p.x-s.x,dz=p.z-s.z
  const x=dx*s.tz-dz*s.tx,z=dx*s.tx+dz*s.tz
  if(s.id==='kitaygorod'){
    if(zone==='platform')return x<0?'Западный зал  ·  К Третьяковской':
      'Восточный зал  ·  К Третьяковской по мостику в центре зала'
    if(Math.abs(z-bridgeZ)<bridgeHalf)return 'К Третьяковской из западного зала'
    if(z<0)return 'К Третьяковской из западного зала  ·  Выход к Ильинским Воротам'
    return 'К Третьяковской из западного зала  ·  Выход к Славянской площади'
  }
  if(zone==='platform')return x<0?'Северный зал  ·  К Октябрьской  ·  Выход через эскалатор':
    'Южный зал  ·  К Китай-городу  ·  Выход через эскалатор'
  if(z<0)return 'К Октябрьской из северного зала  ·  К Китай-городу из южного'
  if(zone==='lobby'||z<133&&x<15)return 'Северный зал к Октябрьской  ·  Южный к Китай-городу'
  return 'К поездам через турникеты  ·  Выход на Климентовский переулок'
}

/** Середины дуг 106111159 и 106113055. Междупутье уменьшается в
 * первом повороте, у Октябрьской плавно выходим на её штатный габарит. */
export function tretyakovTunnel(tr:MetroStation,ok:MetroStation){
  const link=tunnel(tr,ok,[[280,1013.98],[237.57,1016.98],[195.94,1022.09],[155.06,1031.5],
    [115.38,1045.13],[77.37,1062.82],[41.41,1084.38],[7.9,1109.57],[-22.79,1138.13],
    [-50.31,1169.71],[-74.38,1204.01],[-94.72,1240.62],[-111.12,1279.16],[-123.65,1319.15],
    [-135.3,1359.45],[-237.1,1711.71],[-248.75,1752.01],[-259.2,1792.7],[-271.9,1845.1],
    [-284.37,1885.13],[-300.28,1923.1],[-320.08,1959.25],[-343.52,1993.15],
    [-370.36,2024.45],[-400.31,2052.79],[-433,2078.53],[-466.36,2103.9]])
  const ease=(t:number)=>{const f=clamp(t,0,1);return f*f*(3-2*f)}
  const end=link.length-ok.halfLength
  for(const p of link.sections){
    const d=p.distance,w=mix(trackOffset(tr),11.2,ease((d-350)/390))
    p.offset=mix(w,trackOffset(ok),ease(1-(end-d)/230))
  }
  return link
}
