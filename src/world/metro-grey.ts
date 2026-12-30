import {concourse,door,metroPoint,station,tunnel,walls,
  type MetroPoint,type MetroRoom,type MetroStation} from './metro.ts'
import {transverse,transverseLevel} from './metro-tretyakov.ts'
import {bends,stations as deepStations} from '../metro/line.ts'
import {Layout,stairPoint} from '../metro/layout.ts'

export type GreyId='altufyevo'|'bibirevo'|'otradnoe'|typeof deepStations[number]['id']
type Height=(x:number,z:number)=>number

// Середины путей СТЛ в метрах карты. Короткие прямые на концах платформ
// задают касательные тоннелей. См. историю привязок в docs/places/119-metro.md.
export function greyStation(id:GreyId,name:string,x:number,z:number,angle:number,depth:number,half:number,height:Height){
  const at=(d:number)=>({x:x+d*Math.sin(angle),z:z+d*Math.cos(angle)})
  return station(id,name,depth,at(-81),at(81),half,height,9)
}
const pt=(x:number,y:number,z:number)=>({x,y,z})
function mouths(s:MetroStation,height:Height,cross:number,entries:number[][]){
  concourse(s,cross,entries.map(([key,u,v])=>{
    const p=metroPoint(s,u,v)
    return door(key,p.x,p.z)
  }),height)
}

// Поперечные лестницы в двух южных павильонах Бибирева. Профиль идёт по X,
// а середину пересекает коридор между улицами Пришвина и Бибиревской.
export type Crossing=MetroRoom & {profile:MetroPoint[]}
function crossStairs(s:MetroStation,height:Height,y:number,z:number,left:number,right:number,keys:number[]){
  const points:MetroPoint[]=[]
  for(const [i,x] of [left,right].entries()){
    const k=i===0?-1:1,seed=keys[i]
    const p=metroPoint(s,x,z),outside=metroPoint(s,x+2*k,z)
    const h=height(p.x,p.z),heading=Math.atan2(k*s.tz,k*s.tx)
    // Ширина площадки за левой лестницей оставляет свободным
    // поворот на X=37. Правая лестница длиннее на высоком берегу.
    const run=Math.min(k<0?36-x:x-40,Math.max(8,1.94*(h-y)))
    const u=x-k*run
    points.push(pt(x,h,z),pt(u,y,z))
    s.entrances.push({id:s.id+'-'+seed,station:s.id,name:s.name,seed,...p,
      inside:{...metroPoint(s,x-k,z),y:h+(y-h)/run,heading:heading+Math.PI},
      outside:{...outside,y:height(outside.x,outside.z),heading}})
  }
  const room:Crossing={zone:'passage',a:pt((right+left)/2,y,z-2.5),b:pt((right+left)/2,y,z+2.5),
    half:(right-left)/2,height:3.34,profile:points.sort((a,b)=>a.x-b.x)}
  s.rooms.push(room)
}

function flightWalls(s:MetroStation){
  for(const r of s.rooms){
    if(!transverse(r))continue
    const at=(x:number,z:number)=>pt(x,transverseLevel(r,x)!,z)
    s.walls=s.walls.flatMap(w=>{
      const {a,b}=w
      if(a.z===r.a.z&&b.z===r.b.z&&a.x===b.x)
        return [{...w,a:at(a.x,a.z),b:at(b.x,b.z),glass:true}]
      if(a.z!==b.z||a.z!==r.a.z&&a.z!==r.b.z)return [w]
      const xs=[a.x,...r.profile.map(t=>t.x).filter(x=>x>a.x&&x<b.x),b.x]
      return xs.slice(1).map((x,i)=>({...w,a:at(xs[i],a.z),b:at(x,a.z)}))
    })
  }
}

