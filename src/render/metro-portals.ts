import {mix} from '../math.ts'
import {edgeZ} from '../metro/layout.ts'
import {trackOffset,type Metro,type MetroStation} from '../world/metro.ts'
import {hallNorth,hallSouth,islandHalf} from '../world/metro-tretyakov.ts'
import {PLAIN,tint,type Batch,type P3} from './batch.ts'
import {arch,joint,reveal,type Cross} from './metro-tube.ts'

const sides=[-1,1] as const
const bed=-1.34
// Двенадцать граней полуокружности только у входа. Промежуточные
// точки дальнего среза лежат строго на девяти гранях штатной трубы.
const match=[0,1,1.5,2,2.5,3,4,4.5,5,6,6.5,7,7.5,8,9]
function profile(radius:number,band:number){
  const spring=arch[4][1]-radius
  return match.map((v,i)=>{
    const a=arch[Math.floor(v)],d=arch[Math.ceil(v)],t=v%1
    const phi=Math.PI*Math.max(0,Math.min(12,i-1))/12
    const point=(t:number):[number,number]=>[-(radius+band*t)*Math.cos(phi),
      i===0||i===14?bed:spring+(radius+.28*t)*Math.sin(phi)]
    return {outer:point(1),lip:point(.44),inner:point(0),
      x:mix(a[0],d[0],t),h:mix(a[1],d[1],t)}
  })
}
const usual=profile(1.86,.285),narrow=profile(1.65,.11)

function portal(b:Batch,tiles:Batch,s:MetroStation,axis:number,side:number,dir:number,
  left:number,right:number,top:number,back:Cross){
  const path=s.plan?narrow:usual,z=dir*(s.plan?edgeZ:s.halfLength)
  const at=(x:number,h:number,depth=0):P3=>[axis+side*x,s.y+h,z+dir*depth]
  const stone=s.plan?s.id==='dmit'?0xae7862:0xe9ddc9:s.id==='konkovo'?0xbfc4b7:0xd9d5ca
  const rim=path.map(({outer,lip,inner,x,h})=>({
    outer:at(...outer),lip:at(...lip,.065),inner:at(...inner,.32),back:back(side*x,h)
  }))
  const r=path[1].outer[0],l=at(r,top),d=at(-r,top)
  // Заполнение торца заканчивается у наружной кромки кольца.
  // Внизу виден срез плиты до края острова, дальше свободны обе нитки.
  for(const k of sides){
    const u=k<0?-left:right,v=-k*r
    if(Math.abs(u-v)<.001)continue
    const base=k<0&&s.plan?0:bed
    b.quad(at(u,base),at(v,base),at(v,.29),at(u,.29),0x44444a,PLAIN,1,1,0,0,0x72685d)
    tiles.quad(at(u,.29),at(v,.29),at(v,top),at(u,top),stone)
  }
  if(!s.plan){
    const edge=s.halfWidth-trackOffset(s)
    b.quad(at(r,bed),at(edge,bed),at(edge,0),at(r,0),0x393736)
  }
  tiles.triangle(l,rim[7].outer,d,stone)
  for(let i=1;i<rim.length;i++){
    const a=rim[i-1],q=rim[i]
    if(i>1&&i<14)tiles.triangle(i<=7?l:d,a.outer,q.outer,stone)
    // Светлая фаска, чугунный откос и уходящий в тень раструб.
    const c=tint(0x92908a,(i%2?.85:.67)+.24*Math.sin((i-1)*Math.PI/12))
    b.quad(a.outer,q.outer,q.lip,a.lip,0x43403e,PLAIN,1,1,0,0,c)
    b.quad(a.lip,q.lip,q.inner,a.inner,0xafa692,PLAIN,1,1,0,0,0x373a3d)
    b.quad(a.inner,q.inner,q.back,a.back,0x44454a,PLAIN,1,1,0,0,0x24262a)
  }
}

// На глубоких станциях М9 зал заканчивается раньше боковых платформ.
// Замыкаем торец до пилона, боковины эскалатора или торца за вазами.
function innerEdge(s:MetroStation,dir:number){
  if(!s.plan)return 2.2
  if(s.id==='dmit'||s.id==='savel')return trackOffset(s)-5.94
  return trackOffset(s)-((s.id==='petro'||s.id==='mendeleevskaya')&&dir>0?3.72:3.6)
}

// Над несколькими лентами нужна только одна перемычка. Существующие
// торцевые стены подрезаем для отрисовки, границы движения не меняем.
export function stationPortals(b:Batch,s:MetroStation,metro:Metro,tiles=b){
  const first=tiles.size
  const walls=s.walls.slice(),tr=s.id==='tretyakovskaya'||s.id==='kitaygorod'
  const islands=tr?[hallNorth,hallSouth]:[0]
  const vaulted=tr||s.id==='oktyabrskaya'||s.id==='shabolovskaya'
  const top=s.plan?s.id==='timir'?8.8:5.4:vaulted?4.85:s.rooms[0].height
  const right=s.plan?1.76:s.line===9?2.2:2.55
  for(const dir of sides){
    const z=dir*s.halfLength
    const path=metro.tunnels.find(t=>(dir>0?t.north:t.south)===s)?.sections
    if(!s.plan&&!vaulted){
      const stairs=s.rooms.filter(r=>r.zone==='stairs'&&r.a.y===s.y&&r.a.z===z)
      if(stairs.length){
        const w=Math.max(...stairs.map(r=>Math.abs(r.a.x)+r.half))
        const h=s.y+stairs[0].height,y=s.y+top
        tiles.quad([-w,h,z],[w,h,z],[w,y,z],[-w,y,z],0xd9d5ca)
      }
    }
    const left=innerEdge(s,dir)
    for(const c of islands)for(const side of sides){
      const edge=c+side*(tr?islandHalf:s.halfWidth)
      const axis=edge+side*(trackOffset(s)-s.halfWidth)
      for(const [i,w] of walls.entries()){
        if(w.a.z!==z||w.b.z!==z||w.a.y!==s.y)continue
        const key=side<0?'a':'b'
        if(Math.abs(w[key].x-edge)<.001)walls[i]={...w,[key]:{...w[key],x:axis-side*left}}
      }
      // Оба действующих пути КРЛ справа от своего острова.
      // Две обратные кромки ведут в короткие служебные тоннели.
      const seam=path&&(!tr||side===1)
        ?joint(path.at(dir>0?0:-1)!,path.at(dir>0?1:-2)!,Math.sign(axis)):undefined
      const back:Cross=(x,h)=>{
        if(!seam)return [axis+x,s.y+h,z+dir*reveal]
        const [u,y,v]=seam(x,h),dx=u-s.x,dz=v-s.z
        return [dx*s.tz-dz*s.tx,y,dx*s.tx+dz*s.tz]
      }
      portal(b,tiles,s,axis,side,dir,left,right,top,back)
    }
  }
  // Единая раскладка на плоскости торца, в том числе над сводом.
  const repeat=s.plan?3:s.id==='akademicheskaya'?1.3:.88
  if(tiles!==b)for(let i=first;i<tiles.size;i++){
    tiles.uv[2*i]=tiles.pos[3*i]/repeat
    tiles.uv[2*i+1]=(tiles.pos[3*i+1]-s.y)/repeat
  }
  return walls
}
