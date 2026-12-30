import {parkingKey} from '../net/protocol.ts'
import {randomSequence} from '../math.ts'
import type {Feature,CityData} from '../world/tiles.ts'
import {ground} from '../world/relief.ts'
import {ASPHALT,GRAIN,type Batch} from './batch.ts'
import {Elevation} from './architecture.ts'
import {type Decor,paints} from './streets.ts'

const cars=['classic','sedan','classic','hatch','sedan','suv','hatch'] as const

/** Каждая стойка сужает диапазон уклонов перекладины с допуском 2 мм по оси.
 * Если следующая точка не подходит, заканчиваем брус на предыдущей стойке. */
function railSpan(b:Batch,x:number,z:number,dx:number,dz:number,n:number){
  if(n===1||b.profile)return 1
  if(b.level!==null)return n
  const base=ground(x,z)
  let min=-Infinity,max=Infinity
  for(let k=1;k<=n;k++){
    const rise=ground(x+dx*k,z+dz*k)-base
    if(rise<min*k||rise>max*k)return k-1
    min=Math.max(min,(rise-.002)/k)
    max=Math.min(max,(rise+.002)/k)
  }
  return n
}

/** Реальные зазоры у ворот и пересечения с дорожками вырезаны при сборке. */
function fencing(b:Batch,d:Decor,f:Feature){
  const {p,seed,style}=f
  const site=seed===27904&&Math.abs(f.x+2614)<50&&Math.abs(f.z-6727)<48
  const tall=style===9,low=style===10,wall=style===11||site
  const colors=tall?[0x345540,0x275550,0x273b45,0x46534a]:[0x306649,0x16645a,0x3c6170,0x408661]
  const paint=wall?0x817e75:colors[seed%4],cap=low&&seed%3!==0?0xeed15d:paint
  const h=tall?2.16:wall?2.31:low?.56:seed%3===1?1.42:1.16
  const post=wall?.215:tall?.107:.068
  const foot=low?.15:.24
  let lastPost=p.length-2
  for(let i=2;i<p.length;i+=2){
    const x=p[i-2],z=p[i-1],dx=p[i]-x,dz=p[i+1]-z
    const length=Math.hypot(dx,dz)
    if(length<.1)continue
    const n=Math.ceil(length/(wall?3.8:3.08)),heading=Math.atan2(dz,dx)
    const w=length/n,ux=dx/length,uz=dz/length
    // На стыке, в том числе при замыкании контура, достаточно одной стойки.
    const shared=x===p[lastPost]&&z===p[lastPost+1]
    lastPost=i
    for(let k=shared?1:0;k<=n;k++){
      const u=x+dx*k/n,v=z+dz*k/n
      const end=tall&&(k===0&&i===2||k===n&&i===p.length-2)
      const width=end?.21:post
      b.box(u,-.19,v,width,h+.27,width,paint,heading,0x9ca094)
      if(end)b.box(u,h+.072,v,.27,.11,.27,0x828a82,heading)
      if(!k)continue
      const x0=u-dx/n,z0=v-dz/n
      if(wall){
        b.box((x0+u)*.5,-.29,(z0+v)*.5,w,h+.29,.158,site?0x687d81:seed%2?0xa9a498:0x9a9689,heading)
        continue
      }
      if(tall){
        // Вертикальные прутья между стойками. По грани на каждую
        // сторону, у несущих столбов и двух перекладин полный объём.
        const count=Math.ceil(w/.167)
        for(let j=1;j<count;j++){
          const px=x0+ux*w*j/count,pz=z0+uz*w*j/count
          for(const s of [-.018,.018]){
            const a=px-ux*s,c=pz-uz*s,q=px+ux*s,r=pz+uz*s
            b.quad([a,.12,c],[q,.12,r],[q,h+.086,r],[a,h+.086,c],paint)
          }
        }
      }else if(!low||seed%3===0){
        const midX=(x0+u)*.5,midZ=(z0+v)*.5
        b.beam([x0,foot,z0],[midX,h,midZ],.044,paint)
        b.beam([midX,h,midZ],[u,foot,v],.044,paint)
      }else b.box((x0+u)/2,-.13,(z0+v)/2,.041,h+.13,.045,paint,heading)
    }
    for(let k=0;k<n;){
      const x0=x+dx*k/n,z0=z+dz*k/n
      k+=railSpan(b,x0,z0,dx/n,dz/n,n-k)
      const u=x+dx*k/n,v=z+dz*k/n
      b.beam([x0,h,z0],[u,h,v],wall?.195:low?.05:.07,wall?0xc3bdb1:cap)
      if(!wall)b.beam([x0,foot,z0],[u,foot,v],.045,paint)
    }
    d.obstacles.push({x:x+dx/2,z:z+dz/2,w:length,d:post,heading})
  }
}