function bibirevo(s:MetroStation,height:Height){
  mouths(s,height,-131.5,[[33514,-47.3,-114.4],[119202,-41,-149.3]])
  // Первый пролёт от платформы до поперечной галереи. С улицы в неё
  // ведут четыре лестницы, расположенные попарно под общими навесами.
  const y=s.y+5.25
  s.rooms.push({zone:'stairs',a:pt(0,s.y,s.halfLength),b:pt(0,y,90),half:2.84,height:3.28},
    {zone:'lobby',a:pt(0,y,90),b:pt(0,y,94.5),half:3.68,height:3.28},
    {zone:'passage',a:pt(18,y,94.5),b:pt(18,y,99.5),half:22,height:3.28},
    {zone:'passage',a:pt(37,y,40.5),b:pt(37,y,94.5),half:2.55,height:3.28},
    {zone:'passage',a:pt(37,y,99.5),b:pt(37,y,101.5),half:2.55,height:3.28})
  for(const x of [-3.4,-2.04,-.68,.68,2.04,3.4])s.blocks.push({kind:'gate',x,y,z:92.3,w:.33,d:1.04})
  s.blocks.push({kind:'ticket',x:-2.6,y,z:98.1,w:2.3,d:1.52})
  crossStairs(s,height,y,104,11,52,[33789,119204])
  crossStairs(s,height,y,38,27,69,[33788,119206])
}

// Две остеклённые ротонды до строительства МЦК. Сторона выхода совпадает
// с плоскостью дверей на торце архивного объёма.
function rotunda(s:MetroStation,height:Height,k:number,seed:number){
  const x=k<0?4:1,z=k<0?-133.3:138.5
  const p=metroPoint(s,x,z),q=metroPoint(s,x,z+k*2.35)
  const y=height(p.x,p.z),end=z-k*19,heading=Math.atan2(k*s.tx,-k*s.tz)
  s.rooms.push({zone:'stairs',a:pt(0,s.y,s.halfLength*k),b:pt(0,y,end),half:3.25,height:3.28},
    {zone:'lobby',a:pt(0,y,end),b:pt(0,y,end+8*k),half:5.8,height:4.15},
    {zone:'passage',a:pt(0,y,end+8*k),b:pt(0,y,z),half:9.6,height:4.15})
  for(const u of [-3.4,-2.04,-.68,.68,2.04,3.4])s.blocks.push({kind:'gate',x:u,y,z:end+4*k,w:.33,d:1.04})
  s.blocks.push({kind:'ticket',x:-7,y,z:z-4*k,w:3,d:5})
  s.entrances.push({id:s.id+'-'+seed,station:s.id,name:s.name,seed,...p,
    inside:{...metroPoint(s,x,z-k*1.25),y,heading:heading+Math.PI},
    outside:{...q,y:height(q.x,q.z),heading}})
}

