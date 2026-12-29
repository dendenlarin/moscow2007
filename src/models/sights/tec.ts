import {stacks,westPosts,southPosts} from '../../world/site-bases.ts'
import type {Vec} from '../../math.ts'
import type {Sight} from '../sights.ts'
import {Model, lit, type Point} from './geometry.ts'
import {chimney, cooler} from './tec-towers.ts'
import {halls, lodge} from './tec-halls.ts'

function site(id:string,name:string,x:number,z:number,rotation:number,build:Sight['build']):Sight & Vec{
  const range=id.startsWith('tecFlue')?1900:id.startsWith('tecCool')?1340:id==='tecHall'?1200:810
  return {id,name:'ТЭЦ-20 · '+name,x,z,rotation,radius:0,range,build}
}

// Две западные и четыре восточные градирни. Начала координат и углы
// совпадают с ориентированными габаритами шести оснований 2026 года.
const cooling=[
  [-2257.39,5586.55, .216550,23.05,.60,.637],
  [-2203.62,5632.04,2.574863,23.47,.60,.637],
  [-2006.76,5499.85,2.571961,23.86,.60,.65],
  [-1972.68,5558.95,2.574055,21.51,.59,.60],
  [-1947.06,5622.20,-2.919812,22.27,.59,.60],
  [-1915.20,5683.99,2.566817,22.82,.59,.60]
]

// Оси теплосети хранятся в метрах мира. Для каждой опоры передаём
// выборку рельефа, настил и теплоизоляция труб остаются горизонтальными.
type Pair=[number,number]
function pipeline(id:string,x:number,z:number,rotation:number,line:Pair[],posts:Pair[],drop=false){
  const rack=site(id,'теплотрасса',x,z,rotation,(levels=[])=>{
    const root=new Model(),m=root.at(0,0,0,-rotation).at(-x,0,-z)
    const h=10.4, iron=0x465659
    for(const [dy,r,c] of [[0,.77,0xb4bdba],[1.13,.23,0xa38957]]){
      const path:[number,number,number,number][]=line.map(([u,v])=>[u,h+dy,v,r])
      if(drop){
        const [u,v]=line[line.length-1]
        // Верхняя нитка огибает нижнюю при уходе в землю.
        const [a,b]=line[line.length-2], scale=dy/Math.hypot(u-a,v-b)
        const endX=u+(u-a)*scale,endZ=v+(v-b)*scale
        path[path.length-1]=[endX,h+dy,endZ,r]
        path.push([endX,-7,endZ,r])
      }
      m.sweep(path,c,8)
    }
    for(const [k,[u,v]] of posts.entries()){
      const floor=levels[k]??0
      const p=m.at(u,0,v)
      p.box(0,floor-3,0,1.52,3.8,1.52,0x848071)
      p.box(0,floor+.71,0,.81,h-floor-1.82,.81,0xa7a699)
      p.taper(0,h-2.78,0,.81,1.68,.81,2.66,2.66,0x939488)
      p.box(0,h-1.19,0,2.91,.46,2.91,iron)
      for(const s of [-1,1])p.box(s*.96,h-.77,0,.14,1.12,.33,iron)
      if(k%3===0)p.box(0,h-1.31,1.33,.79,.24,.31,lit(0xffcb82))
    }
    return root.finish('ТЭЦ-20 · эстакада')
  })
  rack.samples=posts.map(([x,z])=>({x,z}))
  return rack
}

// В пределах открытой площадки 194309772. Навеска и провис проводов
// условны. В 2009-м здесь ещё нет закрытого КРУЭ следующего десятилетия.
function switchyard(){
  const m=new Model(),steel=0x505456,oxide=0x896853
  for(const x of [-33,0,33]){
    const p=m.at(x,0,0,Math.PI/2)
    for(const s of [-19,19]){
      p.box(s,-3,0,2.93,4.35,2.57,0x928e84)
      for(const side of [-1,1])p.beam([s+side,1.3,0],[s+side*.54,17.1,0],.25,steel,.49)
      for(let j=0;j<7;j++){
        const node=(i:number):Point=>[s+(i%2?-1:1)*(1-i*.066),1.3+i*2.24,0]
        p.beam(node(j),node(j+1),.14,oxide,.17)
      }
    }
    for(const y of [16.58,18.23])p.box(0,y,0,40,.28,.7,steel)
    for(let i=0;i<14;i++){
      const y=i%2?18.3:16.69
      p.beam([(i-7)*2.8,y,0],[(i-6)*2.8,35-y,0],.16,steel)
    }
    for(const u of [-12,0,12]){
      p.lathe(u,0,[[14,.16],[14.5,.16],[14.65,.42],[15.1,.18],[15.24,.42],[15.7,.18],
        [15.86,.42],[16.18,.18],[16.64,.18]],5,0x465553,0,false)
      if(x===33)continue
      const cable:[number,number,number,number][]=[]
      for(let j=0;j<=6;j++)cable.push([u,14-.16*j*(6-j),j*5.5,.074])
      p.sweep(cable,0x303636,4)
    }
  }
  return m.finish('ТЭЦ-20 · открытое распредустройство')
}

export const tec: (Sight & Vec)[] = [
  site('tecHall','главный корпус',-2150.62,5564.51,2.095993,halls),
  site('tecGate','проходная',-2326.66,5277.99,.776601,lodge),
  site('tecYard','открытое распредустройство',-2195.89,5731.22,-1.056551,switchyard),
  ...cooling.map(([x,z,a,r,t,l],i)=>site('tecCool'+(i+1),'градирня '+(i+1),x,z,a,
    ()=>cooler(r,t,l,i))),
  ...stacks.map(([x,z,h,d,length],i)=>site('tecFlue'+(i+1),'дымовая труба '+(i+1),
    x,z,2.095993-Math.PI,()=>chimney(h,d,length))),
  // 194309777 между западными градирнями и южный участок 194309726.
  pipeline('tecWest',-2283.37,5614.52,.126493,
    [[-2378.3,5610.4],[-2353.6,5599],[-2325.1,5622.2],[-2305.1,5604.4],
      [-2263.2,5636.4],[-2209.7,5580.7],[-2191.3,5596.2]],
    westPosts),
  pipeline('tecSouth',-1947.25,5748.08,-3.071100,
    [[-2042.5,5734.5],[-2018.3,5773.4],[-1955.9,5735.3],[-1935.1,5752.2],
      [-1876.8,5722.8],[-1852.3,5757.3]],
    southPosts,true)
]
