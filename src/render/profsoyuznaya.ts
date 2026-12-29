import {ground} from '../world/relief.ts'
import type {Feature} from '../world/tiles.ts'
import type {Elevation} from './architecture.ts'
import {GRAIN} from './batch.ts'
import {frontage} from './storefronts.ts'

// Фасады на Профсоюзной. Развёртки Москомархитектуры показывают
// проезды и арочные окна. Высоты поясов над цоколем подобраны по
// склону каждой стороны улицы. Таблички магазинов берём из storefronts.
const cornices=new Map([[7364,5.98],[7365,5.31],[7366,3.54],[7368,5.28],[7369,4.92]])

export function avenueFloor(f:Feature,a:Elevation){
  if(!f.arcade||f.house?.street!=='Профсоюзная улица')return 0
  const top=cornices.get(f.seed)
  if(!top)return 0
  const facing=Math.sin(a.turn)
  const d=(a.x-f.x)*facing+(a.z-f.z)*Math.cos(a.turn)
  return d>22&&Math.abs(Math.cos(a.turn-1.03))>.99?top:0
}

export function archedWindows(f:Feature,a:Elevation,w:number,top:number,detail:boolean){
  const level=a.b.level!,stone=0xe6d7bd,cream=0xf5ebd7
  const u=Math.cos(a.turn),v=Math.sin(a.turn)
  const street=(x:number)=>ground(a.x+x*u,a.z-x*v)-level
  const foot=Math.min(street(-w*.5),street(w*.5),street(0))-.66
  a.panel(0,foot,.048,w,top-foot,0xbaa995,GRAIN,w/4,1.3,0,0,stone)
  a.panel(0,foot,.065,w,Math.max(.32,street(0)-foot+.58),0x914b42)
  a.box(0,top-.24,.08,w+.025,.239,.39,cream)
  const gaps:number[][]=[]
  const fromWall=(x:number,z:number)=>(x-a.x)*u-(z-a.z)*v
  for(const s of frontage(f)??[])if(Math.cos(s.r-a.turn)>.995){
    const x=fromWall(s.x,s.z)
    gaps.push([x,s.w*.5])
  }
  for(const opening of f.arcade!.openings){
    const {x,z,c,s,half}=opening
    const l=opening.length*.5
    const sign=Math.sign(c*u+s*v)
    const col=fromWall(x+l*s*sign,z+l*c*sign)
    gaps.push([col,half+.81])
    if(Math.abs(col)>w*.5||!detail)continue
    // Портал сидит на той же горизонтали, что и свод проезда.
    const y=ground(x,z)-level
    const door=a.at(col,.26)
    for(const dir of [-1,1]){
      const pillar=(half+.54)*dir
      door.box(pillar,y-.51,.02,.57,5.94,.39,cream)
      door.box(pillar,y-.42,.08,.72,1.02,.52,0xa28870)
      door.box(pillar,y+4.93,.079,.745,.205,.48,0xbda993)
      door.box(pillar,y+5.11,.104,.82,.29,.545,cream)
    }
    door.ledge(0,y+5.39,.05,2*half+2.03,.22,.63,0xe5d5ba)
    door.ledge(0,y+5.62,.12,2*half+2.19,.114,.74,cream)
  }
  const count=Math.max(1,Math.round(w/4.64)),step=w/count
  for(let k=0;k<count;k++){
    const x=(k+.5-count*.5)*step
    if(gaps.some(([u,r])=>Math.abs(u-x)<r+1.49))continue
    const bottom=street(x)+.73,base=top-1.17
    const span=Math.min(step*.676,3.37)
    const h=base-bottom
    if(h<1.17)continue
    a.glass(x,bottom,.112,span,h,2,1,0x3c4650)
    if(!detail)continue
    a.disk(x,base,.094,span*.5,0x394857,.73,16)
    a.arc(x,base,.16,span*.5,.144,cream,.73,0,Math.PI,8)
    a.panel(x,base-.052,.178,span,.094,0x8c867b)
    a.panel(x,base,.18,.079,.714,cream)
    for(const side of [-1,1])a.panel(x+side*(span*.5+.07),bottom,.167,.147,h,cream)
    a.ledge(x,bottom-.155,.144,span+.43,.158,.395,0xc0ad95)
  }
}