export function greyLine(height:Height){
  const alt=greyStation('altufyevo','Алтуфьево',-2041.8,-16469.7,-.011,9,5,height)
  const bib=greyStation('bibirevo','Бибирево',-1028.9,-14905.3,.875,9.5,5,height)
  const otr=greyStation('otradnoe','Отрадное',-960.9,-12602.1,-.522,9,5,height)
  const vla=greyStation('vladykino','Владыкино',-1884.3,-10820.2,-.286,10.5,5,height)
  const stations=[alt,bib,otr,vla]
  for(const s of stations){
    s.blocks=[]
    if(s===alt||s===otr){
      s.rooms[0].height=6.2
      for(const z of [-63,-45,-27,-9,9,27,45,63])s.blocks.push({kind:'bench',x:0,y:s.y,z,w:1.12,d:3.8})
    }else{
      const n=s===vla?40:38
      for(const k of [-1,1])for(let i=0;i<n;i++)
        s.blocks.push({kind:'column',x:k*(s===vla?2.95:2.45),y:s.y,z:4*(i-(n-1)/2),w:.6,d:.6})
    }
  }
  mouths(alt,height,-120,[[13069,-58,-93.8],[119102,-57.5,-156.8],[119103,29,-146.5],[43807,28.7,-92]])
  mouths(alt,height,119,[[13066,29.3,94.8],[119106,29.1,144.6],[119107,-47.7,142.4],[119108,-47.4,93.5]])
  bibirevo(bib,height)
  // Над поперечным переходом идёт проезжая часть. До бордюра
  // оставляем место за последней ступенью и стенкой парапета.
  mouths(otr,height,-125,[[51615,-56,-111],[22415,-27,-145],[26878,20,-144],[22416,34,-83]])
  mouths(otr,height,102,[[63179,23,81],[26876,24,120],[39319,-30,119],[63220,-30,78]])
  rotunda(vla,height,-1,15710)
  rotunda(vla,height,1,15698)
  for(const s of stations)walls(s)
  flightWalls(bib)
  for(const w of vla.walls)if(w.a.z===w.b.z&&Math.abs(w.a.z)>132)w.glass=true

  const tunnels=[
    tunnel(alt,bib,[[-2045,-16110],[-2046,-16052],[-2038,-15958],[-2013,-15860],[-1959,-15756],
      [-1896,-15669],[-1855,-15629],[-1624,-15431],[-1548,-15357],[-1471,-15282],[-1285,-15128],[-1169,-15022]]),
    tunnel(bib,otr,[[-870,-14771],[-788,-14690],[-718,-14587],[-673,-14482],[-647,-14367],
      [-589,-14055],[-526,-13655],[-517,-13550],[-527,-13424],[-563,-13301],[-590,-13242],[-707,-13043],[-895,-12716]]),
    tunnel(otr,vla,[[-1127,-12310],[-1230,-12112],[-1350,-11914],[-1700,-11328],[-1745,-11252],[-1783,-11163]])
  ]
  // Владыкино — общая точка двух участков. Готовые планы глубоких
  // станций используют метры относительно платформы, поезд и карта — общие.
  for(let i=1;i<deepStations.length;i++){
    const p=deepStations[i],l=new Layout(i,height)
    const s=greyStation(p.id,p.name,p.x,p.z,p.yaw,p.depth,p.edge,height)
    s.plan=l
    s.blocks=l.piers.map(o=>({...o,y:s.y,kind:'column'}))
    for(const o of l.obstacles)s.blocks.push({...o,y:s.y+l.concourse,kind:o.w>=4?'ticket':'gate'})
    s.rooms.push({zone:'stairs',a:pt(0,s.y,p.bottom),b:pt(0,s.y+l.concourse,p.top),half:3.6,height:4})
    for(const r of l.rooms){
      s.rooms.push({zone:'passage',a:pt(r.x,s.y+l.concourse,r.z-r.d/2),b:pt(r.x,s.y+l.concourse,r.z+r.d/2),
        half:r.w/2,height:3.34})
    }
    for(const g of l.entrances){
      const a=stairPoint(g,i===1?1.5:1),q=g.outside
      s.entrances.push({id:p.id+'-'+g.number,station:p.id,seed:g.number,name:p.name,x:g.x,z:g.z,
        inside:{...metroPoint(s,a.x,a.z),y:s.y+l.height(a.x,a.z),heading:Math.PI-p.yaw-g.face},
        returnDoor:metroPoint(s,g.back.x,g.back.z),
        outside:{...q,y:height(q.x,q.z),heading:-g.yaw}})
    }
    const link=tunnel(stations.at(-1)!,s,bends[i-1])
    // Уклон к глубокому залу распределён по всему перегону с двумя
    // плавными сопряжениями длиной 120 м.
    if(i===1){
      const run=link.length-link.north.halfLength-s.halfLength
      for(const q of link.sections){
        const d=q.distance-link.north.halfLength,r=Math.min(d,run-d)
        const h=(r<120?r*r/240:r-60)*(s.y-link.north.y)/(run-120)
        q.y=d<run/2?link.north.y+h:s.y-h
      }
    }
    tunnels.push(link)
    stations.push(s)
  }
  return {stations,tunnels}
}