function gate(b:Batch,d:Decor,f:Feature,turn:number){
  const a=new Elevation(b,f.x,f.z,-turn),lift=f.style===13
  // На Вавилова до ближайшего угла здания от узла ворот всего 2,40 м.
  const narrow=!lift&&f.seed===(1904931741&65535)&&Math.hypot(f.x+2275.4,f.z-5110.1)<.05
  for(const s of [-1,1]){
    const z=s*(narrow?2.16:2.77),h=lift?1.03:2.24
    a.box(0,-.16,z,.25,h+.16,.25,lift?0xaa3e29:0x35504d,0xc6c7b1)
    a.box(0,h,z,.29,.095,.29,0xf6e6c6)
    const [x,,v]=a.pt(0,0,z)
    d.obstacles.push({x,z:v,w:.25,d:.25,heading:turn})
    if(lift&&s===1){
      a.box(0,.82,z-.14,.13,3.98,.12,0xf2e5cf)
      for(let j=0;j<5;j++)a.box(0,1.3+j*.75,z-.14,.135,.32,.13,0xb32c1c)
      a.box(0,.98,z,.31,.16,.29,0xebb135)
    }else if(!lift){
      a.box(0,1.27,z,.31,.41,.285,0x315171)
      a.box(0,1.35,z,.32,.03,.29,0xf2e8cc)
    }
  }
}

export function yardObject(b:Batch,d:Decor,world:CityData,f:Feature){
  const {style,p,x,z,seed}=f
  if(style===7||style>=9&&style<=11)return fencing(b,d,f)
  const dx=p[2]-p[0],dz=p[3]-p[1],turn=Math.atan2(dz,dx)
  if(style>=14){
    // Две точки на оси прохода или на свободной части спортплощадки.
    d.walks.push({a:{x:p[0],z:p[1]},b:{x:p[2],z:p[3]},style:1+seed%7,phase:((seed*53)%953)/953,y:world.onPath(x,z,.12)?-.016:.04,
      kind:style===16?'game':style===15?'pair':'walk'})
    return
  }
  if(style===12||style===13)return gate(b,d,f,turn)
  // Срез дворов 2026 года не датирует лавки и урны.
  if(style<=2||world.blocked(x,z,.38)||world.onTrack(x,z,.7))return
  if(style===3){
    d.props.push({x,z,heading:turn,y:.004,kind:'lamp'})
    return
  }
  if(style===5||style===6){
    // Продольные парковочные карманы примыкают к асфальту без ступеньки.
    b.strip(p[0],p[1],p[2],p[3],-.012,-.012,2.88,0xb7afa4,GRAIN,1,2.2)
    b.strip(p[0],p[1],p[2],p[3],.002,.002,2.69,0xddd8cc,ASPHALT,.28,.59)
    if(style===6||world.onPath(x,z,1.08))return
    const rnd=randomSequence(seed)
    d.cars.push({x,z,key:parkingKey(x,z),y:.041,heading:Math.atan2(dx,-dz)+(rnd()<.29?Math.PI:0)+(rnd()-.5)*.084,
      kind:cars[Math.floor(rnd()*cars.length)],color:paints[Math.floor(rnd()*paints.length)]})
    return
  }
  b.level=ground(x,z)
  const a=new Elevation(b,x,z,-turn)
  if(style===4){
    a.box(0,-.31,0,3.04,.39,1.73,0x857f74)
    a.box(0,.05,-.8,3.03,1.49,.084,0x607a72)
    for(const s of [-1,1]){
      const u=s*.67
      a.box(s*1.48,.06,0,.088,1.5,1.64,0x57736a)
      a.box(u,.18,0,1.17,.98,.99,seed%2===1?0x3f584d:0x465854)
      a.box(u,1.14,0,1.26,.12,1.08,0x283d39)
      a.box(u,.98,.51,.4,.06,.053,0xadada1)
      for(const v of [-.42,.42])a.box(u+v,.07,.29,.12,.17,.13,0x262625)
    }
    d.obstacles.push({x,z,w:3.03,d:1.73,heading:turn})
  }else if(style===8){
    for(const u of [-.84,-.28,.28,.84]){
      for(const v of [-.29,.29])a.box(u,-.2,v,.042,.98,.042,0x788586)
      a.box(u,.76,0,.044,.042,.61,0x98a39f)
    }
  }
  b.level=null
}
