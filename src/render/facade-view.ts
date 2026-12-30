import {area,clamp,dist2,segmentDistance2,type Vec} from '../math.ts'
import {landings,waterline} from '../world/shipping.ts'
import {DATUM,ground} from '../world/relief.ts'
import {HOUSE,type CityData,type Feature} from '../world/tiles.ts'
import {STUDY} from '../world/houses.ts'
import {isDubrovkaThree} from '../world/dubrovka-plan.ts'
import {cheryomushkiStairs} from '../world/cheremushkinskaya.ts'
import {centre,academic,petroDistrict,sadovoe,business,sport,ring,rail,waterViews as river} from '../world/landmarks.ts'
import type {Plant} from './streets.ts'

/** Проверяем отрезок от цели до камеры по граням домов. */
export function wallDistance(world:CityData,origin:Vec,y:number,ux:number,uz:number,distance:number) {
  let nearest=distance
  const toX=origin.x-ux*distance,toZ=origin.z-uz*distance
  const near=world.at(origin.x,origin.z),far=world.at(toX,toZ)
  // У длинного луча, срезающего угол, обе конечные ячейки могут
  // не содержать фасада. У обычной камеры запас индекса больше луча.
  const groups=near===far?[near]:[near,far]
  if(near!==far&&distance>12){
    for(let d=9;d<distance;d+=12){
      const list=world.at(origin.x-ux*d,origin.z-uz*d)
      if(!groups.includes(list))groups.push(list)
    }
  }
  for(const list of groups){
    for(const f of list) {
      if(f.kind!==HOUSE || f.minX>Math.max(origin.x,toX) || f.maxX<Math.min(origin.x,toX)
        || f.minZ>Math.max(origin.z,toZ) || f.maxZ<Math.min(origin.z,toZ)||f.height+ground(f.x,f.z)+.4<y)continue
      const walls=f.arcade?.walls
      for(let k=walls?0:-1;k<(walls?.length??f.holes?.length??0);k++){
        const ring=walls?walls[k]:k<0?f.p:f.holes![k]
        for(let i=0,j=ring.length-2;i<ring.length;j=i,i+=2){
          const vx=ring[i]-ring[j],vz=ring[i+1]-ring[j+1]
          const dx=origin.x-ring[j],dz=origin.z-ring[j+1]
          const cross=ux*vz-uz*vx
          if(Math.abs(cross)<.00001)continue
          const t=(dx*vz-dz*vx)/cross,u=(ux*dz-uz*dx)/cross
          if(u>=0&&u<=1 && t>0 && t<nearest)nearest=t
        }
      }
    }
  }
  return nearest
}


export type FacadeView=Vec&{cx:number;cz:number;y:number;base:number;height:number;width:number;hold?:number;portrait?:{cx:number;cz:number;y:number}}
type Target=Vec&{no?:string;street?:string;flags?:number}

/** Подбираем свободный ракурс один раз при переходе из поиска.
 * Сам автомобиль остаётся у той же отметки на доступной дороге.
 * Выбираем длинный фасад с входами, учитываем соседние корпуса, кроны
 * и расстояние до основного игрока. В потоке движения расчёта нет. */
export function facadeView(world:CityData,car:Vec,to:Target,trees:Plant[]=[]):FacadeView|undefined {
  const level=waterline-DATUM
  for(const p of landings)if(dist2(p,to)<1){
    const u=Math.cos(p.rotation),v=Math.sin(p.rotation)
    return {x:p.x+v*3,z:p.z+u*3,cx:p.x+u*14+v*31,cz:p.z-v*14+u*31,
      y:level+9.1,base:level,height:6.2,width:39,
      portrait:{cx:p.x+u*20+v*38,cz:p.z-v*20+u*38,y:level+16.9}}
  }
  const shot=(height:number,width:number,cx:number,cz:number,h:number,x=to.x,z=to.z)=>
    ({x,z,height,width,cx,cz,y:ground(cx,cz)+h,base:ground(x,z)})
  if(to===petroDistrict.tias)return shot(5.4,44,-2900,-9723,2.39)
  if(to===petroDistrict.vega)return shot(14,79,-2943,-9918,3.8)
  if(to===petroDistrict.petrovsky)return shot(8.7,36,-3329,-10012,3.58)
  if(to===petroDistrict.perron)return shot(8,65,-3173,-9918,8.35,-3208,-9969)
  if(to===petroDistrict.komsomolec)return shot(12.1,34,-3143,-10130,3.8,-3180,-10110)
  if(to===petroDistrict.petro)return shot(8.7,46,-2754,-9696,2.4)
  if(to===petroDistrict.ikarus)return shot(3.55,21,-2788,-9693,1.95)
  // С дороги главный вход ИНИОН закрыт деревом. Точка над тротуаром
  // за остановкой оставляет в одном кадре бассейн, мост и стеклянную ленту.
  if(to===academic.inion)return shot(17,72,-3469.7,8141.6,4.2)
  if(to===academic.morozko)return {...shot(2.7,35,-3241.31,7212.41,2.93),
    portrait:{cx:-3248.4,cz:7224.5,y:ground(-3248.4,7224.5)+3.42}}
  if(to===academic.novator)return shot(5.17,47,-3211,7017.4,3.26)
  if(to===academic.heroes)return shot(6.61,35,-2259.3,7561.5,4.68)
  if(to===academic.sevastopolets)return shot(7.86,52,-2462.3,7945.7,4.48)
  if(to===academic.watergov)return shot(8.81,51,-3286.9,7203.7,3.82)
  if(to===academic.tram)return {...shot(3.8,20.8,-3397.4,7635.7,2.6,-3407,7621.52),hold:10.4}
  if(to===academic.translation)return shot(8.94,58,-3238.2,7713.3,3.5)
  if(to===academic.knigi)return shot(5.5,21.3,-3139.62,7327.26,3.38)
  if(to===academic.akademkniga)return shot(5.8,24,-3605.4,6432.5,3.15)
  if(to===academic.fersmana)return shot(6.1,28,-3037.4,6272.6,3.8)
  if(to===academic.salut)return shot(8.9,23,-3073,7502.18,3.18)
  if(to===academic.october)return shot(77,83,-2709,6141,6.8)
  if(to===academic.kanatchikova)return shot(15,46,-864,5729,3.2,-905,5742)
  if(to===academic.estate)return shot(19.8,64,-2165,7928,6.1)
  if(to===academic.rio)return shot(24,150,-1322,6600,7,-1165,6655)
  if(to===academic.darwin)return shot(31,94,-3651.29,6525.62,5.78,-3652,6589)
  if(to===academic.kapitoly)return shot(18,150,-1100,6985,12,-1030,6970)
  if(to===academic.das)return shot(53,138,-1604,6751,24)
  if(to===academic.tec)return shot(126,362,-1689,5617,23,-2110,5560)
  if(to===academic.kanatchikovo)return shot(11,30,-1802,5362,2.6)
  if(to===sadovoe.park)return shot(22,79,-1023.7,2016.2,3.3)
  if(to===sadovoe.gallery)return shot(33,221,-1028,1903,6.8,-945,1730)
  if(to===sadovoe.mayak)return shot(41,166,-1449,-2171,3.7,-1595,-2113)
  if(to===sadovoe.pekin)return shot(74,114,-1529,-2109,4.3)
  if(to===sadovoe.hall)return shot(30,88,-1558,-2139,4,-1504,-2116)
  if(to===sadovoe.taganTheatre)return shot(20,65,2145.6,844,3.1,2121,800)
  if(to===sadovoe.taganMetro)return shot(14,32,2145.6,844,2.9)
  if(to===academic.zagorod)return {...academic.zagorod,cx:-1116,cz:6541,y:ground(-1116,6541)+4.8,base:ground(to.x,to.z),width:62}
  if(to===academic.academy)return {...academic.academy,cx:-2856.1,cz:6873.2,y:ground(-2856.1,6873.2)+3.6,base:ground(to.x,to.z),width:30}
  if(to===academic.hochimin)return {...academic.hochimin,cx:-2865,cz:6923,y:ground(-2865,6923)+3.6,base:ground(to.x,to.z),width:25}
  if(to===academic.ulan)return {...academic.ulan,x:-2595,z:6739,cx:-2577,cz:6752,y:ground(-2577,6752)+3.65,base:ground(to.x,to.z),width:42}
  if(to===academic.grimau)return {...academic.grimau,cx:-2663,cz:6886,y:ground(-2663,6886)+7.3,base:ground(to.x,to.z),width:53}
  if(to===academic.fountain)return {...academic.fountain,cx:-2725,cz:6826,y:ground(-2725,6826)+1.9,base:ground(to.x,to.z),width:28}
  if(to===academic.lantern)return {...academic.lantern,cx:-2712,cz:6636,y:ground(-2712,6636)+1.52,base:ground(to.x,to.z),width:10}
  if(to===academic.basin)return {...academic.basin,cx:-2689,cz:6435,y:ground(-2689,6435)+2.7,base:ground(to.x,to.z),width:27}
  if(to===academic.rink)return shot(3.8,43,-2465.66,7680.38,4.35)
  if(to===academic.general)return {...academic.general,x:-2880,z:7013,cx:-2940,cz:6921,y:ground(-2940,6921)+7.4,base:ground(to.x,to.z),width:94}
  if(to===academic.pyramid)return {...academic.pyramid,cx:-2249,cz:7329,y:ground(-2249,7329)+18,base:ground(to.x,to.z),width:109}
  if(to===rail.atrium)return {...rail.atrium,cx:2351,cz:-854,y:9.4,base:-1,width:94,portrait:{cx:2353,cz:-805,y:7.1}}
  if(to===rail.pavelTracks)return {...rail.pavelTracks,cx:1363,cz:2521,y:24,base:-26,width:139}
  if(to===rail.savelTracks)return {...rail.savelTracks,cx:-2054,cz:-5236,y:59,base:13,width:173}
  if(to===rail.rigaTracks)return {...rail.rigaTracks,cx:684,cz:-5018,y:41,base:8,width:169}
  if(to===rail.kurskTracks)return {...rail.kurskTracks,cx:2774,cz:-767,y:55,base:-6,width:179}
  if(to===rail.pavelRail)return {...rail.pavelRail,cx:1233,cz:2116,y:-11,base:-24.2,width:177,portrait:{cx:1174,cz:2098,y:-14}}
  if(to===rail.savelRail)return {...rail.savelRail,cx:-2008,cz:-4888,y:18.4,base:14,width:69,portrait:{cx:-2011,cz:-4855,y:19}}
  if(to===rail.rigaRail)return {...rail.rigaRail,cx:872,cz:-4772,y:14.6,base:8.5,width:78,portrait:{cx:879,cz:-4814,y:14}}
  if(to===rail.kurskRail)return {...rail.kurskRail,cx:2509,cz:-744,y:2.3,base:-3.9,width:94,portrait:{cx:2490,cz:-888,y:3.1}}
  if(to===rail.kazan)return {...rail.kazan,cx:2036,cz:-2660,y:208,base:0,width:392,portrait:{cx:1970,cz:-2628,y:277}}
  if(to===rail.leningradRail)return {...rail.leningradRail,cx:2268,cz:-2829,y:6.4,base:2,width:63,portrait:{cx:2276,cz:-2798,y:10}}
  if(to===rail.komMetro)return {...rail.komMetro,cx:2306,cz:-2840,y:7,base:3,width:62}
  if(to===rail.yaroslavRail)return {...rail.yaroslavRail,x:2359,z:-2931,cx:2370,cz:-2846,y:5.7,base:0,width:97,portrait:{cx:2382,cz:-2797,y:8.7}}
  if(to===rail.kazanRail)return {...rail.kazanRail,x:2253,z:-2725,cx:2185,cz:-2846,y:11.2,base:-1.3,width:198,portrait:{cx:2215,cz:-2855,y:9.1}}
  if(to===rail.kievShed)return {...rail.kievShed,x:-3452,z:818,cx:-3573,cz:881,y:-15,base:-22,width:66}
  if(to===rail.kazanPlatforms)return {...rail.kazanPlatforms,x:2355,z:-2620,cx:2530,cz:-2700,y:52,base:-2,width:199}
  if(to===rail.kievRail)return {...rail.kievRail,cx:-3203,cz:732,y:-18,base:-24,width:115,portrait:{cx:-3171,cz:721,y:-11.2}}
  if(to===rail.belRail)return {...rail.belRail,x:-2399,z:-2981,cx:-2269,cz:-2974,y:21.7,base:3.8,width:178,portrait:{cx:-2209,cz:-2957,y:21.5}}
  if(to===river.khmelnitsky)return {...river.khmelnitsky,cx:-3013,cz:784,y:-8.91,base:level,width:243}
  if(to===river.andreev)return {...river.andreev,cx:-1658,cz:2663,y:-11.36,base:level,width:254}
  if(to===river.patriarch)return {...river.patriarch,cx:-751,cz:899,y:-13,base:level,width:185}
  if(to===river.riverMetro)return {...river.riverMetro,cx:-3971,cz:4330,y:-11.76,base:level,width:213}
  if(to===river.railWest)return {...river.railWest,cx:-4734,cz:2544,y:-7.42,base:level,width:204}
  if(to===river.railEast)return {...river.railEast,cx:-2520,cz:3892,y:-9.83,base:level,width:211}
  if(to===river.ustye)return {...river.ustye,cx:1004,cz:198,y:-5.72,base:level,width:191}
  if(to===river.moskvoretsky)return {...river.moskvoretsky,cx:477,cz:108,y:-14.42,base:level,width:205}
  if(to===river.kamen)return {...river.kamen,cx:-333,cz:275,y:-13.36,base:level,width:198}
  if(to===river.novo)return {...river.novo,cx:2035,cz:2222,y:-14.72,base:level,width:184}
  if(to===ring.chapel)return {...ring.chapel,cx:-76,cz:-574,y:-1.6,base:-4.24,width:47}
  if(to===ring.grand)return {...ring.grand,cx:-242,cz:224,y:5,base:-17,width:232}
  if(to===ring.ivan)return {...ring.ivan,cx:-25,cz:229,y:-6.6,base:-9,width:364}
  if(to===ring.cathedral)return {...ring.cathedral,cx:-154,cz:28,y:77,base:-9,width:139,portrait:{cx:-111,cz:49,y:126}}
  if(to===ring.fourteen)return {...ring.fourteen,cx:143,cz:-166,y:69,base:-5,width:212}
  if(to===ring.senateDome)return {...ring.senateDome,cx:87,cz:-428,y:73,base:-5,width:214}
  if(to===ring.kremlin)return {...ring.kremlin,cx:151,cz:-348,y:-1.84,base:-5.34,width:112}
  if(to===ring.quay)return {...ring.quay,cx:-96,cz:236,y:-19.86,base:-23.3,width:312}
  if(to===ring.nikola)return {...ring.nikola,cx:-84,cz:-542,y:2.28,base:-4.38,width:78}
  if(to===ring.pine)return {...ring.pine,cx:-526,cz:106,y:-6,base:-20.88,width:84}
  if(to===ring.trinity)return {...ring.trinity,cx:-457,cz:-210,y:1.75,base:-12.25,width:175}
  if(to===ring.waterTower)return {...ring.waterTower,cx:-502,cz:347,y:-12.5,base:-25.6,width:198}
  if(to===ring.resurrection)return {...ring.resurrection,cx:-151,cz:-662,y:-3.24,base:-4.81,width:55}
  if(to===ring.memorial)return {...ring.memorial,cx:34,cz:-466,y:-1.14,base:-4.21,width:116,height:38}
  if(to===sport.hills)return {...sport.luzhniki,cx:to.x,cz:to.z,y:40.8,base:-24.6,width:545}
  if(to===sport.pool)return {...sport.pool,cx:-3959,cz:4140,y:20,base:-22.47,width:127}
  if(to===sport.minor)return {...sport.minor,cx:-4460,cz:3642,y:-3.1,base:-21.83,width:149}
  if(to===sport.palace)return {...sport.palace,cx:-4430,cz:3133,y:-11.6,base:-24,width:167}
  if(to===sport.druzhba)return {...sport.druzhba,cx:-3340,cz:4236,y:-11.7,base:-24.92,width:113,portrait:{cx:-3323,cz:4290,y:7}}
  if(to===sport.luzhniki||to.street==='улица Лужники'&&to.no==='24 с1')return {...sport.luzhniki,cx:-4392,cz:4050,y:-16,base:-24.6,width:318,portrait:{cx:-4459,cz:4118,y:4}}
  if(to===sport.arena)return {...sport.arena,cx:-4243,cz:3931,y:191,base:-24.6,width:378,portrait:{cx:-4189,cz:3948,y:361}}
  if(to===business.capital)return {...business.capital,cx:-4839,cz:497,y:-15.3,base:-26,width:452}
  if(to===business.bagration)return {...business.bagration,cx:-4580,cz:241,y:-22,base:-29.8,width:181}
  if(to===centre.gum||to.street==='Красная площадь'&&to.no==='3'){
    const a=centre.gum,s=Math.sin(a.rotation),c=Math.cos(a.rotation)
    const x=a.x+s*44-c*3,z=a.z+c*44+s*3
    const cx=x+s*64+c*31,cz=z+c*64-s*31
    return {x,z,cx,cz,y:ground(cx,cz)+4,base:ground(x,z),height:36,width:106}
  }
  if(!to.no||!to.street||dist2(car,to)>205**2)return
  // У этих адресов сверены номера, а ракурс выбираем по стенам того же корпуса.
  if((to.flags??0)&STUDY){
    const dubrovka=to.street==='1-я Дубровская улица'&&['2А','6Б','12'].includes(to.no)
    if(!dubrovka&&!(to.street==='Сосинская улица'&&to.no==='43 с1'))return
  }
  let home:Feature|undefined
  for(const f of world.at(to.x,to.z)){
    if(f.kind!==HOUSE||f.house?.street!==to.street||f.house.no!==to.no)continue
    if(!home||dist2(f,to)<dist2(home,to))home=f
  }
  if(!home||home.height<3)return
  // Северный срез с салоном и длинный фасад со стороны дома 1А, июль 2009.
  if(isDubrovkaThree(home))return shot(21.6,53,3080.3,2446.9,3.55,3116.1,2478.6)
  // Вид с поворота во дворе, между кронами перед вторым подъездом.
  if(home.seed===42735&&cheryomushkiStairs(home))return shot(8.7,16,-1367.9,6527.4,2.1,-1355.53,6518.9)
  const p=home.p,sign=area(p)>0?1:-1
  const h=clamp(home.height+1.6,5,96),base=ground(home.x,home.z)
  const walls=[]
  for(let i=0,j=p.length-2;i<p.length;j=i,i+=2){
    const dx=p[i]-p[j],dz=p[i+1]-p[j+1],w=Math.hypot(dx,dz)
    if(w<3.7)continue
    let doors=0
    const entries=home.entrances??home.estimatedDoors
    if(entries)for(let k=0;k<entries.length;k+=2)if(entries[k]===i/2)doors++
    const x=(p[j]+p[i])/2,z=(p[j+1]+p[i+1])/2
    const nx=sign*dz/w,nz=-sign*dx/w
    const facesCar=(car.x-x)*nx+(car.z-z)*nz>0
    const favor=clamp(w,0,52)*.64+(doors?13:0)+(facesCar?6:0)
    walls.push({x,z,nx,nz,w,favor})
  }
  walls.sort((a,b)=>b.favor-a.favor)
  let score=-Infinity,view:FacadeView|undefined
  for(const {x,z,nx,nz,w,favor} of walls.slice(0,8)){
    const extent=clamp(w,Math.min(16,h*.8),Math.min(84,h*2+14))
    const want=clamp(Math.max(h*1.38,extent*.79),19,94)
    const face={x:x+nx*.5,z:z+nz*.5}
    for(const angle of [.37,-.37,.13,-.13,.69,-.69]){
      const s=Math.sin(angle),c=Math.cos(angle)
      const u=nx*c-nz*s,v=nz*c+nx*s
      const length=wallDistance(world,face,base+1.9,-u,-v,want+3)-3
      if(length<7)continue
      const cx=x+length*u,cz=z+length*v
      if(world.blocked(cx,cz,1.26))continue
      const d=Math.hypot(cx-car.x,cz-car.z)
      if(d>225)continue
      let value=favor+Math.min(1,length/want)*46-d*.091-Math.abs(Math.abs(angle)-.36)*21
      if(value<=score)continue
      // Ещё две пробы по краям кадра защищают от узких щелей между домами.
      for(const side of [-1,1]){
        const end={x:x+side*nz*extent*.33+nx*.53,z:z-side*nx*extent*.33+nz*.53}
        const span=Math.hypot(end.x-cx,end.z-cz)
        const space=wallDistance(world,end,base+3,(end.x-cx)/span,(end.z-cz)/span,span)
        if(space<span-.1)value-=13
      }
      const y=ground(cx,cz)+clamp(h*.22,3.8,11.9)
      if(value<=score)continue
      for(const tree of trees){
        const reach=tree.r+1.75
        if(segmentDistance2(tree.x,tree.z,cx,cz,x,z)<reach*reach&&tree.r*3.1>y-ground(tree.x,tree.z)){
          value-=dist2(tree,{x:cx,z:cz})<14**2?46:10
          if(value<=score)break
        }
      }
      if(value>score){
        score=value
        view={x,z,cx,cz,y,base,height:h,width:extent}
      }
    }
  }
  return view
}
